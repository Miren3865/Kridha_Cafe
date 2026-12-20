import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';
import { ArrowLeft, ChevronDown, Lock, QrCode, ShieldCheck, Smartphone } from 'lucide-react';
import { PAYMENT_WINDOW_MS, PaymentSettings, buildUpiLink } from '../../services/customerOrders';
import { canUseGooglePay, payWithGooglePay, reportPaid } from '../../services/googlePay';
import { Stage3D } from './Stage3D';
import { DISPLAY_FONT, ProgressSteps, TableChip, Wordmark, GlowBlobs } from './ui';

interface Props {
  settings: PaymentSettings;
  amount: number;
  orderId: string;
  tableName: string;
  /** When the order was sent; the payment window counts down from here. */
  startedAt: number;
  onBack: () => void;
  /** Google Pay said it is paid: the counter is placing the order. */
  reported: boolean;
}

const useCountdown = (endsAt: number) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = Math.max(0, endsAt - now);
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  return { left, text: `${m}:${String(s).padStart(2, '0')}` };
};

/** Shown after "Pay": opens the customer's UPI app and waits for the counter to confirm the payment. */
export const PayScreen: React.FC<Props> = ({ settings, amount, orderId, tableName, startedAt, onBack, reported }) => {
  const link = buildUpiLink(settings, amount, orderId, `Kridha ${tableName}`);
  const [qr, setQr] = useState('');
  const [showQr, setShowQr] = useState(false);
  const [opened, setOpened] = useState(false);
  const [googlePay, setGooglePay] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(false);
  const [failed, setFailed] = useState(false);
  const placing = paid || reported;
  useEffect(() => {
    let gone = false;
    canUseGooglePay(settings, amount, orderId).then((can) => !gone && setGooglePay(can));
    return () => {
      gone = true;
    };
  }, [settings.googlePay, settings.upiId, settings.payeeName, amount, orderId]);
  const startGooglePay = async () => {
    if (paying) return;
    setPaying(true);
    setFailed(false);
    const result = await payWithGooglePay(settings, amount, orderId, `Kridha ${tableName}`);
    setPaying(false);
    if (result === 'paid') {
      setPaid(true);
      void reportPaid(orderId);
    } else if (result === 'not_paid') setFailed(true);
    else setOpened(true);
  };
  const { left, text } = useCountdown(startedAt + PAYMENT_WINDOW_MS);

  // the amount counts up once when the screen opens
  const shown = useMotionValue(0);
  const amountText = useTransform(shown, (v) => `₹${Math.round(v)}`);
  useEffect(() => {
    const controls = animate(shown, amount, { duration: 0.9, ease: 'easeOut' });
    return () => controls.stop();
  }, [amount, shown]);

  useEffect(() => {
    QRCode.toDataURL(link, { width: 360, margin: 1 }).then(setQr).catch(() => setQr(''));
  }, [link]);

  return (
    <div className="flex-1 flex flex-col">
      {/* amount header */}
      <div className="relative bg-gradient-to-br from-night-247 via-night-291 to-night-227 text-white px-6 pt-6 pb-20 rounded-b-[2.5rem] overflow-hidden">
        <GlowBlobs />
        {/* coins stay at the sides: the amount is always readable */}
        <Stage3D view="coins" className="absolute inset-x-0 top-16 bottom-10" />
        <div className="relative flex items-center justify-between">
          <motion.button
            whileTap={{ scale: 0.85 }}
            onClick={onBack}
            aria-label="Back to menu"
            className="w-10 h-10 rounded-full bg-white/10 ring-1 ring-white/15 flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5 text-glow-883" />
          </motion.button>
          <Wordmark className="text-2xl" />
          <TableChip name={tableName} />
        </div>
        <div className="relative text-center mt-8 pointer-events-none">
          <p className="text-xs font-bold tracking-[0.3em] text-night-782">AMOUNT TO PAY</p>
          <motion.p className="text-6xl font-semibold text-glow-883 mt-2" style={DISPLAY_FONT}>
            {amountText}
          </motion.p>
          <p className="text-xs text-night-782 mt-2 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" /> Paid directly to {settings.payeeName || 'Kridha'}
          </p>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30, rotateX: -30 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26, delay: 0.1 }}
        style={{ transformPerspective: 900 }}
        className="relative -mt-12 mx-5 bg-white rounded-[2rem] p-5 shadow-[0_24px_60px_-28px_rgba(16,32,26,0.55)] space-y-4"
      >
        <ProgressSteps steps={['Pay', 'Confirming', 'In kitchen']} active={opened || placing ? 1 : 0} />

        {failed && (
          <p role="alert" className="rounded-2xl bg-rose-50 p-3 text-center text-xs font-bold text-rose-700">
            Payment was not completed. Please try again.
          </p>
        )}

        {googlePay && !placing && (
          <button
            type="button"
            onClick={startGooglePay}
            disabled={paying}
            className="c3d-key [--c3d-edge:var(--color-night-180)] w-full py-4 rounded-2xl bg-night-247 text-glow-883 text-sm font-extrabold tracking-wide flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Smartphone className="w-5 h-5" />
            <span>Pay with Google Pay</span>
          </button>
        )}

        {!placing && <motion.a
          href={link}
          onClick={() => setOpened(true)}
          className="c3d-key [--c3d-edge:var(--color-glow-554)] relative overflow-hidden w-full py-4 rounded-2xl bg-gradient-to-r from-glow-745 via-glow-791 to-glow-691 text-night-227 text-sm font-extrabold tracking-wide flex items-center justify-center gap-2"
        >
          <motion.span
            aria-hidden
            className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent skew-x-[-20deg]"
            animate={{ left: ['-35%', '135%'] }}
            transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1, ease: 'easeInOut' }}
          />
          <Smartphone className="relative w-5 h-5" />
          <span className="relative">{opened ? 'Open UPI app again' : googlePay ? 'Pay with another UPI app' : 'Pay with UPI app'}</span>
        </motion.a>}
        <div className="flex justify-center gap-2 flex-wrap">
          {['GPay', 'PhonePe', 'Paytm', 'BHIM'].map((app) => (
            <span key={app} className="px-2.5 py-1 rounded-full bg-paper-971 text-[10px] font-extrabold text-night-576">
              {app}
            </span>
          ))}
        </div>

        {/* never a dead end: staff place the order with Mark Paid */}
        {(opened || failed) && !placing && (
          <p className="rounded-2xl bg-amber-50 p-3 text-center text-xs font-bold text-amber-900">
            Payment failed in the app? Show this screen at the counter and pay there. Your order is waiting.
          </p>
        )}

        {/* waiting */}
        <div className="flex items-center gap-3 rounded-2xl bg-paper-971 p-3.5">
          <div className="relative w-9 h-9 shrink-0">
            <motion.span
              className="absolute inset-0 rounded-full border-[3px] border-paper-926 border-t-glow-745"
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            />
            <Lock className="absolute inset-0 m-auto w-3.5 h-3.5 text-glow-654" />
          </div>
          <div className="flex-1 text-left">
            <p className="text-sm font-extrabold">{placing ? 'Placing your order…' : 'Waiting for payment…'}</p>
            <p className="text-[11px] text-night-661">{placing ? 'Please wait a moment.' : 'Keep this page open after paying.'}</p>
          </div>
          {left > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-white text-xs font-black tabular-nums text-glow-654">{text}</span>
          )}
        </div>

        {/* QR for another phone */}
        {qr && (
          <div className="rounded-2xl ring-1 ring-paper-926 overflow-hidden">
            <button
              onClick={() => setShowQr((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-extrabold text-night-576"
            >
              <span className="flex items-center gap-2">
                <QrCode className="w-4 h-4" /> Pay from another phone
              </span>
              <motion.span animate={{ rotate: showQr ? 180 : 0 }}>
                <ChevronDown className="w-4 h-4" />
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {showQr && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <img src={qr} alt="UPI payment QR code" className="w-48 h-48 mx-auto mb-4 rounded-xl" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      <p className="text-center text-[11px] text-night-661 px-10 mt-5 mb-8">
        Money deducted but order not placed? Show your payment at the counter.
      </p>
    </div>
  );
};
