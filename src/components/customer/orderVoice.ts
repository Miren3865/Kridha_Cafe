/**
 * Tells the customer their order moved on: spoken aloud, and as a phone notification,
 * both in the language chosen on this phone. Works while the page is open (also behind other apps,
 * as long as the phone keeps the page running).
 */
import { getLang, t, toHindi } from '../../i18n';
import { BoardStage, STAGES } from '../../utils/boardStages';
import { playFile, playSuccess, wakeSound } from './sounds';

const MESSAGE: Record<BoardStage, string> = {
  new: 'We have received your order.',
  preparing: 'Your order is being prepared.',
  ready: 'Your order is ready.',
  completed: 'Your order is complete. Thank you for visiting Kridha.',
};

/** In English; the page translates it like any other text. */
export const tokenLine = (token?: number) => (token == null ? '' : `Token number ${token}.`);
export const stageMessage = (stage: BoardStage) => MESSAGE[stage];

/* ───────── voice ───────── */

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
synth?.getVoices(); // the list loads in the background: ask early

const voiceFor = (code: string) => {
  const all = (synth?.getVoices() ?? []).map((voice) => ({ voice, tag: voice.lang.replace('_', '-').toLowerCase() }));
  return (all.find((v) => v.tag === `${code}-in`) ?? all.find((v) => v.tag.split('-')[0] === code))?.voice;
};

/** The same words in English letters: for a device with no Gujarati or Hindi voice, its English voice reads these. */
const SOUNDED: Record<'gu' | 'hi', Record<BoardStage, string>> = {
  gu: {
    new: 'Tamaaro order amne mali gayo chhe.',
    preparing: 'Tamaaro order taiyaar thai rahyo chhe.',
    ready: 'Tamaaro order taiyaar chhe.',
    completed: 'Tamaaro order pooro thayo chhe. Kridha maa padhaarvaa badal aabhaar.',
  },
  hi: {
    new: 'Aapka order humein mil gaya hai.',
    preparing: 'Aapka order taiyaar ho raha hai.',
    ready: 'Aapka order taiyaar hai.',
    completed: 'Aapka order poora ho gaya hai. Kridha mein aane ke liye dhanyavaad.',
  },
};

type Try = { text: string; code: string; voice?: SpeechSynthesisVoice };

/** Ways to say it on this device, the best first. */
const waysToSay = (stage: BoardStage): Try[] => {
  const lang = getLang();
  const text = t(MESSAGE[stage]);
  const ways: Try[] = [{ text, code: lang, voice: voiceFor(lang) }];
  // the Hindi voice reads the same Gujarati words in Hindi letters
  if (lang === 'gu') ways.push({ text: toHindi(text), code: 'hi', voice: voiceFor('hi') });
  if (lang !== 'en') ways.push({ text: SOUNDED[lang][stage], code: 'en', voice: voiceFor('en') });
  const ready = ways.filter((w) => w.voice);
  return ready.length > 0 ? ready : ways; // some phones do not list their voices
};

/** Kept here so the browser does not drop it half-way through speaking. */
let speaking: SpeechSynthesisUtterance | null = null;
let unlocked = false;
let waiting: BoardStage | null = null;

/** A voice that fails, or stays silent (an online voice without internet), gives way to the next one. */
const sayFirst = ([way, ...others]: Try[]) => {
  if (!synth || !way) return;
  const say = new SpeechSynthesisUtterance(way.text);
  say.lang = way.voice?.lang.replace('_', '-') ?? `${way.code}-IN`;
  if (way.voice) say.voice = way.voice;
  say.rate = 0.95;
  speaking = say;
  let settled = false;
  const giveWay = () => {
    if (settled) return;
    settled = true;
    if (speaking !== say) return; // a newer status is being spoken
    synth.cancel();
    setTimeout(() => sayFirst(others), 150); // Chrome drops words spoken right after a cancel
  };
  const timer = setTimeout(giveWay, 4000);
  say.onstart = say.onend = () => {
    settled = true;
    clearTimeout(timer);
  };
  say.onerror = () => {
    clearTimeout(timer);
    giveWay();
  };
  synth.speak(say);
};

/** The recorded voice (public/sounds/status); the device's own voice only where a recording cannot play. */
const speakNow = async (stage: BoardStage) => {
  if (synth?.speaking || synth?.pending) synth.cancel(); // the latest status is the one that counts
  if (await playFile(`/sounds/status/${getLang()}-${stage}.wav`)) return;
  synth?.resume();
  sayFirst(waysToSay(stage));
};

const speak = (stage: BoardStage) => {
  if (unlocked) void speakNow(stage);
  else waiting = stage; // phones allow a voice only after the first tap
};

/** Phones allow a voice only after a tap: the first tap on the page turns it on. */
export const unlockVoiceOnTap = () => {
  if (unlocked) return () => {};
  const unlock = () => {
    stop();
    unlocked = true;
    wakeSound();
    if (waiting) void speakNow(waiting);
    else if (synth) {
      const silent = new SpeechSynthesisUtterance(' ');
      silent.volume = 0;
      synth.speak(silent);
    }
    waiting = null;
  };
  const stop = () => window.removeEventListener('click', unlock, true);
  window.addEventListener('click', unlock, true);
  return stop;
};

/* ───────── phone notification ───────── */

const supported = typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;

/** True while this phone has not yet said yes or no to notifications. */
export const canAskToNotify = () => supported && Notification.permission === 'default';

const worker = () => navigator.serviceWorker.register('/order-sw.js').then(() => navigator.serviceWorker.ready);

/** Call from a tap. */
export const askToNotify = async () => {
  try {
    if ((await Notification.requestPermission()) === 'granted') await worker();
  } catch (err) {
    console.error(err);
  }
};

const notify = async (orderId: string, title: string, body: string) => {
  if (!supported || Notification.permission !== 'granted') return;
  try {
    const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
      body,
      lang: getLang(),
      icon: '/logo-round.png',
      tag: `order-${orderId}`, // one per order: the new status takes the old one's place
      renotify: true,
      data: { url: location.href },
      vibrate: [200, 100, 200],
    };
    await (await worker()).showNotification(title, options);
  } catch (err) {
    console.error(err);
  }
};

/* ───────── both, and the banner on the page ───────── */

export type StatusAlert = { key: number; stage: BoardStage; token?: number };
let showBanner: (alert: StatusAlert) => void = () => {};
export const onStatusAlert = (show: (alert: StatusAlert) => void) => {
  showBanner = show;
  return () => {
    showBanner = () => {};
  };
};

export const announceStage = (orderId: string, stage: BoardStage, token?: number) => {
  const info = STAGES.find((s) => s.id === stage)!;
  const text = [tokenLine(token), MESSAGE[stage]].filter(Boolean).map(t).join(' ');
  // a new order has its own chime, with the tick
  if (stage !== 'new') {
    playSuccess();
    navigator.vibrate?.([200, 100, 200]);
  }
  showBanner({ key: Date.now(), stage, token });
  setTimeout(() => speak(stage), 900); // after the chime; the token number is only shown, not spoken
  void notify(orderId, (getLang() === 'gu' && info.titleGu) || t(info.title), text);
};
