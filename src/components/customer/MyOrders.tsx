import React, { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { ArrowLeft } from 'lucide-react';
import { db } from '../../firebase';
import { CUSTOMER_ORDERS, CustomerOrder } from '../../services/customerOrders';
import { PastOrder } from '../../services/customerSession';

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

const OrderCard: React.FC<{ order: PastOrder }> = ({ order }) => {
  const [live, setLive] = useState<CustomerOrder>();

  useEffect(
    () =>
      onSnapshot(doc(db, CUSTOMER_ORDERS, order.id), (snap) => {
        if (snap.exists()) setLive({ ...(snap.data() as CustomerOrder), id: snap.id });
      }),
    [order.id]
  );

  return (
    <article className="bg-white rounded-3xl p-4 shadow-sm space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-black">
          {order.tableName}
          {live?.tokenNumber != null && ` • Token ${live.tokenNumber}`}
        </div>
        <span className="px-3 py-1 rounded-full bg-[#efe6d0] text-[11px] font-black">{statusLabel(live)}</span>
      </div>
      <div className="text-[11px] text-[#8a968f]">
        {new Date(order.placedAt).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
      </div>
      {order.items.map((i) => (
        <div key={i.name} className="flex justify-between gap-3 text-xs">
          <span className="font-bold break-words">
            {i.quantity} × {i.name}
          </span>
          <span>₹{i.price * i.quantity}</span>
        </div>
      ))}
      <div className="flex justify-between text-sm font-black border-t border-dashed border-[#d8ccab] pt-2">
        <span>Total</span>
        <span>₹{order.total}</span>
      </div>
    </article>
  );
};

/** Orders placed from this phone, with this mobile number, in the last 24 hours. */
export const MyOrders: React.FC<{ orders: PastOrder[]; onBack: () => void }> = ({ orders, onBack }) => (
  <>
    <header className="bg-[#14251f] text-[#fbf6ea] px-5 py-6 rounded-b-[2rem] flex items-center gap-3">
      <button aria-label="Back to menu" onClick={onBack}>
        <ArrowLeft className="w-6 h-6 text-[#f4d58d]" />
      </button>
      <div>
        <h1 className="text-xl font-black text-[#f4d58d]">My Orders</h1>
        <p className="text-xs text-[#a9beb2]">Last 24 hours</p>
      </div>
    </header>
    <main className="flex-1 p-4 space-y-3">
      {orders.length === 0 ? (
        <p className="text-center text-sm text-[#8a968f] py-12">No orders yet.</p>
      ) : (
        orders.map((o) => <OrderCard key={o.id} order={o} />)
      )}
    </main>
  </>
);
