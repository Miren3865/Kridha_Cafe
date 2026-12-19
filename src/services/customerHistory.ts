/**
 * Every table QR order, kept for good under the customer's mobile number:
 * customerHistory/{phone}/visits/{QR request id}. The counter writes it when it places the order;
 * the customer's phone reads it when that number is entered, on any phone.
 *
 * Anyone who types a number can read its orders and name: the café chose this over an OTP.
 */
import { collection, doc, getDocs, limit, orderBy, query, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { Order } from '../types';
import { PHONE_PATTERN, PastOrder } from './customerSession';

export const CUSTOMER_HISTORY = 'customerHistory';
const VISITS = 'visits';
/** At most this many orders are read at a time (the database rules allow no more). */
export const HISTORY_PAGE = 100;

const visits = (phone: string) => collection(db, CUSTOMER_HISTORY, phone, VISITS);

/** When the order was placed: from its id (ord-<time>-…), else now. */
const placedAt = (order: Order) => Number(/^ord-(\d{12,})/.exec(order.id)?.[1]) || Date.now();

/** Saves a placed QR order under the customer's number; true when saved. Never stops the order if it fails. */
export const saveVisit = (order: Order, at = placedAt(order)): Promise<boolean> => {
  const phone = order.customerPhone;
  if (!phone || !PHONE_PATTERN.test(phone) || !order.qrRequestId) return Promise.resolve(true);
  const name = order.customerName && order.customerName !== phone ? order.customerName : undefined;
  const visit: PastOrder = {
    id: order.qrRequestId,
    phone,
    name,
    tableName: order.tableNumber,
    placedAt: at,
    items: order.items.map((i) => ({ name: i.name, quantity: i.quantity, price: i.price, note: i.notes })),
    total: order.total,
    orderNumber: order.orderNumber,
    tokenNumber: order.tokenNumber,
    paidOnline: order.paidOnline || undefined,
  };
  // JSON drops undefined fields, which Firebase rejects
  return setDoc(doc(visits(phone), visit.id), JSON.parse(JSON.stringify(visit))).then(
    () => true,
    (err) => {
      console.error('Could not save the order to the customer history:', err);
      return false;
    }
  );
};

/** The orders of a mobile number placed after `since`, newest first. Empty when they cannot be read. */
export const loadVisits = async (phone: string, count = HISTORY_PAGE, since = 0): Promise<PastOrder[]> => {
  try {
    const snap = await getDocs(query(visits(phone), where('placedAt', '>', since), orderBy('placedAt', 'desc'), limit(count)));
    return snap.docs.map((d) => ({ ...(d.data() as PastOrder), id: d.id, phone }));
  } catch (err) {
    console.warn('Past orders could not be read:', err);
    return [];
  }
};

/** The name used with this number last time, or ''. */
export const lastNameOf = async (phone: string) => (await loadVisits(phone, 1))[0]?.name || '';
