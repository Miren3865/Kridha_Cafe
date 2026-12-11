import React, { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, doc, getDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { CheckCircle2, Clock, Minus, Plus, Search, ShoppingBag, X, XCircle } from 'lucide-react';
import { db } from '../../firebase';
import { INITIAL_TABLES } from '../../data/initialData';
import {
  CUSTOMER_ORDERS,
  CustomerOrder,
  PAYMENT_SETTINGS_ID,
  PUBLIC_SETTINGS,
  PaymentSettings,
  TABLE_CODES,
  TABLE_CODE_PATTERN,
  UPI_ID_PATTERN,
} from '../../services/customerOrders';
import { MENU_CATEGORIES, MenuItem, Table } from '../../types';
import { getMenuItemImage } from '../../utils/menuImages';
import { CustomerSession, addToHistory, clearSession, loadHistory, loadSession } from '../../services/customerSession';
import { PhoneGate } from './PhoneGate';
import { MyOrders } from './MyOrders';
import { PayScreen } from './PayScreen';

const MAX_QTY = 20;
const MAX_LINES = 40;

/** The menu a customer sees after scanning the QR code on a table. No login. */
export const CustomerApp: React.FC<{ code: string }> = ({ code }) => {
  const [session, setSession] = useState<CustomerSession | null>(loadSession);
  const [history, setHistory] = useState(loadHistory);
  const [showOrders, setShowOrders] = useState(false);
  // undefined while the code is being checked, null if it is not a valid table code
  const [table, setTable] = useState<Table | null | undefined>(undefined);

  const [menu, setMenu] = useState<MenuItem[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [showCart, setShowCart] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [requestId, setRequestId] = useState<string | null>(null);
  const [request, setRequest] = useState<CustomerOrder | null>(null);
  const [slow, setSlow] = useState(false);
  const [payment, setPayment] = useState<PaymentSettings | null>(null);
  /** The amount of the order on the Pay screen (online payment only). */
  const [payAmount, setPayAmount] = useState<number | null>(null);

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
    const timer = setTimeout(() => setSlow(true), 60_000);
    return () => clearTimeout(timer);
  }, [requestId]);

  useEffect(() => {
    document.title = 'Kridha | Order from your table';
    return onSnapshot(
      collection(db, 'menuItems'),
      (snap) => setMenu(snap.docs.map((d) => ({ ...(d.data() as MenuItem), id: d.id }))),
      () => setLoadError(true)
    );
  }, []);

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

  const endSession = () => {
    clearSession();
    setSession(null);
    setCart({});
    setShowCart(false);
    setShowOrders(false);
    setRequestId(null);
    setRequest(null);
    setPayAmount(null);
  };

  // Ask for the number again after one hour, also when the page was left in the background.
  useEffect(() => {
    if (!session) return;
    const check = () => {
      if (Date.now() >= session.expiresAt) endSession();
    };
    const timer = setTimeout(check, Math.max(0, session.expiresAt - Date.now()));
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [session]);

  const items = useMemo(() => (menu ?? []).filter((i) => i.available && i.price > 0), [menu]);

  const categories = useMemo(() => {
    const present = new Set<string>(items.map((i) => i.category));
    const known: string[] = MENU_CATEGORIES.filter((c) => present.has(c));
    return [...known, ...[...present].filter((c) => !known.includes(c))];
  }, [items]);

  const activeCategory = categories.includes(category) ? category : categories[0];
  const query = search.trim().toLowerCase();
  const visible = items.filter((i) =>
    query ? i.name.toLowerCase().includes(query) : i.category === activeCategory
  );

  const lines = items.filter((i) => cart[i.id] > 0);
  const count = lines.reduce((n, i) => n + cart[i.id], 0);
  const total = lines.reduce((n, i) => n + cart[i.id] * i.price, 0);

  const change = (id: string, delta: number) => {
    setSendError('');
    setCart((prev) => {
      const qty = Math.min(MAX_QTY, Math.max(0, (prev[id] || 0) + delta));
      const next = { ...prev, [id]: qty };
      if (qty === 0) delete next[id];
      return Object.keys(next).length > MAX_LINES ? prev : next;
    });
  };

  const placeOrder = async () => {
    if (!table || !session || lines.length === 0 || sending) return;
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
      const ref = await addDoc(collection(db, CUSTOMER_ORDERS), {
        tableId: table.id,
        code,
        sessionId: session.id,
        phone: session.phone,
        items: lines.map((i) => ({ menuItemId: i.id, quantity: cart[i.id] })),
        createdAt: serverTimestamp(),
        ...(payOnline ? { status: 'awaiting_payment', amount: total } : { status: 'pending' }),
      });
      setHistory(
        addToHistory({
          id: ref.id,
          phone: session.phone,
          tableName: table.name,
          placedAt: Date.now(),
          items: lines.map((i) => ({ name: i.name, quantity: cart[i.id], price: i.price })),
          total,
        })
      );
      setRequest(null);
      setPayAmount(payOnline ? total : null);
      setRequestId(ref.id);
      setCart({});
      setShowCart(false);
    } catch (err) {
      console.error(err);
      // the server refuses a session older than one hour even if this phone's clock disagrees
      if ((err as { code?: string }).code === 'permission-denied') endSession();
      else setSendError('Order could not be sent. Please order at the counter.');
    } finally {
      setSending(false);
    }
  };

  const startAgain = () => {
    setRequestId(null);
    setRequest(null);
    setPayAmount(null);
  };

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-[#14251f] flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-[#fbf6ea] flex flex-col text-[#1f2d27]">{children}</div>
    </div>
  );

  const message = (icon: React.ReactNode, title: string, text: string, action?: React.ReactNode) =>
    shell(
      <div className="flex-1 flex flex-col items-center justify-center text-center px-8 gap-3">
        {icon}
        <h1 className="text-2xl font-extrabold">{title}</h1>
        <p className="text-sm text-[#5c6b63]">{text}</p>
        {action}
      </div>
    );

  if (table === undefined) {
    return shell(<p className="m-auto text-sm text-[#8a968f]">Loading…</p>);
  }

  if (!table) {
    return message(<XCircle className="w-14 h-14 text-rose-500" />, 'Table not found', 'Please scan the QR code on your table again.');
  }

  if (!session) {
    return shell(<PhoneGate tableName={table.name} onStart={setSession} />);
  }

  const myOrders = history.filter((o) => o.phone === session.phone);

  if (showOrders) {
    return shell(<MyOrders orders={myOrders} onBack={() => setShowOrders(false)} />);
  }

  if (requestId) {
    const again = (
      <div className="mt-4 flex gap-3">
        <button onClick={startAgain} className="px-6 py-3 rounded-full bg-[#14251f] text-[#f4d58d] font-bold text-sm">
          Order more
        </button>
        <button
          onClick={() => {
            startAgain();
            setShowOrders(true);
          }}
          className="px-6 py-3 rounded-full border-2 border-[#14251f] font-bold text-sm"
        >
          My Orders
        </button>
      </div>
    );
    if (request?.status === 'accepted') {
      return message(
        <CheckCircle2 className="w-16 h-16 text-emerald-600" />,
        'Order placed!',
        request.paidVia
          ? `${table.name}. Payment received. Your order is in the kitchen.`
          : `${table.name}. Your order is in the kitchen. Please pay at the counter.`,
        <>
          {request.tokenNumber != null && (
            <div className="mt-3 px-10 py-5 rounded-3xl bg-white border-2 border-dashed border-[#c9a24b]">
              <div className="text-[11px] font-bold tracking-[0.25em] text-[#8a7a52]">TOKEN</div>
              <div className="text-5xl font-black">{request.tokenNumber}</div>
            </div>
          )}
          {again}
        </>
      );
    }
    if (request?.status === 'rejected' || request?.status === 'expired') {
      return message(
        <XCircle className="w-14 h-14 text-rose-500" />,
        'Order not placed',
        request.amount
          ? 'Payment was not received. If money was deducted, please show the payment at the counter.'
          : 'Please try again or order at the counter.',
        again
      );
    }
    const amountToPay = request?.amount ?? payAmount;
    if (payment && amountToPay && (request?.status ?? 'awaiting_payment') === 'awaiting_payment' && payAmount !== null) {
      return shell(
        <PayScreen settings={payment} amount={amountToPay} orderId={requestId} tableName={table.name} onBack={startAgain} />
      );
    }
    return message(
      <Clock className="w-14 h-14 text-[#c9a24b] animate-pulse" />,
      'Sending to counter…',
      slow
        ? 'This is taking longer than usual. Please tell our staff at the counter.'
        : 'Keep this page open. If it takes more than a minute, please tell our staff.',
      slow ? again : undefined
    );
  }

  const stepper = (item: MenuItem) =>
    cart[item.id] ? (
      <div className="flex items-center gap-3 rounded-full bg-[#14251f] text-[#f4d58d] px-2 py-1.5">
        <button aria-label={`Remove one ${item.name}`} onClick={() => change(item.id, -1)}>
          <Minus className="w-4 h-4" />
        </button>
        <span className="text-sm font-black w-4 text-center">{cart[item.id]}</span>
        <button aria-label={`Add one ${item.name}`} onClick={() => change(item.id, 1)}>
          <Plus className="w-4 h-4" />
        </button>
      </div>
    ) : (
      <button
        onClick={() => change(item.id, 1)}
        className="px-5 py-1.5 rounded-full border-2 border-[#14251f] text-xs font-black tracking-wider"
      >
        ADD
      </button>
    );

  return shell(
    <>
      <header className="bg-[#14251f] text-[#fbf6ea] px-5 pt-6 pb-5 rounded-b-[2rem]">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-[#f4d58d]">Kridha</h1>
            <p className="text-xs text-[#a9beb2]">Order from your table</p>
          </div>
          <span className="px-4 py-2 rounded-full bg-[#f4d58d] text-[#14251f] text-sm font-black">{table.name}</span>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs">
          <span className="text-[#a9beb2]">+91 {session.phone}</span>
          <button onClick={() => setShowOrders(true)} className="font-black text-[#f4d58d] underline underline-offset-4">
            My Orders{myOrders.length > 0 ? ` (${myOrders.length})` : ''}
          </button>
        </div>
        <div className="relative mt-3">
          <Search className="w-4 h-4 absolute left-4 top-3 text-[#6d8579]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shakes, coffee, snacks"
            className="w-full pl-11 pr-4 py-2.5 rounded-full bg-white/10 text-sm text-white placeholder-[#8fa79b] outline-none focus:bg-white/15"
          />
        </div>
      </header>

      {!query && (
        <nav className="sticky top-0 z-10 bg-[#fbf6ea] flex gap-2 overflow-x-auto no-scrollbar px-4 py-3">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold ${
                c === activeCategory ? 'bg-[#c9a24b] text-white' : 'bg-[#efe6d0] text-[#5c6b63]'
              }`}
            >
              {c}
            </button>
          ))}
        </nav>
      )}

      <main className="flex-1 px-4 pt-1 pb-28 space-y-3">
        {loadError ? (
          <p className="text-center text-sm text-rose-600 py-12">Menu could not be loaded. Please order at the counter.</p>
        ) : menu === null ? (
          <p className="text-center text-sm text-[#8a968f] py-12">Loading menu…</p>
        ) : visible.length === 0 ? (
          <p className="text-center text-sm text-[#8a968f] py-12">No items found.</p>
        ) : (
          visible.map((item) => (
            <article key={item.id} className="flex items-center gap-3 bg-white rounded-3xl p-3 shadow-sm">
              <img src={getMenuItemImage(item)} alt="" loading="lazy" className="w-20 h-20 rounded-2xl object-cover shrink-0" />
              <div className="flex-1 min-w-0">
                <h2 className="text-sm font-extrabold leading-snug break-words">{item.name}</h2>
                {item.description && <p className="text-[11px] text-[#8a968f] truncate">{item.description}</p>}
                <div className="flex items-center justify-between mt-2">
                  <span className="text-base font-black text-[#9a7423]">₹{item.price}</span>
                  {stepper(item)}
                </div>
              </div>
            </article>
          ))
        )}
      </main>

      {count > 0 && !showCart && (
        <div className="fixed bottom-0 inset-x-0 mx-auto max-w-md p-4">
          <button
            onClick={() => setShowCart(true)}
            className="w-full flex items-center justify-between bg-[#14251f] text-[#fbf6ea] rounded-full px-6 py-4 shadow-xl"
          >
            <span className="flex items-center gap-2 text-sm font-bold">
              <ShoppingBag className="w-5 h-5 text-[#f4d58d]" />
              {count} item{count > 1 ? 's' : ''} • ₹{total}
            </span>
            <span className="text-sm font-black text-[#f4d58d]">View order →</span>
          </button>
        </div>
      )}

      {showCart && (
        <div className="fixed inset-0 z-20 bg-black/50 flex items-end justify-center" onClick={() => setShowCart(false)}>
          <div className="w-full max-w-md max-h-[85vh] flex flex-col bg-[#fbf6ea] rounded-t-[2rem]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 pt-5 pb-3">
              <h2 className="text-lg font-black">Your order • {table.name}</h2>
              <button aria-label="Close" onClick={() => setShowCart(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 space-y-3">
              {lines.length === 0 && <p className="text-sm text-[#8a968f] py-6 text-center">Your order is empty.</p>}
              {lines.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold break-words">{item.name}</div>
                    <div className="text-xs text-[#8a968f]">₹{item.price * cart[item.id]}</div>
                  </div>
                  {stepper(item)}
                </div>
              ))}
            </div>
            <div className="p-5 space-y-3">
              <div className="flex justify-between text-base font-black">
                <span>Total</span>
                <span>₹{total}</span>
              </div>
              {sendError && <p className="text-xs font-bold text-rose-600">{sendError}</p>}
              <button
                onClick={placeOrder}
                disabled={sending || lines.length === 0}
                className="w-full py-4 rounded-full bg-[#c9a24b] text-white text-sm font-black tracking-wider disabled:opacity-50"
              >
                {sending ? 'SENDING…' : payOnline ? `PAY ₹${total}` : 'PLACE ORDER'}
              </button>
              <p className="text-center text-[11px] text-[#8a968f]">
                {payOnline ? 'Pay by UPI: GPay, PhonePe, Paytm or any UPI app' : 'Payment at the counter'}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
