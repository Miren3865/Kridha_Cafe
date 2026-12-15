import { doc, runTransaction, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Order } from '../types';

export interface OrderNumbers {
  token: number;
  bill: number;
}

/** How long to wait for the server before saving the order on this device only. */
const SERVER_WAIT_MS = 6000;

/**
 * Saves a new order together with its token and bill number.
 *
 * The numbers are taken in the same server transaction that writes the order: when two devices
 * send an order at the same moment, the server accepts one and the other is retried with the
 * next number, so no two orders share one.
 *
 * `known` is the highest number this device has seen. It starts the counters the first time.
 *
 * Without internet a transaction is not possible. The order is then saved on this device with
 * the next number it knows (it syncs later), because an order must never be lost.
 */
export async function saveNewOrder(
  order: Omit<Order, 'orderNumber' | 'billNumber' | 'tokenNumber'>,
  tokenDate: string,
  known: OrderNumbers
): Promise<Order> {
  const orderRef = doc(db, 'orders', order.id);
  const billRef = doc(db, 'counters', 'bill');
  const tokenRef = doc(db, 'counters', `token-${tokenDate}`); // one per day, so it restarts at 12:00 AM

  const withNumbers = ({ token, bill }: OrderNumbers): Order =>
    // JSON drops undefined fields, which Firebase rejects
    JSON.parse(JSON.stringify({ ...order, orderNumber: String(bill), billNumber: bill, tokenNumber: token }));

  let gaveUp = false;
  const onServer = runTransaction(
    db,
    async (tx) => {
      const [saved, billSnap, tokenSnap] = await Promise.all([tx.get(orderRef), tx.get(billRef), tx.get(tokenRef)]);
      // Already saved on this device after a long wait: its printed numbers must not change
      if (gaveUp || saved.exists()) throw new Error('Order already saved on this device');

      const bill = Math.max(Number(billSnap.data()?.value) || 0, known.bill) + 1;
      const token = Math.max(Number(tokenSnap.data()?.value) || 0, known.token) + 1;
      const numbered = withNumbers({ token, bill });
      tx.set(orderRef, numbered);
      tx.set(billRef, { value: bill });
      tx.set(tokenRef, { value: token });
      return numbered;
    },
    { maxAttempts: 20 }
  );

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    if (!navigator.onLine) throw new Error('No internet');
    return await Promise.race([
      onServer,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('The server did not answer in time')), SERVER_WAIT_MS);
      }),
    ]);
  } catch (err) {
    gaveUp = true;
    onServer.catch(() => {}); // its late failure is expected
    if ((err as { code?: string })?.code === 'permission-denied') throw err;
    console.warn('Order number taken on this device:', err);
    const numbered = withNumbers({ token: known.token + 1, bill: known.bill + 1 });
    setDoc(orderRef, numbered).catch(console.error); // resolves only once it has synced
    return numbered;
  } finally {
    clearTimeout(timer);
  }
}
