import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { addDoc, collection, doc, getDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import { ClipboardList, Layers, House, LayoutGrid, QrCode, Rows3, Search, X, XCircle } from 'lucide-react';
import { db } from '../../firebase';
import { registerMenu } from '../../i18n';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { INITIAL_TABLES } from '../../data/initialData';
import {
  CUSTOMER_ORDERS,
  CUSTOMER_ORDER_MAX_AGE_MS,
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
import { CustomerSession, FOLLOW_MS, HISTORY_MS, PastOrder, hasOpenOrder, isRecent, addToHistory, clearSession, removeFromHistory, loadHistory, loadSession, loadVisitTable, onVisitChanged, saveVisitTable, startKnownSession, startSession } from '../../services/customerSession';
import { loadVisits } from '../../services/customerHistory';
import { startPresence } from '../../services/tablePresence';
import { useOrderPush } from '../../services/orderPush';
import { isInstalledApp, loadIfUpdated, rememberTable, shouldOfferApp } from '../../services/customerPwa';
import { followTheme } from '../../services/customerTheme';
import { menuMatcher } from '../../utils/menuSearch';
import { MOST_LOVED_ID } from '../../services/mostLoved';
import { CAFE_FRONT, PhoneGate } from './PhoneGate';
import { InstallScreen } from './InstallScreen';
import { TableScanner } from './TableScanner';
import { CafeHome } from './CafeHome';
import { LiveOrderBar, customerStage, useLiveOrders } from './OrderTracker';
import { NotifyButton, StatusBanner } from './StatusAlerts';
import Games, { GamesButton } from './Games';
import { MyOrders } from './MyOrders';
import { prepareBillPdf } from './billPdf';
import { PayScreen } from './PayScreen';
import { playAdd, playRemove } from './sounds';
import { CartBar, CartSheet, CategoryBoard, MenuItemBox, MenuItemCard, MenuSkeleton } from './MenuParts';
import { customerImage } from './effects';
import { OrderFailedScreen, OrderPlacedScreen, SendingScreen } from './StatusScreens';
import { FestiveFalling } from './Festive';
import { Stage3D } from './Stage3D';
import { categoryView } from './three/views';
import './customer3d.css';
import { ActionButton, DISPLAY_FONT, LogoBadge, Shell, TableChip, Wordmark } from './ui';

// a new visit starts on the welcome screen: its picture loads while the table is looked up
if (!loadSession()) new Image().src = CAFE_FRONT;

/** Items in "Most loved" on the home page. */
const LOVED_MAX = 6;
const MAX_QTY = 20;
const MAX_LINES = 40;
const FOLLOW_MAX = 5;
/** List or box view of the menu, kept on this phone. */
const LAYOUT_KEY = 'kridha_menu_layout';

/** The cart of this visit, by table code: still there after the page is refreshed, gone when the tab is closed. */
const CART_KEY = 'kridha_cart_';
type SavedCart = { cart: Record<string, number>; notes: Record<string, string>; service: ServiceType | null };
const loadCart = (code: string): SavedCart => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CART_KEY + code) || 'null') as Partial<SavedCart> | null;
    return { cart: saved?.cart ?? {}, notes: saved?.notes ?? {}, service: saved?.service ?? null };
  } catch {
    return { cart: {}, notes: {}, service: null };
  }
};
const saveCart = (code: string, saved: SavedCart) => {
  try {
    sessionStorage.setItem(CART_KEY + code, JSON.stringify(saved));
  } catch {
    // storage blocked: the cart holds until a refresh
  }
};

/** The installed app, opened again after this long, asks to scan: the customer may sit at another table now. */
const NEW_VISIT_MS = 15 * 60 * 1000;
/** Back after this long: look whether the website was updated meanwhile. */
const UPDATE_LOOK_MS = 10 * 60 * 1000;

/**
 * The customer's number and orders on this phone. Kept above every screen: an order on its way is followed, spoken
 * and notified also on the table scanner and the name page, where the installed app opens after a while.
 */
const useVisit = () => {
  const [session, setSession] = useState<CustomerSession | null>(loadSession);
  const [history, setHistory] = useState(loadHistory);
  // logged in or ordered in the app: the open website tab has it too, and the other way round
  useEffect(
    () =>
      onVisitChanged(() => {
        setHistory(loadHistory());
        const live = loadSession();
        if (live) setSession(live);
      }),
    []
  );
  /** This mobile number's orders of the last 24 hours, kept by the café (also those placed from other phones). */
  const [saved, setSaved] = useState<PastOrder[]>([]);
  const [reads, setReads] = useState(0);
  const readSaved = useCallback(() => setReads((n) => n + 1), []);
  const phone = session?.phone;
  useEffect(() => {
    if (!phone) return;
    let gone = false;
    loadVisits(phone, undefined, Date.now() - HISTORY_MS).then((list) => !gone && setSaved(list));
    return () => {
      gone = true;
    };
  }, [phone, reads]);

  // this phone's own list (also orders the counter has not placed yet) joined with the café's list
  const byId = new Map<string, PastOrder>();
  history.filter((o) => o.phone === phone && isRecent(o)).forEach((o) => byId.set(o.id, o));
  saved.filter((o) => o.phone === phone && isRecent(o)).forEach((o) => byId.set(o.id, { ...byId.get(o.id), ...o }));
  const myOrders = [...byId.values()].sort((a, b) => b.placedAt - a.placedAt);

  // (orders sent from this phone are followed, and spoken, also after the visit's time is over)
  const followed = [...new Map([...history, ...myOrders].map((o) => [o.id, o])).values()].sort((a, b) => b.placedAt - a.placedAt);
  const live = useLiveOrders(
    followed.filter((o) => Date.now() - o.placedAt < FOLLOW_MS).slice(0, FOLLOW_MAX).map((o) => o.id)
  );
  /** Orders not complete yet; one that is ready comes first. No stage: the counter is about to take it. */
  const open = live
    .flatMap((order) => {
      const stage = customerStage(order);
      const sent = order.status === 'pending' && Date.now() - (order.createdAt?.toMillis() ?? Date.now()) < CUSTOMER_ORDER_MAX_AGE_MS;
      return (stage && stage !== 'completed') || sent ? [{ order, stage }] : [];
    })
    .sort((a, b) => Number(b.stage === 'ready') - Number(a.stage === 'ready'));
  // paying in a UPI app puts this page to sleep: the café must be able to reach the phone by then
  const paying = live.filter((o) => o.status === 'awaiting_payment');
  useOrderPush([...open.map((o) => o.order.id), ...paying.map((o) => o.id)]);

  /** This number's orders in the kitchen, for the bar on the menu. */
  const onTheWay = open.flatMap(({ order, stage }) => (stage && byId.has(order.id) ? [{ order, stage }] : []));
  return { session, setSession, history, setHistory, readSaved, myOrders, open, onTheWay };
};
type Visit = ReturnType<typeof useVisit>;

/** The menu a customer sees after scanning the QR code on a table. No login. `code` is empty until a table is scanned. */
export const CustomerApp: React.FC<{ code: string }> = ({ code: linkCode }) => {
  // the app's icon has no table in its link: a visit still going on opens at its own table, like the website does
  const [code, setCode] = useState(() => linkCode || loadVisitTable());
  const visit = useVisit();
  /** The games stay open over any screen; they can be opened until every order is complete. */
  const [playing, setPlaying] = useState(false);
  const play = visit.open.length > 0 ? () => setPlaying(true) : undefined;
  /** An order is being sent or paid, or a game is on: not the moment to load the page again. */
  const busyScreen = useRef(false);
  const playingRef = useRef(false);
  /** The app is offered once an order is placed, not before the menu: a hungry customer orders first. */
  const [canOfferApp, setCanOfferApp] = useState(shouldOfferApp);
  const [showApp, setShowApp] = useState(false);
  playingRef.current = playing || showApp; // both lie over the page and close by themselves on Back
  const openTable = (next: string) => {
    rememberTable(next);
    if (!next) saveVisitTable('');
    setCode(next);
  };

  // before the first screen is painted, so it opens in the theme's colours
  useLayoutEffect(followTheme, []);

  useEffect(() => {
    let leftAt = 0;
    const look = () => {
      if (document.hidden) {
        leftAt = Date.now();
        return;
      }
      const away = leftAt ? Date.now() - leftAt : 0;
      if (isInstalledApp() && away > NEW_VISIT_MS && !busyScreen.current && !hasOpenOrder()) openTable('');
      if (away > UPDATE_LOOK_MS && !busyScreen.current && !playingRef.current) void loadIfUpdated();
    };
    // a part of the page that is gone after an update
    const missing = () => void loadIfUpdated();
    document.addEventListener('visibilitychange', look);
    window.addEventListener('vite:preloadError', missing);
    return () => {
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('vite:preloadError', missing);
    };
  }, []);

  return (
    <>
      {!code ? (
        <>
          <TableScanner onTable={openTable} />
          {play && <GamesButton onPlay={play} />}
        </>
      ) : (
        <CustomerScreens key={code} code={code} visit={visit} busyRef={busyScreen} playingRef={playingRef} onPlay={play} onScan={() => openTable('')} onGetApp={canOfferApp ? () => setShowApp(true) : undefined} />
      )}
      {playing && <Games stage={visit.open[0]?.stage ?? null} token={visit.open[0]?.order.tokenNumber} onClose={() => setPlaying(false)} />}
      {showApp && (
        <InstallScreen
          onContinue={() => {
            setShowApp(false);
            setCanOfferApp(false);
          }}
        />
      )}
      <StatusBanner />
    </>
  );
};

const CustomerScreens: React.FC<{
  code: string;
  visit: Visit;
  /** Told when an order is being sent, paid or shown. */
  busyRef: React.RefObject<boolean>;
  /** True while the games or the app page are open over the page. */
  playingRef: React.RefObject<boolean>;
  /** Opens the games; missing when no order is on its way. */
  onPlay?: () => void;
  onScan: () => void;
  /** Opens the page to download the app; missing when it is on the phone or was already offered. */
  onGetApp?: () => void;
}> = ({ code, visit, busyRef, playingRef, onPlay, onScan, onGetApp }) => {
  const { session, setSession, history, setHistory, readSaved, myOrders, onTheWay } = visit;
  const [showOrders, setShowOrders] = useState(false);
  // undefined while the code is being checked, null if it is not a valid table code
  const [table, setTable] = useState<Table | null | undefined>(undefined);
  /** The installed app asks for the name and number once; after that a scanned table opens the home page at once. */
  const inApp = isInstalledApp();
  /** The name page is shown: nothing is known yet, it could not be used, or the customer wants another number. */
  const [askName, setAskName] = useState(!inApp);
  useEffect(() => {
    if (!table || session || askName) return;
    const start = startKnownSession();
    if (!start) return setAskName(true);
    let gone = false;
    start.then(
      (next) => !gone && setSession(next),
      (err) => {
        console.error(err);
        if (!gone) setAskName(true);
      }
    );
    return () => {
      gone = true;
    };
  }, [table, session, askName]);
  /** A visit starts on the café's home page; the menu opens from there. */
  const [atHome, setAtHome] = useState(true);
  /** The phone's Back button closes the cart, and goes from the menu and My orders to the home page, not out of the website. */
  const catchBack = () => {
    if (!window.history.state?.kridhaMenu) window.history.pushState({ kridhaMenu: true }, '');
  };
  const leaveHome = () => {
    catchBack();
    setAtHome(false);
  };
  const openOrders = () => {
    catchBack();
    setShowOrders(true);
    toTop();
  };
  const closeOrders = () => {
    if (atHome && window.history.state?.kridhaMenu) window.history.back();
    setShowOrders(false);
  };
  /** What Back does before it goes to the home page; true when that was all. */
  const backFromOrder = useRef(() => false);
  useEffect(() => {
    const back = () => {
      if (playingRef.current || backFromOrder.current()) return; // the games close by themselves
      setAtHome(true);
      setShowOrders(false);
      setShowCart(false);
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  /** Ids of the items that sell most, best first (worked out by the admin's screen). */
  const [lovedIds, setLovedIds] = useState<string[]>([]);

  const [menu, setMenu] = useState<MenuItem[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const searchBox = useRef<HTMLInputElement>(null);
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
  const [cart, setCart] = useState(() => loadCart(code).cart);
  /** The customer's note for an item in the cart, by item id. */
  const [itemNotes, setItemNotes] = useState(() => loadCart(code).notes);
  const [showCart, setShowCart] = useState(false);
  const openCart = () => {
    catchBack();
    setShowCart(true);
  };
  const closeCart = () => {
    if (atHome && window.history.state?.kridhaMenu) window.history.back();
    setShowCart(false);
  };
  /** Dine-in or Takeaway: asked again for every order. */
  const [service, setService] = useState(() => loadCart(code).service);
  useEffect(() => saveCart(code, { cart, notes: itemNotes, service }), [code, cart, itemNotes, service]);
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

  useEffect(() => {
    if (table && session) saveVisitTable(code);
  }, [table, session, code]);

  // From the moment the customer is on the menu (name and number given) until an order is sent,
  // the café's seat map shows this table as "QR order". Paying by UPI keeps it there until paid.
  const onMenu = !!table && !!session && !requestId;
  useEffect(() => (onMenu && table && session ? startPresence(table.id, code, { name: session.name, phone: session.phone }) : undefined), [onMenu, table, code, session?.name, session?.phone]);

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
  useEffect(() => {
    if (showOrders) readSaved();
  }, [showOrders, readSaved]);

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
    const live = loadSession();
    if (live && live.id !== session?.id) {
      setSession(live); // started again in the app or another tab meanwhile
      return;
    }
    clearSession();
    setAtHome(true);
    setSession(null);
    setRequestId(null);
    setRequest(null);
    setPayAmount(null);
  };

  // Ask for the number again when the visit is over (SESSION_MS), also when the page was left in the background.
  // Never while an order is being sent, paid or shown: only once the customer leaves that screen.
  // Nor while My orders is open with an order on its way: the customer is watching it.
  const busyOrdering = sending || !!requestId || (showOrders && onTheWay.length > 0);
  useEffect(() => {
    busyRef.current = sending || !!requestId;
    return () => {
      busyRef.current = false;
    };
  }, [sending, requestId, busyRef]);
  useEffect(() => {
    if (!session || busyOrdering || inApp) return; // the app renews it with the next order
    const check = () => {
      if (Date.now() >= session.expiresAt) endSession();
    };
    const timer = setTimeout(check, Math.max(0, session.expiresAt - Date.now()));
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [session, busyOrdering, inApp]);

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
    if (!inApp && Date.now() >= session.expiresAt) {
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
      let visitId = session.id;
      if (Date.now() >= session.expiresAt) {
        const next = await startSession(session.phone, session.name ?? '');
        setSession(next);
        visitId = next.id;
      }
      const request = {
        tableId: table.id,
        code,
        sessionId: visitId,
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
      catchBack();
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

  // the phone's Back button: a finished order screen gives way to the home page; one being sent or paid stays
  backFromOrder.current = () => {
    if (showCart) {
      setShowCart(false);
      if (!atHome) catchBack(); // the next Back leaves the menu
      return true;
    }
    if (!requestId || showOrders) return false;
    if (!request || request.status === 'pending' || request.status === 'awaiting_payment') {
      catchBack();
      return true;
    }
    startAgain();
    return false;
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

  const placed = request?.status === 'accepted';
  const page = (children: React.ReactNode) => (
    <Shell>
      {children}
      {/* the order's own pages have a card for it; not while paying */}
      {onPlay && !showOrders && !placed && !(requestId && payAmount !== null) && <GamesButton onPlay={onPlay} at={!session ? 'top' : !requestId && count > 0 ? 'aboveCart' : 'bottom'} />}
    </Shell>
  );

  /** Every screen except the menu swings in; `name` tells one screen from the next. */
  const screen = (name: string, children: React.ReactNode) =>
    page(
      <div key={name} className="c3d-screen flex-1 flex flex-col">
        {children}
      </div>
    );

  const centered = (children: React.ReactNode) =>
    page(<div className="flex-1 flex flex-col items-center justify-center text-center px-8 gap-3">{children}</div>);

  if (table === undefined || (table && !session && !askName)) {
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
        <p className="text-sm text-night-511">Please scan the QR code on your table again.</p>
        <ActionButton type="button" onClick={onScan} className="mt-3">
          <QrCode className="w-5 h-5" />
          <span>Scan QR code</span>
        </ActionButton>
      </>
    );
  }

  if (!session) {
    return screen('phone', <PhoneGate tableName={table.name} onStart={setSession} onScan={inApp ? onScan : undefined} />);
  }

  if (showOrders) {
    return screen('orders', <MyOrders orders={myOrders} onBack={closeOrders} onPlay={onPlay} />);
  }

  if (requestId) {
    const toOrders = () => {
      startAgain();
      openOrders();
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
          onOrders={toOrders}
          onPlay={onPlay}
          onGetApp={onGetApp}
          bill={(() => {
            const past = history.find((o) => o.id === requestId);
            return past ? { order: past, live: request } : undefined;
          })()}
        />
      );
    }
    if (request?.status === 'rejected' || request?.status === 'expired') {
      return screen('failed', <OrderFailedScreen paidOnline={!!request.amount} onMore={startAgain} onOrders={toOrders} />);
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
    return screen('sending', <SendingScreen slow={slow} onMore={startAgain} onOrders={toOrders} />);
  }

  const cartParts = (
    <>
      <AnimatePresence>
        {count > 0 && !showCart && <CartBar count={count} total={total} onOpen={openCart} />}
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
            onClose={closeCart}
            onSubmit={placeOrder}
          />
        )}
      </AnimatePresence>
    </>
  );

  const liveBar = onTheWay.length > 0 && (
    <>
      <LiveOrderBar order={onTheWay[0].order} stage={onTheWay[0].stage} more={onTheWay.length - 1} onOpen={openOrders} />
      <div className="mx-4 mt-2 empty:hidden">
        <NotifyButton />
      </div>
    </>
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
          onScan={inApp ? onScan : undefined}
          onChangeNumber={
            inApp
              ? () => {
                  clearSession();
                  setAskName(true);
                  setSession(null);
                }
              : undefined
          }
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
          onSearch={() => {
            // drawn at once: a phone opens its keyboard only while the tap is still going on
            flushSync(() => {
              leaveHome();
              openAll();
            });
            searchBox.current?.focus();
          }}
          onOrders={openOrders}
        />
        {cartParts}
      </>
    );
  }

  const showingAll = browseAll && !query && categories.length > 1;
  const ItemView = layout === 'grid' ? MenuItemBox : MenuItemCard;
  const shownCategory = query ? visible[0]?.category : activeCategory;

  const sign = query ? `Results for “${search.trim()}”` : showingAll ? 'Our menu' : (activeCategory || '').toLowerCase();

  return page(
    <div className="flex-1 flex flex-col bg-night-227 text-white">
      <header>
        <div className="flex items-center justify-between gap-2 px-5 pt-5">
          <div className="flex items-center gap-3">
            <button
              aria-label="Home"
              onClick={() => {
                if (window.history.state?.kridhaMenu) window.history.back();
                setAtHome(true);
                toTop();
              }}
              className="w-11 h-11 shrink-0 rounded-lg bg-white/10 flex items-center justify-center text-glow-924"
            >
              <House className="w-5 h-5" />
            </button>
            <Wordmark className="text-3xl leading-none" />
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <TableChip name={table.name} />
            <LanguageSwitch shortOnPhone className="h-10! min-w-10 justify-center" />
          </div>
        </div>

        {/* the open category as a lit sign, its product standing on the counter; it turns with the finger */}
        <div className="relative h-44 px-5">
          <FestiveFalling behindText />
          <span aria-hidden className="absolute right-8 bottom-2 h-32 w-32 rounded-full bg-glow-881/20 blur-3xl" />
          <Stage3D
            view={categoryView(shownCategory)}
            order={categories.indexOf(shownCategory ?? '')}
            ready={menu !== null}
            className="absolute right-0 inset-y-0 w-[44%]"
            fallback={
              shownCategory && (
                // a still of the same product
                <img src={`/images/icons/${categoryView(shownCategory)}.webp`} alt="" className="h-full w-full object-contain" />
              )
            }
          />
          <div className="relative flex h-full w-[58%] flex-col justify-center">
            <motion.h1
              key={query ? 'search' : sign}
              initial={{ opacity: 0.2 }}
              animate={{ opacity: [0.2, 1, 0.5, 1] }}
              transition={{ duration: 0.5 }}
              className={`cafe-sign font-semibold leading-tight break-words ${query ? 'text-2xl' : 'text-[2rem] capitalize'}`}
              style={DISPLAY_FONT}
            >
              {sign}
            </motion.h1>
            {menu !== null && (
              <p className="mt-2 text-sm font-semibold text-night-855">
                {showingAll ? `${categories.length} categories` : `${visible.length} ${visible.length === 1 ? 'item' : 'items'}`}
              </p>
            )}
          </div>
        </div>
        <div className="cafe-light mx-5" />

        <div className="flex items-stretch gap-3 px-5 pt-5">
          <label className="cafe-step flex flex-1 min-w-0 items-center gap-3 rounded-lg px-4">
            <Search className="w-5 h-5 shrink-0 text-glow-881" />
            <input
              ref={searchBox}
              enterKeyHint="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shakes, coffee, snacks…"
              className="flex-1 min-w-0 bg-transparent py-3 text-base outline-none placeholder:text-night-706"
            />
            {search && (
              <button type="button" aria-label="Clear search" onClick={() => setSearch('')} className="-mr-3 flex h-10 w-10 shrink-0 items-center justify-center text-night-855">
                <X className="w-5 h-5" />
              </button>
            )}
          </label>
          <button
            aria-label="My orders"
            onClick={openOrders}
            className="relative w-12 shrink-0 rounded-lg bg-white/10 flex items-center justify-center text-glow-924"
          >
            <ClipboardList className="w-5 h-5" />
            {myOrders.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-glow-881 text-night-227 text-xs font-black flex items-center justify-center">
                {myOrders.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {liveBar && <div className="flex flex-col px-1 pt-2">{liveBar}</div>}

      {!query && (
        // the name plates on the café's front, the open one lit
        <nav className="sticky top-0 z-10 mt-2 bg-night-227/95 backdrop-blur-md flex items-center gap-2.5 pl-5 py-3">
          {/* ALL stays put on the left; only the categories beside it scroll */}
          {categories.length > 1 && (
            <button onClick={openAll} aria-pressed={browseAll} className="cafe-plate shrink-0 flex items-center gap-1.5">
              <Layers className="w-4 h-4" />
              <span>ALL</span>
            </button>
          )}
          <div className="flex-1 min-w-0 flex gap-2.5 overflow-x-auto no-scrollbar pr-5 py-2 -my-2">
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
                  aria-pressed={active}
                  className="cafe-plate shrink-0 flex items-center gap-1.5"
                >
                  <span>{c}</span>
                  {inCart && <span className={`w-2 h-2 rounded-full ${active ? 'bg-night-227' : 'bg-glow-881'}`} />}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* room under the list only while the cart bar covers the bottom */}
      <main className={`flex-1 px-5 pt-3 ${count > 0 ? 'pb-32' : 'pb-8'}`}>
        {!loadError && !showingAll && visible.length > 0 && (
          // list or boxes
          <div className="mb-3 flex justify-end gap-1">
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
                className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
                  layout === value ? 'bg-white/15 text-glow-881' : 'text-night-706'
                }`}
              >
                <Icon className="w-5 h-5" />
              </button>
            ))}
          </div>
        )}
        {loadError ? (
          <p className="text-center text-sm text-[#ffb4a2] py-12">Menu could not be loaded. Please order at the counter.</p>
        ) : menu === null ? (
          <MenuSkeleton />
        ) : showingAll ? (
          <div className="space-y-5">
            {categories.map((c, index) => {
              const inside = items.filter((i) => i.category === c);
              return (
                <CategoryBoard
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
          <div className="text-center py-16">
            <Search className="mx-auto mb-3 w-10 h-10 text-night-706" />
            <p className="text-base font-bold text-night-855">No items found.</p>
            {query && (
              <button type="button" onClick={() => setSearch('')} className="mt-4 rounded-lg bg-white/10 px-5 py-3 text-sm font-bold text-glow-924">
                Clear search
              </button>
            )}
          </div>
        ) : (
          <div key={`${query || activeCategory}-${layout}`} className={layout === 'grid' ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
            {visible.map((item, index) => (
              <ItemView key={item.id} item={item} index={index} qty={cart[item.id] || 0} onChange={changeItem} />
            ))}
          </div>
        )}
      </main>

      {cartParts}
    </div>
  );
};
