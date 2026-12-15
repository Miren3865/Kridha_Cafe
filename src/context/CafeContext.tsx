import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { CollectPaymentModal } from '../components/common/CollectPaymentModal';
import { ToastContainer } from '../components/common/ToastContainer';
import {
  UserRole,
  User,
  Table,
  MenuItem,
  StockItem,
  Material,
  StockBalance,
  Order,
  OrderItem,
  Expense,
  StockAddition,
  MaterialUsageRecord,
  CafeNotification,
  PaymentMethod,
  StaffMember,
  UpaadRecord,
  SalaryPaymentRecord,
  CafeSettings,
  CreateOrderParams,
} from '../types';
import { INITIAL_USERS, INITIAL_TABLES } from '../data/initialData';
import { db, registerNewUser } from '../firebase';
import { doc, collection, onSnapshot, setDoc, updateDoc, deleteDoc, deleteField, getDoc, getDocs, query, where } from 'firebase/firestore';
import { getCafeBusinessDate, getCafeYesterdayDate, getCalendarDate } from '../utils/dateUtils';
import { getCategoryImageUrl, getMenuItemImage, getOrderItemImage } from '../utils/menuImages';
import { KotData, BillData } from '../utils/kotGenerator';
import { printOrderDocuments } from '../utils/printerService';
import { useCustomerOrderStation } from '../hooks/useCustomerOrderStation';
import { CUSTOMER_ORDERS, CustomerOrder } from '../services/customerOrders';


interface CafeContextType {
  currentUser: User | null;
  currentRole: UserRole;
  isLoggedIn: boolean;
  isAuthLoading: boolean;
  requiresPasswordChange: boolean;
  clearPasswordChangeFlag: () => void;
  isMobileFrame: boolean;
  setIsMobileFrame: (val: boolean) => void;
  users: User[];
  tables: Table[];
  menuItems: MenuItem[];
  stockItems: StockItem[];
  materials: Material[];
  orders: Order[];
  expenses: Expense[];
  stockAdditions: StockAddition[];
  materialUsageLogs: MaterialUsageRecord[];
  notifications: CafeNotification[];

  // Staff Salary & Upaad
  staffMembers: StaffMember[];
  upaadRecords: UpaadRecord[];
  salaryHistory: SalaryPaymentRecord[];
  addStaffMember: (staff: Omit<StaffMember, 'id'>) => void;
  updateStaffMember: (id: string, updates: Partial<StaffMember>) => void;
  deleteStaffMember: (id: string) => void;
  giveUpaad: (params: { staffId: string; amount: number; date: string; note?: string }) => { success: boolean; error?: string };
  editUpaad: (id: string, updates: { amount: number; date: string; note?: string }) => { success: boolean; error?: string };
  deleteUpaad: (id: string) => void;
  paySalary: (params: { staffId: string; paymentMethod: 'Cash' | 'UPI' | 'Bank Transfer'; paymentDate: string; note?: string }) => void;

  // Auth & Roles
  login: (email: string, role: UserRole, name: string, uid: string) => boolean;
  logout: () => void;
  switchRole: (role: UserRole) => void;

  // Order Flow
  createOrder: (params: CreateOrderParams) => Order | Order[];
  addItemsToOrder: (orderId: string, newItems: OrderItem[], additionalNotes?: string, paymentMethod?: PaymentMethod) => void;
  startPreparingOrder: (orderId: string) => void;
  markOrderReady: (orderId: string) => void;
  serveOrder: (orderId: string) => void;
  incrementItemPrepared: (orderId: string, itemIndex: number, amount?: number) => void;
  servePreparedItems: (orderId: string) => void;
  toggleItemServed: (orderId: string, itemIndex: number | number[]) => void;
  removeItemFromOrder: (orderId: string, itemIndex: number | number[], quantityToRemove?: number) => void;
  completeOrder: (orderId: string, paymentMethod: PaymentMethod) => void;
  cancelOrder: (orderId: string) => void;
  deleteOrder: (orderId: string) => void;

  // Stock & Materials
  createStockItem: (item: Omit<StockItem, 'id'>) => void;
  updateMaterial: (id: string, updates: Partial<Material>) => void;
  deleteMaterial: (id: string) => void;
  addStock: (stockItemId: string, quantity: number, purchaseCost: number) => void;
  useStock: (stockItemId: string, quantity: number, purpose?: string, notes?: string, showToast?: boolean) => void;
  todayStockUsage: Record<string, { name: string; amount: number; unit: string }>;

  // Expenses
  addExpense: (expense: Omit<Expense, 'id'>) => void;

  // Menu Management
  addMenuItem: (item: Omit<MenuItem, 'id'>) => void;
  updateMenuItem: (id: string, updates: Partial<MenuItem>) => void;
  toggleMenuItemAvailability: (id: string) => void;

  // Table Management
  addTable: (table: Omit<Table, 'id'>) => void;
  updateTable: (id: string, updates: Partial<Table>) => void;

  // User Management
  addUser: (user: Omit<User, 'id'>, password?: string) => Promise<boolean>;
  updateUser: (id: string, updates: Partial<User>) => Promise<boolean>;
  deleteUser: (id: string) => void;
  toggleUserStatus: (id: string) => void;

  // Notification
  dismissNotification: (id: string) => void;
  clearAllNotifications: () => void;
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  showConfirm: (
    title: string,
    message: string,
    onConfirm: () => void,
    options?: { confirmText?: string; cancelText?: string; isDestructive?: boolean }
  ) => void;

  // Demo Controls
  resetDemoData: () => void;

  // Settings
  settings: CafeSettings;
  updateSettings: (updates: Partial<CafeSettings>) => void;

  // Kitchen Auto-Print Station (for automatic printing when any waiter orders from mobile)
  isAutoPrintStation: boolean;
  toggleAutoPrintStation: () => void;
  markOrderPrinted: (orderId: string) => void;

  // Table QR orders paid online, waiting for the payment to be confirmed (PC screens only)
  awaitingPayments: CustomerOrder[];
  paymentNotes: Record<string, string>;
  markQrOrderPaid: (requestId: string) => Promise<void>;
  markQrOrderNotPaid: (requestId: string) => Promise<void>;
}

const STORAGE_KEY = 'brew_and_bite_cafe_state_v1';

const CafeContext = createContext<CafeContextType | undefined>(undefined);

export const CafeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Load initial or stored state
  const loadSavedState = () => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // fallback
    }
    return null;
  };

  // Clear any stale localStorage cache — we now use Firebase Collections exclusively
  localStorage.removeItem(STORAGE_KEY);

  const saved = loadSavedState();


  const [users, setUsers] = useState<User[]>(saved?.users || INITIAL_USERS);
  const [currentRole, setCurrentRole] = useState<UserRole>(saved?.currentRole || 'waiter');
  const [currentUser, setCurrentUser] = useState<User | null>(
    saved?.currentUser || null
  );
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(saved?.isLoggedIn ?? false);
  const [isMobileFrame, setIsMobileFrame] = useState<boolean>(false);

  const [tables, setTables] = useState<Table[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

  const [materials, setMaterials] = useState<Material[]>([]);
  const [stockBalances, setStockBalances] = useState<StockBalance[]>([]);

  const allStockItems: StockItem[] = useMemo(() => {
    return materials.map(m => {
      const balance = stockBalances.find(b => b.materialId === m.id) || { available: 0, status: 'out' as const, lastRestocked: undefined };
      return {
        id: m.id,
        name: m.name,
        available: balance.available,
        unit: m.unit,
        minThreshold: m.minThreshold,
        costPerUnit: m.costPerUnit,
        status: balance.status,
        lastRestocked: balance.lastRestocked,
      };
    });
  }, [materials, stockBalances]);

  const stockItems: StockItem[] = allStockItems;

  const [orders, setOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [stockAdditions, setStockAdditions] = useState<StockAddition[]>([]);
  const [materialUsageLogs, setMaterialUsageLogs] = useState<MaterialUsageRecord[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [upaadRecords, setUpaadRecords] = useState<UpaadRecord[]>([]);
  const [salaryHistory, setSalaryHistory] = useState<SalaryPaymentRecord[]>([]);
  const [notifications, setNotifications] = useState<CafeNotification[]>([]);
  const [settings, setSettings] = useState<CafeSettings>({
    cafeName: 'KRIDHA EMPIRE LLP',
    cafeAddress: '51/54, Dharmanandan Farm, Dabholi Char Rasta, Ved Road, Surat',
    cafePhone: '9723442203',
    gstNumber: '24ABCFK6606M1Z7',
    logoUrl: '/logo-round.png',
    currencySymbol: 'INR (₹)',
    outletTerminal: 'Main Dining Floor — Counter PC #01',
    taxConfig: '5% Inclusive CGST + SGST',
    printerModel: 'TVS RP 3200 LITE',
    billPrinterName: 'BILL',
    kitchenPrinterName: 'KITCHEN',
    autoPrintKot: true,
    autoPrintBill: true,
  });

  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const [toasts, setToasts] = useState<{ id: string; message: string; type: 'success' | 'error' | 'info' }[]>([]);

  const isRemoteUpdate = useRef(false);
  const recentShiftOrdersRef = useRef<Order[]>([]);
  const localMaxTokenByDateRef = useRef<Record<string, number>>({});
  const billCounterRef = useRef<number>(0);
  const localMaxBillRef = useRef<number>(0);
  const [isSyncing, setIsSyncing] = useState(true);
  const [ordersReady, setOrdersReady] = useState(false);
  // Stays true until Firebase Auth resolves — prevents login-page flash on refresh
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [requiresPasswordChange, setRequiresPasswordChange] = useState(false);

  const clearPasswordChangeFlag = () => setRequiresPasswordChange(false);

  // Restore login session on refresh via Firebase Auth state
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            if (data.status === 'inactive') {
              import('../services/auth').then(({ logoutUser }) => logoutUser());
              setIsLoggedIn(false);
              setCurrentUser(null);
            } else {
              const restoredUser: User = {
                id: firebaseUser.uid,
                name: data.name,
                email: firebaseUser.email!,
                role: data.role,
                status: data.status || 'active',
              };
              setCurrentUser(restoredUser);
              setCurrentRole(data.role);
              setIsLoggedIn(true);
              // Check if user still needs to change their password
              if (data.requiresPasswordChange === true) {
                setRequiresPasswordChange(true);
              }
            }
          }
        } catch (err) {
          console.error('Failed to restore session:', err);
        }
      } else {
        // No Firebase session — ensure logged-out state
        setIsLoggedIn(false);
        setCurrentUser(null);
      }
      // Auth check is complete — allow UI to render
      setIsAuthLoading(false);
    });
    return () => unsubAuth();
  }, []);

  // Copies an order's progress to the customer's QR request, for their "My Orders" screen.
  const syncQrOrderStatus = (snap: any) => {
    snap.docChanges().forEach((change: any) => {
      const order = change.doc.data() as Order;
      if (!order.qrRequestId || change.type === 'added') return;
      updateDoc(doc(db, CUSTOMER_ORDERS, order.qrRequestId), {
        orderStatus: change.type === 'removed' ? 'cancelled' : order.status,
      }).catch(console.error);
    });
  };

  // Listen for Firestore changes — one listener per collection
  useEffect(() => {
    // Only subscribe if we are logged in, so we know the correct role
    if (!isLoggedIn || !currentUser) return;

    const unsubs: (() => void)[] = [];

    const attachListener = (
      source: any,
      setter: ((data: any[]) => void) | React.Dispatch<React.SetStateAction<any[]>>,
      onLoaded?: () => void,
      onChanges?: (snap: any) => void
    ) => {
      // source can be a collection reference or a query
      const unsub = onSnapshot(typeof source === 'string' ? collection(db, source) : source, (snap: any) => {
        setter(snap.docs.map((d: any) => ({ id: d.id, ...d.data() })));
        onChanges?.(snap);
        setIsSyncing(false);
        onLoaded?.();
      });
      unsubs.push(unsub);
    };

    // Shared collections for all roles
    attachListener('users', setUsers);
    // Only the tables on the current floor plan are shown; missing ones are created.
    // includeMetadataChanges: with the persistent cache, the server confirming an unchanged
    // result is a metadata-only event, and missing tables are created only on that event.
    const unsubTables = onSnapshot(collection(db, 'tables'), { includeMetadataChanges: true }, (snap) => {
      const remote = new Map(snap.docs.map((d) => [d.id, { ...d.data(), id: d.id } as Table]));
      setTables(INITIAL_TABLES.map((t) => remote.get(t.id) ?? t));
      if (!snap.metadata.fromCache) {
        INITIAL_TABLES.filter((t) => !remote.has(t.id)).forEach((t) => {
          setDoc(doc(db, 'tables', t.id), t).catch(console.error);
        });
      }
      setIsSyncing(false);
    });
    unsubs.push(unsubTables);
    attachListener('menuItems', (rawItems: MenuItem[]) => {
      const enriched = rawItems.map((item) => {
        const resolvedImage = item.image || getCategoryImageUrl(item.category);
        return {
          ...item,
          image: resolvedImage,
        };
      });
      setMenuItems(enriched);
    });
    attachListener('materials', setMaterials);
    attachListener('stockBalances', setStockBalances);

    // Admins need everything for reports and full history
    if (currentRole === 'admin') {
      attachListener('orders', setOrders, () => setOrdersReady(true), syncQrOrderStatus);
      attachListener('expenses', setExpenses);
      attachListener('stockAdditions', setStockAdditions);
      attachListener('materialUsageLogs', setMaterialUsageLogs);
      attachListener('staffMembers', setStaffMembers);
      attachListener('upaadRecords', setUpaadRecords);
      attachListener('salaryHistory', setSalaryHistory);
    } else {
      // Waiters and Kitchen only need ACTIVE orders for UI and notifications
      const activeOrdersQuery = query(
        collection(db, 'orders'),
        where('status', 'in', ['new', 'preparing', 'ready', 'served'])
      );
      attachListener(activeOrdersQuery, setOrders, () => setOrdersReady(true));

      // Also track all orders from yesterday/today shift (including completed/cancelled)
      // so sequential order numbers never reset or duplicate when earlier orders complete
      const recentOrdersQuery = query(
        collection(db, 'orders'),
        where('date', '>=', getCafeYesterdayDate())
      );
      const unsubRecent = onSnapshot(recentOrdersQuery, (snap) => {
        recentShiftOrdersRef.current = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
        syncQrOrderStatus(snap);
      });
      unsubs.push(unsubRecent);

      // Persistent, never-resetting bill number counter
      const unsubBill = onSnapshot(doc(db, 'counters', 'bill'), (snap) => {
        billCounterRef.current = snap.exists() ? Number(snap.data().value) || 0 : 0;
      });
      unsubs.push(unsubBill);

    }

    const unsubSettings = onSnapshot(doc(db, 'settings', 'cafeProfile'), (snap) => {
      if (snap.exists()) {
        const remote = snap.data() as CafeSettings;
        const isLegacyDefault = !remote.cafeAddress && (!remote.cafeName);
        setSettings({
          ...remote,
          cafeName: isLegacyDefault ? 'KRIDHA EMPIRE LLP' : remote.cafeName,
          cafeAddress: remote.cafeAddress || '51/54, Dharmanandan Farm, Dabholi Char Rasta, Ved Road, Surat',
          cafePhone: remote.cafePhone || '9723442203',
          gstNumber: remote.gstNumber || '24ABCFK6606M1Z7',
        });
      } else {
        // Create initial settings document if it doesn't exist
        setDoc(doc(db, 'settings', 'cafeProfile'), settings).catch(console.error);
      }
    });
    unsubs.push(unsubSettings);

    return () => {
      setOrdersReady(false);
      initialOrdersLoadedRef.current = false;
      recentShiftOrdersRef.current = [];
      unsubs.forEach(unsub => unsub());
    };
  }, [isLoggedIn, currentRole]);

  // Real-time session monitoring (logout if disabled, sync if edited)
  useEffect(() => {
    if (currentUser && currentUser.id) {
      const liveUser = users.find(u => u.id === currentUser.id);
      if (liveUser) {
        if (liveUser.status === 'inactive') {
          import('../services/auth').then(({ logoutUser }) => {
            logoutUser();
            setIsLoggedIn(false);
            setCurrentUser(null);
            addToast('Your account was disabled by an admin.', 'error');
          });
        } else if (liveUser.role !== currentUser.role || liveUser.name !== currentUser.name) {
          // Keep currentUser details in sync with the live db (e.g. role changes, name changes)
          setCurrentUser(prev => prev ? {
            ...prev,
            name: liveUser.name,
            role: liveUser.role,
          } : null);
          setCurrentRole(liveUser.role);
          addToast('Your account permissions were updated by an admin.', 'info');
        }
      }
    }
  }, [users, currentUser]);

  // Self-heal stuck tables on load (runs once after 5 seconds to ensure DB is initialized)
  useEffect(() => {
    const timer = setTimeout(() => {
      tables.forEach((table) => {
        if (table.status !== 'available') {
          getDocs(query(
            collection(db, 'orders'),
            where('tableId', '==', table.id),
            where('status', 'in', ['new', 'preparing', 'ready', 'served'])
          )).then(snap => {
            if (snap.empty) {
              console.log(`Auto-healing stuck table: ${table.id}`);
              updateDoc(doc(db, 'tables', table.id), {
                status: 'available',
                currentOrderId: null,
                activeWaiterId: null,
                activeWaiterName: null
              }).catch(console.error);
            }
          }).catch(console.error);
        }
      });
    }, 5000);
    return () => clearTimeout(timer);
  }, [tables.length]); // depends on tables.length so it runs after tables are initially loaded




  const addNotification = (message: string, targetRole: UserRole | 'all' = 'all') => {
    const newNotif: CafeNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      message,
      targetRole,
      timestamp: 'Just now',
      read: false,
    };
    // Kept in local memory only (not stored in Firestore)
    setNotifications((prev) => [newNotif, ...prev].slice(0, 50));
  };

  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  // Kitchen Auto-Print Station Mode
  const [isAutoPrintStation, setIsAutoPrintStation] = useState<boolean>(() => {
    return localStorage.getItem('kridha_cafe_auto_print_station') === 'true';
  });

  const toggleAutoPrintStation = () => {
    setIsAutoPrintStation((prev) => {
      const next = !prev;
      localStorage.setItem('kridha_cafe_auto_print_station', String(next));
      addToast(
        next
          ? 'Kitchen Auto-Print Station ENABLED! Incoming orders from waiter mobiles will print automatically.'
          : 'Kitchen Auto-Print Station DISABLED.',
        next ? 'success' : 'info'
      );
      return next;
    });
  };

  const printOrder = (order: Order) => {
    const kotData: KotData = {
      orderNumber: order.orderNumber,
      tokenNumber: order.tokenNumber,
      tableName: order.tableNumber,
      customerName: order.customerName || 'Guest',
      waiterName: order.waiterName,
      items: order.items,
      notes: order.notes,
      paymentMethod: order.paymentMethod,
      date: order.date,
      time: order.createdAt,
    };

    const billData: BillData = {
      ...kotData,
      cafeName: settings?.cafeName,
      cafeAddress: settings?.cafeAddress,
      cafePhone: settings?.cafePhone,
      gstNumber: settings?.gstNumber,
      taxConfig: settings?.taxConfig,
      subtotal: order.subtotal,
      tax: order.tax,
      total: order.total,
      paidOnline: order.paidOnline,
      qrTableName: order.qrRequestId ? order.tableNumber : undefined,
    };

    printOrderDocuments(kotData, billData, settings);
  };

  // Kitchen Auto-Print Station: Automatically prints newly arriving orders from any waiter mobile
  const printedOrdersRef = useRef<Set<string>>(new Set());
  const initialOrdersLoadedRef = useRef(false);

  /**
   * Remembers printed orders in this tab AND in localStorage, shared by all tabs of this PC:
   * with the app open in two tabs, both used to print every new order.
   */
  const PRINTED_KEY = 'kridha_printed_orders';
  const readPrinted = (): Record<string, number> => {
    try {
      return JSON.parse(localStorage.getItem(PRINTED_KEY) || '{}');
    } catch {
      return {};
    }
  };
  const markOrderPrinted = (orderId: string) => {
    printedOrdersRef.current.add(orderId);
    try {
      const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
      const kept = Object.fromEntries(Object.entries(readPrinted()).filter(([, at]) => at > dayAgo));
      localStorage.setItem(PRINTED_KEY, JSON.stringify({ ...kept, [orderId]: Date.now() }));
    } catch {
      // storage blocked: this tab still remembers it
    }
  };
  const printedElsewhere = (orderId: string) => orderId in readPrinted();

  useEffect(() => {
    if (!isAutoPrintStation || !ordersReady) return;

    // When the app first loads (even if 0 orders), record existing order IDs so we don't re-print old orders
    if (!initialOrdersLoadedRef.current) {
      orders.forEach((o) => printedOrdersRef.current.add(o.id));
      initialOrdersLoadedRef.current = true;
      return;
    }

    // When new orders arrive in real-time from any waiter's mobile or tablet:
    orders.forEach((order) => {
      if (order.status === 'new' && !printedOrdersRef.current.has(order.id)) {
        if (printedElsewhere(order.id)) {
          printedOrdersRef.current.add(order.id); // another tab of this PC printed it
          return;
        }
        markOrderPrinted(order.id);
        printOrder(order);
      }
    });
  }, [orders, ordersReady, isAutoPrintStation, settings]);

  // Auth & Roles
  const login = (email: string, role: UserRole, name: string, uid: string) => {
    const matchedUser: User = {
      id: uid,
      name,
      email,
      role,
      status: 'active'
    };

    setCurrentUser(matchedUser);
    setCurrentRole(role);
    setIsLoggedIn(true);
    addNotification(`Logged in as ${matchedUser.name} (${matchedUser.role})`, matchedUser.role);
    addToast(`Welcome back, ${matchedUser.name}!`);
    return true;
  };

  const logout = () => {
    import('../services/auth').then(({ logoutUser }) => {
      logoutUser().then(() => {
        setIsLoggedIn(false);
        setCurrentUser(null);
        addToast('You have successfully logged out', 'info');
      }).catch(console.error);
    });
  };

  const switchRole = (role: UserRole) => {
    setCurrentRole(role);
    const userForRole = users.find((u) => u.role === role) || users[0];
    setCurrentUser(userForRole);
    setIsLoggedIn(true);
    addNotification(`Switched role to ${role.toUpperCase()} (${userForRole.name})`, role);
    addToast(`Switched role to ${role.toUpperCase()}`, 'info');
  };

  // Order Actions
  const createOrder = ({ tableId, items, customerName, notes, waiterId, waiterName, paymentMethod, customerPhone, qrRequestId, paidOnline }: CreateOrderParams): Order | Order[] => {
    const createdOrders: Order[] = [];
    const table = tables.find((t) => t.id === tableId);
    const tableNumStr = table ? table.name : 'Table';

    // Business date (5 PM - 5 AM shift) is used for reports; token resets at calendar midnight
    const now = new Date();
    const businessDate = getCafeBusinessDate(now);
    const tokenDate = getCalendarDate(now);

    const processGroup = (groupItems: OrderItem[], groupNotes: string | null) => {
      if (groupItems.length === 0) return;

      const allKnownOrders = [...orders, ...recentShiftOrdersRef.current];

      // Token: restarts from 1 every day at 12:00 AM
      const tokenMax = allKnownOrders
        .filter((o) => o.tokenDate === tokenDate && typeof o.tokenNumber === 'number')
        .map((o) => o.tokenNumber as number);
      const nextToken = Math.max(tokenMax.length ? Math.max(...tokenMax) : 0, localMaxTokenByDateRef.current[tokenDate] || 0) + 1;
      localMaxTokenByDateRef.current[tokenDate] = nextToken;

      // Bill number: starts at 1 and continues forever
      const billMax = allKnownOrders
        .filter((o) => typeof o.billNumber === 'number')
        .map((o) => o.billNumber as number);
      const nextBill = Math.max(billMax.length ? Math.max(...billMax) : 0, billCounterRef.current, localMaxBillRef.current) + 1;
      localMaxBillRef.current = nextBill;
      setDoc(doc(db, 'counters', 'bill'), { value: nextBill }).catch(console.error);

      const nextN = nextBill;
      const orderNumber = String(nextBill);
      const subtotal = groupItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
      const tax = 0; // standard clean subtotal
      const total = subtotal + tax;

      const newOrder: Order = {
        id: `ord-${Date.now()}-${nextN}`,
        orderNumber,
        billNumber: nextBill,
        tokenNumber: nextToken,
        tokenDate,
        tableId,
        tableNumber: tableNumStr,
        customerName: customerName ? customerName.trim() : undefined,
        customerPhone,
        qrRequestId,
        paidOnline: paidOnline || undefined,
        waiterId: waiterId || currentUser?.id || 'u-waiter-1',
        waiterName: waiterName || currentUser?.name || 'Rahul Sharma',
        items: groupItems.map(i => ({
          ...i,
          batch: 1,
          image: i.image || getOrderItemImage(i, menuItems),
        })),
        subtotal,
        tax,
        total,
        status: 'new',
        notes: groupNotes,
        paymentMethod,
        date: businessDate,
        createdAt: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      // Strip undefined values — Firebase rejects them
      const cleanOrder = JSON.parse(JSON.stringify(newOrder));
      setDoc(doc(db, 'orders', newOrder.id), cleanOrder).catch(console.error);

      // Update Table status to occupied
      updateDoc(doc(db, 'tables', tableId), {
        status: 'occupied',
        currentOrderId: newOrder.id,
        activeWaiterId: newOrder.waiterId,
        activeWaiterName: newOrder.waiterName,
      }).catch(console.error);

      // Notify Waiter / Staff
      addNotification(`New order ${orderNumber} placed for ${tableNumStr}`, 'waiter');

      createdOrders.push(newOrder);
    };

    processGroup(items, notes || null);

    addToast('New order created successfully!');

    return createdOrders.length === 1 ? createdOrders[0] : createdOrders;
  };

  // A PC (counter screen) turns table QR orders into real orders and prints them itself.
  // Waiter phones are left out because they have no printer. Only one screen can claim an order.
  const isPhone = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const { awaitingPayments, paymentNotes, markPaid: markQrOrderPaid, markNotPaid: markQrOrderNotPaid } = useCustomerOrderStation({
    enabled: isLoggedIn && ordersReady && menuItems.length > 0 && (isAutoPrintStation || !isPhone),
    isStation: isAutoPrintStation,
    onPlaced: (order) => {
      markOrderPrinted(order.id); // so the station effect above does not print it again
      printOrder(order);
    },
    tables,
    menuItems,
    createOrder,
    addToast,
  });

  const addItemsToOrder = (orderId: string, newItems: OrderItem[], additionalNotes?: string, paymentMethod?: PaymentMethod) => {
    const existingOrder = orders.find(o => o.id === orderId);
    if (!existingOrder) return;

    const tableNumStr = existingOrder.tableNumber;
    const ordNum = existingOrder.orderNumber;
    const updatedTableId = existingOrder.tableId;

    const nextBatch = Math.max(...existingOrder.items.map(i => i.batch || 1)) + 1;
    const itemsWithBatch = newItems.map(i => ({
      ...i,
      batch: nextBatch,
      image: i.image || getOrderItemImage(i, menuItems),
    }));
    const updatedItems = [...existingOrder.items, ...itemsWithBatch];
    const subtotal = updatedItems.reduce((acc, item) => acc + item.price * item.quantity, 0);

    let combinedNotes = existingOrder.notes;
    if (additionalNotes) {
      combinedNotes = combinedNotes ? `${combinedNotes} | ${additionalNotes}` : additionalNotes;
    }

    let nextStatus = existingOrder.status;
    // Only revert to 'new' if the kitchen had already finished the previous items
    if (['ready', 'served', 'completed'].includes(existingOrder.status)) {
      nextStatus = 'new';
    }

    const updates: Partial<Order> = {
      items: updatedItems,
      subtotal,
      total: subtotal + existingOrder.tax,
      notes: combinedNotes,
      status: nextStatus
    };
    if (paymentMethod) {
      updates.paymentMethod = paymentMethod;
    }

    updateDoc(doc(db, 'orders', orderId), updates).catch(console.error);

    if (updatedTableId) {
      const tableStatus = nextStatus === 'new' ? 'occupied' : nextStatus;
      updateDoc(doc(db, 'tables', updatedTableId), { status: tableStatus }).catch(console.error);
    }

    // Notify Waiter / Staff
    addNotification(`Additional items added to ${ordNum} for ${tableNumStr}`, 'waiter');
    addToast('Items added to order successfully!');
  };

  const startPreparingOrder = (orderId: string) => {
    const existingOrder = orders.find(o => o.id === orderId);
    if (!existingOrder) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const updatedTableId = existingOrder.tableId;

    updateDoc(doc(db, 'orders', orderId), {
      status: 'preparing',
      preparingAt: timeStr,
    }).catch(console.error);

    if (updatedTableId) {
      // Write to Firebase so all clients (waiter) see the updated table status
      updateDoc(doc(db, 'tables', updatedTableId), { status: 'preparing' }).catch(console.error);
    }

    addToast('Started preparing order', 'info');
  };

  const markOrderReady = (orderId: string) => {
    const existingOrder = orders.find(o => o.id === orderId);
    if (!existingOrder) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const tableNum = existingOrder.tableNumber;
    const ordNum = existingOrder.orderNumber;
    const updatedTableId = existingOrder.tableId;

    const updatedItems = existingOrder.items.map((item) => {
      const currentPrepared = item.prepared || 0;
      const remainingToPrepare = item.quantity - currentPrepared;

      if (remainingToPrepare > 0) {
        const menuItem = menuItems.find((m) => m.id === item.menuItemId || m.name === item.name);
        if (menuItem && menuItem.ingredients) {
          menuItem.ingredients.forEach((ing) => {
            useStock(
              ing.stockItemId,
              ing.amount * remainingToPrepare,
              `Order ${ordNum}`,
              `Prepared: ${menuItem.name}`
            );
          });
        }
      }
      return { ...item, prepared: item.quantity };
    });

    updateDoc(doc(db, 'orders', orderId), {
      status: 'ready',
      readyAt: timeStr,
      items: updatedItems,
    }).catch(console.error);

    if (updatedTableId) {
      updateDoc(doc(db, 'tables', updatedTableId), { status: 'ready' }).catch(console.error);
    }

    // High priority notification to Waiter
    addNotification(`${tableNum} — Order ${ordNum} is READY!`, 'waiter');
    addToast('Order marked as ready for serving!', 'success');
  };

  // An order without a payment method is not paid yet: ask Cash or UPI before it is completed
  const [collectPaymentFor, setCollectPaymentFor] = useState<string | null>(null);
  const orderToCollect = orders.find(
    (o) => o.id === collectPaymentFor && o.status !== 'completed' && o.status !== 'cancelled'
  );

  const serveOrder = (orderId: string) => {
    const existingOrder = orders.find(o => o.id === orderId);
    if (!existingOrder) return;

    if (existingOrder.paymentMethod) completeOrder(orderId, existingOrder.paymentMethod);
    else setCollectPaymentFor(orderId);
  };

  const incrementItemPrepared = (orderId: string, itemIndex: number, amount: number = 1) => {
    const existingOrder = orders.find(o => o.id === orderId);
    if (!existingOrder) return;

    const updatedItems = [...existingOrder.items];
    const item = updatedItems[itemIndex];

    const currentPrepared = item.prepared || 0;
    const remaining = item.quantity - currentPrepared;
    if (remaining <= 0) return; // already fully prepared

    const validAmount = Math.min(amount, remaining);

    item.prepared = currentPrepared + validAmount;

    // Deduct stock for the prepared quantity of this item
    const menuItem = menuItems.find((m) => m.id === item.menuItemId || m.name === item.name);
    if (menuItem && menuItem.ingredients) {
      menuItem.ingredients.forEach((ing) => {
        useStock(
          ing.stockItemId,
          ing.amount * validAmount,
          `Order ${existingOrder.orderNumber}`,
          `Prepared: ${menuItem.name}`
        );
      });
    }

    const allPrepared = updatedItems.every(i => (i.prepared || 0) >= i.quantity);

    if (allPrepared && existingOrder.status === 'preparing') {
      // Auto-mark order as ready
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const tableNum = existingOrder.tableNumber;
      const ordNum = existingOrder.orderNumber;
      const updatedTableId = existingOrder.tableId;

      updateDoc(doc(db, 'orders', orderId), {
        items: updatedItems,
        status: 'ready',
        readyAt: timeStr,
      }).catch(console.error);

      if (updatedTableId) {
        updateDoc(doc(db, 'tables', updatedTableId), { status: 'ready' }).catch(console.error);
      }

      addNotification(`${tableNum} — Order ${ordNum} is READY!`, 'waiter');
      addToast('All items prepared! Order marked as ready.', 'success');
    } else {
      updateDoc(doc(db, 'orders', orderId), { items: updatedItems }).catch(console.error);
    }
  };

  const toggleItemServed = (orderId: string, itemIndex: number | number[]) => {
    const indices = Array.isArray(itemIndex) ? itemIndex : [itemIndex];
    const existingOrder = orders.find(o => o.id === orderId);
    if (!existingOrder) return;

    const updatedItems = [...existingOrder.items];
    indices.forEach(idx => {
      updatedItems[idx] = {
        ...updatedItems[idx],
        served: !updatedItems[idx].served,
      };
    });

    const allServed = updatedItems.every(i => i.served);

    if (allServed && existingOrder.status !== 'completed') {
      serveOrder(orderId);
    } else {
      updateDoc(doc(db, 'orders', orderId), {
        items: updatedItems,
      }).catch(console.error);
    }
  };

  const servePreparedItems = (orderId: string) => {
    const existingOrder = orders.find(o => o.id === orderId);
    if (!existingOrder) return;

    let updatedCount = 0;
    const updatedItems = existingOrder.items.map(item => {
      const prepared = item.prepared || 0;
      const servedCnt = item.servedCount || 0;
      if (prepared > servedCnt) {
        updatedCount += (prepared - servedCnt);
        const newServedCount = prepared;
        return {
          ...item,
          servedCount: newServedCount,
          served: newServedCount >= item.quantity
        };
      }
      return item;
    });

    if (updatedCount > 0) {
      const allServed = updatedItems.every(i => i.served);
      let nextStatus = existingOrder.status;
      let servedAt = existingOrder.servedAt;

      if (allServed) {
        nextStatus = 'served';
        servedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        if (existingOrder.tableId) {
          updateDoc(doc(db, 'tables', existingOrder.tableId), { status: 'served' }).catch(console.error);
        }
        addToast('All items served! Order marked as served.', 'success');
      } else {
        addToast(`Served ${updatedCount} prepared items!`, 'success');
      }

      updateDoc(doc(db, 'orders', orderId), {
        items: updatedItems,
        status: nextStatus,
        ...(servedAt ? { servedAt } : {})
      }).catch(console.error);
    }
  };

  const removeItemFromOrder = (orderId: string, itemIndex: number | number[], quantityToRemove?: number) => {
    const existingOrder = orders.find(o => o.id === orderId);
    if (!existingOrder) return;

    // Check if partial quantity reduction for a single item
    if (!Array.isArray(itemIndex) && typeof quantityToRemove === 'number' && quantityToRemove > 0) {
      const idx = itemIndex;
      const targetItem = existingOrder.items[idx];
      if (targetItem && quantityToRemove < targetItem.quantity) {
        const updatedItems = existingOrder.items.map((item, i) => {
          if (i === idx) {
            const newQty = item.quantity - quantityToRemove;
            const newPrepared = Math.min(item.prepared || 0, newQty);
            const newServed = Math.min(item.servedCount || 0, newQty);
            return {
              ...item,
              quantity: newQty,
              prepared: newPrepared,
              servedCount: newServed,
              served: newServed >= newQty,
            };
          }
          return item;
        });

        const newSubtotal = updatedItems.reduce((acc, item) => acc + item.price * item.quantity, 0);

        updateDoc(doc(db, 'orders', orderId), {
          items: updatedItems,
          subtotal: newSubtotal,
          total: newSubtotal + (existingOrder.tax || 0),
        }).catch(console.error);

        addToast(`Removed ${quantityToRemove} × ${targetItem.name}`, 'info');
        return;
      }
    }

    const indices = Array.isArray(itemIndex) ? itemIndex : [itemIndex];
    // Sort descending so splicing doesn't shift remaining indices
    const sortedIndices = [...indices].sort((a, b) => b - a);

    const updatedItems = [...existingOrder.items];
    sortedIndices.forEach(idx => {
      updatedItems.splice(idx, 1);
    });

    if (updatedItems.length === 0) {
      deleteOrder(orderId);
      addToast('Order deleted as all items were removed', 'info');
      return;
    }

    const newSubtotal = updatedItems.reduce((acc, item) => acc + item.price * item.quantity, 0);

    updateDoc(doc(db, 'orders', orderId), {
      items: updatedItems,
      subtotal: newSubtotal,
      total: newSubtotal + existingOrder.tax
    }).catch(console.error);
    addToast('Item removed from order', 'info');
  };

  const completeOrder = (orderId: string, paymentMethod: PaymentMethod) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const completedOrder = orders.find(o => o.id === orderId);

    if (!completedOrder) return;

    updateDoc(doc(db, 'orders', orderId), {
      status: 'completed',
      paymentMethod,
      completedAt: timeStr,
      items: completedOrder.items.map(item => ({ ...item, served: true })),
    }).catch(console.error);

    // 1. Free Table (only if no other active orders remain)
    getDocs(query(
      collection(db, 'orders'),
      where('tableId', '==', completedOrder.tableId),
      where('status', 'in', ['new', 'preparing', 'ready', 'served'])
    )).then(snap => {
      const activeDocs = snap.docs.filter(d => d.id !== orderId);
      if (activeDocs.length === 0) {
        updateDoc(doc(db, 'tables', completedOrder.tableId), {
          status: 'available',
          currentOrderId: null,
          activeWaiterId: null,
          activeWaiterName: null,
        }).catch(console.error);
      } else {
        const nextActive = activeDocs[0].data();
        updateDoc(doc(db, 'tables', completedOrder.tableId), {
          currentOrderId: activeDocs[0].id,
          activeWaiterId: nextActive.waiterId,
          activeWaiterName: nextActive.waiterName,
        }).catch(console.error);
      }
    }).catch(console.error);

    // 2. Automatically Deduct Ingredients from Stock
    // Calculate total ingredients used by completed order items
    const stockDeductions: Record<string, number> = {};

    completedOrder.items.forEach((item) => {
      const menuItem = menuItems.find((m) => m.id === item.menuItemId || m.name === item.name);
      if (menuItem && menuItem.ingredients) {
        menuItem.ingredients.forEach((ing) => {
          const usedAmount = ing.amount * item.quantity;
          stockDeductions[ing.stockItemId] = (stockDeductions[ing.stockItemId] || 0) + usedAmount;
        });
      }
    });

    // Deduct from stockItems
    stockItems.forEach((st) => {
      if (stockDeductions[st.id]) {
        const deduction = stockDeductions[st.id];
        const newQty = Math.max(0, Math.round((st.available - deduction) * 100) / 100);
        const newStatus =
          newQty <= 0 ? 'out' : newQty <= st.minThreshold ? 'low' : 'good';

        if (newStatus === 'low' && st.status !== 'low') {
          addNotification(`Alert: ${st.name} stock is low (${newQty} ${st.unit} remaining)`, 'admin');
        }

        updateDoc(doc(db, 'stockBalances', st.id), {
          available: newQty,
          status: newStatus,
        }).catch(console.error);
      }
    });

    addNotification(
      `Order ${completedOrder.orderNumber} completed (₹${completedOrder.total} via ${paymentMethod.toUpperCase()})`,
      'admin'
    );
    addToast(`Payment of ₹${completedOrder.total} received via ${paymentMethod.toUpperCase()}`, 'success');
  };

  const cancelOrder = (orderId: string) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    updateDoc(doc(db, 'orders', orderId), { status: 'cancelled' }).catch(console.error);

    if (ord.tableId) {
      getDocs(query(
        collection(db, 'orders'),
        where('tableId', '==', ord.tableId),
        where('status', 'in', ['new', 'preparing', 'ready', 'served'])
      )).then(snap => {
        const activeDocs = snap.docs.filter(d => d.id !== orderId);
        if (activeDocs.length === 0) {
          updateDoc(doc(db, 'tables', ord.tableId), {
            status: 'available',
            currentOrderId: null,
            activeWaiterId: null,
            activeWaiterName: null
          }).catch(console.error);
        } else {
          const nextActive = activeDocs[0].data();
          updateDoc(doc(db, 'tables', ord.tableId), {
            currentOrderId: activeDocs[0].id,
            activeWaiterId: nextActive.waiterId,
            activeWaiterName: nextActive.waiterName,
          }).catch(console.error);
        }
      }).catch(console.error);
    }
    addNotification(`Order ${ord.orderNumber} was cancelled`, 'all');
    addToast('Order cancelled successfully', 'error');
  };

  const deleteOrder = async (orderId: string) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    await deleteDoc(doc(db, 'orders', orderId)).catch(console.error);

    if (ord.tableId) {
      getDocs(query(
        collection(db, 'orders'),
        where('tableId', '==', ord.tableId),
        where('status', 'in', ['new', 'preparing', 'ready', 'served'])
      )).then(snap => {
        const activeDocs = snap.docs.filter(d => d.id !== orderId);
        if (activeDocs.length === 0) {
          updateDoc(doc(db, 'tables', ord.tableId), {
            status: 'available',
            currentOrderId: null,
            activeWaiterId: null,
            activeWaiterName: null
          }).catch(console.error);
        } else {
          const nextActive = activeDocs[0].data();
          updateDoc(doc(db, 'tables', ord.tableId), {
            currentOrderId: activeDocs[0].id,
            activeWaiterId: nextActive.waiterId,
            activeWaiterName: nextActive.waiterName,
          }).catch(console.error);
        }
      }).catch(console.error);
    }
    addNotification(`Order ${ord.orderNumber} was deleted`, 'all');
    addToast(`Order ${ord.orderNumber} deleted successfully`, 'info');
  };

  // Stock & Material Management
  const createStockItem = (item: Omit<StockItem, 'id'>) => {
    const id = `st-${Date.now()}`;
    const newMaterial: Material = {
      id,
      name: item.name,
      unit: item.unit,
      minThreshold: item.minThreshold,
      costPerUnit: item.costPerUnit,
    };
    const newBalance: StockBalance = {
      id,
      materialId: id,
      available: item.available ?? 0,
      status: (item.available ?? 0) <= item.minThreshold ? ((item.available ?? 0) <= 0 ? 'out' : 'low') : 'good',
      lastRestocked: item.lastRestocked || new Date().toISOString().split('T')[0],
    };
    setDoc(doc(db, 'materials', id), newMaterial).catch(console.error);
    setDoc(doc(db, 'stockBalances', id), newBalance).catch(console.error);
    addNotification(`New material added: ${newMaterial.name}`, 'admin');
    addToast('Material added successfully!');
  };

  const updateMaterial = (id: string, updates: Partial<Material>) => {
    updateDoc(doc(db, 'materials', id), updates).then(() => {
      addNotification(`Material updated: ${updates.name || id}`, 'admin');
      addToast('Material updated successfully!');
    }).catch((err) => {
      console.error(err);
      addToast('Failed to update material', 'error');
    });
  };

  const deleteMaterial = (id: string) => {
    const mat = materials.find((m) => m.id === id);
    deleteDoc(doc(db, 'materials', id)).then(() => {
      deleteDoc(doc(db, 'stockBalances', id)).catch(() => {});
      addNotification(`Material deleted: ${mat?.name || id}`, 'admin');
      addToast('Material deleted successfully!');
    }).catch((err) => {
      console.error(err);
      addToast('Failed to delete material', 'error');
    });
  };

  const addStock = (stockItemId: string, quantity: number, purchaseCost: number) => {
    const stockItem = stockItems.find((s) => s.id === stockItemId);
    if (!stockItem) return;

    const newAddition: StockAddition = {
      id: `sa-${Date.now()}`,
      stockItemId,
      stockItemName: stockItem.name,
      quantity,
      unit: stockItem.unit,
      purchaseCost,
      date: new Date().toISOString().split('T')[0],
    };

    setDoc(doc(db, 'stockAdditions', newAddition.id), newAddition).catch(console.error);

    // Update stock balance
    const updatedQty = stockItem.available + quantity;
    setDoc(doc(db, 'stockBalances', stockItemId), {
      materialId: stockItemId,
      available: updatedQty,
      status: updatedQty <= stockItem.minThreshold ? 'low' : 'good',
      lastRestocked: new Date().toISOString().split('T')[0]
    }, { merge: true }).catch(console.error);

    // Also optionally record as an expense under 'Ingredients'
    if (purchaseCost > 0) {
      addExpense({
        name: `Restock: ${stockItem.name} (+${quantity} ${stockItem.unit})`,
        amount: purchaseCost,
        category: 'Ingredients',
        date: new Date().toISOString().split('T')[0],
        note: 'Inventory replenishment',
      });
    }

    addNotification(`Restocked ${quantity} ${stockItem.unit} of ${stockItem.name}`, 'admin');
    addToast(`Restocked ${quantity} ${stockItem.unit} of ${stockItem.name}`, 'success');
  };

  const useStock = (
    stockItemId: string,
    quantity: number,
    purpose: string = 'Kitchen Prep',
    notes?: string,
    showToast: boolean = false
  ) => {
    const stockItem = stockItems.find((s) => s.id === stockItemId);
    if (!stockItem || quantity <= 0) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const todayStr = getCafeBusinessDate();

    const newUsageRecord: MaterialUsageRecord = {
      id: `use-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      stockItemId,
      stockItemName: stockItem.name,
      amount: quantity,
      unit: stockItem.unit,
      purpose,
      notes,
      usedAt: timeStr,
      date: todayStr,
      loggedBy: currentUser ? `${currentUser.name} (${currentUser.role})` : 'Staff',
    };

    setDoc(doc(db, 'materialUsageLogs', newUsageRecord.id), newUsageRecord).catch(console.error);

    // Deduct from stock item
    const updatedQty = Math.max(0, Math.round((stockItem.available - quantity) * 100) / 100);
    const newStatus = updatedQty <= 0 ? 'out' : updatedQty <= stockItem.minThreshold ? 'low' : 'good';

    if (newStatus === 'low' && stockItem.status !== 'low') {
      addNotification(`Alert: ${stockItem.name} stock is low (${updatedQty} ${stockItem.unit} remaining)`, 'admin');
    } else if (newStatus === 'out' && stockItem.status !== 'out') {
      addNotification(`Alert: ${stockItem.name} is OUT OF STOCK!`, 'admin');
    }

    setDoc(doc(db, 'stockBalances', stockItemId), {
      materialId: stockItemId,
      available: updatedQty,
      status: newStatus,
    }, { merge: true }).catch(console.error);

    addNotification(
      `Recorded usage: ${quantity} ${stockItem.unit} of ${stockItem.name} (${purpose})`,
      'admin'
    );
    if (showToast) {
      addToast(`Used ${quantity} ${stockItem.unit} of ${stockItem.name}`, 'info');
    }
  };

  // Stock Usage calculations from all today's orders and manual usage logs
  const todayStockUsage = useMemo(() => {
    const usage: Record<string, { name: string; amount: number; unit: string }> = {};

    // Add usage from manual logs
    materialUsageLogs.forEach((log) => {
      const current = usage[log.stockItemId] || {
        name: log.stockItemName,
        amount: 0,
        unit: log.unit,
      };
      current.amount = Math.round((current.amount + log.amount) * 100) / 100;
      usage[log.stockItemId] = current;
    });

    // Add usage from newly completed orders in this session
    orders.forEach((ord) => {
      if (ord.status === 'completed') {
        ord.items.forEach((item) => {
          const mi = menuItems.find((m) => m.id === item.menuItemId || m.name === item.name);
          if (mi?.ingredients) {
            mi.ingredients.forEach((ing) => {
              const current = usage[ing.stockItemId] || {
                name: ing.stockItemName,
                amount: 0,
                unit: ing.unit,
              };
              current.amount = Math.round((current.amount + ing.amount * item.quantity) * 100) / 100;
              usage[ing.stockItemId] = current;
            });
          }
        });
      }
    });

    return usage;
  }, [orders, menuItems, materialUsageLogs]);

  // Sync today's stock usage to database
  const prevUsageRef = useRef<string>('');
  useEffect(() => {
    if (currentRole === 'admin') {
      const currentString = JSON.stringify(todayStockUsage);
      if (prevUsageRef.current === currentString) return;
      prevUsageRef.current = currentString;

      const todayStr = getCafeBusinessDate();
      
      Object.entries(todayStockUsage).forEach(([stockItemId, data]: [string, any]) => {
        const docId = `${todayStr}_${stockItemId}`;
        setDoc(doc(db, 'dailyStockUsage', docId), {
          date: todayStr,
          stockItemId,
          name: data.name,
          amount: data.amount,
          unit: data.unit,
          updatedAt: new Date().toISOString()
        }, { merge: true }).catch(console.error);
      });
    }
  }, [todayStockUsage, currentRole]);

  // Expenses
  const addExpense = (exp: Omit<Expense, 'id'>) => {
    const newExp: Expense = {
      ...exp,
      id: `exp-${Date.now()}`,
    };
    setDoc(doc(db, 'expenses', newExp.id), newExp).catch(console.error);
    addNotification(`New expense added: ${newExp.name} (₹${newExp.amount})`, 'admin');
    addToast(`Expense added successfully`);
  };

  // Menu Management
  const addMenuItem = (item: Omit<MenuItem, 'id'>) => {
    const newItem: MenuItem = {
      ...item,
      id: `m-${Date.now()}`,
      image: item.image || getCategoryImageUrl(item.category),
    };
    setDoc(doc(db, 'menuItems', newItem.id), newItem).catch(console.error);
    addNotification(`Menu item added: ${newItem.name} (₹${newItem.price})`, 'admin');
    addToast('Menu item added successfully!');
  };

  const updateMenuItem = (id: string, updates: Partial<MenuItem>) => {
    const enrichedUpdates = { ...updates };
    if (updates.category && !updates.image) {
      enrichedUpdates.image = getCategoryImageUrl(updates.category);
    }
    updateDoc(doc(db, 'menuItems', id), enrichedUpdates).catch(console.error);
    addToast('Menu item updated');
  };

  const toggleMenuItemAvailability = (id: string) => {
    const target = menuItems.find(m => m.id === id);
    if (target) {
      updateDoc(doc(db, 'menuItems', id), { available: !target.available }).catch(console.error);
    }
    addToast('Availability toggled', 'info');
  };

  // Table Management
  const addTable = (tbl: Omit<Table, 'id'>) => {
    const newTable: Table = {
      ...tbl,
      id: `tbl-${Date.now()}`,
    };
    setDoc(doc(db, 'tables', newTable.id), newTable).catch(console.error);
    addToast('Table added successfully!');
  };

  const updateTable = (id: string, updates: Partial<Table>) => {
    // setDoc + merge also works if the table document does not exist yet.
    // Firestore rejects `undefined`, so an undefined field means "remove it".
    const table = tables.find((t) => t.id === id);
    const data: Record<string, unknown> = table ? { id, number: table.number, name: table.name } : {};
    Object.entries(updates).forEach(([key, value]) => {
      data[key] = value === undefined ? deleteField() : value;
    });
    setDoc(doc(db, 'tables', id), data, { merge: true }).catch((err) => {
      console.error(err);
      addToast('Table could not be saved', 'error');
    });
    if (updates.number !== undefined) {
      addToast(`Table updated to Table ${updates.number}`, 'success');
    } else if (updates.seats !== undefined) {
      addToast('Table seating capacity updated', 'success');
    } else if (updates.status === 'available' && updates.currentOrderId === undefined) {
      addToast('Table freed and set to Available', 'info');
    }
  };

  // User Management
  const addUser = async (usr: Omit<User, 'id'>, password?: string): Promise<boolean> => {
    try {
      // First, create the user in Firebase Auth using the secondary app
      // This assigns them the provided password (or default "password123") without logging the current admin out!
      const uid = await registerNewUser(usr.email, password);

      const newUser: User = {
        ...usr,
        id: uid,
        requiresPasswordChange: true, // Force password change on first login
      };

      // Firestore rejects undefined values — omit any undefined optional fields (e.g. optional phone, brand)
      const cleanUser = Object.fromEntries(
        Object.entries(newUser).filter(([, v]) => v !== undefined)
      );

      await setDoc(doc(db, 'users', newUser.id), cleanUser);
      addNotification(`New team member added: ${newUser.name} (${newUser.role})`, 'admin');
      addToast(`User "${newUser.name}" added successfully!`, 'success');
      return true;
    } catch (err: any) {
      console.error(err);
      addToast(err.message || 'Failed to add user', 'error');
      return false;
    }
  };

  const toggleUserStatus = (id: string) => {
    const target = users.find(u => u.id === id);
    if (target) {
      const newStatus = target.status === 'active' ? 'inactive' : 'active';
      updateDoc(doc(db, 'users', id), { status: newStatus }).catch(console.error);
      addToast(`${target.name} marked as ${newStatus}`, newStatus === 'active' ? 'success' : 'info');
    }
  };

  const updateUser = async (id: string, updates: Partial<User>): Promise<boolean> => {
    try {
      // Convert any explicit undefined optional fields into Firestore deleteField()
      const sanitizedUpdates: Record<string, any> = {};
      Object.entries(updates).forEach(([key, value]) => {
        sanitizedUpdates[key] = value === undefined ? deleteField() : value;
      });
      await updateDoc(doc(db, 'users', id), sanitizedUpdates);
      addToast(`User updated successfully!`, 'success');
      return true;
    } catch (err: any) {
      console.error(err);
      addToast(`Failed to update user: ${err.message}`, 'error');
      return false;
    }
  };

  const deleteUser = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'users', id));
      addToast(`User deleted successfully!`, 'success');
    } catch (err: any) {
      console.error(err);
      addToast(`Failed to delete user: ${err.message}`, 'error');
    }
  };

  // Notifications
  const dismissNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  // Staff Salary & Upaad Management
  const getNextSalaryPeriod = (period: string): string => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const parts = period.split(' ');
    if (parts.length === 2) {
      const idx = months.indexOf(parts[0]);
      const yr = parseInt(parts[1], 10);
      if (idx !== -1) {
        if (idx === 11) {
          return `Jan ${yr + 1}`;
        }
        return `${months[idx + 1]} ${yr}`;
      }
    }
    return 'Oct 2026';
  };

  const addStaffMember = (staff: Omit<StaffMember, 'id'>) => {
    const newStaff: StaffMember = {
      ...staff,
      id: `staff-${Date.now()}`,
    };
    setDoc(doc(db, 'staffMembers', newStaff.id), newStaff).catch(console.error);
    addNotification(`New staff member added: ${newStaff.name} (${newStaff.role})`, 'admin');
    addToast(`Staff member "${newStaff.name}" added successfully!`, 'success');
  };

  const updateStaffMember = (id: string, updates: Partial<StaffMember>) => {
    const target = staffMembers.find(s => s.id === id);
    updateDoc(doc(db, 'staffMembers', id), updates).catch(console.error);
    addToast(`${target ? target.name : 'Staff member'} details updated`, 'success');
  };

  const deleteStaffMember = (id: string) => {
    const target = staffMembers.find(s => s.id === id);
    deleteDoc(doc(db, 'staffMembers', id)).catch(console.error);
    addNotification('Staff member removed', 'admin');
    addToast(`${target ? target.name : 'Staff member'} removed from records`, 'error');
  };

  const giveUpaad = (params: { staffId: string; amount: number; date: string; note?: string }) => {
    const staff = staffMembers.find((s) => s.id === params.staffId);
    if (!staff) {
      return { success: false, error: 'Employee not found.' };
    }

    const currentUpaad = upaadRecords
      .filter((u) => u.staffId === staff.id && u.salaryPeriod === staff.currentPeriod)
      .reduce((sum, u) => sum + u.amount, 0);

    const remainingAllowed = staff.monthlySalary - currentUpaad;

    if (params.amount > remainingAllowed) {
      return {
        success: false,
        error: `Upaad cannot exceed the remaining salary of ₹${remainingAllowed.toLocaleString()}.`,
      };
    }

    const newRecord: UpaadRecord = {
      id: `upd-${Date.now()}`,
      staffId: staff.id,
      staffName: staff.name,
      amount: params.amount,
      date: params.date,
      note: params.note || 'Salary advance',
      salaryPeriod: staff.currentPeriod,
      createdAt: new Date().toISOString(),
    };

    setDoc(doc(db, 'upaadRecords', newRecord.id), newRecord).catch(console.error);

    // Record as Staff expense
    addExpense({
      name: `Upaad: ${staff.name}`,
      amount: params.amount,
      category: 'Staff',
      date: params.date,
      note: `Salary advance (${staff.currentPeriod})${params.note ? ` - ${params.note}` : ''}`,
    });

    addNotification(
      `₹${params.amount.toLocaleString()} Upaad advance recorded for ${staff.name}`,
      'admin'
    );
    addToast(`₹${params.amount.toLocaleString()} Upaad given to ${staff.name}`, 'success');
    return { success: true };
  };

  const editUpaad = (id: string, updates: { amount: number; date: string; note?: string }) => {
    const target = upaadRecords.find((u) => u.id === id);
    if (!target) return { success: false, error: 'Upaad record not found.' };

    const staff = staffMembers.find((s) => s.id === target.staffId);
    if (!staff) return { success: false, error: 'Employee not found.' };

    const otherUpaad = upaadRecords
      .filter((u) => u.id !== id && u.staffId === staff.id && u.salaryPeriod === target.salaryPeriod)
      .reduce((sum, u) => sum + u.amount, 0);

    const remainingAllowed = staff.monthlySalary - otherUpaad;
    if (updates.amount > remainingAllowed) {
      return {
        success: false,
        error: `Upaad cannot exceed the remaining salary of ₹${remainingAllowed.toLocaleString()}.`,
      };
    }

    updateDoc(doc(db, 'upaadRecords', id), updates).catch(console.error);

    addNotification(`Updated Upaad record for ${target.staffName}`, 'admin');
    addToast(`Upaad record updated for ${target.staffName}`, 'success');
    return { success: true };
  };

  const deleteUpaad = (id: string) => {
    const target = upaadRecords.find((u) => u.id === id);
    if (target) {
      deleteDoc(doc(db, 'upaadRecords', id)).catch(console.error);
      addNotification(`Deleted Upaad record of ₹${target.amount.toLocaleString()} for ${target.staffName}`, 'admin');
      addToast(`Upaad record of ₹${target.amount.toLocaleString()} deleted`, 'error');
    }
  };

  const paySalary = (params: {
    staffId: string;
    paymentMethod: 'Cash' | 'UPI' | 'Bank Transfer';
    paymentDate: string;
    note?: string;
  }) => {
    const staff = staffMembers.find((s) => s.id === params.staffId);
    if (!staff) return;

    const totalUpaad = upaadRecords
      .filter((u) => u.staffId === staff.id && u.salaryPeriod === staff.currentPeriod)
      .reduce((sum, u) => sum + u.amount, 0);

    const finalSalary = Math.max(0, staff.monthlySalary - totalUpaad);

    const paymentRecord: SalaryPaymentRecord = {
      id: `sal-${Date.now()}`,
      staffId: staff.id,
      staffName: staff.name,
      role: staff.role,
      month: staff.currentPeriod,
      monthlySalary: staff.monthlySalary,
      totalUpaad,
      paidAmount: finalSalary,
      paymentMethod: params.paymentMethod,
      paymentDate: params.paymentDate,
      status: 'Paid',
      note: params.note || `${staff.currentPeriod} Salary Settled`,
      createdAt: new Date().toISOString(),
    };

    setDoc(doc(db, 'salaryHistory', paymentRecord.id), paymentRecord).catch(console.error);

    // Record remaining salary as Staff expense
    if (finalSalary > 0) {
      addExpense({
        name: `${staff.name} Final Salary (${staff.currentPeriod})`,
        amount: finalSalary,
        category: 'Staff',
        date: params.paymentDate,
        note: `Salary settled via ${params.paymentMethod} (Monthly: ₹${staff.monthlySalary.toLocaleString()}, Upaad: ₹${totalUpaad.toLocaleString()}, Paid: ₹${finalSalary.toLocaleString()})`,
      });
    }

    // Start next salary period for this staff member (Section 11)
    const nextPeriod = getNextSalaryPeriod(staff.currentPeriod);
    updateDoc(doc(db, 'staffMembers', staff.id), { currentPeriod: nextPeriod }).catch(console.error);

    addNotification(
      `Salary of ₹${finalSalary.toLocaleString()} paid to ${staff.name} via ${params.paymentMethod} for ${staff.currentPeriod}`,
      'admin'
    );
    addToast(`₹${finalSalary.toLocaleString()} salary paid to ${staff.name} via ${params.paymentMethod}`, 'success');
  };

  const showConfirm = (
    title: string,
    message: string,
    onConfirm: () => void,
    options?: { confirmText?: string; cancelText?: string; isDestructive?: boolean }
  ) => {
    setConfirmConfig({
      isOpen: true,
      title,
      message,
      onConfirm,
      ...options,
    });
  };

  // Reset demo data to pristine state
  const resetDemoData = async () => {
    try {
      const { getDocs } = await import('firebase/firestore');

      const collectionsToClear = ['materials', 'stockBalances', 'stockItems', 'materialUsageLogs', 'stockAdditions', 'orders', 'expenses'];
      for (const coll of collectionsToClear) {
        const snap = await getDocs(collection(db, coll));
        const deletePromises = snap.docs.map(d => deleteDoc(d.ref));
        await Promise.all(deletePromises);
      }

      addToast('All dummy stock data has been cleared!', 'success');
    } catch (err) {
      console.error('Error clearing stock data:', err);
      addToast('Failed to clear stock data.', 'error');
    }
  };

  const updateSettings = (updates: Partial<CafeSettings>) => {
    updateDoc(doc(db, 'settings', 'cafeProfile'), updates).catch(console.error);
    addToast('Settings saved successfully!', 'success');
  };

  return (
    <CafeContext.Provider
      value={{
        currentUser,
        currentRole,
        isLoggedIn,
        isAuthLoading,
        requiresPasswordChange,
        clearPasswordChangeFlag,
        isMobileFrame,
        setIsMobileFrame,
        users,
        tables,
        menuItems,
        stockItems,
        orders,
        expenses,
        stockAdditions,
        materialUsageLogs,
        staffMembers,
        upaadRecords,
        salaryHistory,
        notifications,
        settings,
        updateSettings,
        login,
        logout,
        switchRole,
        createOrder,
        addItemsToOrder,
        startPreparingOrder,
        markOrderReady,
        serveOrder,
        incrementItemPrepared,
        servePreparedItems,
        toggleItemServed,
        removeItemFromOrder,
        completeOrder,
        cancelOrder,
        deleteOrder,
        createStockItem,
        updateMaterial,
        deleteMaterial,
        materials,
        addStock,
        useStock,
        todayStockUsage,
        addExpense,
        addMenuItem,
        updateMenuItem,
        toggleMenuItemAvailability,
        addTable,
        updateTable,
        addUser,
        updateUser,
        deleteUser,
        toggleUserStatus,
        addStaffMember,
        updateStaffMember,
        deleteStaffMember,
        giveUpaad,
        editUpaad,
        deleteUpaad,
        paySalary,
        dismissNotification,
        clearAllNotifications,
        showConfirm,
        addToast,
        resetDemoData,
        isAutoPrintStation,
        toggleAutoPrintStation,
        markOrderPrinted,
        awaitingPayments,
        paymentNotes,
        markQrOrderPaid,
        markQrOrderNotPaid,
      }}
    >
      {children}
      <ConfirmModal
        isOpen={confirmConfig?.isOpen || false}
        title={confirmConfig?.title || ''}
        message={confirmConfig?.message || ''}
        confirmText={confirmConfig?.confirmText}
        cancelText={confirmConfig?.cancelText}
        isDestructive={confirmConfig?.isDestructive}
        onConfirm={() => confirmConfig?.onConfirm()}
        onCancel={() => setConfirmConfig(prev => prev ? { ...prev, isOpen: false } : null)}
      />
      {orderToCollect && (
        <CollectPaymentModal
          key={orderToCollect.id}
          order={orderToCollect}
          onConfirm={(method) => {
            setCollectPaymentFor(null);
            completeOrder(orderToCollect.id, method);
          }}
          onCancel={() => setCollectPaymentFor(null)}
        />
      )}
      <ToastContainer toasts={toasts} removeToast={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
    </CafeContext.Provider>
  );
};

export const useCafe = () => {
  const context = useContext(CafeContext);
  if (!context) {
    throw new Error('useCafe must be used within a CafeProvider');
  }
  return context;
};
