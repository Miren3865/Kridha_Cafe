/**
 * Short sounds for the staff screens, made in the browser (no files to download).
 * Browsers allow sound only after the user has clicked or typed once, which every action is.
 * Each device can switch them off (Settings → Sound effects).
 */

export type SoundKind = 'success' | 'delete' | 'error' | 'info' | 'tick';

const KEY = 'kridha_sounds_off';
export const soundsOn = () => localStorage.getItem(KEY) !== '1';
export const setSoundsOn = (on: boolean) => localStorage.setItem(KEY, on ? '0' : '1');

let ctx: AudioContext | null = null;
const audio = () => {
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx ??= new Ctor();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
};

/** One soft note gliding from `from` to `to` Hz, fading out. */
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

/** The same sound is not played twice within this time (several toasts at once). */
let lastAt = 0;
let lastKind: SoundKind | null = null;

export const playSound = (kind: SoundKind) => {
  if (!soundsOn()) return;
  const now = performance.now();
  if (kind === lastKind && now - lastAt < 250) return;
  lastAt = now;
  lastKind = kind;
  switch (kind) {
    case 'success': // saved / added: two bright rising notes
      note(660, 660, 0, 0.16, 0.12, 'triangle');
      note(990, 990, 0.08, 0.26, 0.11, 'triangle');
      break;
    case 'delete': // removed / cancelled: two falling notes
      note(620, 520, 0, 0.14, 0.12, 'triangle');
      note(440, 330, 0.09, 0.22, 0.11, 'triangle');
      break;
    case 'error': // something went wrong: a low double buzz
      note(220, 200, 0, 0.13, 0.1, 'square');
      note(200, 180, 0.16, 0.16, 0.1, 'square');
      break;
    case 'info': // a note: one soft ping
      note(880, 880, 0, 0.22, 0.08);
      break;
    case 'tick': // a small move (kitchen stage): a very short click
      note(1200, 900, 0, 0.05, 0.06, 'triangle');
      break;
  }
};
