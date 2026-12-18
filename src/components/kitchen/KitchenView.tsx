import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ChefHat, Clock, Flame, Inbox, LogOut, StickyNote, Utensils, BellRing } from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { Order, OrderStatus } from '../../types';
import { getCalendarDate } from '../../utils/dateUtils';

type Stage = {
  status: OrderStatus;
  title: string;
  icon: React.ReactNode;
  /** Colour of the column's top line and count. */
  tone: string;
  /** The button that moves an order on to the next stage. */
  next?: string;
};

const STAGES: Stage[] = [
  { status: 'new', title: 'Order received', icon: <Inbox className="h-4 w-4" />, tone: 'bg-sky-500', next: 'Start preparing' },
  { status: 'preparing', title: 'Preparing', icon: <Flame className="h-4 w-4" />, tone: 'bg-orange-500', next: 'Ready to serve' },
  { status: 'ready', title: 'Ready to serve', icon: <BellRing className="h-4 w-4" />, tone: 'bg-amber-500', next: 'Served' },
  { status: 'served', title: 'Served', icon: <Utensils className="h-4 w-4" />, tone: 'bg-emerald-500', next: 'Complete' },
  { status: 'completed', title: 'Complete', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'bg-stone-400' },
];

/** The kitchen screen: every order moves through the stages, one step at a time. */
export const KitchenView: React.FC = () => {
  const { currentUser, logout, orders, recentOrders, startPreparingOrder, markOrderReady, markOrderServed, serveOrder } = useCafe();

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const byStage = useMemo(() => {
    const today = getCalendarDate();
    const all = new Map<string, Order>();
    for (const o of recentOrders) all.set(o.id, o);
    for (const o of orders) all.set(o.id, o); // the live list wins
    const list = [...all.values()];
    const groups: Record<string, Order[]> = {};
    for (const s of STAGES) groups[s.status] = [];
    for (const o of list) {
      if (!groups[o.status]) continue;
      if (o.status === 'completed' && (o.tokenDate ?? o.date) !== today) continue;
      groups[o.status].push(o);
    }
    // Oldest first, so the order waiting longest is on top. Complete: newest first.
    const num = (o: Order) => o.billNumber ?? (Number(o.orderNumber) || 0);
    for (const s of STAGES) {
      groups[s.status].sort((a, b) => (s.status === 'completed' ? num(b) - num(a) : num(a) - num(b)));
    }
    groups.completed = groups.completed.slice(0, 30);
    return groups;
  }, [orders, recentOrders]);

  const moveOn = (order: Order) => {
    if (order.status === 'new') startPreparingOrder(order.id);
    else if (order.status === 'preparing') markOrderReady(order.id);
    else if (order.status === 'ready') markOrderServed(order.id);
    else if (order.status === 'served') serveOrder(order.id); // completes it; asks Cash / UPI if not paid yet
  };

  return (
    <div className="kridha-page flex-1 flex flex-col min-h-screen">
      <header className="kridha-night flex items-center gap-3 px-4 py-3 sm:px-6 text-white shadow-lg">
        <img src="/logo-round.png" alt="Kridha" className="h-10 w-10 rounded-full ring-2 ring-amber-400/50" />
        <div className="min-w-0">
          <h1 className="kridha-wordmark text-xl sm:text-2xl leading-none">Kridha</h1>
          <p className="mt-1 flex items-center gap-1 text-[11px] font-bold tracking-[0.2em] text-amber-300/90 uppercase">
            <ChefHat className="h-3.5 w-3.5" /> Kitchen
          </p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden sm:flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1.5 text-sm font-semibold ring-1 ring-white/10">
            <Clock className="h-4 w-4 text-amber-300" />
            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span className="hidden md:block text-sm font-semibold text-white/80">{currentUser?.name}</span>
          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-1.5 rounded-xl bg-white/[0.07] px-3 py-2 text-sm font-semibold ring-1 ring-white/10 hover:bg-white/15"
          >
            <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-x-auto p-3 sm:p-5">
        <div className="grid h-full min-w-[1200px] grid-cols-5 gap-3 sm:gap-4">
          {STAGES.map((stage) => {
            const list = byStage[stage.status];
            return (
              <section key={stage.status} className="flex min-h-0 flex-col rounded-2xl bg-[#ebe2cf]/70 ring-1 ring-stone-200">
                <div className={`h-1.5 rounded-t-2xl ${stage.tone}`} />
                <div className="flex items-center gap-2 px-4 py-3">
                  <span className="text-stone-600">{stage.icon}</span>
                  <h2 className="text-base font-bold text-stone-900">{stage.title}</h2>
                  <span className={`ml-auto min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-bold text-white ${stage.tone}`}>
                    {list.length}
                  </span>
                </div>
                <div className="flex-1 min-h-0 space-y-3 overflow-y-auto px-3 pb-3" style={{ maxHeight: 'calc(100vh - 170px)' }}>
                  {list.length === 0 && (
                    <p className="py-10 text-center text-sm text-stone-400">No orders</p>
                  )}
                  {list.map((order) => (
                    <OrderCard key={order.id} order={order} stage={stage} onNext={() => moveOn(order)} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
};

const OrderCard: React.FC<{ order: Order; stage: Stage; onNext: () => void }> = ({ order, stage, onNext }) => {
  const done = order.status === 'completed';
  const stamp =
    order.status === 'preparing' ? order.preparingAt
    : order.status === 'ready' ? order.readyAt
    : order.status === 'served' ? order.servedAt
    : order.status === 'completed' ? order.completedAt
    : order.createdAt;

  return (
    <article className={`rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-stone-200 ${done ? 'opacity-70' : ''}`}>
      <div className="flex items-start gap-2">
        <span className="rounded-xl bg-stone-900 px-2.5 py-1 text-lg font-black leading-none text-amber-300">
          #{order.tokenNumber ?? order.orderNumber}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-stone-900">{order.tableNumber}</p>
          <p className="truncate text-xs text-stone-500">
            {order.customerName || order.waiterName}
          </p>
        </div>
        <span className="ml-auto flex shrink-0 items-center gap-1 text-xs font-semibold text-stone-500">
          <Clock className="h-3.5 w-3.5" /> {stamp}
        </span>
      </div>

      <ul className="mt-3 space-y-1.5 border-t border-dashed border-stone-200 pt-3">
        {order.items.map((item, i) => (
          <li key={i} className="text-sm">
            <div className="flex gap-2">
              <span className="min-w-7 rounded-md bg-amber-100 px-1.5 text-center font-black text-amber-900">{item.quantity}×</span>
              <span className="font-semibold text-stone-800">{item.name}</span>
            </div>
            {item.notes && <p className="ml-9 text-xs font-semibold text-orange-700">{item.notes}</p>}
          </li>
        ))}
      </ul>

      {order.notes && (
        <p className="mt-2.5 flex gap-1.5 rounded-lg bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-800">
          <StickyNote className="h-3.5 w-3.5 shrink-0 mt-0.5" /> {order.notes}
        </p>
      )}

      {stage.next && (
        <button
          type="button"
          onClick={onNext}
          className="kridha-gold mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold"
        >
          {stage.next} <ArrowRight className="h-4 w-4" />
        </button>
      )}
    </article>
  );
};
