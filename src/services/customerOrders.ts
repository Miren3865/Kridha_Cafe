/**
 * Orders placed by customers from the table QR code.
 * The customer only sends item ids and quantities; the counter app builds the real
 * order from its own menu, so a price can never be changed from the customer's phone.
 */
import type { BoardStage } from '../utils/boardStages';

export const CUSTOMER_ORDERS = 'customerOrders';

/**
 * tableCodes/{secret code} -> { tableId }. The QR link carries only the code, so a table
 * cannot be picked by editing the link. The database rules check the code on every order.
 */
export const TABLE_CODES = 'tableCodes';
export const TABLE_CODE_PATTERN = /^[A-Za-z0-9]{10}$/;

/** Requests older than this are never accepted (the customer has given up by then). */
export const CUSTOMER_ORDER_MAX_AGE_MS = 10 * 60 * 1000;

/** How long a table QR order waits for its UPI payment before it is dropped. */
export const PAYMENT_WINDOW_MS = 15 * 60 * 1000;

/**
 * pending: pay at the counter, the counter places it at once.
 * awaiting_payment: paid online; placed only after the payment is confirmed
 * (automatically on the counter PC, by staff with "Mark Paid", or when Google Pay tells the
 * customer's phone it is done: see googlePay.ts).
 */
export type CustomerOrderStatus = 'pending' | 'awaiting_payment' | 'accepted' | 'rejected' | 'expired';

/** Eat at the table, or packed to take away. The customer must pick one before sending an order. */
export type ServiceType = 'dine_in' | 'takeaway';

/** How staff read it: the order's note, shown in the kitchen and orders and printed on the KOT. */
const SERVICE_NOTE: Record<ServiceType, string> = { dine_in: 'DINE-IN', takeaway: 'TAKEAWAY (PARCEL)' };

export interface CustomerOrderLine {
  menuItemId: string;
  quantity: number;
  /** The same on every line of an order. Kept here because the database rules allow no new order field. */
  service?: ServiceType;
  /** What the customer wants for this item ("less sugar"). */
  note?: string;
}

export const ITEM_NOTE_MAX = 80;
/** An item's note as it is saved: one line, not too long, '' when there is none. */
export const cleanNote = (note: unknown) =>
  typeof note === 'string' ? note.replace(/\s+/g, ' ').trim().slice(0, ITEM_NOTE_MAX) : '';

export interface CustomerOrder {
  id: string;
  tableId: string;
  code: string;
  sessionId: string;
  phone: string;
  /** The customer's name (orders from before names were asked have none). */
  name?: string;
  /** Copied from the real order by the staff app, so the customer can follow it. */
  orderStatus?: string;
  /** The stage the TV shows for it, copied the same way. */
  stage?: BoardStage;
  items: CustomerOrderLine[];
  status: CustomerOrderStatus;
  createdAt?: { toMillis: () => number } | null;
  orderNumber?: string;
  tokenNumber?: number;
  /** The amount the customer was asked to pay (online payment only). */
  amount?: number;
  /** Set by the counter when an online payment is accepted. */
  paidVia?: 'auto' | 'manual' | 'customer';
  /** Set by the customer's phone when Google Pay reports the payment done (see googlePay.ts). */
  customerPaidAt?: { toMillis: () => number } | null;
  paymentRef?: string | null;
}

/** The staff note for a QR order; none for orders sent from a menu page opened before this was asked. */
export const serviceNote = (request: CustomerOrder): string | undefined => {
  const service = request.items?.[0]?.service;
  return service === 'dine_in' || service === 'takeaway' ? SERVICE_NOTE[service] : undefined;
};

/**
 * publicSettings/payment: what a customer's phone needs to pay online. Anyone can read it,
 * only an admin can change it. The UPI ID is printed on every bill anyway, so it is not secret.
 */
export const PUBLIC_SETTINGS = 'publicSettings';
export const PAYMENT_SETTINGS_ID = 'payment';

export interface PaymentSettings {
  enabled: boolean;
  upiId: string;
  payeeName: string;
  /** The direct Google Pay button (googlePay.ts): only for a UPI ID that Google has approved for web payments. */
  googlePay?: boolean;
}

export const UPI_ID_PATTERN = /^[A-Za-z0-9._-]{2,256}@[A-Za-z]{2,64}$/;

export const formatAmount = (amount: number) => amount.toFixed(2);

/** Paytm UPI IDs: name@paytm, name@ptys, name@pthdfc … */
const PAYTM_ID = /@(paytm|pt[a-z]+)$/i;

/**
 * A UPI payment link with the amount filled in: the same fields as the QR on the printed bill. Only a
 * Paytm UPI ID also gets our order id (`tr`), as Paytm for Business finds the payment by it.
 */
export const buildUpiLink = (settings: PaymentSettings, amount: number, orderId: string, note: string) =>
  'upi://pay?' +
  [
    ['pa', settings.upiId],
    ['pn', settings.payeeName || 'Kridha'],
    ['am', formatAmount(amount)],
    ['cu', 'INR'],
    ...(PAYTM_ID.test(settings.upiId) ? [['tr', orderId]] : []),
    ['tn', note],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v).replace('%40', '@')}`) // some UPI apps do not read an encoded @
    .join('&');
