import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Coffee, IceCream, Phone, Sandwich } from 'lucide-react';
import { CustomerSession, PHONE_PATTERN, startSession } from '../../services/customerSession';
import { ActionButton, DISPLAY_FONT, GlowBlobs, TableChip, Wordmark } from './ui';

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

/** First screen after scanning: the menu opens only once a mobile number is entered. */
export const PhoneGate: React.FC<{ tableName: string; onStart: (session: CustomerSession) => void }> = ({
  tableName,
  onStart,
}) => {
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!PHONE_PATTERN.test(phone)) {
      setError('Please enter a valid 10 digit mobile number.');
      return;
    }
    if (!navigator.onLine) {
      setError('No internet. Please connect and try again.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      onStart(await startSession(phone));
    } catch (err) {
      console.error(err);
      setError('Could not continue. Please order at the counter.');
      setBusy(false);
    }
  };

  const icons = [Coffee, IceCream, Sandwich];

  return (
    <form onSubmit={submit} className="flex-1 flex flex-col">
      {/* hero */}
      <div className="relative bg-gradient-to-br from-[#14251f] via-[#1a3128] to-[#10201a] text-white px-7 pt-14 pb-24 rounded-b-[2.75rem] overflow-hidden">
        <GlowBlobs />
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="relative flex flex-col items-center text-center gap-3"
        >
          <div className="flex gap-3 mb-1">
            {icons.map((Icon, i) => (
              <motion.div
                key={i}
                className="w-11 h-11 rounded-2xl bg-white/10 ring-1 ring-white/15 flex items-center justify-center"
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.3, ease: 'easeInOut' }}
              >
                <Icon className="w-5 h-5 text-[#f4d58d]" />
              </motion.div>
            ))}
          </div>
          <Wordmark className="text-6xl" />
          <p className="text-[11px] font-bold tracking-[0.35em] text-[#a9beb2]">SHAKES · COFFEE · SNACKS</p>
          <TableChip name={tableName} />
        </motion.div>
      </div>

      {/* card */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, type: 'spring', stiffness: 260, damping: 26 }}
        className="relative -mt-14 mx-5 bg-white rounded-[2rem] p-6 shadow-[0_24px_60px_-28px_rgba(16,32,26,0.55)] space-y-4"
      >
        <div>
          <h1 className="text-2xl font-semibold" style={DISPLAY_FONT}>
            {greeting()} 👋
          </h1>
          <p className="text-sm text-[#6f7d75] mt-1">Enter your mobile number to open the menu and track your order.</p>
        </div>

        <label
          htmlFor="phone"
          className={`flex items-center gap-3 rounded-2xl px-4 py-3.5 bg-[#faf5ea] ring-2 transition-colors ${
            error ? 'ring-rose-400' : phone.length === 10 ? 'ring-emerald-500' : 'ring-transparent focus-within:ring-[#d4a441]'
          }`}
        >
          <Phone className="w-5 h-5 text-[#b8862b]" />
          <span className="text-base font-extrabold text-[#6f7d75]">+91</span>
          <input
            id="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            autoFocus
            value={phone}
            onChange={(e) => {
              setError('');
              setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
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
            {error}
          </motion.p>
        )}

        <ActionButton type="submit" tone="dark" disabled={busy || phone.length !== 10}>
          {busy ? 'Opening menu…' : 'See the menu'}
          {!busy && <ArrowRight className="w-4 h-4" />}
        </ActionButton>
      </motion.div>

      <p className="text-center text-[11px] text-[#9aa59f] px-10 mt-5 mb-8">
        Your number is shared only with Kridha, for your order.
      </p>
    </form>
  );
};
