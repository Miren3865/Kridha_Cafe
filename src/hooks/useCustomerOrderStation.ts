import { useCallback, useEffect, useRef, useState } from 'react';
import { collection, doc, getDocFromServer, onSnapshot, query, runTransaction, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import {
  CUSTOMER_ORDERS,
  CUSTOMER_ORDER_MAX_AGE_MS,
  CustomerOrder,
  CustomerOrderStatus,
  PAYMENT_WINDOW_MS,
  cleanNote,
  serviceNote,
} from '../services/customerOrders';
import { saveVisit } from '../services/customerHistory';
import { checkPaytmPayment, loadPaytmMid, samePaise } from '../services/paymentCheck';
import { CreateOrderParams, MenuItem, Order, OrderItem, Table } from '../types';

interface Options {
  enabled: boolean;
  /** The Auto-Print Station takes the order first; other PCs wait a moment for it. */
  isStation: boolean;
  /** Called on the screen that placed the order, to print KOT and bill. */
  onPlaced: (order: Order) => void;
  tables: Table[];
  menuItems: MenuItem[];
  createOrder: (params: CreateOrderParams) => Promise<Order>;
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

/** How often the counter PC asks Paytm about orders waiting for payment. */
const CHECK_EVERY_MS = 5000;

/**
 * Builds order items from our own menu. Returns null if anything in the request is not orderable.
 * An order that is already paid is kept even if an item was switched off meanwhile.
 */
const toOrderItems = (request: CustomerOrder, menuItems: MenuItem[], paid = false): OrderItem[] | null => {
  if (!Array.isArray(request.items) || request.items.length === 0) return null;
  const result: OrderItem[] = [];
  for (const line of request.items) {
    const item = menuItems.find((m) => m.id === line?.menuItemId);
    const quantity = line?.quantity;
    if (!item || (!paid && !item.available) || !(item.price > 0)) return null;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) return null;
    const notes = cleanNote(line.note);
    result.push({ menuItemId: item.id, name: item.name, price: item.price, quantity, ...(notes && { notes }) });
  }
  return result;
};

const totalOf = (items: OrderItem[]) => items.reduce((sum, i) => sum + i.price * i.quantity, 0);

/** Moves a request on from one status, so two counter screens can never place the same order twice. */
const claim = (id: string, from: CustomerOrderStatus, status: CustomerOrderStatus, extra: Record<string, unknown> = {}) =>
  runTransaction(db, async (tx) => {
    const ref = doc(db, CUSTOMER_ORDERS, id);
    const snap = await tx.get(ref);
    if (!snap.exists() || snap.data().status !== from) return false;
    tx.update(ref, { status, ...extra });
    return true;
  });

const ageOf = (request: CustomerOrder) => Date.now() - (request.createdAt?.toMillis() ?? Date.now());

/**
 * Runs on logged-in PC screens: turns orders sent from table QR codes into normal orders.
 * Orders paid online wait in "Payment pending" until the payment is confirmed: automatically
 * on the Auto-Print Station (Paytm for Business), when Google Pay tells the customer's phone it is done,
 * or by staff with Mark Paid.
 */
export function useCustomerOrderStation(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  const handled = useRef(new Set<string>());
  const awaitingRef = useRef(new Map<string, CustomerOrder>());
  const checking = useRef(new Set<string>());
  const [awaiting, setAwaiting] = useState<CustomerOrder[]>([]);
  /** Why an order was not placed automatically, shown to staff next to it. */
  const [notes, setNotes] = useState<Record<string, string>>({});

  /** Shows the open list again (oldest first). */
  const publish = () =>
    setAwaiting(
      [...awaitingRef.current.values()].sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0))
    );

  /**
   * Takes an order off "Payment pending" at once. The live listener does this too, but with the
   * offline cache it can be late, which left the box on screen until a refresh.
   */
  const drop = (id: string) => {
    if (awaitingRef.current.delete(id)) publish();
  };

  const note = (id: string, text: string | null) =>
    setNotes((prev) => {
      if ((prev[id] ?? null) === text) return prev;
      const next = { ...prev };
      if (text) next[id] = text;
      else delete next[id];
      return next;
    });

  /** Places a paid request as a real order and prints it. Returns an error text, or null. */
  const placePaid = useCallback(async (request: CustomerOrder, paidVia: 'auto' | 'manual' | 'customer', paymentRef: string | null) => {
    const { tables, menuItems } = latest.current;
    const table = tables.find((t) => t.id === request.tableId);
    const items = toOrderItems(request, menuItems, true);
    if (!table || !items) return 'An item or the table of this order no longer exists. Please take the order by hand.';

    const claimed = await claim(request.id, 'awaiting_payment', 'accepted', { paidVia, paymentRef });
    drop(request.id);
    if (!claimed) return 'This order was already handled.';

    const order = await latest.current.createOrder({
      tableId: table.id,
      items,
      customerName: request.name || request.phone,
      customerPhone: request.phone,
      qrRequestId: request.id,
      notes: serviceNote(request),
      waiterName: 'QR Order',
      printedHere: true,
      paymentMethod: 'upi',
      paidOnline: true,
      checkPayment: paidVia === 'customer',
    });
    latest.current.onPlaced(order);
    void saveVisit(order, request.createdAt?.toMillis());
    if (paidVia === 'customer')
      latest.current.addToast(`QR order from ${table.name}. Check ₹${totalOf(items)} came in your UPI app.`, 'info');
    else latest.current.addToast(`Paid QR order received from ${table.name}`, 'success');
    await updateDoc(doc(db, CUSTOMER_ORDERS, request.id), {
      orderNumber: order.orderNumber,
      tokenNumber: order.tokenNumber ?? null,
    });
    return null;
  }, []);

  useEffect(() => {
    if (!options.enabled) return;

    // Pay at the counter: place at once.
    const handlePending = async (request: CustomerOrder) => {
      if (!latest.current.isStation) await new Promise((resolve) => setTimeout(resolve, 4000));

      const { tables, menuItems } = latest.current;
      if (ageOf(request) > CUSTOMER_ORDER_MAX_AGE_MS) {
        await claim(request.id, 'pending', 'expired');
        return;
      }

      const table = tables.find((t) => t.id === request.tableId);
      const items = toOrderItems(request, menuItems);
      if (!table || !items) {
        await claim(request.id, 'pending', 'rejected');
        return;
      }

      if (!(await claim(request.id, 'pending', 'accepted'))) return;

      const order = await latest.current.createOrder({
        tableId: table.id,
        items,
        customerName: request.name || request.phone,
        customerPhone: request.phone,
        qrRequestId: request.id,
        notes: serviceNote(request),
        waiterName: 'QR Order',
        printedHere: true,
      });
      latest.current.onPlaced(order);
      void saveVisit(order, request.createdAt?.toMillis());
      latest.current.addToast(`QR order received from ${table.name}`, 'info');
      await updateDoc(doc(db, CUSTOMER_ORDERS, request.id), {
        orderNumber: order.orderNumber,
        tokenNumber: order.tokenNumber ?? null,
      });
    };

    // Google Pay told the customer's phone it is done: placed when the right amount was asked for.
    const placeReported = async (request: CustomerOrder) => {
      if (!latest.current.isStation) await new Promise((resolve) => setTimeout(resolve, 4000));
      const items = toOrderItems(request, latest.current.menuItems, true);
      if (!items || !samePaise(request.amount ?? 0, totalOf(items))) {
        note(request.id, 'The amount does not match the order. Check the payment and use Mark Paid or Not Paid.');
        return;
      }
      await placePaid(request, 'customer', null);
    };

    // Paid online: ask Paytm; place only when the right amount was paid for this order.
    const checkAwaiting = async (request: CustomerOrder) => {
      // Already handled (on this or another PC)? Ask the server, not the cache, and clear it here.
      try {
        const fresh = await getDocFromServer(doc(db, CUSTOMER_ORDERS, request.id));
        if (!fresh.exists() || fresh.data().status !== 'awaiting_payment') {
          drop(request.id);
          return;
        }
      } catch {
        // offline: keep it and try again on the next round
      }

      const mid = loadPaytmMid();
      const tooOld = ageOf(request) > PAYMENT_WINDOW_MS;
      // only the station asks Paytm while the order is open; any PC closes old ones
      if (!tooOld && (!latest.current.isStation || !mid)) return;

      if (mid) {
        const result = await checkPaytmPayment(mid, request.id);
        if (result.state === 'paid') {
          const items = toOrderItems(request, latest.current.menuItems, true);
          const expected = items ? totalOf(items) : null;
          if (expected === null || !samePaise(result.amount, expected)) {
            note(
              request.id,
              `Paytm shows ₹${result.amount} paid (ref ${result.ref}), but the order total is ${
                expected === null ? 'unknown' : `₹${expected}`
              }. Check and use Mark Paid or Not Paid.`
            );
            return; // never drop a paid order by itself
          }
          const error = await placePaid(request, 'auto', result.ref);
          note(request.id, error);
          return;
        }
        if (result.state === 'unknown') {
          note(request.id, `Auto-check not working: ${result.reason}. Check the payment and use Mark Paid.`);
          if (tooOld) return; // Paytm could not answer: keep it for staff rather than drop it
        } else {
          note(request.id, null);
        }
      }

      if (tooOld && request.customerPaidAt) {
        note(request.id, 'Google Pay said it is paid. Check the payment and use Mark Paid or Not Paid.');
        return;
      }
      if (tooOld) {
        await claim(request.id, 'awaiting_payment', 'expired');
        drop(request.id);
      }
    };

    const open = query(collection(db, CUSTOMER_ORDERS), where('status', 'in', ['pending', 'awaiting_payment']));
    const unsubscribe = onSnapshot(
      open,
      (snap) => {
        snap.docChanges().forEach((change) => {
          const id = change.doc.id;
          const request = { ...(change.doc.data() as CustomerOrder), id };
          if (change.type === 'removed') {
            awaitingRef.current.delete(id);
            return;
          }
          if (request.status === 'awaiting_payment') {
            awaitingRef.current.set(id, request);
            // an old one (the PC was off) is left to the staff
            if (request.customerPaidAt && !handled.current.has(id) && ageOf(request) < PAYMENT_WINDOW_MS) {
              handled.current.add(id);
              placeReported(request).catch((err) => {
                handled.current.delete(id);
                console.error(err);
                note(id, 'The order could not be placed. Check the payment and use Mark Paid.');
              });
            }
            return;
          }
          awaitingRef.current.delete(id); // moved on (paid / removed) while still in the cached result
          if (change.type !== 'added' || handled.current.has(id)) return;
          handled.current.add(id);
          handlePending(request).catch((err) => {
            handled.current.delete(id);
            console.error(err);
            latest.current.addToast('A table QR order could not be placed', 'error');
          });
        });
        publish();
      },
      (err) => console.error(err)
    );

    const timer = setInterval(() => {
      awaitingRef.current.forEach((request, id) => {
        if (checking.current.has(id)) return;
        checking.current.add(id);
        checkAwaiting(request)
          .catch((err) => console.error(err))
          .finally(() => checking.current.delete(id));
      });
    }, CHECK_EVERY_MS);

    return () => {
      unsubscribe();
      clearInterval(timer);
      awaitingRef.current.clear();
      setAwaiting([]);
    };
  }, [options.enabled, placePaid]);

  /** Staff saw the money arrive (soundbox / UPI app) and place the order by hand. */
  const markPaid = useCallback(
    async (id: string) => {
      const request = awaitingRef.current.get(id);
      if (!request) return;
      const error = await placePaid(request, 'manual', null);
      if (error) latest.current.addToast(error, 'error');
      note(id, error);
    },
    [placePaid]
  );

  /** Staff confirm no money came: the customer sees "Order not placed". */
  const markNotPaid = useCallback(async (id: string) => {
    await claim(id, 'awaiting_payment', 'rejected');
    drop(id);
    note(id, null);
  }, []);

  return { awaitingPayments: awaiting, paymentNotes: notes, markPaid, markNotPaid };
}
