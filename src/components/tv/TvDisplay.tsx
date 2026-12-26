import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, LogOut, Maximize } from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { useStaffHome } from '../../hooks/useStaffPath';
import { useLang } from '../../i18n';
import { Order } from '../../types';
import { getCalendarDate, getYesterdayDate } from '../../utils/dateUtils';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { getOrderItemImage, lightImage } from '../../utils/menuImages';
import { BoardStage, STAGES, Stage, boardStage } from '../../utils/boardStages';
import { billNo, token } from '../kitchen/KitchenView';

/** The screen is drawn 1920 wide and then scaled, so it looks the same on every TV. */
const WIDTH = 1920;
/** Heights in that drawing: what is above and below the orders in a column, and the parts of an order. */
const AROUND_CARDS = 140 + 72 + 48 + 92 + 32;
const CARD_HEAD = 110;
const CARD_FOOT = 58;
const CARD_PAD = 16;
const GAP = 16;
/** An item's row, always with its photo: large, or smaller when many orders are waiting. */
const ROW = 80;
const SHORT_ROW = 60;
/** A long order's rows shrink down to this, so the whole order is seen at once. */
const MIN_ROW = 34;
/** An order that is ready or complete: only its token and table, large. */
const TILE = 144;
/** The gold of the tokens and amounts. */
const GOLD = 'linear-gradient(180deg, #ffe596 0%, #f2c14e 55%, #dba12b 100%)';
const PAGE_MS = 5000;
const CONTROLS_MS = 6000;

/** Where the whole order stands: it moves on only once every item has. Items that are further on get a tick. */
const tvStage = (order: Order): BoardStage => {
  if (order.status === 'completed') return 'completed';
  const stages = order.items.map((item) => boardStage(item, order));
  return STAGES.find(({ id }) => stages.includes(id))?.id ?? 'new';
};

type Part = { order: Order; from: number; to: number; last: boolean; height: number; row: number };

/** Puts the orders on pages of the column's height. A long order gets lower rows to fit on one page whole;
 *  only a huge one (more than about 15 different items) goes on over the next. */
const toPages = (orders: Order[], room: number, normalRow: number): Part[][] => {
  const pages: Part[][] = [];
  let left = 0;
  for (const order of orders) {
    const fixed = CARD_HEAD + CARD_PAD + CARD_FOOT;
    const row = Math.max(MIN_ROW, Math.min(normalRow, Math.floor((room - fixed) / order.items.length)));
    const most = Math.max(1, Math.floor((room - fixed) / row));
    for (let from = 0; from < order.items.length; from += most) {
      const to = Math.min(order.items.length, from + most);
      const height = fixed + (to - from) * row;
      if (pages.length === 0 || height > left) {
        pages.push([]);
        left = room;
      }
      pages[pages.length - 1].push({ order, from, to, last: to === order.items.length, height, row });
      left -= height + GAP;
    }
  }
  return pages;
};

/**
 * The customers' TV: every order with its token, table, items and total, and how far it is.
 * An order stays in one column until all its items have moved on; an item that has gets a tick.
 * One that is ready or complete shows only its token and table, large, so it is seen from far away. Only to look at: nothing on it changes
 * an order, and no messages or sounds appear. Language, full screen and logout show when the
 * remote or the mouse is used.
 */
export const TvDisplay: React.FC = () => {
  const { orders, recentOrders, logout } = useCafe();
  useStaffHome('/tv');
  const lang = useLang();

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(t);
  }, []);

  const [size, setSize] = useState({ scale: 1, height: 1080 });
  useEffect(() => {
    const fit = () => {
      const scale = window.innerWidth / WIDTH;
      setSize({ scale, height: window.innerHeight / scale });
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const [controls, setControls] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      setControls(true);
      clearTimeout(timer);
      timer = setTimeout(() => setControls(false), CONTROLS_MS);
    };
    const events = ['mousemove', 'mousedown', 'touchstart', 'keydown'];
    events.forEach((e) => window.addEventListener(e, show));
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, show));
    };
  }, []);

  // keeps the TV from going to sleep, where its browser can do that
  useEffect(() => {
    const stayAwake = () => {
      if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {});
    };
    stayAwake();
    document.addEventListener('visibilitychange', stayAwake);
    return () => document.removeEventListener('visibilitychange', stayAwake);
  }, []);

  const today = getCalendarDate(now);
  const columns = useMemo(() => {
    const all = new Map<string, Order>();
    for (const o of recentOrders) all.set(o.id, o);
    for (const o of orders) all.set(o.id, o); // the live list wins
    const columns: Record<BoardStage, Order[]> = { new: [], preparing: [], ready: [], completed: [] };
    for (const order of all.values()) {
      if (order.status === 'cancelled' || order.items.length === 0) continue;
      const stage = tvStage(order);
      const day = order.tokenDate ?? order.date;
      // an order from before midnight stays until it is done; older ones were forgotten, not cooking
      if (day !== today && (stage === 'completed' || day !== getYesterdayDate())) continue;
      columns[stage].push(order);
    }
    for (const { id } of STAGES) columns[id].sort((a, b) => (id === 'completed' ? billNo(b) - billNo(a) : billNo(a) - billNo(b)));
    return columns;
  }, [orders, recentOrders, today]);

  const room = size.height - AROUND_CARDS;

  const fullScreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  return (
    <div className={`kds fixed inset-0 overflow-hidden ${controls ? '' : 'cursor-none'}`}>
      <div
        className="flex origin-top-left flex-col"
        style={{ width: WIDTH, height: size.height, transform: `scale(${size.scale})` }}
      >
        <header className="kridha-night relative z-10 flex h-[140px] shrink-0 items-center justify-between px-9">
          <div className="flex items-center gap-5">
            <img src="/logo-round.png" alt="" className="h-[100px] w-[100px] rounded-full ring-4 ring-[#e6bd5e]" />
            <p className="kridha-wordmark text-[68px] leading-none">Kridha</p>
          </div>
          <h1 className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[46px] font-extrabold leading-tight text-white ${controls ? 'invisible' : ''}`}>
            Your order status
          </h1>
          <div className="text-right" translate="no">
            <p className="text-[52px] font-black leading-[56px] text-white">
              {now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
            </p>
            <p className="text-[24px] font-semibold leading-8 text-[#f4d58d]">
              {now.toLocaleDateString(`${lang}-IN`, { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          </div>
          <div
            className={`absolute left-1/2 top-2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#0d1a14] p-2 shadow-xl ring-1 ring-white/20 ${controls ? '' : 'invisible'}`}
          >
            <LanguageSwitch className="h-12! px-5! text-lg!" />
            <button type="button" onClick={fullScreen} className="flex h-12 items-center gap-2 rounded-full bg-white/10 px-5 text-lg font-bold text-white hover:bg-white/20">
              <Maximize className="h-5 w-5" /> <span>Full screen</span>
            </button>
            <button type="button" onClick={logout} className="flex h-12 items-center gap-2 rounded-full bg-white/10 px-5 text-lg font-bold text-white hover:bg-white/20">
              <LogOut className="h-5 w-5" /> <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="grid min-h-0 flex-1 grid-cols-4 grid-rows-[minmax(0,1fr)] gap-5 px-6 py-6">
          {STAGES.map((stage) => (
            <Column key={stage.id} stage={stage} orders={columns[stage.id]} room={room} lang={lang} />
          ))}
        </main>

        <footer className="flex h-[72px] shrink-0 items-center justify-center bg-[#14251f] text-[30px] font-extrabold text-[#f4d58d]">
          <span>Please watch for your token number here. Thank you for visiting Kridha!</span>
        </footer>
      </div>
    </div>
  );
};

/** One line always: the letters get smaller until the words fit, whatever font the TV has. */
const Heading: React.FC<{ stage: Stage; lang: string }> = ({ stage, lang }) => {
  const ref = useRef<HTMLHeadingElement>(null);
  const gu = lang === 'gu' && stage.titleGu;
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current;
      if (!el) return;
      let px = 32;
      el.style.fontSize = `${px}px`;
      while (px > 16 && el.scrollWidth > el.clientWidth) el.style.fontSize = `${--px}px`;
    };
    fit();
    document.fonts?.ready.then(fit);
  }, [lang, stage]);
  return (
    <h2
      ref={ref}
      key={lang}
      translate={gu ? 'no' : undefined}
      className="min-w-0 flex-1 overflow-hidden whitespace-nowrap font-extrabold leading-[48px] text-[#14231c]"
    >
      {gu || stage.title}
    </h2>
  );
};

const Column: React.FC<{ stage: Stage; orders: Order[]; room: number; lang: string }> = ({ stage, orders, room, lang }) => {
  const done = stage.id === 'completed';
  const tiles = done || stage.id === 'ready';
  const { pages, short } = useMemo(() => {
    if (tiles) {
      // "short" here: two tiles beside each other
      const rows = Math.max(1, Math.floor((room + GAP) / (TILE + GAP)));
      const short = orders.length > rows;
      const perPage = short ? rows * 2 : rows;
      const parts = orders.map((order): Part => ({ order, from: 0, to: 0, last: true, height: TILE, row: 0 }));
      const pages: Part[][] = [];
      for (let i = 0; i < parts.length; i += perPage) pages.push(parts.slice(i, i + perPage));
      // finished orders: the newest are enough. The others take turns when they do not all fit.
      return { pages: done ? pages.slice(0, 1) : pages, short };
    }
    const full = toPages(orders, room, ROW);
    const short = full.length > 2;
    return { pages: short ? toPages(orders, room, SHORT_ROW) : full, short };
  }, [orders, room, done, tiles]);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (pages.length < 2) return;
    const t = setInterval(() => setTurn((n) => n + 1), PAGE_MS);
    return () => clearInterval(t);
  }, [pages.length]);
  const page = pages.length ? turn % pages.length : 0;

  // Orders that were here when the screen opened do not jump in; the ones that arrive later do.
  const opened = useRef(false);
  useEffect(() => {
    const t = setTimeout(() => (opened.current = true), 3000);
    return () => clearTimeout(t);
  }, []);

  return (
    <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[32px] shadow-[0_14px_28px_-14px_rgba(60,45,15,0.45)]" style={{ background: stage.tint }}>
      <div className="relative flex h-[92px] shrink-0 items-center gap-3 px-4" style={{ background: stage.color }}>
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#14231c] [&>svg]:h-8 [&>svg]:w-8" style={{ color: stage.color }}>
          {stage.icon}
        </span>
        <Heading stage={stage} lang={lang} />
        {pages.length > 1 && (
          <span className="shrink-0 rounded-full bg-[#14231c] px-3.5 text-[24px] font-black leading-[40px] text-white" translate="no">{page + 1}/{pages.length}</span>
        )}
      </div>
      {pages.length === 0 && (
        <div className="flex flex-1 items-center justify-center" aria-hidden>
          <span className="flex h-40 w-40 items-center justify-center rounded-full bg-white/50 [&>svg]:h-20 [&>svg]:w-20 [&>svg]:opacity-60" style={{ color: stage.color }}>
            {stage.icon}
          </span>
        </div>
      )}
      <div className={tiles && short ? 'grid grid-cols-2 gap-4 p-4' : 'flex flex-col gap-4 p-4'}>
        {(pages[page] ?? []).map((part) => tiles ? (
          <TokenTile key={part.order.id} stage={stage} order={part.order} half={short} arrives={opened.current} />
        ) : (
          <OrderCard key={`${part.order.id}-${part.from}`} part={part} stage={stage} arrives={opened.current} />
        ))}
      </div>
    </section>
  );
};

/** The two half circles cut out of a ticket's sides, in the column's colour. */
const Notches: React.FC<{ color: string; className: string }> = ({ color, className }) => (
  <>
    <span aria-hidden className={`absolute h-7 w-7 rounded-full ${className} left-0 -translate-x-1/2`} style={{ background: color }} />
    <span aria-hidden className={`absolute h-7 w-7 rounded-full ${className} right-0 translate-x-1/2`} style={{ background: color }} />
  </>
);

const TokenTile: React.FC<{ order: Order; half: boolean; arrives: boolean; stage: Stage }> = ({ order, half, arrives, stage }) => {
  const [jumpsIn] = useState(arrives); // decided once, or the ones already here would jump in too
  return (
  <article
    className={`${stage.id === 'ready' ? 'tv-ready' : 'shadow-lg'} relative flex min-w-0 shrink-0 overflow-hidden rounded-3xl bg-white text-[#14231c] ${jumpsIn ? 'tv-arrive' : ''} ${half ? 'flex-col' : ''}`}
    style={{ height: TILE }}
  >
    <div className={`kridha-night flex items-center justify-center ${half ? 'h-[96px] w-full' : 'w-[210px] shrink-0 flex-col'}`}>
      {!half && <span className="text-[22px] font-bold leading-7 text-[#f8efd9]">Token</span>}
      <span className="text-[80px] font-black leading-[84px] text-[#ffd34d]">{token(order)}</span>
    </div>
    <div className={`flex min-w-0 flex-1 items-center justify-center ${half ? 'gap-2 px-2' : 'flex-col gap-2 px-3'}`}>
      <p className={`min-w-0 text-center font-extrabold ${half ? 'truncate text-[26px] leading-8' : 'text-[38px] leading-[44px]'}`}>{order.tableNumber}</p>
      <span
        aria-hidden
        className={`flex shrink-0 items-center justify-center rounded-full ${half ? 'h-8 w-8 [&>svg]:h-5 [&>svg]:w-5' : 'h-11 w-11 [&>svg]:h-7 [&>svg]:w-7'}`}
        style={{ background: stage.color }}
      >
        {stage.icon}
      </span>
    </div>
  </article>
  );
};

/** An order as a café ticket: dark head with a gold token, the items with their photos, a tear-off total. */
const OrderCard: React.FC<{ part: Part; stage: Stage; arrives: boolean }> = ({ part, stage, arrives }) => {
  const { menuItems } = useCafe();
  const { order, from, to, last, height, row } = part;
  const [jumpsIn] = useState(arrives);
  // what fits in this order's rows
  const photo = row - (row >= SHORT_ROW ? 12 : 6);
  const twoLines = row >= SHORT_ROW;
  const quantity = order.items.reduce((n, item) => n + item.quantity, 0);
  return (
    <article
      className={`relative flex shrink-0 flex-col overflow-hidden rounded-[28px] bg-white text-[#14231c] shadow-[0_16px_30px_-14px_rgba(20,35,28,0.55)] ${jumpsIn ? 'tv-arrive' : ''}`}
      style={{ height }}
    >
      <div className="kridha-night flex shrink-0 items-center gap-4 px-3" style={{ height: CARD_HEAD, borderBottom: `7px solid ${stage.color}` }}>
        <div className="flex h-[82px] min-w-[92px] shrink-0 flex-col items-center justify-center rounded-[20px] px-3 text-[#14231c] shadow-lg" style={{ background: GOLD }}>
          <span className="text-[17px] font-extrabold leading-5">Token</span>
          <span className="text-[54px] font-black leading-[52px]">{token(order)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[34px] font-extrabold leading-[42px] text-white">{order.tableNumber}</p>
          <p className="flex items-center gap-1.5 text-[20px] font-bold leading-7 text-[#f4d58d]">
            <Clock className="h-5 w-5" /> <span>{order.createdAt}</span>
          </p>
        </div>
      </div>

      <ul className="px-4" style={{ paddingTop: CARD_PAD / 2, paddingBottom: CARD_PAD / 2 }}>
        {order.items.slice(from, to).map((item, i) => {
          const at = boardStage(item, order);
          return (
            <li
              key={from + i}
              className={`flex items-center gap-3.5 ${i > 0 ? 'border-t border-[#eee3cb]' : ''}`}
              style={{ height: row }}
            >
              <img
                src={lightImage(getOrderItemImage(item, menuItems))}
                alt=""
                className={`shrink-0 object-cover shadow-md ring-1 ring-black/10 ${twoLines ? 'rounded-2xl' : 'rounded-lg'}`}
                style={{ width: photo, height: photo }}
              />
              <span className="min-w-0 flex-1">
                <span className={`text-[23px] font-extrabold leading-7 ${!twoLines || item.notes ? 'block truncate' : 'line-clamp-2'}`}>
                  <span>{item.name}</span>
                  {!twoLines && item.notes && <span className="text-[18px] font-bold text-orange-700"> · {item.notes}</span>}
                </span>
                {twoLines && item.notes && <span className="block truncate text-[18px] font-bold leading-6 text-orange-700">{item.notes}</span>}
              </span>
              {/* this item is further on than the rest of the order */}
              {at !== stage.id && (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
                  <Check className="h-6 w-6" strokeWidth={3.5} />
                </span>
              )}
              <span className="shrink-0 rounded-full px-3.5 text-[24px] font-black" style={{ lineHeight: `${Math.min(38, row - 6)}px`, background: stage.tint, boxShadow: `inset 0 0 0 2px ${stage.color}` }}>
                ×{item.quantity}
              </span>
            </li>
          );
        })}
      </ul>

      <div
        className="relative mt-auto flex shrink-0 items-center justify-between border-t-[3px] border-dashed border-[#d9c48f] bg-[#fdf6e3] px-6 text-[22px] font-extrabold"
        style={{ height: CARD_FOOT }}
      >
        <Notches color={stage.tint} className="-top-[15px]" />
        <span className="text-[#6b5a34]">{quantity} {quantity === 1 ? 'item' : 'items'}</span>
        {last ? (
          <span className="flex items-baseline gap-2"><span className="text-[#6b5a34]">Total</span> <span className="text-[30px] font-black">₹{order.total.toLocaleString('en-IN')}</span></span>
        ) : (
          <span className="text-[#6b5a34]">{to}/{order.items.length} …</span>
        )}
      </div>
    </article>
  );
};
