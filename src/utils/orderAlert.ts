/**
 * The kitchen's new order alert: a loud bell, then a voice saying "New order received".
 * The voice is a small file of our own, so it sounds the same on every PC, tablet and TV.
 * Browsers play nothing until the page has been clicked or touched once (after every refresh).
 */
const VOICE_URL = '/sounds/new-order.wav';

let ctx: AudioContext | null = null;
let out: AudioNode | null = null;
let voice: AudioBuffer | null = null;
let busyUntil = 0;

const open = () => {
  if (ctx) return ctx;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  // as loud as the device allows, without crackling
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 4;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;
  limiter.connect(ctx.destination);
  out = limiter;
  fetch(VOICE_URL)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    // the callback form also works in older TV browsers
    .then((data) => ctx!.decodeAudioData(data, (buffer) => (voice = buffer), () => {}))
    .catch((err) => console.warn('New order voice could not be loaded:', err));
  return ctx;
};

/** Gets the sound ready; call on the first click too. Tells `onState` whether sound can play, now and later. */
export const prepareOrderAlert = (onState: (ready: boolean) => void) => {
  const ac = open();
  if (!ac) {
    onState(true); // no sound on this device at all: nothing to ask for
    return () => {};
  }
  const tell = () => onState(ac.state === 'running');
  const wake = () => {
    if (ac.state !== 'running') void ac.resume().then(tell, () => {});
  };
  ac.addEventListener('statechange', tell);
  const events = ['pointerdown', 'click', 'keydown'];
  events.forEach((e) => window.addEventListener(e, wake));
  wake();
  // a short wait, so a browser that allows sound at once does not flash the button
  const timer = setTimeout(tell, 800);
  return () => {
    clearTimeout(timer);
    ac.removeEventListener('statechange', tell);
    events.forEach((e) => window.removeEventListener(e, wake));
  };
};

const bell = (ac: AudioContext, hz: number, at: number) => {
  // a bell: the note and two higher ones that fade sooner
  [[1, 0.9, 0.7], [2, 0.45, 0.45], [3, 0.25, 0.25]].forEach(([times, volume, length]) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.frequency.value = hz * times;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain);
    gain.connect(out!);
    osc.start(at);
    osc.stop(at + length + 0.02);
  });
};

/** Bell, then the voice. Orders that come while it is still playing wait for their turn. */
export const playOrderAlert = () => {
  const ac = open();
  if (!ac || ac.state !== 'running') return;
  const at = Math.max(ac.currentTime + 0.02, busyUntil);
  if (at - ac.currentTime > 8) return; // many at once: enough has been said
  bell(ac, 880, at);
  bell(ac, 1175, at + 0.2);
  bell(ac, 1568, at + 0.4);
  let end = at + 1.1;
  if (voice) {
    const speech = ac.createBufferSource();
    const gain = ac.createGain();
    speech.buffer = voice;
    gain.gain.value = 3;
    speech.connect(gain);
    gain.connect(out!);
    speech.start(at + 0.85);
    end = at + 0.85 + voice.duration;
  }
  busyUntil = end + 0.3;
};
