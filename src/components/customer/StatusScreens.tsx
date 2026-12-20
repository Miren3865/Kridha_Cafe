/** What the customer sees after sending an order: placed, not placed, or still sending. */
import React, { Suspense, lazy, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ClipboardList, Gamepad2, Plus, XCircle } from 'lucide-react';
import { ActionButton, DISPLAY_FONT } from './ui';
import { BoardStage } from '../../utils/boardStages';
import { OrderTracker } from './OrderTracker';
import { Stage3D } from './Stage3D';
import { playSuccess } from './sounds';
import { NotifyButton } from './StatusAlerts';
import { DownloadBillButton } from './DownloadBillButton';
import { BillPdfInput } from './billPdf';

const Games = lazy(() => import('./Games'));

const Actions: React.FC<{ onMore: () => void; onOrders: () => void }> = ({ onMore, onOrders }) => (
  <div className="w-full grid grid-cols-2 gap-3 mt-2">
    <ActionButton tone="dark" onClick={onMore}>
      <Plus className="w-4 h-4" /> Order more
    </ActionButton>
    <ActionButton tone="ghost" onClick={onOrders}>
      <ClipboardList className="w-4 h-4" /> My orders
    </ActionButton>
  </div>
);

/** A few gold and green dots bursting out of the tick. */
const Confetti: React.FC = () => (
  <div className="pointer-events-none absolute inset-0" aria-hidden>
    {Array.from({ length: 14 }, (_, i) => {
      const angle = (i / 14) * Math.PI * 2;
      const distance = 80 + (i % 3) * 22;
      return (
        <motion.span
          key={i}
          className={`absolute left-1/2 top-1/2 w-2.5 h-2.5 rounded-full ${
            ['bg-glow-745', 'bg-emerald-500', 'bg-glow-883', 'bg-rose-400'][i % 4]
          }`}
          initial={{ x: 0, y: 0, opacity: 1, scale: 0 }}
          animate={{ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, opacity: 0, scale: 1 }}
          transition={{ duration: 1.1, delay: 0.35, ease: 'easeOut' }}
        />
      );
    })}
  </div>
);

const Tick: React.FC = () => (
  <div className="relative w-28 h-28">
    <Confetti />
    <motion.div
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 16 }}
      className="w-28 h-28 rounded-full bg-emerald-600 flex items-center justify-center shadow-[0_18px_40px_-12px_rgba(5,150,105,0.8)]"
    >
      <svg viewBox="0 0 52 52" className="w-14 h-14">
        <motion.path
          d="M14 27 l8 8 l17 -18"
          fill="none"
          stroke="white"
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: 0.25, duration: 0.45, ease: 'easeOut' }}
        />
      </svg>
    </motion.div>
  </div>
);

const fadeUp = (delay: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.4 },
});

export const OrderPlacedScreen: React.FC<{
  tableName: string;
  paid: boolean;
  tokenNumber?: number;
  orderNumber?: string;
  stage: BoardStage | null;
  onMore: () => void;
  onOrders: () => void;
  /** The order as this phone remembers it, for the PDF bill. */
  bill?: BillPdfInput;
}> = ({ tableName, paid, tokenNumber, orderNumber, stage, onMore, onOrders, bill }) => {
  const [playing, setPlaying] = useState(false);
  // the chime plays with the tick animation
  useEffect(() => {
    const timer = setTimeout(playSuccess, 250);
    return () => clearTimeout(timer);
  }, []);
  return (
  <div className="flex-1 flex flex-col items-center justify-center text-center px-5 py-6 gap-4">
    <Stage3D view="success" className="relative -my-4 w-full h-40" fallback={<Tick />} />
    <motion.div {...fadeUp(0.4)}>
      <h1 className="text-3xl font-semibold" style={DISPLAY_FONT}>
        {paid ? 'Payment received!' : 'Order placed!'}
      </h1>
      <p className="text-sm text-night-576 mt-1">
        {tableName}{!paid && <> · <span>Please pay at the counter.</span></>}
      </p>
    </motion.div>

    {tokenNumber != null && (
      <motion.div
        initial={{ opacity: 0, rotateY: -200 }}
        animate={{ opacity: 1, rotateY: 0 }}
        transition={{ delay: 0.5, type: 'spring', stiffness: 90, damping: 14 }}
        style={{ transformPerspective: 700 }}
      >
      <div className="c3d-float relative w-64 bg-white rounded-3xl shadow-[0_6px_0_var(--color-paper-850),0_26px_40px_-20px_rgba(16,32,26,0.6)] overflow-hidden">
        <div className="bg-night-247 py-2 text-[11px] font-black tracking-[0.3em] text-glow-883">YOUR TOKEN</div>
        <div className="py-3 text-6xl font-semibold text-night-227" style={DISPLAY_FONT}>
          {tokenNumber}
        </div>
        {/* ticket notches */}
        <span className="absolute left-0 top-[58%] -translate-x-1/2 w-6 h-6 rounded-full bg-paper-971" />
        <span className="absolute right-0 top-[58%] translate-x-1/2 w-6 h-6 rounded-full bg-paper-971" />
        <div className="border-t-2 border-dashed border-paper-926 py-2.5 text-xs font-bold text-night-661">
          {orderNumber ? `Bill #${orderNumber} · ` : ''}Keep this token handy
        </div>
      </div>
      </motion.div>
    )}

    {stage && (
      <motion.div {...fadeUp(0.7)} className="w-full">
        <OrderTracker stage={stage} />
      </motion.div>
    )}

    <motion.div {...fadeUp(0.85)} className="w-full space-y-3">
      {stage !== 'completed' && <NotifyButton />}
      <button
        type="button"
        onClick={() => setPlaying(true)}
        className="flex w-full items-center gap-3 rounded-2xl bg-night-247 p-3.5 text-left text-white active:scale-[0.98]"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-glow-881 text-night-227">
          <Gamepad2 className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-extrabold text-glow-881">Play while you wait</span>
          <span className="block text-xs font-semibold text-night-855">4 quick games</span>
        </span>
      </button>
      {playing && (
        <Suspense fallback={null}>
          <Games stage={stage} token={tokenNumber} onClose={() => setPlaying(false)} />
        </Suspense>
      )}
      {bill && orderNumber && <DownloadBillButton {...bill} />}
      <Actions onMore={onMore} onOrders={onOrders} />
    </motion.div>
  </div>
  );
};

export const OrderFailedScreen: React.FC<{ paidOnline: boolean; onMore: () => void; onOrders: () => void }> = ({
  paidOnline,
  onMore,
  onOrders,
}) => (
  <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10 gap-4">
    <div className="relative">
      <Stage3D view="failed" className="relative w-56 h-40" fallback={<XCircle className="w-16 h-16 text-rose-500" />} />
      <XCircle className="absolute right-5 bottom-1 w-11 h-11 text-white fill-rose-500" />
    </div>
    <motion.div {...fadeUp(0.2)}>
      <h1 className="text-3xl font-semibold" style={DISPLAY_FONT}>
        Order not placed
      </h1>
      <p className="text-sm text-night-576 mt-2 max-w-xs mx-auto">
        {paidOnline
          ? 'We did not receive the payment in time. If money was deducted, please show the payment at the counter.'
          : 'Please try again or order at the counter.'}
      </p>
    </motion.div>
    <motion.div {...fadeUp(0.35)} className="w-full">
      <Actions onMore={onMore} onOrders={onOrders} />
    </motion.div>
  </div>
);

/** Pay at the counter: the order is on its way to the counter PC. */
export const SendingScreen: React.FC<{ slow: boolean; onMore: () => void; onOrders: () => void }> = ({
  slow,
  onMore,
  onOrders,
}) => (
  <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10 gap-5">
    <Stage3D view="sending" className="relative w-64 h-52" fallback={<span className="c3d-float text-7xl">☕</span>} />
    <motion.span
      className="w-9 h-9 rounded-full border-4 border-paper-926 border-t-glow-745"
      animate={{ rotate: 360 }}
      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
    />
    <div>
      <h1 className="text-3xl font-semibold" style={DISPLAY_FONT}>
        Sending to counter…
      </h1>
      <p className="text-sm text-night-576 mt-2 max-w-xs mx-auto">
        {slow
          ? 'This is taking longer than usual. Please tell our staff at the counter.'
          : 'Keep this page open. If it takes more than a minute, please tell our staff.'}
      </p>
    </div>
    {slow && <Actions onMore={onMore} onOrders={onOrders} />}
  </div>
);
