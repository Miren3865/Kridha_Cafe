/** tv: the customers' TV, which only shows the tokens. */
export type UserRole = 'admin' | 'waiter' | 'kitchen' | 'tv' | 'others';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'inactive';
  avatar?: string;
  phone?: string;
  requiresPasswordChange?: boolean;
}

export type TableStatus = 'available' | 'occupied' | 'preparing' | 'ready' | 'served';

export interface Table {
  id: string;
  number: string; // e.g., "01", "02", "04"
  name: string;   // e.g., "Table 04"
  seats: number;
  status: TableStatus;
  currentOrderId?: string;
  activeWaiterId?: string;
  activeWaiterName?: string;
}

export const MENU_CATEGORIES = [
  'AMERICAN THICKSHAKE',
  'COLD COCO',
  'CLASSICS SHAKE',
  'MILK SHAKE',
  'SOFTY',
  'GELETTO',
  'COLD COFFEE',
  'FRESH JUICE',
  'MOJITO',
  'ICE TEA',
  'SALAD',
  'FOODS',
  'HOT SP',
  'SWEET',
  'FARALI',
] as const;

export type MenuItemCategory = 'All' | typeof MENU_CATEGORIES[number];

export interface MenuItem {
  id: string;
  name: string;
  category: Exclude<MenuItemCategory, 'All'>;
  price: number;
  available: boolean;
  description?: string;
  image?: string;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  served?: boolean;
  servedCount?: number;
  prepared?: number;
  batch?: number;
  image?: string;
  /** Kitchen screen stage of this item (see utils/kitchenStages). */
  kitchenStage?: 'new' | 'preparing' | 'ready' | 'served' | 'completed';
}

export type OrderStatus = 'new' | 'preparing' | 'ready' | 'served' | 'completed' | 'cancelled';
export type PaymentMethod = 'cash' | 'upi' | 'card';

export interface Order {
  id: string;
  orderNumber: string; // bill number, continuous sequence (1, 2, 3 ...)
  billNumber?: number;   // continuous, never resets
  tokenNumber?: number;  // resets daily at 12:00 AM
  tokenDate?: string;    // calendar date (YYYY-MM-DD) the token belongs to
  tableId: string;
  tableNumber: string; // "Table 04"
  customerName?: string;
  customerPhone?: string;  // table QR orders only
  qrRequestId?: string;    // customerOrders document this order came from
  paidOnline?: boolean;    // table QR order already paid by UPI before it was placed
  checkPayment?: boolean;  // Google Pay on the customer's phone said paid: staff check the money came
  waiterId: string;
  waiterName: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  status: OrderStatus;
  notes?: string;
  date: string;          // ISO date YYYY-MM-DD
  createdAt: string;     // ISO or readable
  preparingAt?: string;
  readyAt?: string;
  servedAt?: string;     // when waiter serves to table
  completedAt?: string;
  cancelledAt?: string;
  paymentMethod?: PaymentMethod;
}

export type ExpenseCategory =
  | 'Rent'
  | 'Electricity'
  | 'Ingredients'
  | 'Staff'
  | 'Staff Salary'
  | 'Maintenance'
  | 'Other';

export interface Expense {
  id: string;
  name: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  note?: string;
}

export interface CafeNotification {
  id: string;
  message: string;
  targetRole: UserRole | 'all';
  timestamp: string;
  read: boolean;
}

export interface ApiResponse<T = any> {
  message: string;
  status: number | string;
  toast: boolean;
  data?: T;
}

export interface CafeSettings {
  cafeName: string;
  cafeAddress?: string;
  cafePhone?: string;
  gstNumber?: string;
  currencySymbol: string;
  outletTerminal: string;
  taxConfig: string;
  logoUrl?: string;
  // TVS RP 3200 LITE Direct Web Thermal Printing Configuration (BILL + KITCHEN)
  printerModel?: string;
  billPrinterName?: string;
  kitchenPrinterName?: string;
  autoPrintKot?: boolean;
  autoPrintBill?: boolean;
  /** Customer menu website inside the table QR codes (saved for every PC) */
  customerMenuUrl?: string;
}

export interface CreateOrderParams {
  /** This screen prints the order itself, so the Auto-Print Station must not print it again. */
  printedHere?: boolean;
  customerPhone?: string;
  qrRequestId?: string;
  paidOnline?: boolean;
  checkPayment?: boolean;
  tableId: string;
  items: OrderItem[];
  customerName?: string;
  notes?: string;
  waiterId?: string;
  waiterName?: string;
  paymentMethod?: PaymentMethod;
}
