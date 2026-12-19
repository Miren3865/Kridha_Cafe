import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, doc, getDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import { ClipboardList, Layers, House, LayoutGrid, Rows3, Search, X, XCircle } from 'lucide-react';
import { db } from '../../firebase';
import { registerMenu } from '../../i18n';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { INITIAL_TABLES } from '../../data/initialData';
import {
  CUSTOMER_ORDERS,
  CustomerOrder,
  PAYMENT_SETTINGS_ID,
  PUBLIC_SETTINGS,
  PaymentSettings,
  ServiceType,
  TABLE_CODES,
  TABLE_CODE_PATTERN,
  UPI_ID_PATTERN,
  cleanNote,
} from '../../services/customerOrders';
import { MENU_CATEGORIES, MenuItem, Table } from '../../types';
import { CustomerSession, HISTORY_MS, PastOrder, isRecent, addToHistory, clearSession, removeFromHistory, loadHistory, loadSession } from '../../services/customerSession';
import { loadVisits } from '../../services/customerHistory';
import { startPresence } from '../../services/tablePresence';
import { menuMatcher } from '../../utils/menuSearch';
import { MOST_LOVED_ID } from '../../services/mostLoved';
import { CAFE_FRONT, PhoneGate } from './PhoneGate';
import { CafeHome } from './CafeHome';
import { LiveOrderBar, customerStage, useLiveOrders } from './OrderTracker';
import { MyOrders } from './MyOrders';
import { prepareBillPdf } from './billPdf';
import { PayScreen } from './PayScreen';
import { playAdd, playRemove } from './sounds';
import { CartBar, CartSheet, CategoryTile, MenuItemBox, MenuItemCard, MenuSkeleton } from './MenuParts';
import { customerImage } from './effects';
import { OrderFailedScreen, OrderPlacedScreen, SendingScreen } from './StatusScreens';
import { Stage3D } from './Stage3D';
import { categoryView } from './three/views';
import './customer3d.css';
import { DISPLAY_FONT, GlowBlobs, LogoBadge, Shell, TableChip, Wordmark, spring } from './ui';

// a new visit starts on the welcome screen: its picture loads while the table is looked up
if (!loadSession()) new Image().src = CAFE_FRONT;

/** Items in "Most loved" on the home page. */
const LOVED_MAX = 6;
const MAX_QTY = 20;
const MAX_LINES = 40;
/** Orders from this long ago are no longer followed on the menu. */
const FOLLOW_MS = 3 * 60 * 60 * 1000;
const FOLLOW_MAX = 5;
/** List or box view of the menu, kept on this phone. */
const LAYOUT_KEY = 'kridha_menu_layout';

/** The menu a customer sees after scanning the QR code on a table. No login. */
export const CustomerApp: React.FC<{ code: string }> = ({ code }) => {
  const [session, setSession] = useState<CustomerSession | null>(loadSession);
  const [history, setHistory] = useState(loadHistory);
  /** This mobile number's orders of the last 24 hours, kept by the café (also those placed from other phones). */
  const [saved, setSaved] = useState<PastOrder[]>([]);
  const [showOrders, setShowOrders] = useState(false);
  /** A visit starts on the café's home page; the menu opens from there. */
  const [atHome, setAtHome] = useState(true);
  /** The phone's Back button goes from the menu to the home page, not out of the website. */
  const leaveHome = () => {
    if (!window.history.state?.kridhaMenu) window.history.pushState({ kridhaMenu: true }, '');
    setAtHome(false);
  };
  useEffect(() => {
    const back = () => {
      setAtHome(true);
      setShowOrders(false);
      setShowCart(false);
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  /** Ids of the items that sell most, best first (worked out by the admin's screen). */
  const [lovedIds, setLovedIds] = useState<string[]>([]);
  // undefined while the code is being checked, null if it is not a valid table code
  const [table, setTable] = useState<Table | null | undefined>(undefined);

  const [menu, setMenu] = useState<MenuItem[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  /** true: the "All" tab, every category as a photo tile. */
  const [browseAll, setBrowseAll] = useState(false);
  /** Items as a list (photo beside) or as boxes (two to a row); kept for the next visit. */
  const [layout, setLayout] = useState<'list' | 'grid'>(() => {
    try {
      return localStorage.getItem(LAYOUT_KEY) === 'grid' ? 'grid' : 'list';
    } catch {
      return 'list';
    }
  });
  const chooseLayout = (next: 'list' | 'grid') => {
    setLayout(next);
    try {
      localStorage.setItem(LAYOUT_KEY, next);
    } catch {
      /* private mode: just for this visit */
    }
  };
  const [cart, setCart] = useState<Record<string, number>>({});
  /** The customer's note for an item in the cart, by item id. */
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});
  const [showCart, setShowCart] = useState(false);
  /** Dine-in or Takeaway: asked again for every order. */
  const [service, setService] = useState<ServiceType | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [requestId, setRequestId] = useState<string | null>(null);
  const [request, setRequest] = useState<CustomerOrder | null>(null);
  const [slow, setSlow] = useState(false);
  const [payment, setPayment] = useState<PaymentSettings | null>(null);
  /** The amount of the order on the Pay screen (online payment only). */
  const [payAmount, setPayAmount] = useState<number | null>(null);
  /** When this phone sent the order, until the server time arrives. */
  const [sentAt, setSentAt] = useState(0);
  /** The cart as it was sent, given back if the customer leaves the Pay screen without paying. */
  const sentCart = useRef<Record<string, number>>({});
  const sentNotes = useRef<Record<string, string>>({});

  // From the moment the customer is on the menu (name and number given) until an order is sent,
  // the café's seat map shows this table as "QR order". Paying by UPI keeps it there until paid.
  const onMenu = !!table && !!session && !requestId;
  useEffect(() => (onMenu && table ? startPresence(table.id, code) : undefined), [onMenu, table, code]);

  // Online payment is on when the admin has turned it on with a valid UPI ID.
  useEffect(
    () =>
      onSnapshot(
        doc(db, PUBLIC_SETTINGS, PAYMENT_SETTINGS_ID),
        (snap) => setPayment(snap.exists() ? (snap.data() as PaymentSettings) : null),
        () => setPayment(null)
      ),
    []
  );
  const payOnline = !!payment?.enabled && UPI_ID_PATTERN.test(payment.upiId || '');

  useEffect(() => {
    setSlow(false);
    if (!requestId) return;
    // while the order is on its way: the bill is then ready to download at once
    prepareBillPdf().catch(() => {});
    const timer = setTimeout(() => setSlow(true), 60_000);
    return () => clearTimeout(timer);
  }, [requestId]);

  useEffect(() => {
    document.title = 'Kridha | Order from your table';
    return onSnapshot(
      collection(db, 'menuItems'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as MenuItem), id: d.id }));
        registerMenu(list);
        setMenu(list);
      },
      () => setLoadError(true)
    );
  }, []);

  useEffect(
    () =>
      onSnapshot(
        doc(db, PUBLIC_SETTINGS, MOST_LOVED_ID),
        (snap) => {
          const ids = snap.data()?.itemIds;
          setLovedIds(Array.isArray(ids) ? ids : []);
        },
        () => setLovedIds([])
      ),
    []
  );

  // read again each time My orders opens, so an order the counter just placed is there
  const phone = session?.phone;
  useEffect(() => {
    if (!phone) return;
    let gone = false;
    loadVisits(phone, undefined, Date.now() - HISTORY_MS).then((list) => !gone && setSaved(list));
    return () => {
      gone = true;
    };
  }, [phone, showOrders]);

  useEffect(() => {
    if (!TABLE_CODE_PATTERN.test(code)) {
      setTable(null);
      return;
    }
    getDoc(doc(db, TABLE_CODES, code))
      .then((snap) => setTable(INITIAL_TABLES.find((t) => t.id === snap.data()?.tableId) ?? null))
      .catch(() => setTable(null));
  }, [code]);

  useEffect(() => {
    if (!requestId) return;
    return onSnapshot(doc(db, CUSTOMER_ORDERS, requestId), (snap) => {
      if (snap.exists()) setRequest({ ...(snap.data() as CustomerOrder), id: snap.id });
    });
  }, [requestId]);

  /** Back to the name and number screen. The cart and My orders stay as they were for after it. */
  const endSession = () => {
    clearSession();
    setAtHome(true);
    setSession(null);
    setRequestId(null);
    setRequest(null);
    setPayAmount(null);
  };

  // this phone's own list (also orders the counter has not placed yet) joined with the café's list
  const byId = new Map<string, PastOrder>();
  history.filter((o) => o.phone === phone && isRecent(o)).forEach((o) => byId.set(o.id, o));
  saved.filter((o) => o.phone === phone && isRecent(o)).forEach((o) => byId.set(o.id, { ...byId.get(o.id), ...o }));
  const myOrders = [...byId.values()].sort((a, b) => b.placedAt - a.placedAt);

  // orders still on their way; one that is ready comes first
  const onTheWay = useLiveOrders(
    myOrders.filter((o) => Date.now() - o.placedAt < FOLLOW_MS).slice(0, FOLLOW_MAX).map((o) => o.id)
  )
    .flatMap((order) => {
      const stage = customerStage(order);
      return stage && stage !== 'completed' ? [{ order, stage }] : [];
    })
    .sort((a, b) => Number(b.stage === 'ready') - Number(a.stage === 'ready'));

  // Ask for the number again after 10 minutes, also when the page was left in the background.
  // Never while an order is being sent, paid or shown: only once the customer leaves that screen.
  // Nor while My orders is open with an order on its way: the customer is watching it.
  const busyOrdering = sending || !!requestId || (showOrders && onTheWay.length > 0);
  useEffect(() => {
    if (!session || busyOrdering) return;
    const check = () => {
      if (Date.now() >= session.expiresAt) endSession();
    };
    const timer = setTimeout(check, Math.max(0, session.expiresAt - Date.now()));
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [session, busyOrdering]);

  const items = useMemo(() => (menu ?? []).filter((i) => i.available && i.price > 0), [menu]);

  const categories = useMemo(() => {
    const present = new Set<string>(items.map((i) => i.category));
    const known: string[] = MENU_CATEGORIES.filter((c) => present.has(c));
    return [...known, ...[...present].filter((c) => !known.includes(c))];
  }, [items]);

  const bestSellers = lovedIds.flatMap((id) => items.find((i) => i.id === id) ?? []).slice(0, LOVED_MAX);
  // until there are sales to go by: the first item of some categories
  const loved = bestSellers.length > 0 ? bestSellers : categories.slice(0, 4).flatMap((c) => items.find((i) => i.category === c) ?? []);

  const activeCategory = categories.includes(category) ? category : categories[0];
  const query = search.trim().toLowerCase();
  const matches = menuMatcher(query);
  // cheapest first; same price in A to Z order
  const visible = items
    .filter((i) => (query ? matches(i) : i.category === activeCategory))
    .sort((x, y) => x.price - y.price || x.name.localeCompare(y.name));

  const lines = items.filter((i) => cart[i.id] > 0);
  const count = lines.reduce((n, i) => n + cart[i.id], 0);
  const total = lines.reduce((n, i) => n + cart[i.id] * i.price, 0);

  const noteItem = (id: string, note: string) => setItemNotes((prev) => ({ ...prev, [id]: note }));

  const change = (id: string, delta: number) => {
    setSendError('');
    const current = cart[id] || 0;
    if (delta > 0 && current < MAX_QTY) playAdd();
    else if (delta < 0 && current > 0) playRemove();
    if (current + delta <= 0) noteItem(id, '');
    setCart((prev) => {
      const qty = Math.min(MAX_QTY, Math.max(0, (prev[id] || 0) + delta));
      const next = { ...prev, [id]: qty };
      if (qty === 0) delete next[id];
      return Object.keys(next).length > MAX_LINES ? prev : next;
    });
  };

  // always the same function, so a tap draws only the card that changed
  /** A new tab opens from the top of the page, header and all, not halfway down where the last one was left. */
  const toTop = () => {
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const pickCategory = (c: string) => {
    setBrowseAll(false);
    setCategory(c);
    toTop();
  };
  const openAll = () => {
    setBrowseAll(true);
    toTop();
  };

  const latestChange = useRef(change);
  latestChange.current = change;
  const changeItem = useCallback((id: string, delta: number) => latestChange.current(id, delta), []);

  const placeOrder = async () => {
    if (!table || !session || !service || lines.length === 0 || sending) return;
    if (Date.now() >= session.expiresAt) {
      endSession();
      return;
    }
    if (!navigator.onLine) {
      setSendError('No internet. Please connect and try again.');
      return;
    }
    setSending(true);
    setSendError('');
    try {
      const request = {
        tableId: table.id,
        code,
        sessionId: session.id,
        phone: session.phone,
        items: lines.map((i) => {
          const note = cleanNote(itemNotes[i.id]);
          return { menuItemId: i.id, quantity: cart[i.id], service, ...(note && { note }) };
        }),
        createdAt: serverTimestamp(),
        ...(payOnline ? { status: 'awaiting_payment', amount: total } : { status: 'pending' }),
      };
      const orders = collection(db, CUSTOMER_ORDERS);
      let ref;
      try {
        ref = await addDoc(orders, session.name ? { ...request, name: session.name } : request);
      } catch (err) {
        // database rules from before names were asked: the order still goes, without the name
        if (!session.name || (err as { code?: string }).code !== 'permission-denied') throw err;
        ref = await addDoc(orders, request);
      }
      setHistory(
        addToHistory({
          id: ref.id,
          phone: session.phone,
          name: session.name,
          tableName: table.name,
          placedAt: Date.now(),
          items: lines.map((i) => ({ name: i.name, quantity: cart[i.id], price: i.price, note: cleanNote(itemNotes[i.id]) || undefined })),
          total,
        })
      );
      setRequest(null);
      setPayAmount(payOnline ? total : null);
      setSentAt(Date.now());
      setRequestId(ref.id);
      sentCart.current = cart;
      sentNotes.current = itemNotes;
      setCart({});
      setItemNotes({});
      setShowCart(false);
    } catch (err) {
      console.error(err);
      // the server refuses a session that is too old even if this phone's clock disagrees
      if ((err as { code?: string }).code === 'permission-denied') endSession();
      else setSendError('Order could not be sent. Please order at the counter.');
    } finally {
      setSending(false);
    }
  };

  const startAgain = () => {
    setService(null);
    setRequestId(null);
    setRequest(null);
    setPayAmount(null);
  };

  /**
   * Back from the Pay screen: the order is not placed, so the cart comes back as it was and the
   * order leaves My orders. If the money did go, the counter still finds it and places it, and it
   * shows in My orders from the café's saved list.
   */
  const leavePayment = () => {
    if (requestId) setHistory(removeFromHistory(requestId));
    setCart(sentCart.current);
    setItemNotes(sentNotes.current);
    startAgain();
    setService(service);
    setShowCart(true);
  };

  const page = (children: React.ReactNode) => <Shell>{children}</Shell>;

  /** Every screen except the menu swings in; `name` tells one screen from the next. */
  const screen = (name: string, children: React.ReactNode) =>
    page(
      <div key={name} className="c3d-screen flex-1 flex flex-col">
        {children}
      </div>
    );

  const centered = (children: React.ReactNode) =>
    page(<div className="flex-1 flex flex-col items-center justify-center text-center px-8 gap-3">{children}</div>);

  if (table === undefined) {
    return centered(
      <motion.div animate={{ scale: [1, 1.06, 1], opacity: [0.7, 1, 0.7] }} transition={{ duration: 1.6, repeat: Infinity }}>
        <LogoBadge className="w-28 h-28" />
      </motion.div>
    );
  }

  if (!table) {
    return centered(
      <>
        <XCircle className="w-14 h-14 text-rose-500" />
        <h1 className="text-3xl font-semibold" style={DISPLAY_FONT}>
          Table not found
        </h1>
        <p className="text-sm text-[#6f7d75]">Please scan the QR code on your table again.</p>
      </>
    );
  }

  if (!session) {
    return screen('phone', <PhoneGate tableName={table.name} onStart={setSession} />);
  }

  if (showOrders) {
    return screen('orders', <MyOrders orders={myOrders} onBack={() => setShowOrders(false)} />);
  }

  if (requestId) {
    const openOrders = () => {
      startAgain();
      setShowOrders(true);
    };
    if (request?.status === 'accepted') {
      return screen(
        'placed',
        <OrderPlacedScreen
          tableName={table.name}
          paid={!!request.paidVia}
          tokenNumber={request.tokenNumber}
          orderNumber={request.orderNumber}
          stage={customerStage(request)}
          onMore={startAgain}
          onOrders={openOrders}
          bill={(() => {
            const past = history.find((o) => o.id === requestId);
            return past ? { order: past, live: request } : undefined;
          })()}
        />
      );
    }
    if (request?.status === 'rejected' || request?.status === 'expired') {
      return screen('failed', <OrderFailedScreen paidOnline={!!request.amount} onMore={startAgain} onOrders={openOrders} />);
    }
    const amountToPay = request?.amount ?? payAmount;
    if (payment && amountToPay && (request?.status ?? 'awaiting_payment') === 'awaiting_payment' && payAmount !== null) {
      return screen(
        'pay',
        <PayScreen
          settings={payment}
          amount={amountToPay}
          orderId={requestId}
          tableName={table.name}
          startedAt={request?.createdAt?.toMillis() ?? sentAt}
          onBack={leavePayment}
        />
      );
    }
    return screen('sending', <SendingScreen slow={slow} onMore={startAgain} onOrders={openOrders} />);
  }

  const cartParts = (
    <>
      <AnimatePresence>
        {count > 0 && !showCart && <CartBar count={count} total={total} onOpen={() => setShowCart(true)} />}
      </AnimatePresence>

      <AnimatePresence>
        {showCart && (
          <CartSheet
            tableName={table.name}
            lines={lines}
            cart={cart}
            notes={itemNotes}
            onNote={noteItem}
            total={total}
            service={service}
            onService={setService}
            payOnline={payOnline}
            sending={sending}
            sendError={sendError}
            onChange={change}
            onClose={() => setShowCart(false)}
            onSubmit={placeOrder}
          />
        )}
      </AnimatePresence>
    </>
  );

  const liveBar = onTheWay.length > 0 && (
    <LiveOrderBar
      order={onTheWay[0].order}
      stage={onTheWay[0].stage}
      more={onTheWay.length - 1}
      onOpen={() => {
        setShowOrders(true);
        toTop();
      }}
    />
  );

  if (atHome) {
    return page(
      <>
        <CafeHome
          tableName={table.name}
          name={session.name}
          loved={loved}
          fromSales={bestSellers.length > 0}
          categories={categories}
          ready={menu !== null}
          loadError={loadError}
          cart={cart}
          orders={myOrders.length}
          live={liveBar}
          onChange={changeItem}
          onCategory={(c) => {
            setSearch('');
            leaveHome();
            pickCategory(c);
          }}
          onMenu={() => {
            leaveHome();
            openAll();
          }}
          onOrders={() => {
            setShowOrders(true);
            toTop();
          }}
        />
        {cartParts}
      </>
    );
  }

  const showingAll = browseAll && !query && categories.length > 1;
  const ItemView = layout === 'grid' ? MenuItemBox : MenuItemCard;
  const shownCategory = query ? visible[0]?.category : activeCategory;

  return page(
    <>
      <header className="relative bg-gradient-to-br from-[#14251f] via-[#1a3128] to-[#10201a] text-white px-5 pt-6 pb-6 rounded-b-[2.25rem] overflow-hidden">
        <GlowBlobs />
        <div className="relative flex items-start justify-between">
          <div className="flex items-center gap-3">
            <button
              aria-label="Home"
              onClick={() => {
                if (window.history.state?.kridhaMenu) window.history.back();
                setAtHome(true);
                toTop();
              }}
              className="w-11 h-11 shrink-0 rounded-full bg-white/10 ring-1 ring-white/15 flex items-center justify-center text-[#f4d58d]"
            >
              <House className="w-5 h-5" />
            </button>
            <Wordmark className="text-4xl max-[379px]:text-3xl leading-none" />
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <TableChip name={table.name} />
            <LanguageSwitch shortOnPhone className="h-8!" />
          </div>
        </div>
        {/* the category's product in 3D: it slides in from the side of the tapped tab and turns with the finger */}
        <div className="relative h-32 flex flex-col items-start justify-center gap-2 text-xs">
          <Stage3D
            view={categoryView(shownCategory)}
            order={categories.indexOf(shownCategory ?? '')}
            ready={menu !== null}
            className="absolute -right-3 -top-3 w-44 h-[9rem] [mask-image:linear-gradient(90deg,transparent,#000_16%,#000_84%,transparent)]"
            fallback={
              shownCategory && (
                // a still of the same product
                <img src={`/images/icons/${categoryView(shownCategory)}.webp`} alt="" className="c3d-float w-full h-full object-contain" />
              )
            }
          />
          {/* a personal welcome on the left, the product on the right */}
          <div className="relative max-w-[58%] min-w-0">
            <p className="text-2xl font-semibold leading-tight text-white" style={DISPLAY_FONT}>
              What are you craving today?
            </p>
          </div>
          <button
            onClick={() => setShowOrders(true)}
            className="relative c3d-key [--c3d-edge:#8a6119] flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#d4a441] text-[#10201a] font-extrabold"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            My orders
            {myOrders.length > 0 && (
              <span className="min-w-4 h-4 px-1 rounded-full bg-[#10201a] text-[#f4d58d] text-[10px] flex items-center justify-center">
                {myOrders.length}
              </span>
            )}
          </button>
        </div>
        <div className="relative mt-3">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[#8fa79b]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shakes, coffee, snacks…"
            className="w-full pl-11 pr-10 py-3 rounded-2xl bg-white/10 ring-1 ring-white/10 text-sm text-white placeholder-[#8fa79b] outline-none focus:bg-white/15 focus:ring-[#d4a441]/60 transition"
          />
          <AnimatePresence>
            {search && (
              <motion.button
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                aria-label="Clear search"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white/15 flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </header>

      {liveBar}

      {!query && (
        <nav className="sticky top-0 z-10 bg-[#faf5ea]/90 backdrop-blur-md flex items-center gap-2 pl-4 py-3">
          {/* ALL stays put on the left; only the categories beside it scroll */}
          {categories.length > 1 && (
            <button
              onClick={openAll}
              className={`relative shrink-0 whitespace-nowrap px-4 py-2 rounded-full text-xs font-extrabold transition-colors ${
                browseAll ? 'text-[#10201a]' : 'text-[#6f7d75] bg-[#efe6d0]/70'
              }`}
            >
              {browseAll && (
                <motion.span
                  layoutId="category-pill"
                  className="absolute inset-0 rounded-full bg-gradient-to-b from-[#e6bd62] to-[#d4a441] shadow-[0_3px_0_#946a1f,0_8px_14px_-6px_rgba(16,32,26,0.5)]"
                  transition={spring}
                />
              )}
              <span className="relative flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                ALL
              </span>
            </button>
          )}
          {categories.length > 1 && <span className="shrink-0 w-px h-6 bg-[#d9ccb0]" />}
          <div className="flex-1 min-w-0 flex gap-2 overflow-x-auto no-scrollbar pr-4 py-1 -my-1">
          {categories.map((c) => {
            const active = !browseAll && c === activeCategory;
            const inCart = items.some((i) => i.category === c && cart[i.id] > 0);
            return (
              <button
                key={c}
                ref={(el) => {
                  if (active && el) el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
                }}
                onClick={() => pickCategory(c)}
                className={`relative whitespace-nowrap px-4 py-2 rounded-full text-xs font-extrabold transition-colors ${
                  active ? 'text-[#10201a]' : 'text-[#6f7d75] bg-[#efe6d0]/70'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="category-pill"
                    className="absolute inset-0 rounded-full bg-gradient-to-b from-[#e6bd62] to-[#d4a441] shadow-[0_3px_0_#946a1f,0_8px_14px_-6px_rgba(16,32,26,0.5)]"
                    transition={spring}
                  />
                )}
                <span className="relative flex items-center gap-1.5">
                  {c}
                  {inCart && <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-[#10201a]' : 'bg-[#d4a441]'}`} />}
                </span>
              </button>
            );
          })}
          </div>
        </nav>
      )}

      {/* room under the list only while the cart bar covers the bottom */}
      <main className={`flex-1 px-4 pt-2 ${count > 0 ? 'pb-32' : 'pb-6'}`}>
        {!loadError && menu !== null && (
          <div className="flex items-center justify-between gap-3 px-1 mb-3">
            <h2 className="text-xl font-semibold capitalize min-w-0 truncate" style={DISPLAY_FONT}>
              {query ? `Results for “${search.trim()}”` : showingAll ? 'All categories' : (activeCategory || '').toLowerCase()}
            </h2>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-bold text-[#8a968f]">
                {showingAll ? `${categories.length} categories` : `${visible.length} items`}
              </span>
              {!showingAll && visible.length > 0 && (
                // list or boxes
                <div className="flex p-0.5 rounded-full bg-[#efe6d0]/80">
                  {(
                    [
                      ['list', Rows3, 'Show as list'],
                      ['grid', LayoutGrid, 'Show as boxes'],
                    ] as const
                  ).map(([value, Icon, label]) => (
                    <button
                      key={value}
                      aria-label={label}
                      aria-pressed={layout === value}
                      onClick={() => chooseLayout(value)}
                      className={`w-8 h-7 rounded-full flex items-center justify-center transition-colors ${
                        layout === value ? 'bg-[#14251f] text-[#f4d58d] shadow' : 'text-[#6f7d75]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        {loadError ? (
          <p className="text-center text-sm text-rose-600 py-12">Menu could not be loaded. Please order at the counter.</p>
        ) : menu === null ? (
          <MenuSkeleton />
        ) : showingAll ? (
          <div className="grid grid-cols-2 gap-3">
            {categories.map((c, index) => {
              const inside = items.filter((i) => i.category === c);
              return (
                <CategoryTile
                  key={c}
                  name={c}
                  image={customerImage(inside[0])}
                  count={inside.length}
                  inCart={inside.reduce((n, i) => n + (cart[i.id] || 0), 0)}
                  index={index}
                  onOpen={() => pickCategory(c)}
                />
              );
            })}
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center py-16 space-y-2">
            <div className="text-5xl">🔍</div>
            <p className="text-sm font-bold text-[#6f7d75]">No items found.</p>
          </div>
        ) : (
          <div key={`${query || activeCategory}-${layout}`} className={layout === 'grid' ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
            {visible.map((item, index) => (
              <ItemView
                key={item.id}
                item={item}
                index={index}
                qty={cart[item.id] || 0}
                onChange={changeItem}
              />
            ))}
          </div>
        )}
      </main>

      {cartParts}
    </>
  );
};
