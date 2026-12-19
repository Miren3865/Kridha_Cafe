import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, Maximize } from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { useLang } from '../../i18n';
import { Order } from '../../types';
import { getCalendarDate, getYesterdayDate } from '../../utils/dateUtils';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { BoardStage, STAGES, Stage, billNo, boardStage, token } from '../kitchen/KitchenView';

/** The screen is drawn 1920 wide and then scaled, so it looks the same on every TV. */
const WIDTH = 1920;
/** Heights in that drawing: what is above and below the tokens in a column. */
const AROUND_TILES = 140 + 72 + 48 + 116 + 36;
const TILE = 144;
const GAP = 16;
const PAGE_MS = 8000;
const CONTROLS_MS = 6000;

/** A customer sees one place per order: it moves on when all its items have. */
const orderStage = (order: Order): BoardStage => {
  const stages = order.items.map((item) => boardStage(item, order));
  if (order.status === 'completed' || stages.every((s) => s === 'completed')) return 'completed';
  if (stages.every((s) => s === 'ready' || s === 'completed')) return 'ready';
  return stages.every((s) => s === 'new') ? 'new' : 'preparing';
};

/**
 * The customers' TV: token numbers and how far each order is. Only to look at: nothing on it changes
 * an order, and no messages or sounds appear. Language, full screen and logout show when the
 * remote or the mouse is used.
 */
export const TvDisplay: React.FC = () => {
  const { orders, recentOrders, logout } = useCafe();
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
      const stage = orderStage(order);
      const day = order.tokenDate ?? order.date;
      // an order from before midnight stays until it is done; older ones were forgotten, not cooking
      if (day !== today && (stage === 'completed' || day !== getYesterdayDate())) continue;
      columns[stage].push(order);
    }
    for (const { id } of STAGES) columns[id].sort((a, b) => (id === 'completed' ? billNo(b) - billNo(a) : billNo(a) - billNo(b)));
    return columns;
  }, [orders, recentOrders, today]);

  const rows = Math.max(1, Math.floor((size.height - AROUND_TILES + GAP) / (TILE + GAP)));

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
          <h1 className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[46px] font-extrabold leading-tight text-white">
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
            <Column key={stage.id} stage={stage} orders={columns[stage.id]} rows={rows} lang={lang} />
          ))}
        </main>

        <footer className="flex h-[72px] shrink-0 items-center justify-center bg-[#14251f] text-[30px] font-extrabold text-[#f4d58d]">
          <span>Please watch for your token number here. Thank you for visiting Kridha!</span>
        </footer>
      </div>
    </div>
  );
};

const Column: React.FC<{ stage: Stage; orders: Order[]; rows: number; lang: string }> = ({ stage, orders, rows, lang }) => {
  const two = orders.length > rows;
  const perPage = two ? rows * 2 : rows;
  // finished orders: the newest are enough. The others take turns when they do not all fit.
  const pages = stage.id === 'completed' ? 1 : Math.max(1, Math.ceil(orders.length / perPage));
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (pages === 1) return;
    const t = setInterval(() => setTurn((n) => n + 1), PAGE_MS);
    return () => clearInterval(t);
  }, [pages]);
  const page = turn % pages;
  const shown = orders.slice(page * perPage, (page + 1) * perPage);

  // Orders that were here when the screen opened do not jump in; the ones that arrive later do.
  const opened = useRef(false);
  useEffect(() => {
    const t = setTimeout(() => (opened.current = true), 3000);
    return () => clearTimeout(t);
  }, []);

  return (
    <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[32px] shadow-[0_14px_28px_-14px_rgba(60,45,15,0.45)]" style={{ background: stage.tint }}>
      <div className="flex h-[116px] shrink-0 items-center gap-4 px-5" style={{ background: stage.color }}>
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#14231c] [&>svg]:h-9 [&>svg]:w-9" style={{ color: stage.color }}>
          {stage.icon}
        </span>
        <h2
          key={lang}
          translate={lang === 'gu' && stage.titleGu ? 'no' : undefined}
          className="min-w-0 flex-1 text-[31px] font-extrabold leading-[40px] text-[#14231c]"
        >
          {(lang === 'gu' && stage.titleGu) || stage.title}
        </h2>
        {pages > 1 && <span className="shrink-0 text-2xl font-black text-[#14231c]">{page + 1}/{pages}</span>}
      </div>
      <div className={`grid content-start gap-4 p-[18px] ${two ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {shown.map((order) => (
          <article
            key={order.id}
            className={`flex overflow-hidden rounded-3xl bg-white text-[#14231c] shadow-lg ${opened.current ? 'tv-arrive' : ''} ${
              stage.id === 'ready' ? 'tv-ready' : ''
            } ${two ? 'flex-col' : 'items-stretch'}`}
            style={{ height: TILE }}
          >
            <div className={`flex items-center justify-center bg-[#14231c] ${two ? 'h-[96px] w-full' : 'w-[218px] shrink-0 flex-col'}`}>
              {!two && <span className="text-[22px] font-bold leading-7 text-[#f8efd9]">Token</span>}
              <span className="text-[80px] font-black leading-[84px] text-[#ffd34d]">{token(order)}</span>
            </div>
            <p className={`flex min-w-0 flex-1 items-center justify-center px-2 text-center font-extrabold ${two ? 'text-[26px] leading-8' : 'text-[38px] leading-[46px]'}`}>
              {order.tableNumber}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
};
