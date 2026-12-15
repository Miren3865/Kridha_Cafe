import React, { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { db } from '../../firebase';
import { CUSTOMER_ORDERS, CustomerOrder } from '../../services/customerOrders';
import { PastOrder } from '../../services/customerSession';
import { Stage3D } from './Stage3D';
import { useRollIn } from './effects';
import { ActionButton, DISPLAY_FONT, GlowBlobs, rupees } from './ui';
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

const pillTone = (order: CustomerOrder | undefined) => {
  if (!order || order.status === 'pending' || order.status === 'awaiting_payment') return 'bg-amber-100 text-amber-800';
  if (order.status !== 'accepted' || order.orderStatus === 'cancelled') return 'bg-rose-100 text-rose-700';
  if (order.orderStatus === 'ready') return 'bg-emerald-600 text-white';
  return 'bg-emerald-100 text-emerald-800';
};

const OrderCard: React.FC<{ order: PastOrder; index: number }> = ({ order, index }) => {
  const [live, setLive] = useState<CustomerOrder>();
  const box = useRollIn();

  useEffect(
    () =>
      onSnapshot(doc(db, CUSTOMER_ORDERS, order.id), (snap) => {
        if (snap.exists()) setLive({ ...(snap.data() as CustomerOrder), id: snap.id });
      }),
    [order.id]
  );

  return (
    <div ref={box} className="c3d-roll">
      <article
        style={{ '--i': Math.min(index, 8) } as React.CSSProperties}
        className="c3d-tilt bg-white rounded-[1.75rem] p-5 shadow-[0_14px_36px_-24px_rgba(16,32,26,0.6)] space-y-3"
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
      </article>
    </div>
  );
};

/** Orders placed from this phone, with this mobile number, in the last 24 hours. */
export const MyOrders: React.FC<{ orders: PastOrder[]; onBack: () => void }> = ({ orders, onBack }) => (
  <>
    <header className="relative bg-gradient-to-br from-[#14251f] via-[#1a3128] to-[#10201a] text-white px-5 pt-8 pb-10 rounded-b-[2.25rem] overflow-hidden">
      <GlowBlobs />
      {orders.length > 0 && <Stage3D view="cup" className="absolute right-1 inset-y-0 w-36" />}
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
          <Stage3D view="cup" className="relative w-64 h-48 mx-auto" fallback={<span className="c3d-float text-7xl">☕</span>} />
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
