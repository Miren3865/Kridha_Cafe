/**
 * Orders placed by customers from the table QR code.
 * The customer only sends item ids and quantities; the counter app builds the real
 * order from its own menu, so a price can never be changed from the customer's phone.
 */
export const CUSTOMER_ORDERS = 'customerOrders';

/** Requests older than this are never accepted (the customer has given up by then). */
export const CUSTOMER_ORDER_MAX_AGE_MS = 10 * 60 * 1000;

export type CustomerOrderStatus = 'pending' | 'accepted' | 'rejected' | 'expired';

export interface CustomerOrderLine {
  menuItemId: string;
  quantity: number;
}

export interface CustomerOrder {
  id: string;
  tableId: string;
  items: CustomerOrderLine[];
  status: CustomerOrderStatus;
  createdAt?: { toMillis: () => number } | null;
  orderNumber?: string;
  tokenNumber?: number;
}
