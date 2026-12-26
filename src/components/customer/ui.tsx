/**
 * Shared look of the customer (table QR) website: colours, the page frame and small pieces
 * used on several screens. Deep forest green + warm gold on cream, like the café; a season or
 * festival theme re-colours it (services/customerTheme.ts).
 */
import React from 'react';
import { MotionConfig, motion } from 'motion/react';
import { FestiveFalling } from './Festive';

export const DISPLAY_FONT = { fontFamily: "'Fraunces', 'Outfit', serif" } as const;

export const spring = { type: 'spring', stiffness: 420, damping: 32 } as const;

/** Phone-width page on a dark background (wide screens), with motion that respects "reduce motion". */
export const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <MotionConfig reducedMotion="user">
    {/* dvh: the height left by the phone's address bar, so a screen that fits never scrolls */}
    <div className="min-h-dvh bg-night-227 flex justify-center">
      <div className="relative w-full max-w-md min-h-dvh bg-paper-971 flex flex-col text-night-227 overflow-x-clip">
        {children}
      </div>
    </div>
  </MotionConfig>
);

/** The "Kridha" word mark. */
export const Wordmark: React.FC<{ className?: string }> = ({ className = 'text-4xl' }) => (
  <span className={`font-semibold tracking-tight text-glow-883 ${className}`} style={DISPLAY_FONT}>
    Kridha
  </span>
);

/** Round Kridha logo on a white disc with a gold ring. */
export const LogoBadge: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <span className={`inline-block shrink-0 rounded-full bg-white overflow-hidden ring-2 ring-glow-745/70 shadow-lg ${className}`}>
    <img src="/logo-round.png" alt="Kridha logo" className="w-full h-full object-cover" />
  </span>
);

/** Table name with a softly pulsing "live" dot. */
export const TableChip: React.FC<{ name: string; dark?: boolean }> = ({ name, dark = true }) => (
  <span
    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-extrabold ${
      dark ? 'bg-white/10 text-glow-883 ring-1 ring-white/15' : 'bg-night-247 text-glow-883'
    }`}
  >
    <span className="relative flex w-2 h-2">
      <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-70" />
      <span className="relative w-2 h-2 rounded-full bg-emerald-400" />
    </span>
    {name}
  </span>
);

/** Slow floating blurred circles behind dark headers, with the theme's snow, petals, … */
export const GlowBlobs: React.FC = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
    <FestiveFalling count={10} behindText />
    <motion.div
      className="absolute -top-16 -right-10 w-52 h-52 rounded-full bg-glow-745/25 blur-3xl"
      animate={{ y: [0, 18, 0], x: [0, -10, 0] }}
      transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
    />
    <motion.div
      className="absolute -bottom-20 -left-12 w-56 h-56 rounded-full bg-emerald-400/10 blur-3xl"
      animate={{ y: [0, -14, 0], x: [0, 12, 0] }}
      transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
    />
  </div>
);

/** Big rounded action button. `tone` gold = main action, dark = secondary, ghost = outline. */
export const ActionButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'gold' | 'dark' | 'ghost'; shimmer?: boolean }
> = ({ tone = 'gold', shimmer = false, className = '', children, ...rest }) => {
  const tones = {
    gold: 'bg-gradient-to-r from-glow-745 via-glow-791 to-glow-691 text-night-227 [--c3d-edge:var(--color-glow-554)]',
    dark: 'bg-night-322 text-glow-883 [--c3d-edge:var(--color-night-180)]',
    ghost: 'bg-white text-night-247 ring-1 ring-night-247/15 [--c3d-edge:var(--color-paper-850)]',
  };
  return (
    <motion.button
      className={`c3d-key relative overflow-hidden w-full py-4 rounded-2xl text-sm font-extrabold tracking-wide flex items-center justify-center gap-2 disabled:opacity-50 ${tones[tone]} ${className}`}
      {...(rest as React.ComponentProps<typeof motion.button>)}
    >
      {shimmer && !rest.disabled && (
        <motion.span
          aria-hidden
          className="absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent skew-x-[-20deg]"
          animate={{ left: ['-35%', '135%'] }}
          transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.2, ease: 'easeInOut' }}
        />
      )}
      <span className="relative flex items-center gap-2">{children}</span>
    </motion.button>
  );
};

export const rupees = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** Order progress: each step lights up in turn. `active` is the index of the current step. */
export const ProgressSteps: React.FC<{ steps: string[]; active: number }> = ({ steps, active }) => (
  <div className="flex items-start w-full">
    {steps.map((label, i) => {
      const done = i < active;
      const current = i === active;
      return (
        <React.Fragment key={label}>
          <div className="flex flex-col items-center gap-1.5 w-16 shrink-0">
            <div className="relative">
              {current && (
                <motion.span
                  className="absolute inset-0 rounded-full bg-glow-745"
                  animate={{ scale: [1, 1.9], opacity: [0.45, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
              )}
              <div
                className={`relative w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-black transition-colors ${
                  done ? 'bg-emerald-600 text-white' : current ? 'bg-glow-745 text-night-227' : 'bg-paper-926 text-night-511'
                }`}
              >
                {done ? '✓' : i + 1}
              </div>
            </div>
            <span
              className={`text-[11px] font-bold text-center leading-tight ${
                done || current ? 'text-night-227' : 'text-night-511'
              }`}
            >
              {label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className="flex-1 h-1 mt-3 rounded-full bg-paper-926 overflow-hidden">
              <motion.div
                className="h-full bg-emerald-600"
                initial={{ width: 0 }}
                animate={{ width: done ? '100%' : '0%' }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            </div>
          )}
        </React.Fragment>
      );
    })}
  </div>
);
