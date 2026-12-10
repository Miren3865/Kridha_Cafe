import React, { useState } from 'react';
import { Smartphone } from 'lucide-react';
import { CustomerSession, PHONE_PATTERN, startSession } from '../../services/customerSession';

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

  return (
    <form onSubmit={submit} className="flex-1 flex flex-col justify-center px-8 gap-4 text-center">
      <h1 className="text-4xl font-black text-[#14251f]">Kridha</h1>
      <span className="self-center px-4 py-1.5 rounded-full bg-[#f4d58d] text-sm font-black">{tableName}</span>
      <Smartphone className="w-12 h-12 self-center text-[#c9a24b] mt-2" />
      <label htmlFor="phone" className="text-sm font-bold text-[#5c6b63]">
        Enter your mobile number to see the menu
      </label>
      <div className="flex items-center rounded-full bg-white border-2 border-[#14251f] px-5 py-3">
        <span className="text-base font-black pr-3 text-[#8a968f]">+91</span>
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
          placeholder="Mobile number"
          className="flex-1 min-w-0 bg-transparent text-lg font-black tracking-wider outline-none"
        />
      </div>
      {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
      <button
        type="submit"
        disabled={busy || phone.length !== 10}
        className="py-4 rounded-full bg-[#14251f] text-[#f4d58d] text-sm font-black tracking-wider disabled:opacity-50"
      >
        {busy ? 'PLEASE WAIT…' : 'CONTINUE'}
      </button>
    </form>
  );
};
