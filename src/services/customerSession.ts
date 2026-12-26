/**
 * The customer's visit on their own phone: mobile number for 45 minutes, and the orders placed from
 * this phone in the last 24 hours (the café keeps every order by number, see customerHistory.ts).
 */
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

export const CUSTOMER_SESSIONS = 'customerSessions';
/** After this the customer confirms name and number again. The database rules allow up to one hour. */
export const SESSION_MS = 45 * 60 * 1000;
/** An order with no answer yet is looked at as "just sent" for this long; after that it was never placed. */
const SENT_MS = 10 * 60 * 1000;
/** How far back "My orders" goes. */
export const HISTORY_MS = 24 * 60 * 60 * 1000;
/** The newest orders kept on the phone. */
const HISTORY_MAX = 300;
export const PHONE_PATTERN = /^[6-9][0-9]{9}$/;
export const NAME_MAX = 30;

/** Trims and joins spaces; letters of any language are fine. */
export const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
export const isValidName = (name: string) => cleanName(name).length >= 2;

const SESSION_KEY = 'kridha_customer_session';
const HISTORY_KEY = 'kridha_customer_orders';
const TABLE_KEY = 'kridha_customer_table'; // secret code of the table this visit is at
const LAST_VISIT_KEY = 'kridha_customer_last'; // name and number, filled in on the next visit

export interface CustomerSession {
  id: string;
  phone: string;
  /** Missing in visits started before names were asked. */
  name?: string;
  expiresAt: number;
}

export interface PastOrder {
  id: string;
  phone: string;
  name?: string;
  tableName: string;
  placedAt: number;
  items: { name: string; quantity: number; price: number; note?: string }[];
  total: number;
  /** Saved by the counter with the order, for the bill when its live status is gone. */
  orderNumber?: string;
  tokenNumber?: number;
  paidOnline?: boolean;
}

const read = <T,>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // private browsing with storage blocked: the visit simply is not remembered
  }
};

export const loadSession = (): CustomerSession | null => {
  const session = read<CustomerSession>(SESSION_KEY);
  return session && session.expiresAt > Date.now() ? session : null;
};

export const loadLastVisit = (): { name: string; phone: string } => {
  const last = read<{ name?: string; phone?: string }>(LAST_VISIT_KEY);
  return { name: last?.name || '', phone: last?.phone || '' };
};

export const startSession = async (phone: string, name: string): Promise<CustomerSession> => {
  const expiresAt = Date.now() + SESSION_MS;
  const ref = await addDoc(collection(db, CUSTOMER_SESSIONS), { phone, createdAt: serverTimestamp() });
  const session = { id: ref.id, phone, name: cleanName(name), expiresAt };
  write(SESSION_KEY, session);
  write(LAST_VISIT_KEY, { name: session.name, phone });
  return session;
};

/** Starts a visit with the name and number given last time; null when this phone has none. Throws without an answer in 8 seconds. */
export const startKnownSession = (): Promise<CustomerSession> | null => {
  const { name, phone } = loadLastVisit();
  if (!isValidName(name) || !PHONE_PATTERN.test(phone)) return null;
  return Promise.race([
    startSession(phone, name),
    new Promise<never>((_, fail) => setTimeout(() => fail(new Error('No answer')), 8000)),
  ]);
};

export const clearSession = () => write(SESSION_KEY, null);

/** The last stage told to the customer, by order id (written by OrderTracker.tsx). */
export const TOLD_KEY = 'kridha_order_stages';
/** Orders from this long ago are no longer followed on the menu. */
export const FOLLOW_MS = 3 * 60 * 60 * 1000;
/** An order placed from this phone that is not complete yet, as far as this phone knows. */
export const hasOpenOrder = (): boolean => {
  const told = read<Record<string, string | null>>(TOLD_KEY) ?? {};
  return loadHistory().some((o) => {
    const age = Date.now() - o.placedAt;
    // no stage yet: just sent, or never placed
    return told[o.id] ? told[o.id] !== 'completed' && age < FOLLOW_MS : age < SENT_MS;
  });
};

/** The table of the visit or order still going on, so the app opens on it again without a new scan. '' when there is none. */
export const loadVisitTable = (): string => ((loadSession() || hasOpenOrder()) && read<string>(TABLE_KEY)) || '';
export const saveVisitTable = (code: string) => write(TABLE_KEY, code || null);

/** Tells when the app or a website tab on this phone changed the visit or its orders. They share one storage (not on iPhone). */
export const onVisitChanged = (tell: () => void) => {
  const look = (e: StorageEvent) => {
    if (e.key === SESSION_KEY || e.key === HISTORY_KEY) tell();
  };
  window.addEventListener('storage', look);
  return () => window.removeEventListener('storage', look);
};

export const isRecent = (order: PastOrder) => Date.now() - order.placedAt < HISTORY_MS;

export const loadHistory = (): PastOrder[] =>
  (read<PastOrder[]>(HISTORY_KEY) || []).filter(isRecent);

/** Takes an order off this phone's list: one the customer backed out of before paying. */
export const removeFromHistory = (id: string): PastOrder[] => {
  const history = loadHistory().filter((o) => o.id !== id);
  write(HISTORY_KEY, history);
  return history;
};

export const addToHistory = (order: PastOrder): PastOrder[] => {
  const history = [order, ...loadHistory()].slice(0, HISTORY_MAX);
  write(HISTORY_KEY, history);
  return history;
};
