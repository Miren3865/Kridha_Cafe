import React from 'react';
import { Languages } from 'lucide-react';
import { LANGUAGES, Lang, setLang, useLang } from '../../i18n';

/** English, Gujarati or Hindi, for this device. For dark backgrounds. `iconOnly`: no room for the name. */
export const LanguageSwitch: React.FC<{ className?: string; iconOnly?: boolean }> = ({ className = '', iconOnly }) => {
  const lang = useLang();
  return (
    <span
      translate="no"
      className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white/10 text-xs font-bold text-[#f4d58d] ring-1 ring-white/15 hover:bg-white/15 focus-within:ring-2 focus-within:ring-[#d4a441] ${
        iconOnly ? 'w-9 justify-center' : 'px-3'
      } ${className}`}
    >
      <Languages className="h-4 w-4 shrink-0" />
      {!iconOnly && <span>{LANGUAGES.find((l) => l.id === lang)!.name}</span>}
      {/* the device's own list opens on a tap anywhere on the button */}
      <select
        aria-label="Language · ભાષા · भाषा"
        title="Language · ભાષા · भाषा"
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {LANGUAGES.map((l) => (
          <option key={l.id} value={l.id} className="bg-white text-stone-900">
            {l.name}
          </option>
        ))}
      </select>
    </span>
  );
};
