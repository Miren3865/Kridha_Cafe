import { useEffect, useRef } from 'react';
import { collection, doc, onSnapshot, query, runTransaction, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { CUSTOMER_ORDERS, CUSTOMER_ORDER_MAX_AGE_MS, CustomerOrder, CustomerOrderStatus } from '../services/customerOrders';
import { CreateOrderParams, MenuItem, Order, OrderItem, Table } from '../types';

interface Options {
  enabled: boolean;
  /** The Auto-Print Station takes the order first; other PCs wait a moment for it. */
  isStation: boolean;
  /** Called on the screen that placed the order, to print KOT and bill. */
  onPlaced: (order: Order) => void;
  tables: Table[];
  menuItems: MenuItem[];
  createOrder: (params: CreateOrderParams) => Order | Order[];
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

/** Builds order items from our own menu. Returns null if anything in the request is not orderable. */
const toOrderItems = (request: CustomerOrder, menuItems: MenuItem[]): OrderItem[] | null => {
  if (!Array.isArray(request.items) || request.items.length === 0) return null;
  const result: OrderItem[] = [];
  for (const line of request.items) {
    const item = menuItems.find((m) => m.id === line?.menuItemId);
    const quantity = line?.quantity;
    if (!item || !item.available || !(item.price > 0)) return null;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) return null;
    result.push({ menuItemId: item.id, name: item.name, price: item.price, quantity });
  }
  return result;
};

/** Marks a pending request, so two counter screens can never place the same order twice. */
const claim = (id: string, status: CustomerOrderStatus) =>
  runTransaction(db, async (tx) => {
    const ref = doc(db, CUSTOMER_ORDERS, id);
    const snap = await tx.get(ref);
    if (!snap.exists() || snap.data().status !== 'pending') return false;
    tx.update(ref, { status });
    return true;
  });

/** Runs on logged-in PC screens: turns orders sent from table QR codes into normal orders. */
export function useCustomerOrderStation(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (!options.enabled) return;

    const handle = async (request: CustomerOrder) => {
      if (!latest.current.isStation) await new Promise((resolve) => setTimeout(resolve, 4000));

      const { tables, menuItems } = latest.current;
      const age = Date.now() - (request.createdAt?.toMillis() ?? Date.now());
      if (age > CUSTOMER_ORDER_MAX_AGE_MS) {
        await claim(request.id, 'expired');
        return;
      }

      const table = tables.find((t) => t.id === request.tableId);
      const items = toOrderItems(request, menuItems);
      if (!table || !items) {
        await claim(request.id, 'rejected');
        return;
      }

      if (!(await claim(request.id, 'accepted'))) return;

      const created = latest.current.createOrder({
        tableId: table.id,
        items,
        customerName: request.phone,
        customerPhone: request.phone,
        qrRequestId: request.id,
        waiterName: 'QR Order',
      });
      const order = Array.isArray(created) ? created[0] : created;
      latest.current.onPlaced(order);
      latest.current.addToast(`QR order received from ${table.name}`, 'info');
      await updateDoc(doc(db, CUSTOMER_ORDERS, request.id), {
        orderNumber: order.orderNumber,
        tokenNumber: order.tokenNumber ?? null,
      });
    };

    const pending = query(collection(db, CUSTOMER_ORDERS), where('status', '==', 'pending'));
    return onSnapshot(
      pending,
      (snap) => {
        snap.docChanges().forEach((change) => {
          const id = change.doc.id;
          if (change.type !== 'added' || handled.current.has(id)) return;
          handled.current.add(id);
          handle({ ...(change.doc.data() as CustomerOrder), id }).catch((err) => {
            handled.current.delete(id);
            console.error(err);
            latest.current.addToast('A table QR order could not be placed', 'error');
          });
        });
      },
      (err) => console.error(err)
    );
  }, [options.enabled]);
}
