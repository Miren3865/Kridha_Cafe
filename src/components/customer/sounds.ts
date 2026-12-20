/**
 * Tiny sounds for the customer menu, made in the browser (no sound files to download).
 * Phones only allow sound after a tap, which is exactly when these play.
 */

import { isIPhone } from '../../services/customerPwa';

let ctx: AudioContext | null = null;

const audio = () => {
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (ctx?.state === 'closed') ctx = null;
    ctx ??= new Ctor();
    // 'suspended', or 'interrupted' on an iPhone after a call or another app
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
};

/** One soft note that glides from `from` to `to` Hz and fades out. */
const note = (from: number, to: number, start: number, length: number, volume: number, type: OscillatorType = 'sine') => {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
};

const buzz = (ms: number | number[]) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // not supported: sound only
  }
};

/** Item added: a bright, bubbly "pop". */
export const playAdd = () => {
  note(520, 880, 0, 0.12, 0.18);
  note(1320, 1760, 0.05, 0.08, 0.06, 'triangle');
  buzz(12);
};

/** Item removed: a softer, falling "pop". */
export const playRemove = () => {
  note(620, 360, 0, 0.12, 0.13);
  buzz(8);
};

/** Payment received / order placed: a short happy chime. */
export const playSuccess = () => {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, f, i * 0.09, 0.35, 0.14, 'triangle'));
  buzz([20, 60, 30]);
};

/** True once sound can be heard. Phones hold it back until a tap (the installed Android app does not). */
export const soundRuns = async (): Promise<boolean> => {
  const ac = audio();
  if (!ac) return false;
  if (ac.state !== 'running')
    await Promise.race([ac.resume().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 600))]);
  return (ac.state as AudioContextState) === 'running';
};

let playing: AudioBufferSourceNode | null = null;
/** Plays a sound file, cutting off the one before it. False if it could not be played. */
export const playFile = async (url: string): Promise<boolean> => {
  const ac = audio();
  if (!ac) return false;
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const data = await res.arrayBuffer();
    const sound = await new Promise<AudioBuffer>((done, fail) => void ac.decodeAudioData(data, done, fail));
    if (!(await soundRuns())) return false;
    playing?.stop();
    playing = ac.createBufferSource();
    playing.buffer = sound;
    playing.connect(ac.destination);
    playing.start();
    return true;
  } catch {
    return false;
  }
};

/** An iPhone can leave the sound dead after the app was in the background, though it says it is running. */
let stale = false;
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stale = isIPhone();
    else if (ctx) audio();
  });

/** Call from a tap: sound may then also play later, by itself. */
export const wakeSound = () => {
  if (stale && ctx) {
    ctx.close().catch(() => {});
    ctx = null;
  }
  stale = false;
  audio();
};
