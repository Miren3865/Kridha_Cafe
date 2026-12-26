import React, { useMemo, createContext, useContext, useState, useEffect, useRef } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { isLoginOver, logoutUser, readStaffRecord } from '../services/auth';
import { auth } from '../firebase';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { CollectPaymentModal } from '../components/common/CollectPaymentModal';
import { ToastContainer } from '../components/common/ToastContainer';
import { ToastKind, toastStore } from '../utils/toastStore';
import { playSound } from '../utils/uiSounds';
import {
  UserRole,
  User,
  Table,
  MenuItem,
  Order,
  OrderItem,
  Expense,
  CafeNotification,
  PaymentMethod,
  CafeSettings,
  CreateOrderParams,
} from '../types';
import { INITIAL_USERS, INITIAL_TABLES } from '../data/initialData';
import { db, registerNewUser } from '../firebase';
import { doc, collection, onSnapshot, setDoc, updateDoc, deleteDoc, deleteField, getDocs, query, where } from 'firebase/firestore';
import { getYesterdayDate, getCalendarDate } from '../utils/dateUtils';
import { getCategoryImageUrl, getMenuItemImage, getOrderItemImage } from '../utils/menuImages';
import { KotData, BillData } from '../utils/kotGenerator';
import { printOrderDocuments } from '../utils/printerService';
import { useCustomerOrderStation } from '../hooks/useCustomerOrderStation';
import { CUSTOMER_ORDERS, CustomerOrder } from '../services/customerOrders';
import { saveMostLoved, topSellers } from '../services/mostLoved';
import { saveNewOrder } from '../services/orderNumbers';
import { saveVisit } from '../services/customerHistory';
import { registerMenu } from '../i18n';
import { KitchenStage, itemStage, orderStatusFromItems, withStage } from '../utils/kitchenStages';
import { orderStage } from '../utils/boardStages';
import { pushStatus } from '../services/pushStatus';
import { goTo } from '../hooks/useStaffPath';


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
  orders: Order[];
  /** Orders of yesterday and today, completed ones too (not filled for admins, who have them all in orders). */
  recentOrders: Order[];
  expenses: Expense[];
  notifications: CafeNotification[];

  // Auth & Roles
  login: (email: string, role: UserRole, name: string, uid: string) => boolean;
  logout: () => void;
  switchRole: (role: UserRole) => void;

  // Order Flow
  createOrder: (params: CreateOrderParams) => Promise<Order>;
  addItemsToOrder: (orderId: string, newItems: OrderItem[], additionalNotes?: string, paymentMethod?: PaymentMethod) => void;
  startPreparingOrder: (orderId: string) => void;
  markOrderReady: (orderId: string) => void;
  serveOrder: (orderId: string) => void;
  /** Kitchen: moves some items of an order to a stage; the order's status follows its items. */
  setItemsStage: (orderId: string, itemIndexes: number[], stage: KitchenStage) => void;
  incrementItemPrepared: (orderId: string, itemIndex: number, amount?: number) => void;
  servePreparedItems: (orderId: string) => void;
  toggleItemServed: (orderId: string, itemIndex: number | number[]) => void;
  removeItemFromOrder: (orderId: string, itemIndex: number | number[], quantityToRemove?: number) => void;
  completeOrder: (orderId: string, paymentMethod: PaymentMethod) => void;
  cancelOrder: (orderId: string) => void;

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
  /** A message with its sound. 'delete' for anything removed or cancelled. */
  addToast: (message: string, type?: ToastKind) => void;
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
  settingsReady: boolean;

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

const LOGIN_OVER = 'Your login of 7 days is over. Please log in again.';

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

  const [orders, setOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  // Not shown on any screen: kept in a ref so adding one does not redraw the whole app
  const notificationsRef = useRef<CafeNotification[]>([]);
  const notifications = notificationsRef.current;
  /** A save to the database failed: say so instead of failing silently. */
  const saveFailed = (err: unknown) => {
    console.error(err);
    toastStore.push('Could not save. Check the internet and try again.', 'error');
  };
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

  /** true once the server, not this device's older copy, has given the settings. */
  const [settingsReady, setSettingsReady] = useState(false);

  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  } | null>(null);


  const isRemoteUpdate = useRef(false);
  const recentShiftOrdersRef = useRef<Order[]>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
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
    let retry: ReturnType<typeof setTimeout> | undefined;
    const restore = async (firebaseUser: FirebaseUser | null) => {
      clearTimeout(retry);
      if (firebaseUser) {
        try {
          const data = await readStaffRecord(firebaseUser);
          if (auth.currentUser?.uid !== firebaseUser.uid) return; // logged out meanwhile
          if (data) {
            if (data.status === 'inactive') {
              import('../services/auth').then(({ logoutUser }) => logoutUser());
              setIsLoggedIn(false);
              setCurrentUser(null);
            } else if (await isLoginOver(data.role)) {
              await logoutUser(); // comes back here without a user
              addToast(LOGIN_OVER, 'info');
              return;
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
          // still logged in, e.g. a TV that starts before its internet does: not the login page, which
          // looks like a logout, but the splash while it tries again by itself
          setIsAuthLoading(true);
          retry = setTimeout(() => restore(auth.currentUser), 3000);
          return;
        }
      } else {
        // No Firebase session — ensure logged-out state
        setIsLoggedIn(false);
        setCurrentUser(null);
      }
      // Auth check is complete — allow UI to render
      setIsAuthLoading(false);
    };
    const unsubAuth = onAuthStateChanged(auth, restore);
    return () => {
      clearTimeout(retry);
      unsubAuth();
    };
  }, []);

  // Copies an order's progress to the customer's QR request, for their "My Orders" screen.
  const syncQrOrderStatus = (snap: any) => {
    snap.docChanges().forEach((change: any) => {
      const order = change.doc.data() as Order;
      if (!order.qrRequestId || change.type === 'added') return;
      updateDoc(doc(db, CUSTOMER_ORDERS, order.qrRequestId), {
        orderStatus: change.type === 'removed' ? 'cancelled' : order.status,
        stage: orderStage(order),
      }).catch(saveFailed);
      const stage = orderStage(order);
      // "received" is sent once, when the order is placed (useCustomerOrderStation.ts)
      if (change.type === 'modified' && order.status !== 'cancelled' && stage !== 'new') void pushStatus(order.qrRequestId, stage, order.tokenNumber);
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

    // Orders saved while the day still changed at 5 PM carry the next day's date;
    // their token date is the real calendar day.
    const setOrdersByDay = (all: Order[]) => setOrders(all.map((o) => ({ ...o, date: o.tokenDate ?? o.date })));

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
          setDoc(doc(db, 'tables', t.id), t).catch(saveFailed);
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
      registerMenu(enriched);
      setMenuItems(enriched);
    });

    // Admins need everything for reports and full history
    if (currentRole === 'admin') {
      attachListener('orders', setOrdersByDay, () => setOrdersReady(true), syncQrOrderStatus);
      attachListener('expenses', setExpenses);
    } else {
      // Waiters and Kitchen only need ACTIVE orders for UI and notifications
      const activeOrdersQuery = query(
        collection(db, 'orders'),
        where('status', 'in', ['new', 'preparing', 'ready', 'served'])
      );
      attachListener(activeOrdersQuery, setOrdersByDay, () => setOrdersReady(true));

      // Also track all orders from yesterday and today (including completed/cancelled)
      // so sequential order numbers never reset or duplicate when earlier orders complete
      const recentOrdersQuery = query(
        collection(db, 'orders'),
        where('date', '>=', getYesterdayDate())
      );
      const unsubRecent = onSnapshot(recentOrdersQuery, (snap) => {
        recentShiftOrdersRef.current = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
        setRecentOrders(recentShiftOrdersRef.current);
        syncQrOrderStatus(snap);
      });
      unsubs.push(unsubRecent);

      // Persistent, never-resetting bill number counter
      const unsubBill = onSnapshot(doc(db, 'counters', 'bill'), (snap) => {
        billCounterRef.current = snap.exists() ? Number(snap.data().value) || 0 : 0;
      });
      unsubs.push(unsubBill);

    }

    const unsubSettings = onSnapshot(doc(db, 'settings', 'cafeProfile'), { includeMetadataChanges: true }, (snap) => {
      const { fromCache } = snap.metadata;
      if (!fromCache) setSettingsReady(true);
      if (snap.exists()) {
        const remote = snap.data() as CafeSettings;
        const isLegacyDefault = !remote.cafeAddress && (!remote.cafeName);
        const next = {
          ...remote,
          cafeName: isLegacyDefault ? 'KRIDHA EMPIRE LLP' : remote.cafeName,
          cafeAddress: remote.cafeAddress || '51/54, Dharmanandan Farm, Dabholi Char Rasta, Ved Road, Surat',
          cafePhone: remote.cafePhone || '9723442203',
          gstNumber: remote.gstNumber || '24ABCFK6606M1Z7',
        };
        // an unchanged answer must not undo what is being typed on the Settings page
        setSettings((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      } else if (!fromCache) {
        // Create the first settings, only when the server says there are none: an empty copy on this
        // device (slow internet, cleared browser) must not overwrite the saved ones
        setDoc(doc(db, 'settings', 'cafeProfile'), settings).catch(saveFailed);
      }
    });
    unsubs.push(unsubSettings);

    return () => {
      setOrdersReady(false);
      initialOrdersLoadedRef.current = false;
      recentShiftOrdersRef.current = [];
      setRecentOrders([]);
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

  // Staff log in again every 7 days, also on a screen that is never closed; the TV never has to
  const loginRole = users.find((u) => u.id === auth.currentUser?.uid)?.role ?? currentUser?.role;
  useEffect(() => {
    if (!isLoggedIn || !loginRole || loginRole === 'tv') return;
    const timer = setInterval(async () => {
      if (!(await isLoginOver(loginRole))) return;
      await logoutUser();
      addToast(LOGIN_OVER, 'info');
    }, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [isLoggedIn, loginRole]);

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
              }).catch(saveFailed);
            }
          }).catch(saveFailed);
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
    notificationsRef.current = [newNotif, ...notificationsRef.current].slice(0, 50);
  };

  const addToast = (message: string, type: ToastKind = 'success') => toastStore.push(message, type);

  // Kitchen Auto-Print Station Mode
  const [isAutoPrintStation, setIsAutoPrintStation] = useState<boolean>(() => {
    return localStorage.getItem('kridha_cafe_auto_print_station') === 'true';
  });

  // The message is sent outside the state update: React may run an update twice, which showed it twice.
  const toggleAutoPrintStation = () => {
    const next = !isAutoPrintStation;
    setIsAutoPrintStation(next);
    localStorage.setItem('kridha_cafe_auto_print_station', String(next));
    addToast(
      next
        ? 'Kitchen Auto-Print Station ENABLED! Incoming orders from waiter mobiles will print automatically.'
        : 'Kitchen Auto-Print Station DISABLED.',
      next ? 'success' : 'info'
    );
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
    if (!isAutoPrintStation || !ordersReady || currentRole === 'tv') return;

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
  }, [orders, ordersReady, isAutoPrintStation, settings, currentRole]);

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
        goTo('/', true); // whoever signs in next starts on their own first page
        setIsLoggedIn(false);
        setCurrentUser(null);
        addToast('You have successfully logged out', 'info');
      }).catch(saveFailed);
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
  const createOrder = async ({ tableId, items, customerName, notes, waiterId, waiterName, paymentMethod, customerPhone, qrRequestId, paidOnline, checkPayment, printedHere }: CreateOrderParams): Promise<Order> => {
    const table = tables.find((t) => t.id === tableId);
    const tableNumStr = table ? table.name : 'Table';

    // A new day starts at 12:00 AM, for reports and for the token counter
    const now = new Date();
    const tokenDate = getCalendarDate(now);

    // Highest numbers this device knows; the server has the last word (see saveNewOrder)
    const allKnownOrders = [...orders, ...recentShiftOrdersRef.current];
    const known = {
      token: Math.max(
        0,
        localMaxTokenByDateRef.current[tokenDate] || 0,
        ...allKnownOrders.filter((o) => o.tokenDate === tokenDate).map((o) => o.tokenNumber || 0)
      ),
      bill: Math.max(0, billCounterRef.current, localMaxBillRef.current, ...allKnownOrders.map((o) => o.billNumber || 0)),
    };

    const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
    const tax = 0; // standard clean subtotal
    const id = `ord-${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`;

    // Before saving: the Auto-Print Station sees the order the moment it is saved
    if (printedHere) markOrderPrinted(id);

    const newOrder = await saveNewOrder(
      {
        id,
        tokenDate,
        tableId,
        tableNumber: tableNumStr,
        customerName: customerName ? customerName.trim() : undefined,
        customerPhone,
        qrRequestId,
        paidOnline: paidOnline || undefined,
        checkPayment: checkPayment || undefined,
        waiterId: waiterId || currentUser?.id || 'u-waiter-1',
        waiterName: waiterName || currentUser?.name || 'Rahul Sharma',
        items: items.map(i => ({
          ...i,
          batch: 1,
          image: i.image || getOrderItemImage(i, menuItems),
        })),
        subtotal,
        tax,
        total: subtotal + tax,
        status: 'new',
        notes: notes || null,
        paymentMethod,
        date: tokenDate,
        createdAt: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      tokenDate,
      known
    );
    localMaxTokenByDateRef.current[tokenDate] = Math.max(localMaxTokenByDateRef.current[tokenDate] || 0, newOrder.tokenNumber || 0);
    localMaxBillRef.current = Math.max(localMaxBillRef.current, newOrder.billNumber || 0);

    // Update Table status to occupied
    updateDoc(doc(db, 'tables', tableId), {
      status: 'occupied',
      currentOrderId: newOrder.id,
      activeWaiterId: newOrder.waiterId,
      activeWaiterName: newOrder.waiterName,
    }).catch(saveFailed);

    // Notify Waiter / Staff
    addNotification(`New order ${newOrder.orderNumber} placed for ${tableNumStr}`, 'waiter');
    addToast('New order created successfully!');

    return newOrder;
  };

  // Once, on an admin PC: QR orders from before order history was kept by number are copied there
  const historyCopyStarted = useRef(false);
  useEffect(() => {
    const KEY = 'kridha_customer_history_copied_v1';
    if (currentUser?.role !== 'admin' || !ordersReady || historyCopyStarted.current || localStorage.getItem(KEY)) return;
    const old = orders.filter((o) => o.qrRequestId && o.customerPhone);
    if (!old.length) return; // nothing loaded yet (a new PC starts from an empty cache)
    historyCopyStarted.current = true; // once per start, even while this list keeps changing
    void Promise.all(old.map((o) => saveVisit(o))).then((saved) => {
      if (saved.every(Boolean)) localStorage.setItem(KEY, String(old.length));
      // otherwise it is tried again on the next start
    });
  }, [currentUser?.role, ordersReady, orders]);

  // An admin screen keeps the customers' "Most loved" list up to date with what sells most
  const isAdminScreen = isLoggedIn && currentRole === 'admin' && ordersReady;
  const mostLoved = useMemo(() => (isAdminScreen ? topSellers(orders, menuItems).join() : ''), [isAdminScreen, orders, menuItems]);
  useEffect(() => {
    if (!mostLoved) return;
    const timer = setTimeout(() => {
      saveMostLoved(mostLoved.split(',')).catch((err) => console.warn('Most loved items could not be saved:', err));
    }, 5000);
    return () => clearTimeout(timer);
  }, [mostLoved]);

  // A PC (counter screen) turns table QR orders into real orders and prints them itself.
  // Waiter phones are left out because they have no printer. Only one screen can claim an order.
  const isPhone = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const { awaitingPayments, paymentNotes, markPaid: markQrOrderPaid, markNotPaid: markQrOrderNotPaid } = useCustomerOrderStation({
    // the customers' TV only shows: it never takes an order in
    enabled: isLoggedIn && currentRole !== 'tv' && ordersReady && menuItems.length > 0 && (isAutoPrintStation || !isPhone),
    isStation: isAutoPrintStation,
    onPlaced: printOrder,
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

    updateDoc(doc(db, 'orders', orderId), updates).catch(saveFailed);

    if (updatedTableId) {
      const tableStatus = nextStatus === 'new' ? 'occupied' : nextStatus;
      updateDoc(doc(db, 'tables', updatedTableId), { status: tableStatus }).catch(saveFailed);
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
    }).catch(saveFailed);

    if (updatedTableId) {
      // Write to Firebase so all clients (waiter) see the updated table status
      updateDoc(doc(db, 'tables', updatedTableId), { status: 'preparing' }).catch(saveFailed);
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

    const updatedItems = existingOrder.items.map((item) => ({ ...item, prepared: item.quantity }));

    updateDoc(doc(db, 'orders', orderId), {
      status: 'ready',
      readyAt: timeStr,
      items: updatedItems,
    }).catch(saveFailed);

    if (updatedTableId) {
      updateDoc(doc(db, 'tables', updatedTableId), { status: 'ready' }).catch(saveFailed);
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

  const setItemsStage = (orderId: string, itemIndexes: number[], stage: KitchenStage) => {
    const existingOrder = orders.find(o => o.id === orderId);
    if (!existingOrder || existingOrder.status === 'completed' || existingOrder.status === 'cancelled') return;

    const items = existingOrder.items.map((item, i) => (itemIndexes.includes(i) ? withStage(item, stage) : item));
    playSound('tick');
    const tokenName = `Token ${existingOrder.tokenNumber ?? existingOrder.orderNumber}`;

    // The kitchen finished the last item (the others may be served by a waiter): the order is
    // completed (Cash / UPI is asked if it is not paid yet)
    if (stage === 'completed' && items.every((i) => ['served', 'completed'].includes(itemStage(i, { ...existingOrder, items })))) {
      updateDoc(doc(db, 'orders', orderId), { items }).catch(saveFailed);
      if (existingOrder.paymentMethod) completeOrder(orderId, existingOrder.paymentMethod);
      else setCollectPaymentFor(orderId);
      return;
    }

    const status = orderStatusFromItems(items, existingOrder);
    const updates: Partial<Order> = { items };
    if (status !== existingOrder.status) {
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      updates.status = status;
      if (status === 'preparing') updates.preparingAt = timeStr;
      if (status === 'ready') updates.readyAt = timeStr;
      if (status === 'served') updates.servedAt = timeStr;
      if (existingOrder.tableId) {
        updateDoc(doc(db, 'tables', existingOrder.tableId), { status: status === 'new' ? 'occupied' : status }).catch(saveFailed);
      }
      if (status === 'ready') {
        addNotification(`${existingOrder.tableNumber} — Order ${existingOrder.orderNumber} is READY!`, 'waiter');
        addToast(`${tokenName} (${existingOrder.tableNumber}) is ready to serve`, 'success');
      }
      if (status === 'served') addToast(`${tokenName} (${existingOrder.tableNumber}) served`, 'success');
    }
    updateDoc(doc(db, 'orders', orderId), updates).catch(saveFailed);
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
      }).catch(saveFailed);

      if (updatedTableId) {
        updateDoc(doc(db, 'tables', updatedTableId), { status: 'ready' }).catch(saveFailed);
      }

      addNotification(`${tableNum} — Order ${ordNum} is READY!`, 'waiter');
      addToast('All items prepared! Order marked as ready.', 'success');
    } else {
      updateDoc(doc(db, 'orders', orderId), { items: updatedItems }).catch(saveFailed);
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
      }).catch(saveFailed);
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
          updateDoc(doc(db, 'tables', existingOrder.tableId), { status: 'served' }).catch(saveFailed);
        }
        addToast('All items served! Order marked as served.', 'success');
      } else {
        addToast(`Served ${updatedCount} prepared items!`, 'success');
      }

      updateDoc(doc(db, 'orders', orderId), {
        items: updatedItems,
        status: nextStatus,
        ...(servedAt ? { servedAt } : {})
      }).catch(saveFailed);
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
        }).catch(saveFailed);

        addToast(`Removed ${quantityToRemove} × ${targetItem.name}`, 'delete');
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
      // the last item is kept on the cancelled order, so the admin can see what it was
      cancelOrder(orderId);
      return;
    }

    const newSubtotal = updatedItems.reduce((acc, item) => acc + item.price * item.quantity, 0);

    updateDoc(doc(db, 'orders', orderId), {
      items: updatedItems,
      subtotal: newSubtotal,
      total: newSubtotal + existingOrder.tax
    }).catch(saveFailed);
    addToast('Item removed from order', 'delete');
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
    }).catch(saveFailed);

    // Free Table (only if no other active orders remain)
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
        }).catch(saveFailed);
      } else {
        const nextActive = activeDocs[0].data();
        updateDoc(doc(db, 'tables', completedOrder.tableId), {
          currentOrderId: activeDocs[0].id,
          activeWaiterId: nextActive.waiterId,
          activeWaiterName: nextActive.waiterName,
        }).catch(saveFailed);
      }
    }).catch(saveFailed);

    addNotification(
      `Order ${completedOrder.orderNumber} completed (₹${completedOrder.total} via ${paymentMethod.toUpperCase()})`,
      'admin'
    );
    addToast(`Payment of ₹${completedOrder.total} received via ${paymentMethod.toUpperCase()}`, 'success');
  };

  const cancelOrder = (orderId: string) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      cancelledAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }).catch(saveFailed);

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
          }).catch(saveFailed);
        } else {
          const nextActive = activeDocs[0].data();
          updateDoc(doc(db, 'tables', ord.tableId), {
            currentOrderId: activeDocs[0].id,
            activeWaiterId: nextActive.waiterId,
            activeWaiterName: nextActive.waiterName,
          }).catch(saveFailed);
        }
      }).catch(saveFailed);
    }
    addNotification(`Order ${ord.orderNumber} was cancelled`, 'all');
    addToast('Order cancelled', 'delete');
  };

  // Expenses
  const addExpense = (exp: Omit<Expense, 'id'>) => {
    const newExp: Expense = {
      ...exp,
      id: `exp-${Date.now()}`,
    };
    setDoc(doc(db, 'expenses', newExp.id), newExp).catch(saveFailed);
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
    setDoc(doc(db, 'menuItems', newItem.id), newItem).catch(saveFailed);
    addNotification(`Menu item added: ${newItem.name} (₹${newItem.price})`, 'admin');
    addToast('Menu item added successfully!');
  };

  const updateMenuItem = (id: string, updates: Partial<MenuItem>) => {
    const enrichedUpdates = { ...updates };
    if (updates.category && !updates.image) {
      enrichedUpdates.image = getCategoryImageUrl(updates.category);
    }
    updateDoc(doc(db, 'menuItems', id), enrichedUpdates).catch(saveFailed);
    const name = updates.name || menuItems.find((m) => m.id === id)?.name;
    addToast(name ? `${name} updated` : 'Menu item updated');
  };

  const toggleMenuItemAvailability = (id: string) => {
    const target = menuItems.find(m => m.id === id);
    if (!target) return;
    updateDoc(doc(db, 'menuItems', id), { available: !target.available }).catch(saveFailed);
    addToast(`${target.name} is ${target.available ? 'switched off' : 'available again'}`, target.available ? 'info' : 'success');
  };

  // Table Management
  const addTable = (tbl: Omit<Table, 'id'>) => {
    const newTable: Table = {
      ...tbl,
      id: `tbl-${Date.now()}`,
    };
    setDoc(doc(db, 'tables', newTable.id), newTable).catch(saveFailed);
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
      updateDoc(doc(db, 'users', id), { status: newStatus }).catch(saveFailed);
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
      addToast('User deleted', 'delete');
    } catch (err: any) {
      console.error(err);
      addToast(`Failed to delete user: ${err.message}`, 'error');
    }
  };

  // Notifications
  const dismissNotification = (id: string) => {
    notificationsRef.current = notificationsRef.current.filter((n) => n.id !== id);
  };

  const clearAllNotifications = () => {
    notificationsRef.current = [];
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

      const collectionsToClear = ['orders', 'expenses'];
      for (const coll of collectionsToClear) {
        const snap = await getDocs(collection(db, coll));
        const deletePromises = snap.docs.map(d => deleteDoc(d.ref));
        await Promise.all(deletePromises);
      }

      addToast('Orders and expenses have been cleared', 'delete');
    } catch (err) {
      console.error('Error clearing data:', err);
      addToast('Failed to clear data.', 'error');
    }
  };

  const updateSettings = (updates: Partial<CafeSettings>) => {
    setDoc(doc(db, 'settings', 'cafeProfile'), updates, { merge: true })
      .then(() => addToast('Settings saved successfully!', 'success'))
      .catch(saveFailed);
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
        orders,
        recentOrders,
        expenses,
        notifications,
        settings,
        updateSettings,
        settingsReady,
        login,
        logout,
        switchRole,
        createOrder,
        addItemsToOrder,
        startPreparingOrder,
        markOrderReady,
        serveOrder,
        setItemsStage,
        incrementItemPrepared,
        servePreparedItems,
        toggleItemServed,
        removeItemFromOrder,
        completeOrder,
        cancelOrder,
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
      {/* customers watch the TV: no messages there */}
      {!(isLoggedIn && currentRole === 'tv') && <ToastContainer />}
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
