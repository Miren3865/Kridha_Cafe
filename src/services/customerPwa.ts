/**
 * The customer website as an app on the phone (PWA). Only the customer side has it: the manifest is
 * added here, not in index.html, so the staff app never offers to be installed.
 */
import { useSyncExternalStore } from 'react';
import { TABLE_CODE_PATTERN } from './customerOrders';

/** Chrome's own "Install app?" window, kept until the customer asks for it. */
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

const INSTALLED_KEY = 'kridha_app_installed';
const CONTINUED_KEY = 'kridha_continue_here';
/** Opened by the app's icon: see start_url in customer.webmanifest. */
const APP_URL = '/?app=1';

let installEvent: InstallEvent | null = null;
let justInstalled = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((tell) => tell());
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

const head = (tag: 'link' | 'meta', attributes: Record<string, string>) => {
  const el = document.createElement(tag);
  Object.entries(attributes).forEach(([name, value]) => el.setAttribute(name, value));
  document.head.append(el);
};

/** Call once, before the page draws: Chrome may offer the install at any moment. */
export const startCustomerPwa = () => {
  head('link', { rel: 'manifest', href: '/customer.webmanifest' });
  // iPhone: its own icon (no see-through corners) and name
  document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href', '/app-icon-192.png');
  head('meta', { name: 'apple-mobile-web-app-title', content: 'Kridha' });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installEvent = e as InstallEvent;
    try {
      localStorage.removeItem(INSTALLED_KEY); // it can be installed, so it was removed from the phone
    } catch {
      // storage blocked
    }
    changed();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    justInstalled = true;
    try {
      localStorage.setItem(INSTALLED_KEY, '1');
    } catch {
      // storage blocked
    }
    changed();
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/order-sw.js').catch(console.error);
};

/** An installed app can stay open for days: after an update of the website it loads the new one. */
export const loadIfUpdated = async () => {
  try {
    const page = await (await fetch('/', { cache: 'no-store' })).text();
    const newest = /\/assets\/index-(?!legacy)[\w-]+\.js/.exec(page)?.[0];
    const running = [...document.scripts].some((s) => /\/assets\/index-/.test(s.src));
    if (newest && running && ![...document.scripts].some((s) => s.src.endsWith(newest))) window.location.reload();
  } catch {
    // no internet: next time
  }
};

/** True inside the installed app, false in a browser tab. */
export const isInstalledApp = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export const isIPhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** True when Chrome is ready to install with one tap. */
export const useCanInstall = () => useSyncExternalStore(subscribe, () => installEvent !== null);
export const useJustInstalled = () => useSyncExternalStore(subscribe, () => justInstalled);

/** Opens Chrome's install window. Call from a tap. */
export const installApp = async (): Promise<'accepted' | 'dismissed'> => {
  const event = installEvent;
  if (!event) return 'dismissed';
  installEvent = null; // it opens only once
  await event.prompt();
  const { outcome } = await event.userChoice;
  changed();
  return outcome;
};

/** Ask "download or continue" once per visit, in a browser, when the app is not on this phone. */
export const shouldOfferApp = () => {
  if (isInstalledApp()) return false;
  try {
    return !localStorage.getItem(INSTALLED_KEY) && !sessionStorage.getItem(CONTINUED_KEY);
  } catch {
    return true;
  }
};
export const continueInBrowser = () => {
  try {
    sessionStorage.setItem(CONTINUED_KEY, '1');
  } catch {
    // storage blocked: asked again after a refresh
  }
};

/** The table code in a scanned QR code, or null when it is some other QR code. Its link is never opened. */
export const tableCodeIn = (text: string): string | null => {
  try {
    const code = new URL(text.trim()).searchParams.get('t') ?? '';
    return TABLE_CODE_PATTERN.test(code) ? code : null;
  } catch {
    return null;
  }
};

/** Keeps the address in step with the table, so a refresh stays on it. No code: back to the scanner. */
export const rememberTable = (code: string) =>
  window.history.replaceState(null, '', code ? `/?t=${code}` : APP_URL);
