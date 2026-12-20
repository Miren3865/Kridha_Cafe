/**
 * Season and festival themes of the customer (table QR) website. The admin picks one on the Customer
 * Theme page; it is kept in publicSettings/theme and every customer's phone follows it at once.
 *
 * A theme does not list its colours: it gives a new hue to each of the three colour families of the
 * website (night = dark walls, glow = gold and light, paper = cream). Every colour keeps its own
 * lightness, so text stays as easy to read as in the Default theme.
 */
import { useSyncExternalStore } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { PUBLIC_SETTINGS } from './customerOrders';

const THEME_SETTINGS_ID = 'theme';
/** The last theme seen on this phone, so the page opens in it without a flash of the Default colours. */
const KEY = 'kridha_theme';

/** What moves in the dark headers. */
export type Falling = 'snow' | 'petal' | 'drop' | 'kite' | 'heart' | 'colour' | 'confetti' | 'spark' | 'star' | 'feather';
/** What hangs from the top of the welcome and home pages. */
export type Garland = 'lights' | 'toran' | 'leaves' | 'bunting' | 'lanterns' | 'diyas' | 'snowcap';

/** A colour family's new hue (0 to 360) and how strong its colour is (1 = as in Default). */
type Tint = [hue: number, strength: number];

export interface CustomerTheme {
  id: string;
  name: string;
  /** When it fits, shown to the admin. */
  when: string;
  kind: 'default' | 'season' | 'festival';
  /** A line on the customer's welcome and home pages. */
  greeting?: string;
  /** Missing: the colours stay as in Default. */
  tint?: { night: Tint; glow: Tint; paper: Tint };
  falling?: Falling;
  garland?: Garland;
  /** Colours of what falls and hangs. */
  colours: string[];
}

export const DEFAULT_THEME: CustomerTheme = { id: 'default', name: 'Default', when: 'All year', kind: 'default', colours: [] };

export const CUSTOMER_THEMES: CustomerTheme[] = [
  DEFAULT_THEME,
  {
    id: 'winter', name: 'Winter', when: 'November to February', kind: 'season', greeting: 'Warm up with something hot',
    tint: { night: [250, 2], glow: [225, 0.6], paper: [240, 0.8] },
    falling: 'snow', garland: 'snowcap', colours: ['#ffffff', '#dcefff', '#b9dcf7'],
  },
  {
    id: 'summer', name: 'Summer', when: 'March to June', kind: 'season', greeting: 'Cool down with something chilled',
    tint: { night: [200, 2], glow: [98, 1.25], paper: [100, 1.6] },
    falling: 'petal', garland: 'bunting', colours: ['#ffd23f', '#ff7f5c', '#4fd1c5', '#ffffff'],
  },
  {
    id: 'monsoon', name: 'Monsoon', when: 'June to September', kind: 'season', greeting: 'Rain outside, hot snacks inside',
    tint: { night: [232, 1.8], glow: [140, 0.9], paper: [150, 1] },
    falling: 'drop', garland: 'leaves', colours: ['#a8d8f5', '#c6e6f8'],
  },
  {
    id: 'christmas', name: 'Christmas', when: '25 December', kind: 'festival', greeting: 'Merry Christmas!',
    tint: { night: [22, 3.4], glow: [82, 1], paper: [60, 1] },
    falling: 'snow', garland: 'lights', colours: ['#ffffff', '#ff5b4d', '#ffd166', '#4cc26b'],
  },
  {
    id: 'new-year', name: 'New Year', when: '31 December and 1 January', kind: 'festival', greeting: 'Happy New Year!',
    tint: { night: [285, 1.6], glow: [92, 1.15], paper: [90, 1] },
    falling: 'confetti', garland: 'lights', colours: ['#ffd75e', '#fff3c9', '#c9a6ff', '#ff8fb8'],
  },
  {
    id: 'uttarayan', name: 'Uttarayan', when: '14 and 15 January', kind: 'festival', greeting: 'Happy Uttarayan!',
    tint: { night: [245, 3], glow: [68, 1.2], paper: [85, 1.3] },
    falling: 'kite', garland: 'bunting', colours: ['#ff6b4a', '#ffd23f', '#4fc3f7', '#ff8ac2', '#7ed957'],
  },
  {
    id: 'india', name: 'Independence and Republic Day', when: '26 January and 15 August', kind: 'festival', greeting: 'Jai Hind!',
    tint: { night: [262, 2.8], glow: [62, 1.2], paper: [95, 0.5] },
    falling: 'confetti', garland: 'bunting', colours: ['#ff9933', '#ffffff', '#2fae4e'],
  },
  {
    id: 'valentine', name: "Valentine's Day", when: '14 February', kind: 'festival', greeting: "Happy Valentine's Day!",
    tint: { night: [5, 3.2], glow: [8, 0.95], paper: [10, 1.2] },
    falling: 'heart', garland: 'lights', colours: ['#ff7d95', '#ffc2cf', '#ff4d6d'],
  },
  {
    id: 'holi', name: 'Holi and Dhuleti', when: 'March', kind: 'festival', greeting: 'Happy Holi!',
    tint: { night: [312, 3.4], glow: [350, 1.15], paper: [340, 1] },
    falling: 'colour', garland: 'bunting', colours: ['#ff4f9a', '#ffd23f', '#3fd0e0', '#7ed957', '#b57bff'],
  },
  {
    id: 'eid', name: 'Eid', when: 'By the moon', kind: 'festival', greeting: 'Eid Mubarak!',
    tint: { night: [172, 2.2], glow: [92, 1.1], paper: [110, 1] },
    falling: 'star', garland: 'lanterns', colours: ['#ffe08a', '#fff6d6', '#8fe3c0'],
  },
  {
    id: 'janmashtami', name: 'Janmashtami', when: 'August', kind: 'festival', greeting: 'Jai Shri Krishna!',
    tint: { night: [252, 3.6], glow: [95, 1.3], paper: [95, 1.5] },
    falling: 'feather', garland: 'toran', colours: ['#ffc93c', '#ff9f1c', '#2fa6a0'],
  },
  {
    id: 'ganesh', name: 'Ganesh Chaturthi', when: 'August or September', kind: 'festival', greeting: 'Ganpati Bappa Morya!',
    tint: { night: [42, 3], glow: [75, 1.35], paper: [75, 1.6] },
    falling: 'petal', garland: 'toran', colours: ['#ff9f1c', '#ffcf33', '#ff5d3b'],
  },
  {
    id: 'navratri', name: 'Navratri', when: 'September or October', kind: 'festival', greeting: 'Happy Navratri!',
    tint: { night: [340, 3.4], glow: [72, 1.2], paper: [60, 1.3] },
    falling: 'spark', garland: 'bunting', colours: ['#ffd23f', '#ff5fa2', '#36cfc9', '#ff8a3d', '#8be04e'],
  },
  {
    id: 'diwali', name: 'Diwali', when: 'October or November', kind: 'festival', greeting: 'Happy Diwali!',
    tint: { night: [300, 2.8], glow: [74, 1.3], paper: [75, 1.5] },
    falling: 'spark', garland: 'diyas', colours: ['#ffc145', '#ffe7a3', '#ff8a3d'],
  },
];

export const themeById = (id: unknown): CustomerTheme => CUSTOMER_THEMES.find((t) => t.id === id) ?? DEFAULT_THEME;

/** The Default colours: the same list as "Colours of the customer website" in index.css. */
const COLOURS: Record<string, string> = {
  'glow-457': '#7a4b0f',
  'glow-520': '#7d6539',
  'glow-532': '#9a5b12',
  'glow-554': '#946a1f',
  'glow-572': '#9a6f1e',
  'glow-574': '#9a7024',
  'glow-609': '#a67a2b',
  'glow-611': '#a77a30',
  'glow-653': '#b58733',
  'glow-654': '#b8862b',
  'glow-691': '#c4922f',
  'glow-695': '#c3943e',
  'glow-735': '#cfa14a',
  'glow-745': '#d4a441',
  'glow-791': '#e0b456',
  'glow-829': '#f2bd63',
  'glow-881': '#ffcf87',
  'glow-883': '#f4d58d',
  'glow-900': '#ffd892',
  'glow-917': '#ffdfa8',
  'glow-924': '#ffe2ae',
  'glow-967': '#fff3da',
  'night-159': '#070f0c',
  'night-162': '#07100c',
  'night-180': '#0a1410',
  'night-196': '#0c1813',
  'night-227': '#10201a',
  'night-247': '#14251f',
  'night-267': '#182a23',
  'night-282': '#1b2e27',
  'night-291': '#1a3128',
  'night-308': '#20352d',
  'night-322': '#1d3a2f',
  'night-329': '#263a32',
  'night-350': '#2a4037',
  'night-354': '#1f4436',
  'night-379': '#31483e',
  'night-411': '#2b5445',
  'night-454': '#4d5a53',
  'night-511': '#5d6a63',
  'night-576': '#6f7d75',
  'night-661': '#8a968f',
  'night-706': '#8fa79b',
  'night-711': '#9aa59f',
  'night-782': '#a9beb2',
  'night-855': '#c6d3cb',
  'night-937': '#e6ece8',
  'paper-593': '#8a7d5e',
  'paper-846': '#d8ccab',
  'paper-850': '#d9cdb0',
  'paper-870': '#e3d3ac',
  'paper-884': '#e3d8bd',
  'paper-926': '#efe6d0',
  'paper-939': '#f3ead6',
  'paper-950': '#f6eed9',
  'paper-953': '#f8efd9',
  'paper-971': '#faf5ea',
  'paper-974': '#fbf6ea',
};

/* ───────── colours (OKLCH: lightness, strength and hue apart) ───────── */

const toLc = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459085 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s),
  };
};

/** Red, green and blue (0 to 255); a colour too strong for a screen is made softer until it fits. */
const toRgb = (L: number, c: number, hue: number): number[] => {
  const a = c * Math.cos((hue * Math.PI) / 180);
  const b = c * Math.sin((hue * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  if (c > 0.002 && rgb.some((v) => v < -0.0005 || v > 1.0005)) return toRgb(L, c * 0.95, hue);
  return rgb.map((v) => {
    const x = Math.min(1, Math.max(0, v));
    return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
  });
};

/** The CSS variables of a theme; none for Default. */
export const themeVars = (theme: CustomerTheme): Record<string, string> => {
  if (!theme.tint) return {};
  const vars: Record<string, string> = {};
  for (const [name, hex] of Object.entries(COLOURS)) {
    const family = name.split('-')[0] as 'night' | 'glow' | 'paper';
    const [hue, strength] = theme.tint[family];
    const { L, c } = toLc(hex);
    // the light greys written on the dark walls take only a touch of the colour
    const rgb = toRgb(L, c * (family === 'night' && L > 0.45 ? Math.sqrt(strength) : strength), hue);
    vars[`--color-${name}`] = `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
  // the lamp light under steps and cards
  const [hue, strength] = theme.tint.glow;
  vars['--kc-light'] = toRgb(0.84, 0.13 * Math.min(1.1, strength), hue).join(', ');
  return vars;
};

/* ───────── the admin's choice ───────── */

export const watchTheme = (tell: (id: string) => void) =>
  onSnapshot(
    doc(db, PUBLIC_SETTINGS, THEME_SETTINGS_ID),
    (snap) => tell(themeById(snap.data()?.id).id),
    (err) => console.warn('The theme could not be read:', err)
  );

export const saveTheme = (id: string) => setDoc(doc(db, PUBLIC_SETTINGS, THEME_SETTINGS_ID), { id });

/* ───────── the theme on this phone ───────── */

let current = DEFAULT_THEME;
const listeners = new Set<() => void>();

const show = (theme: CustomerTheme) => {
  if (theme === current) return;
  const style = document.documentElement.style;
  Object.keys(themeVars(current)).forEach((name) => style.removeProperty(name));
  const vars = themeVars(theme);
  Object.entries(vars).forEach(([name, value]) => style.setProperty(name, value));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', vars['--color-night-247'] ?? COLOURS['night-247']);
  current = theme;
  listeners.forEach((tell) => tell());
};

/** Customer website only: the theme of the last visit at once, then whatever the admin has chosen. */
export const followTheme = () => {
  try {
    show(themeById(localStorage.getItem(KEY)));
  } catch {
    // storage blocked: Default until the chosen theme arrives
  }
  return watchTheme((id) => {
    show(themeById(id));
    try {
      localStorage.setItem(KEY, id);
    } catch {
      // storage blocked
    }
  });
};

export const useCustomerTheme = () =>
  useSyncExternalStore(
    (tell) => {
      listeners.add(tell);
      return () => void listeners.delete(tell);
    },
    () => current
  );
