/**
 * Tells the customer their order moved on: spoken aloud, and as a phone notification,
 * both in the language chosen on this phone. Works while the page is open (also behind other apps,
 * as long as the phone keeps the page running).
 */
import { getLang, t, toHindi } from '../../i18n';
import { BoardStage, STAGES } from '../../utils/boardStages';
import { playSuccess } from './sounds';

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

/** Kept here so the browser does not drop it half-way through speaking. */
let speaking: SpeechSynthesisUtterance | null = null;
let unlocked = false;
let waiting = '';

const speakNow = (text: string) => {
  if (!synth) return;
  let code: string = getLang();
  let voice = voiceFor(code);
  // iPhones have no Gujarati voice: the Hindi one reads the same Gujarati words in Hindi letters
  if (code === 'gu' && !voice && (voice = voiceFor('hi'))) {
    code = 'hi';
    text = toHindi(text);
  }
  const say = new SpeechSynthesisUtterance(text);
  say.lang = `${code}-IN`;
  if (voice) say.voice = voice;
  say.rate = 0.95;
  speaking = say;
  say.onend = say.onerror = () => {
    if (speaking === say) speaking = null;
  };
  synth.resume();
  synth.speak(say);
};

const speak = (text: string) => {
  if (unlocked) speakNow(text);
  else waiting = text; // phones allow a voice only after the first tap
};

/** Phones allow a voice only after a tap: the first tap on the page turns it on. */
export const unlockVoiceOnTap = () => {
  if (!synth || unlocked) return () => {};
  const unlock = () => {
    stop();
    unlocked = true;
    if (waiting) speakNow(waiting);
    else {
      const silent = new SpeechSynthesisUtterance(' ');
      silent.volume = 0;
      synth.speak(silent);
    }
    waiting = '';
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
    const behind = document.hidden;
    const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
      body,
      lang: getLang(),
      icon: '/logo-round.png',
      tag: `order-${orderId}`, // one per order: the new status takes the old one's place
      renotify: true,
      data: { url: location.href },
      // on the open page the voice and the banner are enough
      ...(behind ? { vibrate: [200, 100, 200] } : { silent: true }),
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
  setTimeout(() => speak(t(MESSAGE[stage])), 900); // after the chime; the token number is only shown, not spoken
  void notify(orderId, (getLang() === 'gu' && info.titleGu) || t(info.title), text);
};
