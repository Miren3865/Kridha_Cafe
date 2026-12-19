import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Languages, X } from 'lucide-react';
import { LANGUAGES, Lang, setLang, useLang } from '../../i18n';

/** What each language's window shows: its first letter, its own hello, and its name in English. */
const WINDOWS: Record<Lang, { letter: string; hello: string; english: string }> = {
  en: { letter: 'A', hello: 'Welcome', english: 'English' },
  gu: { letter: 'અ', hello: 'આવો', english: 'Gujarati' },
  hi: { letter: 'अ', hello: 'स्वागत है', english: 'Hindi' },
};

/** English, Gujarati or Hindi, for this device. For dark backgrounds. `iconOnly`: no room for the name. `shortOnPhone`: none on a phone. */
export const LanguageSwitch: React.FC<{ className?: string; iconOnly?: boolean; shortOnPhone?: boolean }> = ({ className = '', iconOnly, shortOnPhone }) => {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <>
      <button
        ref={button}
        type="button"
        translate="no"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label="Language · ભાષા · भाषा"
        title="Language · ભાષા · भाषा"
        className={`relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white/10 text-xs font-bold text-[#f4d58d] ring-1 ring-white/15 hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a441] ${
          iconOnly ? 'w-9 justify-center' : shortOnPhone ? 'px-2 min-[460px]:px-3' : 'px-3'
        } ${className}`}
      >
        <Languages className="h-4 w-4 shrink-0" />
        {!iconOnly && <span className={shortOnPhone ? 'hidden min-[460px]:inline' : undefined}>{LANGUAGES.find((l) => l.id === lang)!.name}</span>}
      </button>
      {open && createPortal(<LanguagePopup lang={lang} onClose={close} />, document.body)}
    </>
  );
};

const LanguagePopup: React.FC<{ lang: Lang; onClose: () => void }> = ({ lang, onClose }) => {
  const [picked, setPicked] = useState(lang);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);

  useEffect(() => {
    box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    return () => clearTimeout(timer.current);
  }, []);

  const pick = (id: Lang) => {
    setPicked(id);
    setLang(id);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(onClose, 450); // long enough to see the window light up
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation(); // the page's own shortcuts stay quiet while this is open
    if (e.key === 'Escape') return onClose();
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step && e.key !== 'Tab') return;
    e.preventDefault();
    const all = [...box.current!.querySelectorAll<HTMLElement>('button')];
    all[(all.indexOf(document.activeElement as HTMLElement) + (step ?? (e.shiftKey ? -1 : 1)) + all.length) % all.length].focus();
  };

  return (
    <div
      translate="no"
      onKeyDown={onKeyDown}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      className="lang-veil fixed inset-0 z-[300] flex items-center justify-center bg-[#050d0a]/75 p-4 backdrop-blur-sm"
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label="Language · ભાષા · भाषा"
        className="lang-box kridha-night relative w-full max-w-[460px] overflow-hidden rounded-[32px] px-4 pb-6 pt-7 text-center ring-1 ring-[#e6bd5e]/40 sm:px-7 sm:pb-7"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/10 text-[#f8efd9] hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6bd5e]"
        >
          <X className="h-4 w-4" />
        </button>
        <img src="/logo-round.png" alt="" className="mx-auto h-14 w-14 rounded-full ring-2 ring-[#e6bd5e]/70" />
        <h2 className="mt-3 font-display text-2xl font-bold text-[#f4d58d]">Choose your language</h2>
        <p className="mt-1 text-sm font-medium text-[#f8efd9]/75">ભાષા પસંદ કરો · भाषा चुनें</p>

        <div role="radiogroup" aria-label="Language" className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-4">
          {LANGUAGES.map((l, i) => {
            const on = picked === l.id;
            const w = WINDOWS[l.id];
            return (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={on}
                lang={l.id}
                onClick={() => pick(l.id)}
                style={{ animationDelay: `${90 + i * 70}ms` }}
                className={`lang-window ${on ? 'is-on' : ''}`}
              >
                <span className="lang-letter">{w.letter}</span>
                <span className="lang-hello">{w.hello}</span>
                <span className="lang-sill">
                  <b>{l.name}</b>
                  <small>{w.english}</small>
                </span>
                {on && (
                  <span className="lang-tick">
                    <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
