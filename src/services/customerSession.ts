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

const SESSION_KEY = 'kridha_customer_session';
const HISTORY_KEY = 'kridha_customer_orders';

export interface CustomerSession {
  id: string;
  phone: string;
  expiresAt: number;
}

export interface PastOrder {
  id: string;
  phone: string;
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

export const startSession = async (phone: string): Promise<CustomerSession> => {
  // the time is taken before saving, so the phone never outlives the server's one hour
  const expiresAt = Date.now() + SESSION_MS;
  const ref = await addDoc(collection(db, CUSTOMER_SESSIONS), { phone, createdAt: serverTimestamp() });
  const session = { id: ref.id, phone, expiresAt };
  write(SESSION_KEY, session);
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
