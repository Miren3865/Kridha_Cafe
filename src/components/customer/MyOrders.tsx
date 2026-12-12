import React, { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { motion } from 'motion/react';
import { ArrowLeft, Receipt } from 'lucide-react';
import { db } from '../../firebase';
import { CUSTOMER_ORDERS, CustomerOrder } from '../../services/customerOrders';
import { PastOrder } from '../../services/customerSession';
import { ActionButton, DISPLAY_FONT, GlowBlobs, ProgressSteps, rupees } from './ui';
import { DownloadBillButton } from './DownloadBillButton';

const STATUS: Record<string, string> = {
  new: 'In the kitchen',
  preparing: 'Preparing',
  ready: 'Ready',
  served: 'Served',
  completed: 'Paid',
  cancelled: 'Cancelled',
};

export const statusLabel = (order: CustomerOrder | undefined) => {
  if (!order || order.status === 'pending') return 'Sending…';
  if (order.status === 'awaiting_payment') return 'Waiting for payment';
  if (order.status !== 'accepted') return 'Not placed';
  return STATUS[order.orderStatus ?? 'new'] ?? 'In the kitchen';
};

/** Where the order is on Placed → Preparing → Ready → Served, or null when it has no progress. */
const progressOf = (order: CustomerOrder | undefined): number | null => {
  if (!order || order.status !== 'accepted') return null;
  switch (order.orderStatus ?? 'new') {
    case 'new':
      return 0;
    case 'preparing':
      return 1;
    case 'ready':
      return 2;
    case 'served':
    case 'completed':
      return 4;
    default:
      return null;
  }
};

const pillTone = (order: CustomerOrder | undefined) => {
  if (!order || order.status === 'pending' || order.status === 'awaiting_payment') return 'bg-amber-100 text-amber-800';
  if (order.status !== 'accepted' || order.orderStatus === 'cancelled') return 'bg-rose-100 text-rose-700';
  if (order.orderStatus === 'ready') return 'bg-emerald-600 text-white';
  return 'bg-emerald-100 text-emerald-800';
};

const OrderCard: React.FC<{ order: PastOrder; index: number }> = ({ order, index }) => {
  const [live, setLive] = useState<CustomerOrder>();

  useEffect(
    () =>
      onSnapshot(doc(db, CUSTOMER_ORDERS, order.id), (snap) => {
        if (snap.exists()) setLive({ ...(snap.data() as CustomerOrder), id: snap.id });
      }),
    [order.id]
  );

  const progress = progressOf(live);

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.35 }}
      className="bg-white rounded-[1.75rem] p-5 shadow-[0_14px_36px_-24px_rgba(16,32,26,0.6)] space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-base font-extrabold">
            {order.tableName}
            {live?.tokenNumber != null && <span className="text-[#b8862b]"> · Token {live.tokenNumber}</span>}
          </div>
          <div className="text-[11px] font-semibold text-[#8a968f]">
            {new Date(order.placedAt).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
            {live?.paidVia && ' · Paid by UPI'}
          </div>
        </div>
        <motion.span
          key={statusLabel(live)}
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`px-3 py-1 rounded-full text-[11px] font-black whitespace-nowrap ${pillTone(live)}`}
        >
          {statusLabel(live)}
        </motion.span>
      </div>

      {progress !== null && (
        <div className="bg-[#faf5ea] rounded-2xl p-3">
          <ProgressSteps steps={['Placed', 'Preparing', 'Ready', 'Served']} active={progress} />
        </div>
      )}

      <div className="space-y-1.5">
        {order.items.map((i) => (
          <div key={i.name} className="flex justify-between gap-3 text-sm">
            <span className="font-semibold break-words">
              <span className="text-[#b8862b] font-black">{i.quantity}×</span> {i.name}
            </span>
            <span className="font-bold">{rupees(i.price * i.quantity)}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between text-base font-black border-t-2 border-dashed border-[#efe6d0] pt-2.5">
        <span>Total</span>
        <span>{rupees(order.total)}</span>
      </div>
      {/* a bill exists once the counter has placed the order */}
      {live?.status === 'accepted' && live.orderNumber && live.orderStatus !== 'cancelled' && (
        <DownloadBillButton order={order} live={live} />
      )}
    </motion.article>
  );
};

/** Orders placed from this phone, with this mobile number, in the last 24 hours. */
export const MyOrders: React.FC<{ orders: PastOrder[]; onBack: () => void }> = ({ orders, onBack }) => (
  <>
    <header className="relative bg-gradient-to-br from-[#14251f] via-[#1a3128] to-[#10201a] text-white px-5 pt-6 pb-8 rounded-b-[2.25rem] overflow-hidden">
      <GlowBlobs />
      <div className="relative flex items-center gap-4">
        <motion.button
          whileTap={{ scale: 0.85 }}
          aria-label="Back to menu"
          onClick={onBack}
          className="w-10 h-10 rounded-full bg-white/10 ring-1 ring-white/15 flex items-center justify-center"
        >
          <ArrowLeft className="w-5 h-5 text-[#f4d58d]" />
        </motion.button>
        <div>
          <h1 className="text-3xl font-semibold text-[#f4d58d]" style={DISPLAY_FONT}>
            My orders
          </h1>
          <p className="text-xs text-[#a9beb2]">Last 24 hours · updates live</p>
        </div>
      </div>
    </header>
    <main className="flex-1 p-4 space-y-3">
      {orders.length === 0 ? (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-center py-16 space-y-4">
          <div className="w-20 h-20 mx-auto rounded-full bg-white flex items-center justify-center shadow-sm">
            <Receipt className="w-9 h-9 text-[#d4a441]" />
          </div>
          <p className="text-sm font-bold text-[#6f7d75]">No orders yet.</p>
          <div className="max-w-[14rem] mx-auto">
            <ActionButton tone="dark" onClick={onBack}>
              Browse the menu
            </ActionButton>
          </div>
        </motion.div>
      ) : (
        orders.map((o, i) => <OrderCard key={o.id} order={o} index={i} />)
      )}
    </main>
  </>
);
