/**
 * The customer's visit on their own phone: mobile number for one hour, and the orders
 * placed from this phone during the last 24 hours.
 */
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

export const CUSTOMER_SESSIONS = 'customerSessions';
export const SESSION_MS = 60 * 60 * 1000;
export const HISTORY_MS = 24 * 60 * 60 * 1000;
export const PHONE_PATTERN = /^[6-9][0-9]{9}$/;
export const NAME_MAX = 30;

/** Trims and joins spaces; letters of any language are fine. */
export const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
export const isValidName = (name: string) => cleanName(name).length >= 2;

const SESSION_KEY = 'kridha_customer_session';
const HISTORY_KEY = 'kridha_customer_orders';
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
  items: { name: string; quantity: number; price: number }[];
  total: number;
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
  // the time is taken before saving, so the phone never outlives the server's one hour
  const expiresAt = Date.now() + SESSION_MS;
  const ref = await addDoc(collection(db, CUSTOMER_SESSIONS), { phone, createdAt: serverTimestamp() });
  const session = { id: ref.id, phone, name: cleanName(name), expiresAt };
  write(SESSION_KEY, session);
  write(LAST_VISIT_KEY, { name: session.name, phone });
  return session;
};

export const clearSession = () => write(SESSION_KEY, null);

export const loadHistory = (): PastOrder[] =>
  (read<PastOrder[]>(HISTORY_KEY) || []).filter((o) => o.placedAt > Date.now() - HISTORY_MS);

export const addToHistory = (order: PastOrder): PastOrder[] => {
  const history = [order, ...loadHistory()];
  write(HISTORY_KEY, history);
  return history;
};
