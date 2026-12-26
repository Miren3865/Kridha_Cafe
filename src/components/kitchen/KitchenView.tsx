import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, Check, ChefHat, Clock, LogOut, MousePointerClick, StickyNote, VolumeX,
} from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { useStaffHome } from '../../hooks/useStaffPath';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { WaitBadge } from '../common/WaitBadge';
import { getOrderItemImage, lightImage } from '../../utils/menuImages';
import { Order, OrderItem } from '../../types';
import { useLang } from '../../i18n';
import { getCalendarDate } from '../../utils/dateUtils';
import { BoardStage, STAGES, Stage, boardStage } from '../../utils/boardStages';
import { playOrderAlert, prepareOrderAlert } from '../../utils/orderAlert';
import { itemStage } from '../../utils/kitchenStages';

/** One order's items that are in one stage: shown as one card in that stage's column. */
type Card = { order: Order; lines: { item: OrderItem; index: number }[] };

/** Same item waiting in more than one order (received or preparing). */
type Shared = { name: string; image: string; qty: number; tokens: string[] };

export const token = (o: Order) => String(o.tokenNumber ?? o.orderNumber);
export const billNo = (o: Order) => o.billNumber ?? (Number(o.orderNumber) || 0);
const shift = (s: BoardStage, by: 1 | -1): BoardStage | undefined => STAGES[STAGES.findIndex((x) => x.id === s) + by]?.id;

/** The board: every item moves through the stages, one step at a time. Also shown in admin. */
export const KitchenBoard: React.FC<{ inAdmin?: boolean }> = ({ inAdmin }) => {
  const { orders, recentOrders, menuItems, setItemsStage } = useCafe();
  const lang = useLang();

  const { columns, shared } = useMemo(() => {
    const today = getCalendarDate();
    const all = new Map<string, Order>();
    for (const o of recentOrders) all.set(o.id, o);
    for (const o of orders) all.set(o.id, o); // the live list wins

    const columns: Record<BoardStage, Card[]> = { new: [], preparing: [], ready: [], completed: [] };
    const sharedMap = new Map<string, Shared>();

    for (const order of all.values()) {
      if (order.status === 'cancelled') continue;
      if (order.status === 'completed' && (order.tokenDate ?? order.date) !== today) continue;
      const byStage = new Map<BoardStage, Card>();
      order.items.forEach((item, index) => {
        const stage = boardStage(item, order);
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
    for (const { id: s } of STAGES) {
      columns[s].sort((a, b) => (s === 'completed' ? billNo(b.order) - billNo(a.order) : billNo(a.order) - billNo(b.order)));
    }
    columns.completed = columns.completed.slice(0, 30);

    const shared = [...sharedMap.values()].filter((s) => s.tokens.length > 1).sort((a, b) => b.qty - a.qty);
    return { columns, shared };
  }, [orders, recentOrders, menuItems]);

  // One click moves an item on; a double click moves it back. The single click waits a moment
  // so a double click is not taken as two moves forward.
  const clickTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const onItemClick = (e: React.MouseEvent, order: Order, index: number, stage: BoardStage) => {
    const key = `${order.id}:${index}`;
    const pending = clickTimers.current.get(key);
    if (pending) clearTimeout(pending);
    clickTimers.current.delete(key);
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

  // Columns with orders get the room; an empty column stays narrow, the done column a bit narrower.
  const template = STAGES.map((s) => {
    const n = columns[s.id].length;
    if (!n) return 'minmax(0,0.78fr)';
    return s.id === 'completed' ? 'minmax(0,0.85fr)' : 'minmax(0,1fr)';
  }).join(' ');

  return (
    <div
      className={`flex-1 flex flex-col min-h-0 ${
        inAdmin ? 'kds m-3 sm:m-5 rounded-[1.75rem] overflow-hidden shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)] ring-1 ring-black/10' : ''
      }`}
    >
      {inAdmin && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 pt-5">
          <span className="kridha-gold flex h-11 w-11 items-center justify-center rounded-2xl">
            <ChefHat className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-semibold leading-none text-[#14231c]">Kitchen display</h2>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <LiveDot /> Live · same screen as the kitchen
            </p>
          </div>
          <span className="ml-auto flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 ring-1 ring-stone-300">
            <MousePointerClick className="h-4 w-4 text-amber-600" /> Click an item: next stage · Double click: back
          </span>
        </div>
      )}

      {shared.length > 0 && (
        // room around the chips so their edges are never cut; no scrollbar, the mouse wheel scrolls sideways
        <div
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY;
          }}
          className="flex shrink-0 gap-3 overflow-x-auto px-4 pt-4 pb-1 sm:px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,black_calc(100%-48px),transparent)]"
        >
          {shared.map((s) => (
            <div
              key={s.name}
              className="flex shrink-0 items-center gap-3 rounded-2xl bg-white py-2 pl-2 pr-2.5 shadow-sm ring-1 ring-[#e3d3ac]"
            >
              <img src={lightImage(s.image)} alt="" className="h-11 w-11 rounded-xl object-cover ring-1 ring-white/10" draggable={false} />
              <div className="leading-tight">
                <p className="whitespace-nowrap text-sm font-bold text-[#14231c]">{s.name}</p>
                <p className="mt-0.5 whitespace-nowrap text-[11px] font-semibold text-stone-500">Token {s.tokens.join(', ')}</p>
              </div>
              <span className="kridha-gold ml-1 rounded-xl px-2.5 py-1.5 text-lg font-black leading-none">×{s.qty}</span>
            </div>
          ))}
          <span className="w-8 shrink-0" aria-hidden />
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-x-auto overflow-y-hidden p-4 sm:p-5">
        <div
          className="grid h-full min-w-[980px] grid-rows-[minmax(0,1fr)] gap-3 transition-[grid-template-columns] duration-500"
          style={{ gridTemplateColumns: template }}
        >
          {STAGES.map((stage) => {
            const cards = columns[stage.id];
            const count = cards.length; // orders in this stage
            return (
              <section key={stage.id} className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-3xl text-[#14231c] shadow-[0_14px_28px_-14px_rgba(60,45,15,0.45)]"
                style={{ background: stage.tint }}>
                <div className="@container flex min-h-[76px] shrink-0 items-center gap-3 px-4 py-2.5" style={{ background: stage.color }}>
                  <span
                    className="hidden @[210px]:flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#14231c]"
                    style={{ color: stage.color }}
                  >
                    {stage.icon}
                  </span>
                  <h2
                    key={lang}
                    translate={lang === 'gu' && stage.titleGu ? 'no' : undefined}
                    className="flex min-w-0 items-center text-[21px] font-extrabold leading-7 text-[#14231c]"
                  >
                    {(lang === 'gu' && stage.titleGu) || stage.title}
                  </h2>
                  <span
                    className="ml-auto min-w-11 shrink-0 rounded-full bg-[#14231c] px-3 py-1 text-center text-2xl font-black leading-8 text-white"
                    title="Orders"
                  >
                    {count}
                  </span>
                </div>

                <div className="kds-scroll flex-1 min-h-0 space-y-3 overflow-y-auto px-3 py-3">
                  {cards.length === 0 && (
                    <div className="flex flex-col items-center gap-2 pt-10 text-center text-[#14231c]/60">
                      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/60">{stage.icon}</span>
                      <span className="text-base font-bold">No orders</span>
                    </div>
                  )}
                  {cards.map((card) =>
                    stage.id === 'completed' ? (
                      <DoneCard key={card.order.id} card={card} />
                    ) : (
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
                    )
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const LiveDot: React.FC = () => (
  <span className="relative flex h-2 w-2">
    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
  </span>
);

const TokenChip: React.FC<{ order: Order }> = ({ order }) => (
  <span className="flex shrink-0 items-center gap-2 rounded-xl bg-[#14231c] px-3 py-2 leading-none">
    <span className="text-[13px] font-bold uppercase text-[#f8efd9]">Token</span>
    <span className="text-[34px] font-black leading-8 text-[#ffd34d]">{token(order)}</span>
  </span>
);

const OrderCard: React.FC<{
  card: Card;
  stage: Stage;
  menuItems: ReturnType<typeof useCafe>['menuItems'];
  onItemClick: (e: React.MouseEvent, order: Order, index: number, stage: BoardStage) => void;
  onAll: () => void;
}> = ({ card, stage, menuItems, onItemClick, onAll }) => {
  const { order, lines } = card;
  const stamp =
    stage.id === 'preparing' ? order.preparingAt
    : stage.id === 'ready' ? order.readyAt
    : order.createdAt;
  const partOf = lines.length < order.items.length;

  return (
    <article
      className="kds-card @container relative overflow-hidden rounded-2xl bg-white p-3 text-stone-900 shadow-[0_10px_20px_-12px_rgba(0,0,0,0.5)]"
      style={{ boxShadow: `inset 6px 0 0 ${stage.color}` }}
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pl-1">
        <TokenChip order={order} />
        <div className="order-last min-w-0 basis-full @[290px]:order-none @[290px]:basis-0 @[290px]:flex-1">
          <p className="truncate text-lg font-extrabold leading-tight text-stone-900">{order.tableNumber}</p>
          <p className="truncate text-sm font-medium text-stone-600">
            <span>{order.customerName || order.waiterName}</span>
            {stamp && <span translate="no"> · {stamp}</span>}
          </p>
        </div>
        {/* the whole wait since the order came; for a ready one, how long it stands on the counter */}
        <span className="ml-auto"><WaitBadge order={order} since={stage.id === 'ready' ? order.readyAt : undefined} className="text-[15px]" /></span>
      </div>
      {partOf && (
        <p className="mt-2 ml-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: `${stage.color}26`, color: '#7a4a12' }}>
          {lines.length} of {order.items.length} items
        </p>
      )}

      <ul className="mt-2.5 space-y-1">
        {lines.map(({ item, index }) => (
          <li key={index}>
            <button
              type="button"
              onClick={(e) => onItemClick(e, order, index, stage.id)}
              onDoubleClick={(e) => onItemClick(e, order, index, stage.id)}
              title="Click: next stage · Double click: back"
              className="flex w-full select-none items-center gap-2.5 rounded-xl bg-[#f8f4ea] p-1.5 pr-2 text-left ring-1 ring-stone-300/70 transition hover:-translate-y-px hover:ring-amber-400 hover:shadow-md active:scale-[0.98]"
            >
              <img src={lightImage(getOrderItemImage(item, menuItems))} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover shadow-sm ring-1 ring-black/10" draggable={false} />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-base font-bold leading-snug text-stone-900">{item.name}</span>
                {item.notes && <span className="block truncate text-[13px] font-bold text-orange-700">{item.notes}</span>}
              </span>
              <span className="shrink-0 rounded-lg bg-[#14231c] px-2.5 py-1.5 text-lg font-black leading-none text-[#ffd34d]">×{item.quantity}</span>
            </button>
          </li>
        ))}
      </ul>

      {order.notes && (
        <p className="mt-2 flex gap-1.5 rounded-lg bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-800 ring-1 ring-orange-200">
          <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {order.notes}
        </p>
      )}

      {stage.next && (
        <button
          type="button"
          onClick={onAll}
          className="kridha-gold btn-interactive mt-2.5 flex min-h-12 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-base font-extrabold"
        >
          <span className="truncate">{stage.next}</span>
          {lines.length > 1 && <span className="rounded-md bg-stone-900/10 px-1.5 text-xs font-bold">{lines.length}</span>}
          <ArrowRight className="h-4 w-4 shrink-0" />
        </button>
      )}
    </article>
  );
};

/** A finished order: short, so the column shows many. */
const DoneCard: React.FC<{ card: Card }> = ({ card }) => {
  const { order, lines } = card;
  const qty = lines.reduce((n, l) => n + l.item.quantity, 0);
  return (
    <article className="@container flex items-center gap-2.5 rounded-2xl bg-white p-2.5 shadow-[0_8px_18px_-12px_rgba(0,0,0,0.6)]">
      <TokenChip order={order} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-extrabold text-stone-900">{order.tableNumber}</p>
        <p className="truncate text-sm font-medium text-stone-600">
          {qty} {qty === 1 ? 'item' : 'items'}
          {order.completedAt ? ` · ${order.completedAt}` : ''}
        </p>
      </div>
      <span className="hidden @[250px]:flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
        <Check className="h-4 w-4" strokeWidth={3} />
      </span>
    </article>
  );
};

/** Orders found this soon after opening the screen were there before: no sound for them. */
const OPENING_MS = 5000;

/** Rings and says "New order received" for every new order, from a table QR or the counter. False while the browser blocks sound. */
const useOrderAlert = (orders: Order[]) => {
  const [ready, setReady] = useState(true);
  useEffect(() => prepareOrderAlert(setReady), []);

  const seen = useRef(new Set<string>());
  const openedAt = useRef(Date.now());
  useEffect(() => {
    const opening = Date.now() - openedAt.current < OPENING_MS;
    for (const order of orders) {
      if (seen.current.has(order.id)) continue;
      seen.current.add(order.id);
      if (!opening && order.status === 'new') playOrderAlert();
    }
  }, [orders]);
  return ready;
};

/**
 * The kitchen user's screen, made for a TV too: one screen tall, and on a big screen
 * everything is drawn larger so it reads from across the room.
 */
export const KitchenView: React.FC = () => {
  const { currentUser, logout, orders, showConfirm } = useCafe();
  useStaffHome('/kitchen');
  const soundReady = useOrderAlert(orders);

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);

  // 1 up to a 1920px-wide screen, then larger (a 4K TV shows it twice as big)
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(2, Math.max(1, window.innerWidth / 1920)));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // orders, like the column counts: one with something still to cook, one with something ready
  let inKitchen = 0;
  let ready = 0;
  for (const o of orders) {
    if (o.status === 'completed' || o.status === 'cancelled') continue;
    const stages = o.items.map((i) => itemStage(i, o));
    if (stages.some((st) => st === 'new' || st === 'preparing')) inKitchen += 1;
    if (stages.includes('ready')) ready += 1;
  }

  return (
    // exactly one screen tall: the stage headers stay, only the cards scroll
    <div className="kds flex-none h-dvh overflow-hidden">
      <div
        className="flex flex-col origin-top-left"
        style={{ width: `${100 / scale}%`, height: `${100 / scale}%`, transform: `scale(${scale})` }}
      >
        <header className="flex shrink-0 items-center gap-4 border-b border-[#dcc998] px-5 py-3.5 text-[#14231c]">
          <img src="/logo-round.png" alt="Kridha" className="h-11 w-11 rounded-full ring-2 ring-[#d4a441]" />
          <div className="min-w-0">
            <h1 className="kridha-wordmark on-light text-2xl leading-none">Kridha</h1>
            <p className="mt-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.25em] text-[#7a4b0f]">
              <ChefHat className="h-3.5 w-3.5" /> Kitchen
            </p>
          </div>

          <div className="ml-2 hidden md:flex items-center gap-2">
            <span className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-300">
              <LiveDot /> Live
            </span>
            <span className="rounded-full bg-[#fde2cb] px-3 py-1.5 text-xs font-bold text-[#8a3a08] ring-1 ring-[#fb923c]">
              {inKitchen} in kitchen
            </span>
            <span className="rounded-full bg-[#fcf0bd] px-3 py-1.5 text-xs font-bold text-[#6b4e00] ring-1 ring-[#e3b50c]">
              {ready} ready
            </span>
          </div>

          <span className="hidden xl:flex items-center gap-1.5 text-xs font-medium text-stone-600">
            <MousePointerClick className="h-4 w-4 text-amber-700" />
            Click an item: next stage · Double click: back
          </span>

          <div className="ml-auto flex items-center gap-3">
            <span className="flex items-center gap-2 text-2xl font-black tabular-nums tracking-tight text-[#14231c]">
              <Clock className="h-5 w-5 text-amber-700" />
              {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            {!soundReady && (
              // any click on the page turns it on; the button tells the kitchen to
              <button type="button" className="flex animate-pulse items-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-600 px-3 py-2 text-sm font-bold text-white">
                <VolumeX className="h-4 w-4" /> <span>Turn sound on</span>
              </button>
            )}
            <LanguageSwitch className="bg-[#14251f]! hover:bg-[#24443a]!" />
            <span className="hidden lg:block h-8 w-px bg-[#dcc998]" />
            <span className="hidden lg:block text-sm font-semibold text-stone-700">{currentUser?.name}</span>
            <button
              type="button"
              // one wrong touch must not close the kitchen's screen
              onClick={() => showConfirm('Logout', 'Are you sure you want to log out?', () => logout(), { isDestructive: true, confirmText: 'Logout' })}
              className="flex items-center gap-1.5 min-h-10 rounded-xl bg-white px-3 py-2 text-sm font-semibold ring-1 ring-[#dcc998] hover:bg-[#fbf3df]"
            >
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>
        <KitchenBoard />
      </div>
    </div>
  );
};
