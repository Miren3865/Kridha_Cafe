import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, CheckCircle2, ChefHat, Clock, Flame, Inbox, LogOut, MousePointerClick, StickyNote, Utensils, BellRing,
} from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { Order, OrderItem } from '../../types';
import { getCalendarDate } from '../../utils/dateUtils';
import { getOrderItemImage } from '../../utils/menuImages';
import { KITCHEN_STAGES, KitchenStage, itemStage } from '../../utils/kitchenStages';

type Stage = {
  id: KitchenStage;
  title: string;
  icon: React.ReactNode;
  /** Colour of the column's top line and count. */
  tone: string;
  /** The card button that moves all its items on. */
  next?: string;
};

const STAGES: Stage[] = [
  { id: 'new', title: 'Order received', icon: <Inbox className="h-4 w-4" />, tone: 'bg-sky-500', next: 'Start preparing' },
  { id: 'preparing', title: 'Preparing', icon: <Flame className="h-4 w-4" />, tone: 'bg-orange-500', next: 'Ready to serve' },
  { id: 'ready', title: 'Ready to serve', icon: <BellRing className="h-4 w-4" />, tone: 'bg-amber-500', next: 'Served' },
  { id: 'served', title: 'Served', icon: <Utensils className="h-4 w-4" />, tone: 'bg-emerald-500', next: 'Complete' },
  { id: 'completed', title: 'Complete', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'bg-stone-400' },
];

/** One order's items that are in one stage: shown as one card in that stage's column. */
type Card = { order: Order; lines: { item: OrderItem; index: number }[] };

/** Same item waiting in more than one order (received or preparing). */
type Shared = { name: string; image: string; qty: number; tokens: string[] };

const token = (o: Order) => String(o.tokenNumber ?? o.orderNumber);
const billNo = (o: Order) => o.billNumber ?? (Number(o.orderNumber) || 0);
const shift = (s: KitchenStage, by: 1 | -1) => KITCHEN_STAGES[KITCHEN_STAGES.indexOf(s) + by] as KitchenStage | undefined;

/** The board: every item moves through the stages, one step at a time. Also shown in admin. */
export const KitchenBoard: React.FC<{ inAdmin?: boolean }> = ({ inAdmin }) => {
  const { orders, recentOrders, menuItems, setItemsStage } = useCafe();

  const { columns, shared } = useMemo(() => {
    const today = getCalendarDate();
    const all = new Map<string, Order>();
    for (const o of recentOrders) all.set(o.id, o);
    for (const o of orders) all.set(o.id, o); // the live list wins

    const columns: Record<KitchenStage, Card[]> = { new: [], preparing: [], ready: [], served: [], completed: [] };
    const sharedMap = new Map<string, Shared>();

    for (const order of all.values()) {
      if (order.status === 'cancelled') continue;
      if (order.status === 'completed' && (order.tokenDate ?? order.date) !== today) continue;
      const byStage = new Map<KitchenStage, Card>();
      order.items.forEach((item, index) => {
        const stage = itemStage(item, order);
        if (!byStage.has(stage)) byStage.set(stage, { order, lines: [] });
        byStage.get(stage)!.lines.push({ item, index });

        if (stage === 'new' || stage === 'preparing') {
          const key = item.name.trim().toLowerCase();
          const s = sharedMap.get(key) ?? { name: item.name, image: getOrderItemImage(item, menuItems), qty: 0, tokens: [] };
          s.qty += item.quantity;
          if (!s.tokens.includes(token(order))) s.tokens.push(token(order));
          sharedMap.set(key, s);
        }
      });
      for (const [stage, card] of byStage) columns[stage].push(card);
    }

    // Oldest first, so the order waiting longest is on top. Complete: newest first.
    for (const s of KITCHEN_STAGES) {
      columns[s].sort((a, b) => (s === 'completed' ? billNo(b.order) - billNo(a.order) : billNo(a.order) - billNo(b.order)));
    }
    columns.completed = columns.completed.slice(0, 30);

    const shared = [...sharedMap.values()].filter((s) => s.tokens.length > 1).sort((a, b) => b.qty - a.qty);
    return { columns, shared };
  }, [orders, recentOrders, menuItems]);

  // One click moves an item on; a double click moves it back. The single click waits a moment
  // so a double click is not taken as two moves forward.
  const clickTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const cancelClick = (key: string) => {
    const pending = clickTimers.current.get(key);
    if (pending) clearTimeout(pending);
    clickTimers.current.delete(key);
  };
  const onItemClick = (e: React.MouseEvent, order: Order, index: number, stage: KitchenStage) => {
    const key = `${order.id}:${index}`;
    cancelClick(key);
    if (e.detail >= 2) {
      // second click of a double click: the double click itself moves it back
      if (e.type === 'dblclick') {
        const back = shift(stage, -1);
        if (back) setItemsStage(order.id, [index], back);
      }
      return;
    }
    clickTimers.current.set(
      key,
      setTimeout(() => {
        clickTimers.current.delete(key);
        const next = shift(stage, 1);
        if (next) setItemsStage(order.id, [index], next);
      }, 300)
    );
  };
  useEffect(() => () => clickTimers.current.forEach(clearTimeout), []);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {inAdmin && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 pt-4 sm:px-6 sm:pt-6">
          <div className="flex items-center gap-3">
            <span className="kridha-gold flex h-11 w-11 items-center justify-center rounded-2xl">
              <ChefHat className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-semibold leading-none text-stone-900">Kitchen display</h2>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Live · same screen as the kitchen
              </p>
            </div>
          </div>
          <span className="ml-auto flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-stone-500 ring-1 ring-stone-200">
            <MousePointerClick className="h-4 w-4 text-amber-600" /> Click an item: next stage · Double click: back
          </span>
        </div>
      )}

      {shared.length > 0 && (
        <div className={inAdmin ? 'mx-4 mt-4 rounded-2xl bg-white/70 ring-1 ring-stone-200 sm:mx-6' : 'border-b border-stone-200 bg-white/60'}>
          {/* room around the chips so their edges and shadows are never cut; no scrollbar, the mouse wheel scrolls sideways */}
          <div
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY;
            }}
            className="flex gap-3 overflow-x-auto px-3 py-3 sm:px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,black_calc(100%-40px),transparent)]"
          >
            {shared.map((s) => (
              <div key={s.name} className="flex shrink-0 items-center gap-3 rounded-2xl bg-white py-2 pl-2 pr-2.5 shadow-[0_2px_10px_-4px_rgba(20,35,28,0.25)] ring-1 ring-amber-200/80">
                <img src={s.image} alt="" className="h-11 w-11 rounded-xl object-cover" draggable={false} />
                <div className="leading-tight">
                  <p className="whitespace-nowrap text-sm font-bold text-stone-900">{s.name}</p>
                  <p className="mt-0.5 whitespace-nowrap text-[11px] font-semibold text-stone-500">Token {s.tokens.join(', ')}</p>
                </div>
                <span className="ml-1 rounded-xl bg-stone-900 px-2.5 py-1.5 text-lg font-black leading-none text-amber-300">×{s.qty}</span>
              </div>
            ))}
            <span className="w-6 shrink-0" aria-hidden />
          </div>
        </div>
      )}

      <div className={`flex-1 min-h-0 overflow-x-auto overflow-y-hidden p-3 ${inAdmin ? 'sm:px-6 sm:pb-6 sm:pt-4' : 'sm:p-5'}`}>
        <div className="grid h-full min-w-[1200px] grid-cols-5 grid-rows-[minmax(0,1fr)] gap-3 sm:gap-4">
          {STAGES.map((stage) => {
            const cards = columns[stage.id];
            const count = cards.reduce((n, c) => n + c.lines.length, 0);
            return (
              <section key={stage.id} className="flex min-h-0 flex-col rounded-2xl bg-[#ebe2cf]/70 ring-1 ring-stone-200">
                <div className={`h-1.5 rounded-t-2xl ${stage.tone}`} />
                <div className="flex items-center gap-2 px-4 py-3">
                  <span className="text-stone-600">{stage.icon}</span>
                  <h2 className="text-base font-bold text-stone-900">{stage.title}</h2>
                  <span className={`ml-auto min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-bold text-white ${stage.tone}`} title="Items">
                    {count}
                  </span>
                </div>
                <div className="flex-1 min-h-0 space-y-3 overflow-y-auto px-3 pb-3">
                  {cards.length === 0 && <p className="py-10 text-center text-sm text-stone-400">No orders</p>}
                  {cards.map((card) => (
                    <OrderCard
                      key={card.order.id}
                      card={card}
                      stage={stage}
                      menuItems={menuItems}
                      onItemClick={onItemClick}
                      onAll={() => {
                        const next = shift(stage.id, 1);
                        if (next) setItemsStage(card.order.id, card.lines.map((l) => l.index), next);
                      }}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const OrderCard: React.FC<{
  card: Card;
  stage: Stage;
  menuItems: ReturnType<typeof useCafe>['menuItems'];
  onItemClick: (e: React.MouseEvent, order: Order, index: number, stage: KitchenStage) => void;
  onAll: () => void;
}> = ({ card, stage, menuItems, onItemClick, onAll }) => {
  const { order, lines } = card;
  const closed = order.status === 'completed';
  const stamp =
    stage.id === 'preparing' ? order.preparingAt
    : stage.id === 'ready' ? order.readyAt
    : stage.id === 'served' ? order.servedAt
    : stage.id === 'completed' ? order.completedAt
    : order.createdAt;
  const partOf = lines.length < order.items.length;

  return (
    <article className={`rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-200 ${closed ? 'opacity-70' : ''}`}>
      {/* two rows, so it stays readable in a narrow column too */}
      <div className="flex items-center gap-2">
        <span className="flex shrink-0 items-baseline gap-1 rounded-xl bg-stone-900 px-2.5 py-1.5 leading-none text-amber-300">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200/70">Token</span>
          <span className="text-lg font-black">{token(order)}</span>
        </span>
        {stamp && (
          <span className="ml-auto flex shrink-0 items-center gap-1 text-xs font-semibold text-stone-500">
            <Clock className="h-3.5 w-3.5" /> {stamp}
          </span>
        )}
      </div>
      <div className="mt-2 min-w-0">
        <p className="truncate text-sm font-bold text-stone-900">{order.tableNumber}</p>
        <p className="truncate text-xs text-stone-500">
          {order.customerName || order.waiterName}
          {partOf && <span className="ml-1 font-semibold text-amber-700">· {lines.length} of {order.items.length} items</span>}
        </p>
      </div>

      <ul className="mt-2.5 space-y-1.5 border-t border-dashed border-stone-200 pt-2.5">
        {lines.map(({ item, index }) => (
          <li key={index}>
            <button
              type="button"
              disabled={closed}
              onClick={(e) => onItemClick(e, order, index, stage.id)}
              onDoubleClick={(e) => onItemClick(e, order, index, stage.id)}
              title={closed ? undefined : 'Click: next stage · Double click: back'}
              className="flex w-full select-none items-center gap-2.5 rounded-xl p-1.5 text-left ring-1 ring-transparent transition hover:bg-amber-50 hover:ring-amber-200 active:scale-[0.98] disabled:cursor-default disabled:hover:bg-transparent disabled:hover:ring-transparent"
            >
              <img src={getOrderItemImage(item, menuItems)} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" draggable={false} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-snug text-stone-800">{item.name}</span>
                {item.notes && <span className="block text-xs font-semibold text-orange-700">{item.notes}</span>}
              </span>
              <span className="shrink-0 rounded-lg bg-amber-100 px-2 py-0.5 text-sm font-black text-amber-900">×{item.quantity}</span>
            </button>
          </li>
        ))}
      </ul>

      {order.notes && (
        <p className="mt-2 flex gap-1.5 rounded-lg bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-800">
          <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {order.notes}
        </p>
      )}

      {stage.next && !closed && (
        <button
          type="button"
          onClick={onAll}
          className="kridha-gold mt-2.5 flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-bold"
        >
          {stage.next}
          {lines.length > 1 && <span className="rounded-md bg-stone-900/10 px-1.5 text-xs font-bold">{lines.length}</span>}
          <ArrowRight className="h-4 w-4" />
        </button>
      )}
    </article>
  );
};

/** The kitchen user's screen. */
export const KitchenView: React.FC = () => {
  const { currentUser, logout } = useCafe();

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  return (
    // exactly one screen tall: the stage headers stay, only the cards scroll
    <div className="kridha-page flex-none flex flex-col h-dvh min-h-0 overflow-hidden">
      <header className="kridha-night flex items-center gap-3 px-4 py-3 sm:px-6 text-white shadow-lg">
        <img src="/logo-round.png" alt="Kridha" className="h-10 w-10 rounded-full ring-2 ring-amber-400/50" />
        <div className="min-w-0">
          <h1 className="kridha-wordmark text-xl sm:text-2xl leading-none">Kridha</h1>
          <p className="mt-1 flex items-center gap-1 text-[11px] font-bold tracking-[0.2em] text-amber-300/90 uppercase">
            <ChefHat className="h-3.5 w-3.5" /> Kitchen
          </p>
        </div>
        <span className="ml-4 hidden lg:flex items-center gap-1.5 text-xs text-white/60">
          <MousePointerClick className="h-4 w-4 text-amber-300/80" />
          Click an item: next stage · Double click: back
        </span>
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
      <KitchenBoard />
    </div>
  );
};
