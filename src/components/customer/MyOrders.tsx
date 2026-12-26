import React, { useEffect, useState } from 'react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { db } from '../../firebase';
import { CUSTOMER_ORDERS, CustomerOrder } from '../../services/customerOrders';
import { PastOrder } from '../../services/customerSession';
import { OrderTracker, customerStage } from './OrderTracker';
import { Stage3D } from './Stage3D';
import { useRollIn } from './effects';
import { ActionButton, DISPLAY_FONT, GlowBlobs, rupees } from './ui';
import { GamesCard } from './Games';
import { NotifyButton } from './StatusAlerts';
import { DownloadBillButton } from './DownloadBillButton';

const STATUS: Record<string, string> = {
  new: 'In the kitchen',
  preparing: 'Preparing',
  ready: 'Ready',
  served: 'Served',
  completed: 'Paid',
  cancelled: 'Cancelled',
};

/** An order the counter never took within this long was not placed (the pay window, with room to spare). */
const GIVE_UP_MS = 60 * 60 * 1000;

export const statusLabel = (order: CustomerOrder | undefined, stale = false) => {
  if (stale && (!order || order.status === 'pending' || order.status === 'awaiting_payment')) return 'Not placed';
  if (!order || order.status === 'pending') return 'Sending…';
  if (order.status === 'awaiting_payment') return 'Waiting for payment';
  if (order.status !== 'accepted') return 'Not placed';
  return STATUS[order.orderStatus ?? 'new'] ?? 'In the kitchen';
};

const pillTone = (order: CustomerOrder | undefined, stale = false) => {
  if (stale && (!order || order.status === 'pending' || order.status === 'awaiting_payment')) return 'bg-rose-100 text-rose-700';
  if (!order || order.status === 'pending' || order.status === 'awaiting_payment') return 'bg-amber-100 text-amber-800';
  if (order.status !== 'accepted' || order.orderStatus === 'cancelled') return 'bg-rose-100 text-rose-700';
  if (order.orderStatus === 'ready') return 'bg-emerald-600 text-white';
  return 'bg-emerald-100 text-emerald-800';
};

/** Orders newer than this follow the kitchen live; older ones are read once. */
const LIVE_MS = 24 * 60 * 60 * 1000;
/** Orders shown at first, and added by "Show older orders". */
const PAGE = 20;

const OrderCard: React.FC<{ order: PastOrder; index: number }> = ({ order, index }) => {
  const [found, setFound] = useState<CustomerOrder>();
  const [checked, setChecked] = useState(false);
  const box = useRollIn();
  const recent = Date.now() - order.placedAt < LIVE_MS;

  useEffect(() => {
    const ref = doc(db, CUSTOMER_ORDERS, order.id);
    const take = (snap: Awaited<ReturnType<typeof getDoc>>) => {
      if (snap.exists()) setFound({ ...(snap.data() as CustomerOrder), id: snap.id });
      setChecked(true);
    };
    if (recent) return onSnapshot(ref, take);
    getDoc(ref).then(take, () => setChecked(true));
  }, [order.id, recent]);

  // an old order whose live record is gone: what the counter saved with it
  const live: CustomerOrder | undefined =
    found ??
    (checked && order.orderNumber
      ? { id: order.id, tableId: '', code: '', sessionId: '', phone: order.phone, items: [], status: 'accepted', orderStatus: 'completed', orderNumber: order.orderNumber, tokenNumber: order.tokenNumber, paidVia: order.paidOnline ? 'auto' : undefined }
      : undefined);

  // still "sending" an hour later: the counter never took it
  const stale = checked && Date.now() - order.placedAt > GIVE_UP_MS;

  // while it is on its way the tracker says where it is; after that the small label does
  const stage = customerStage(live);
  const tracking = stage !== null && stage !== 'completed';

  // prices only on the current order: until it is served and paid. Past orders show just their items.
  const current =
    tracking ||
    (live?.status === 'accepted'
      ? live.orderStatus !== 'completed' && live.orderStatus !== 'cancelled'
      : checked && !stale && (!live || live.status === 'pending' || live.status === 'awaiting_payment'));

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
              {live?.tokenNumber != null && <span className="text-glow-532"> · Token {live.tokenNumber}</span>}
            </div>
            <div className="text-[11px] font-semibold text-night-511">
              {new Date(order.placedAt).toLocaleString([], {
                day: '2-digit',
                month: 'short',
                ...(new Date(order.placedAt).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }),
                hour: '2-digit',
                minute: '2-digit',
              })}
              {live?.paidVia && ' · Paid by UPI'}
            </div>
          </div>
          {!tracking && <motion.span
            key={statusLabel(live, stale)}
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={`px-3 py-1 rounded-full text-[11px] font-black whitespace-nowrap ${pillTone(live, stale)}`}
          >
            {statusLabel(live, stale)}
          </motion.span>}
        </div>

        {tracking && <OrderTracker stage={stage} />}

        <div className="space-y-1.5">
          {order.items.map((i) => (
            <div key={i.name} className="flex justify-between gap-3 text-sm">
              <span className="font-semibold break-words">
                <span className="text-glow-532 font-black">{i.quantity}×</span> {i.name}
                {i.note && <span translate="no" className="block text-xs font-semibold text-glow-532">{i.note}</span>}
              </span>
              {current && <span className="font-bold">{rupees(i.price * i.quantity)}</span>}
            </div>
          ))}
        </div>
        {current && <div className="flex justify-between text-base font-black border-t-2 border-dashed border-paper-926 pt-2.5">
          <span>Total</span>
          <span>{rupees(order.total)}</span>
        </div>}
        {/* a bill exists once the counter has placed the order */}
        {live?.status === 'accepted' && live.orderNumber && live.orderStatus !== 'cancelled' && (
          <DownloadBillButton order={order} live={live} />
        )}
      </article>
    </div>
  );
};

/** This mobile number's orders of the last 24 hours, newest first. */
export const MyOrders: React.FC<{ orders: PastOrder[]; onBack: () => void; onPlay?: () => void }> = ({ orders, onBack, onPlay }) => {
  const [shown, setShown] = useState(PAGE);
  return (
    <>
      <header className="relative bg-gradient-to-br from-night-247 via-night-291 to-night-227 text-white px-5 pt-8 pb-10 rounded-b-[2.25rem] overflow-hidden">
        <GlowBlobs />
        {orders.length > 0 && <Stage3D view="cup" className="absolute right-1 inset-y-0 w-36" />}
        <div className="relative flex items-center gap-4">
          <motion.button
            whileTap={{ scale: 0.85 }}
            aria-label="Back to menu"
            onClick={onBack}
            className="w-10 h-10 rounded-full bg-white/10 ring-1 ring-white/15 flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5 text-glow-883" />
          </motion.button>
          <div>
            <h1 className="text-3xl font-semibold text-glow-883" style={DISPLAY_FONT}>
              My orders
            </h1>
            <p className="text-xs text-night-782">
              {orders.length > 0 ? `${orders.length} order${orders.length === 1 ? '' : 's'} · ` : ''}last 24 hours · updates live
            </p>
          </div>
        </div>
      </header>
      <main className="flex-1 p-4 space-y-3">
        {onPlay && (
          <>
            <NotifyButton />
            <GamesCard onPlay={onPlay} />
          </>
        )}
        {orders.length === 0 ? (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-center py-16 space-y-4">
            <Stage3D view="cup" className="relative w-64 h-48 mx-auto" fallback={<span className="c3d-float text-7xl">☕</span>} />
            <p className="text-sm font-bold text-night-511">No orders in the last 24 hours.</p>
            <div className="max-w-[14rem] mx-auto">
              <ActionButton tone="dark" onClick={onBack}>
                Browse the menu
              </ActionButton>
            </div>
          </motion.div>
        ) : (
          <>
            {orders.slice(0, shown).map((o, i) => (
              <OrderCard key={o.id} order={o} index={i} />
            ))}
            {orders.length > shown && (
              <ActionButton tone="dark" onClick={() => setShown((n) => n + PAGE)}>
                Show older orders ({orders.length - shown})
              </ActionButton>
            )}
          </>
        )}
      </main>
    </>
  );
};
