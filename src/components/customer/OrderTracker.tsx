/** Where an order is, for the customer: the same four stages and colours as the kitchen and the TV. */
import React, { useEffect, useRef, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { motion } from 'motion/react';
import { Check, ChevronRight } from 'lucide-react';
import { db } from '../../firebase';
import { useLang } from '../../i18n';
import { CUSTOMER_ORDERS, CustomerOrder } from '../../services/customerOrders';
import { TOLD_KEY } from '../../services/customerSession';
import { BoardStage, STAGES, Stage } from '../../utils/boardStages';
import { announceStage } from './orderVoice';
import { DISPLAY_FONT } from './ui';

const SHORT: Record<BoardStage, string> = { new: 'Received', preparing: 'Preparing', ready: 'Ready', completed: 'Complete' };
const HINT: Record<BoardStage, string> = {
  new: 'The kitchen will start on it soon.',
  preparing: 'We are making it fresh for you.',
  ready: 'Just a moment, it is ready for you!',
  completed: 'Enjoy! Thank you for visiting Kridha.',
};

/** The stage of an order the counter has placed; null when it is not placed or was cancelled. */
export const customerStage = (order: CustomerOrder | null | undefined): BoardStage | null => {
  if (order?.status !== 'accepted' || order.orderStatus === 'cancelled') return null;
  if (order.stage) return order.stage;
  const status = order.orderStatus;
  if (status === 'served' || status === 'completed') return 'completed';
  return status === 'preparing' || status === 'ready' ? status : 'new';
};

export const StageName: React.FC<{ stage: Stage; className: string; style?: React.CSSProperties }> = ({ stage, className, style }) => {
  const gu = useLang() === 'gu' && stage.titleGu;
  return (
    <p key={gu ? 'gu' : 'word'} translate={gu ? 'no' : undefined} className={className} style={style}>
      {gu || stage.title}
    </p>
  );
};

export const OrderTracker: React.FC<{ stage: BoardStage; className?: string }> = ({ stage, className = '' }) => {
  const at = STAGES.findIndex((s) => s.id === stage);
  const now = STAGES[at];
  return (
    <section
      aria-live="polite"
      className={`rounded-3xl p-4 text-left text-[#14231c] transition-colors duration-500 ${className}`}
      style={{ background: now.tint }}
    >
      <div className="flex items-center gap-3">
        <motion.span
          key={now.id}
          initial={{ scale: 0.5, rotate: -25 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 14 }}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-night-247"
          style={{ color: now.color }}
        >
          {now.icon}
        </motion.span>
        <div className="min-w-0 flex-1">
          <StageName stage={now} className="text-lg font-semibold leading-snug" style={DISPLAY_FONT} />
          <p className="text-xs font-semibold text-night-454">{HINT[now.id]}</p>
        </div>
      </div>
      <ol className="relative mt-4 grid grid-cols-4">
        {/* the line behind the circles, filled up to where the order is */}
        <li aria-hidden className="absolute left-[12.5%] right-[12.5%] top-[13px] h-1.5 overflow-hidden rounded-full bg-white">
          <motion.span
            className="block h-full rounded-full bg-night-247"
            initial={{ width: 0 }}
            animate={{ width: `${(at / (STAGES.length - 1)) * 100}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
        </li>
        {STAGES.map((s, i) => {
          const done = i < at || stage === 'completed';
          const current = i === at && !done;
          return (
            <li key={s.id} aria-current={i === at ? 'step' : undefined} className="relative flex flex-col items-center gap-1.5">
              <span className="relative flex h-8 w-8 items-center justify-center">
                {current && (
                  <motion.span
                    className="absolute inset-0 rounded-full"
                    style={{ background: s.color }}
                    animate={{ scale: [1, 1.7], opacity: [0.6, 0] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  />
                )}
                <span
                  className={`relative flex h-8 w-8 items-center justify-center rounded-full [&>svg]:h-4 [&>svg]:w-4 ${
                    current ? 'ring-[3px] ring-[#14231c]' : done ? '' : 'bg-white text-night-511'
                  }`}
                  style={current || done ? { background: done ? '#14231c' : s.color, color: done ? s.color : '#14231c' } : undefined}
                >
                  {done ? <Check strokeWidth={3.5} /> : s.icon}
                </span>
              </span>
              <span className={`px-0.5 text-center text-[11px] leading-tight ${i <= at ? 'font-extrabold' : 'font-semibold text-night-511'}`}>
                {SHORT[s.id]}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

/** On the menu, while an order is on its way: one tap opens it. */
export const LiveOrderBar: React.FC<{ order: CustomerOrder; stage: BoardStage; more: number; onOpen: () => void }> = ({ order, stage, more, onOpen }) => {
  const at = STAGES.findIndex((s) => s.id === stage);
  const now = STAGES[at];
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      whileTap={{ scale: 0.97 }}
      className="mx-4 mt-3 flex items-center gap-3 rounded-2xl p-2.5 text-left text-[#14231c] shadow-[0_12px_24px_-16px_rgba(16,32,26,0.7)] transition-colors duration-500"
      style={{ background: now.tint }}
    >
      <span className="flex h-12 min-w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-night-247 px-2">
        <span className="text-[10px] font-bold leading-3 text-paper-953">Token</span>
        <span className="text-xl font-black leading-6 text-[#ffd34d]">{order.tokenNumber ?? '…'}</span>
      </span>
      <span className="min-w-0 flex-1">
        <StageName stage={now} className="text-sm font-extrabold leading-snug" />
        <span className="mt-1.5 flex gap-1" aria-hidden>
          {STAGES.map((s, i) => (
            <span key={s.id} className={`h-1.5 flex-1 rounded-full ${i === at ? 'animate-pulse' : ''}`} style={{ background: i <= at ? s.color : '#ffffff' }} />
          ))}
        </span>
      </span>
      {more > 0 && <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[11px] font-black">+{more}</span>}
      <ChevronRight className="h-5 w-5 shrink-0" />
    </motion.button>
  );
};

/** The last stage told to the customer, by order id: kept on the phone (TOLD_KEY), as paying in a UPI app can reload the page. */
type Told = Record<string, BoardStage | null>;
const loadTold = (): Told => {
  try {
    return JSON.parse(localStorage.getItem(TOLD_KEY) || '{}') ?? {};
  } catch {
    return {};
  }
};
const saveTold = (told: Told) => {
  try {
    localStorage.setItem(TOLD_KEY, JSON.stringify(Object.fromEntries(Object.entries(told).slice(-20))));
  } catch {
    // storage blocked: just for this visit
  }
};
const place = (stage: BoardStage | null) => STAGES.findIndex((s) => s.id === stage);

/** Follows these orders live (newest first). Every step forward is spoken and notified in the chosen language. */
export const useLiveOrders = (ids: string[]): CustomerOrder[] => {
  const [found, setFound] = useState<Record<string, CustomerOrder>>({});
  const last = useRef<Told | null>(null);
  last.current ??= loadTold();
  /** Orders heard from since the page opened. */
  const heard = useRef(new Set<string>());
  const key = ids.join(',');
  useEffect(() => {
    const stops = (key ? key.split(',') : []).map((id) =>
      onSnapshot(
        doc(db, CUSTOMER_ORDERS, id),
        (snap) => {
          if (!snap.exists()) return;
          const order = { ...(snap.data() as CustomerOrder), id };
          const stage = customerStage(order);
          // just accepted: its token number follows a moment later, and belongs in the message
          const noToken = stage === 'new' && order.tokenNumber === undefined;
          const told = last.current!;
          const before = told[id];
          // not for an order seen for the first time, nor one that finished while the page was closed
          const missed = stage === 'completed' && !heard.current.has(id);
          if (stage && !noToken && before !== undefined && place(stage) > place(before) && !missed) announceStage(id, stage, order.tokenNumber);
          heard.current.add(id);
          if (before !== stage && !(noToken && before !== undefined)) {
            told[id] = stage;
            saveTold(told);
          }
          setFound((prev) => ({ ...prev, [id]: order }));
        },
        () => {}
      )
    );
    return () => stops.forEach((stop) => stop());
  }, [key]);
  return ids.flatMap((id) => found[id] ?? []);
};
