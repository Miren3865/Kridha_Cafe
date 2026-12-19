import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Phone, User } from 'lucide-react';
import { CustomerSession, NAME_MAX, PHONE_PATTERN, cleanName, isValidName, loadLastVisit, startSession } from '../../services/customerSession';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { lastNameOf } from '../../services/customerHistory';
import { Stage3D } from './Stage3D';
import { ActionButton, DISPLAY_FONT, GlowBlobs, TableChip } from './ui';

/** A picture of the 3D shop window below, made from its first frame: shown while the 3D loads, so the change is not seen. */
export const SHOWCASE_STILL = '/images/icons/showcase.webp';

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

/** First screen after scanning: the menu opens once a name and a mobile number are entered. */
export const PhoneGate: React.FC<{ tableName: string; onStart: (session: CustomerSession) => void }> = ({
  tableName,
  onStart,
}) => {
  const [last] = useState(loadLastVisit); // a returning customer finds both filled in
  const [name, setName] = useState(last.name);
  const [phone, setPhone] = useState(last.phone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: 'name' | 'phone' | 'form'; text: string } | null>(null);
  const ready = isValidName(name) && phone.length === 10;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!isValidName(name)) {
      setError({ field: 'name', text: 'Please enter your name.' });
      return;
    }
    if (!PHONE_PATTERN.test(phone)) {
      setError({ field: 'phone', text: 'Please enter a valid 10 digit mobile number.' });
      return;
    }
    if (!navigator.onLine) {
      setError({ field: 'form', text: 'No internet. Please connect and try again.' });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onStart(await startSession(phone, name));
    } catch (err) {
      console.error(err);
      setError({ field: 'form', text: 'Could not continue. Please order at the counter.' });
      setBusy(false);
    }
  };

  return (
    // One screen, no scrolling: the 3D takes the room the form leaves, on any screen size.
    // Only on a very short screen (a phone turned sideways) does it scroll.
    <form onSubmit={submit} className="h-dvh flex flex-col overflow-y-auto overflow-x-hidden">
      {/* hero */}
      <div className="relative flex-1 min-h-[11rem] flex flex-col bg-gradient-to-br from-[#14251f] via-[#1a3128] to-[#10201a] text-white px-7 pt-4 pb-[4.5rem] rounded-b-[2.75rem] overflow-hidden">
        <GlowBlobs />
        <LanguageSwitch className="!absolute right-4 top-4 z-10" />
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="relative flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-2.5"
        >
          {/* Kridha's drinks on a marble stand; turns with the finger. It grows and shrinks with the screen. */}
          <Stage3D
            view="logo"
            className="relative -mx-7 w-[calc(100%+3.5rem)] flex-1 min-h-0 max-h-80 [@media(min-height:900px)]:max-h-[26rem]"
            fallback={<img src={SHOWCASE_STILL} alt="" fetchPriority="high" decoding="async" className="h-full w-auto max-w-none" />}
          />
          <p className="text-[11px] font-bold tracking-[0.35em] text-[#a9beb2]">SHAKES · COFFEE · SNACKS</p>
          <TableChip name={tableName} />
        </motion.div>
      </div>

      {/* card */}
      <motion.div
        initial={{ opacity: 0, y: 40, rotateX: -35 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ delay: 0.15, type: 'spring', stiffness: 260, damping: 26 }}
        style={{ transformPerspective: 900 }}
        className="relative shrink-0 -mt-14 mx-5 bg-white rounded-[2rem] p-6 space-y-4 [@media(max-height:720px)]:p-5 [@media(max-height:720px)]:space-y-3 shadow-[0_24px_60px_-28px_rgba(16,32,26,0.55)]"
      >
        <div>
          <h1 className="text-2xl font-semibold" style={DISPLAY_FONT}>
            {greeting()} 👋
          </h1>
          <p className="text-sm text-[#6f7d75] mt-1">Tell us your name and mobile number to open the menu and track your order.</p>
        </div>

        <label
          htmlFor="name"
          className={`flex items-center gap-3 rounded-2xl px-4 py-3.5 bg-[#faf5ea] ring-2 transition-colors ${
            error?.field === 'name' ? 'ring-rose-400' : isValidName(name) ? 'ring-emerald-500' : 'ring-transparent focus-within:ring-[#d4a441]'
          }`}
        >
          <User className="w-5 h-5 text-[#b8862b]" />
          <input
            id="name"
            type="text"
            autoComplete="name"
            autoCapitalize="words"
            enterKeyHint="next"
            autoFocus={!last.name}
            maxLength={NAME_MAX + 10}
            value={name}
            onChange={(e) => {
              setError(null);
              setName(e.target.value.replace(/^\s+/, '').replace(/\s{2,}/g, ' ').slice(0, NAME_MAX));
            }}
            onBlur={() => setName((n) => cleanName(n))}
            placeholder="Your name"
            aria-label="Your name"
            className="flex-1 min-w-0 bg-transparent text-lg font-bold outline-none placeholder:font-semibold placeholder:text-[#c5c9c3]"
          />
        </label>

        <label
          htmlFor="phone"
          className={`flex items-center gap-3 rounded-2xl px-4 py-3.5 bg-[#faf5ea] ring-2 transition-colors ${
            error?.field === 'phone' ? 'ring-rose-400' : phone.length === 10 ? 'ring-emerald-500' : 'ring-transparent focus-within:ring-[#d4a441]'
          }`}
        >
          <Phone className="w-5 h-5 text-[#b8862b]" />
          <span className="text-base font-extrabold text-[#6f7d75]">+91</span>
          <input
            id="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            autoFocus={!!last.name && !last.phone}
            value={phone}
            onChange={(e) => {
              setError(null);
              const next = e.target.value.replace(/\D/g, '').slice(0, 10);
              setPhone(next);
              // a returning customer: their name comes with their number
              if (PHONE_PATTERN.test(next) && !isValidName(name))
                lastNameOf(next).then((known) => known && setName((typed) => (isValidName(typed) ? typed : known)));
            }}
            placeholder="98765 43210"
            aria-label="Mobile number"
            className="flex-1 min-w-0 bg-transparent text-lg font-extrabold tracking-[0.12em] outline-none placeholder:text-[#c5c9c3] placeholder:tracking-[0.12em]"
          />
        </label>

        {/* typing progress */}
        <div className="h-1 rounded-full bg-[#efe6d0] overflow-hidden">
          <motion.div
            className={`h-full ${phone.length === 10 ? 'bg-emerald-500' : 'bg-[#d4a441]'}`}
            animate={{ width: `${phone.length * 10}%` }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          />
        </div>

        {error && (
          <motion.p initial={{ x: -6 }} animate={{ x: [6, -4, 2, 0] }} className="text-xs font-bold text-rose-600">
            {error.text}
          </motion.p>
        )}

        <ActionButton type="submit" tone="dark" disabled={busy || !ready}>
          {busy ? 'Opening menu…' : 'See the menu'}
          {!busy && <ArrowRight className="w-4 h-4" />}
        </ActionButton>
      </motion.div>

      <p className="shrink-0 text-center text-[11px] text-[#9aa59f] px-10 py-3 [@media(max-height:640px)]:hidden">
        Your name and number are shared only with Kridha, for your order.
      </p>
    </form>
  );
};
