import React, { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { playSound, setSoundsOn, soundsOn } from '../../utils/uiSounds';

/** Sound effects on or off, for this device only. `compact`: a menu row instead of a card. */
export const SoundToggle: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const [on, setOn] = useState(soundsOn);
  const toggle = () => {
    const next = !on;
    setSoundsOn(next);
    setOn(next);
    if (next) playSound('success');
  };
  const Icon = on ? Volume2 : VolumeX;

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm text-stone-700 hover:bg-stone-50 rounded-lg transition-colors font-medium"
      >
        <span className="flex items-center gap-2.5">
          <Icon className="w-4 h-4 text-amber-700" /> Sounds
        </span>
        <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${on ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-500'}`}>
          {on ? 'ON' : 'OFF'}
        </span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-4 rounded-2xl bg-white p-4 sm:p-5 shadow-xs ring-1 ring-stone-200/90">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${on ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' : 'bg-stone-100 text-stone-400'}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-stone-900">Sound effects</p>
        <p className="text-xs text-stone-500">A short sound with every message: saved, removed, error. On this device only.</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={toggle}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-emerald-500' : 'bg-stone-300'}`}
      >
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </div>
  );
};
