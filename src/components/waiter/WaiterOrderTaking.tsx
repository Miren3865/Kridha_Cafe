import React, { useState, useMemo, useEffect, useLayoutEffect, useRef } from 'react';
import { useCafe } from '../../context/CafeContext';
import { ItemSubtitle } from '../common/ItemSubtitle';
import { Table, MenuItemCategory, MENU_CATEGORIES, Order, OrderItem, PaymentMethod } from '../../types';
import {
  Search,
  Plus,
  Minus,
  Send,
  X,
  CheckCircle2,
  ShoppingBag,
  ArrowLeft,
  QrCode,
  Banknote,
  Clock,
  CreditCard,
  Printer,
  Download,
  Trash2,
  LayoutGrid,
} from 'lucide-react';
import { meltWall, takeMapInset } from '../../utils/tableTransition';
import './orderTaking.css';
import { useModalClose } from '../../hooks/useModalClose';
import { menuMatcher } from '../../utils/menuSearch';
import { getCategoryImageUrl, getMenuItemImage, lightImage } from '../../utils/menuImages';
import { downloadKotPdf, KotData, BillData } from '../../utils/kotGenerator';
import { sendKotToPrinter, sendBillToPrinter, printOrderDocuments } from '../../utils/printerService';

interface WaiterOrderTakingProps {
  table: Table;
  onBack: () => void;
  onOrderSent: () => void;
}

type Category = Exclude<MenuItemCategory, 'All'>;

/** Back to the tables: one category box takes this long to go, and all of them start within the spread. */
const LEAVE_BOX_MS = 220;
const LEAVE_SPREAD_MS = 480;

const CATEGORIES: Category[] = [...MENU_CATEGORIES];

export const WaiterOrderTaking: React.FC<WaiterOrderTakingProps> = ({
  table,
  onBack,
  onOrderSent,
}) => {
  const { menuItems, createOrder, currentUser, settings, addToast } = useCafe();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null); // null = the category boxes
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<Record<string, OrderItem>>({});
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | 'later'>('upi');
  const [cashTendered, setCashTendered] = useState<number | ''>('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const sendingRef = useRef(false); // blocks a second tap before the button is redrawn
  const [lastKotData, setLastKotData] = useState<KotData | null>(null);
  const [lastBillData, setLastBillData] = useState<BillData | null>(null);
  const [autoPrintKot, setAutoPrintKot] = useState<boolean>(() => {
    const saved = localStorage.getItem('kridha_cafe_auto_print');
    // Default ON for counter POS direct printing unless explicitly turned OFF
    return saved !== 'false';
  });

  // Back to the tables: the boxes go one by one, last to first, then the 3D map flies back out.
  const [leaving, setLeaving] = useState(false);
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  useEffect(() => {
    if (!leaving) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => {
      meltWall(wallRef.current); // stays over the map for a moment, so nothing empty shows between
      onBackRef.current();
    }, still ? 0 : LEAVE_SPREAD_MS + LEAVE_BOX_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  // Opened from the 3D map: the wall grows out of the map's place on the screen (else it fades in).
  const wallRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const wall = wallRef.current;
    if (!wall || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const inset = takeMapInset(wall);
    if (inset) wall.animate([{ clipPath: inset }, { clipPath: 'inset(0px round 0px)' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    else wall.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
  }, []);

  // PC keyboard ergonomics: auto-focus search, '/' or Ctrl+K to search, Esc to clear or go back
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      searchInputRef.current?.focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (leaving) return;
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable;

      if ((e.key === '/' && !isInput) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === 'Escape' && !showReviewModal && !showPaymentModal && !isSuccess) {
        if (searchQuery) {
          setSearchQuery('');
        } else if (selectedCategory) {
          setSelectedCategory(null);
        } else if (!isInput) {
          setLeaving(true);
        } else {
          target.blur();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchQuery, selectedCategory, showReviewModal, showPaymentModal, isSuccess, leaving]);

  // Dynamically compute categories from the menu items present
  const brandCategories: Category[] = useMemo(() => {
    const presentCats = new Set<Category>(menuItems.map((i) => i.category));
    if (presentCats.size === 0) return CATEGORIES;
    // Categories saved in the database that are not in the master list still get a box
    const extra = [...presentCats].filter((c) => c && !CATEGORIES.includes(c));
    return [...CATEGORIES.filter((c) => presentCats.has(c)), ...extra];
  }, [menuItems]);

  useModalClose(() => {
    if (showPaymentModal) setShowPaymentModal(false);
    else if (showReviewModal) setShowReviewModal(false);
  }, showReviewModal || showPaymentModal);

  // A search looks through the whole menu; otherwise the items of the opened category are shown
  const query = searchQuery.trim().toLowerCase();
  const showCategories = !query && !selectedCategory;
  const matches = menuMatcher(query);
  const filteredItems = menuItems.filter((item) => (query ? matches(item) : item.category === selectedCategory));

  const openCategory = (category: Category | null) => {
    setSelectedCategory(category);
    setSearchQuery('');
  };

  // Cart helper functions
  const handleAddItem = (itemId: string, name: string, price: number) => {
    setCart((prev) => {
      const existing = prev[itemId];
      if (existing) {
        return {
          ...prev,
          [itemId]: { ...existing, quantity: existing.quantity + 1 },
        };
      }
      return {
        ...prev,
        [itemId]: { menuItemId: itemId, name, price, quantity: 1, served: false },
      };
    });
  };

  const handleDecreaseItem = (itemId: string) => {
    setCart((prev) => {
      const existing = prev[itemId];
      if (!existing) return prev;
      if (existing.quantity <= 1) {
        const next = { ...prev };
        delete next[itemId];
        return next;
      }
      return {
        ...prev,
        [itemId]: { ...existing, quantity: existing.quantity - 1 },
      };
    });
  };

  const handleRemoveItem = (itemId: string) => {
    setCart((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
  };

  // Only for the eye: the item's photo flies to the bill (or the bar at the bottom of a phone).
  const billRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const flyToBill = (from: HTMLElement) => {
    const img = from.closest('[data-item]')?.querySelector('img');
    const target = billRef.current?.offsetParent ? billRef.current : barRef.current;
    if (!img || !target || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const a = img.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    const size = 64;
    const ghost = document.createElement('img');
    ghost.src = img.currentSrc || img.src;
    ghost.alt = '';
    ghost.className = 'ot-fly';
    ghost.style.cssText = `left:${a.left + a.width / 2 - size / 2}px;top:${a.top + a.height / 2 - size / 2}px;width:${size}px;height:${size}px`;
    document.body.appendChild(ghost);
    const dx = b.left + Math.min(b.width / 2, 40) - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const flight = ghost.animate(
      [
        { transform: 'scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 70}px) scale(0.85)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.25)`, opacity: 0.2 },
      ],
      { duration: 520, easing: 'cubic-bezier(0.45, 0, 0.4, 1)' }
    );
    flight.onfinish = flight.oncancel = () => ghost.remove();
  };

  const chipsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = chipsRef.current;
    const chip = strip?.querySelector<HTMLElement>('[data-on]');
    if (strip && chip) strip.scrollTo({ left: chip.offsetLeft - strip.clientWidth / 2 + chip.clientWidth / 2, behavior: 'smooth' });
  }, [selectedCategory, query]);

  const cartItemsList: OrderItem[] = Object.values(cart);
  const linesRef = useRef<HTMLDivElement>(null);
  const lineCount = cartItemsList.length;
  const lastLineCount = useRef(0);
  useEffect(() => {
    if (lineCount > lastLineCount.current) linesRef.current?.scrollTo({ top: linesRef.current.scrollHeight, behavior: 'smooth' });
    lastLineCount.current = lineCount;
  }, [lineCount]);
  const totalItemCount = cartItemsList.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItemsList.reduce((sum, item) => sum + item.price * item.quantity, 0);

  // Sync default cash tendered with subtotal as items change on desktop POS
  useEffect(() => {
    setCashTendered(subtotal > 0 ? subtotal : '');
  }, [subtotal]);

  const handleReviewConfirm = () => {
    setShowReviewModal(false);
    setShowPaymentModal(true);
    setCashTendered(subtotal);
  };

  const handleSendToKitchen = async () => {
    if (cartItemsList.length === 0 || sendingRef.current) return;
    sendingRef.current = true;
    setIsSending(true);
    const resolvedCustomer = `${table.name} Guest`;
    // Left empty for "pay after order": Cash or UPI is asked when the table is served
    const paidBy = paymentMethod === 'later' ? undefined : paymentMethod;

    // Always create a new order instead of appending
    let order: Order;
    try {
      order = await createOrder({
        tableId: table.id,
        items: cartItemsList,
        customerName: resolvedCustomer,
        waiterId: currentUser?.id,
        waiterName: currentUser?.name,
        paymentMethod: paidBy,
        printedHere: autoPrintKot,
      });
    } catch (err) {
      console.error(err);
      addToast('Order was not sent. Please try again.', 'error');
      return; // the cart is kept
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }

    // Auto-save KOT PDF for kitchen printer/records
    const kotData: KotData = {
      orderNumber: order.orderNumber,
      tokenNumber: order.tokenNumber,
      tableName: table.name,
      customerName: resolvedCustomer,
      waiterName: currentUser?.name,
      items: cartItemsList,
      paymentMethod: paidBy,
      date: order.date,
      time: order.createdAt,
    };

    const billData: BillData = {
      ...kotData,
      cafeName: settings?.cafeName,
      taxConfig: settings?.taxConfig,
      subtotal,
      tax: 0,
      total: subtotal,
    };

    setLastKotData(kotData);
    setLastBillData(billData);

    // Print KOT (KITCHEN) -> Customer Bill (BILL) sequentially via browser (0 local files needed)
    if (autoPrintKot) {
      printOrderDocuments(kotData, billData, settings);
    }

    setShowPaymentModal(false);
    setIsSuccess(true);
    setTimeout(() => {
      onOrderSent();
    }, 2400);
  };

  const currentCash = typeof cashTendered === 'number' ? cashTendered : 0;
  const changeToReturn = currentCash - subtotal;

  if (isSuccess) {
    return (
      <div className="relative flex flex-1 items-center justify-center p-5 min-h-[450px] h-full overflow-y-auto text-center">
        <div className="ot-wall" aria-hidden />
        <div className="ot-paper-in ot-bill-shadow relative w-full max-w-md">
        <div className="ot-bill flex flex-col items-center px-7 pt-8 pb-10">
        <div className="ot-stamp inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xl font-black tracking-wide text-emerald-700 shadow-[inset_0_0_0_3px_#047857] mb-5">
          <CheckCircle2 className="w-6 h-6" />
          SENT
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#14231c]">Order sent to the kitchen</h2>
        <p className="text-sm text-stone-600 mt-1.5">
          {table.name} · {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} · ₹{subtotal}
        </p>
        <div className="ot-cut w-full mt-5" />
        {paymentMethod === 'later' && (
          <p className="text-sm font-bold text-red-700 mt-1">Payment pending: collect ₹{subtotal} when you serve</p>
        )}

        <div className="mt-4 flex flex-col items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-50 text-amber-900 text-xs font-bold rounded-full border border-amber-200 shadow-2xs">
            <Printer className="w-3.5 h-3.5 text-amber-600" />
            TVS RP 3200 LITE ({settings?.billPrinterName || 'BILL'} &amp; {settings?.kitchenPrinterName || 'KITCHEN'})
          </span>

          {(lastKotData || lastBillData) && (
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              {lastBillData && (
                <button
                  type="button"
                  onClick={() => sendBillToPrinter(lastBillData, settings)}
                  className="px-3.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold rounded-xl border border-amber-300 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-700" />
                  Print Bill ({settings?.billPrinterName || 'BILL'})
                </button>
              )}
              {lastKotData && (
                <button
                  type="button"
                  onClick={() => sendKotToPrinter(lastKotData, settings)}
                  className="px-3.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl border border-stone-300 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-stone-600" />
                  Print KOT ({settings?.kitchenPrinterName || 'KITCHEN'})
                </button>
              )}
              {lastKotData && (
                <button
                  type="button"
                  onClick={() => downloadKotPdf(lastKotData, false)}
                  className="px-3.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl border border-stone-300 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-stone-600" />
                  Download KOT PDF
                </button>
              )}
            </div>
          )}
        </div>

        <span className="inline-block mt-3 px-3 py-1 bg-amber-50 text-amber-800 text-xs font-semibold rounded-full border border-amber-200">
          {autoPrintKot ? 'Bill and KOT sent to the printer' : 'Printing is off for this order'}
        </span>

        <button
          onClick={onOrderSent}
          className="kridha-gold mt-6 px-6 py-2.5 text-sm font-extrabold rounded-xl transition-all active:translate-y-0.5 cursor-pointer"
        >
          Return to Tables
        </button>
        </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`table-enter flex flex-1 flex-col lg:flex-row h-full relative min-h-0 overflow-hidden ${leaving ? 'pointer-events-none' : ''}`}>
      <div ref={wallRef} className="ot-wall" aria-hidden />

      {/* Left Column: Menu Selection */}
      <div className="relative flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top bar: back, the table, search */}
        <div className={`${leaving ? 'menu-drop-out' : 'menu-drop'} relative z-10 shrink-0 px-3 pt-3 pb-3 sm:px-5 sm:pt-4 space-y-3`}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="flex items-center gap-3 min-w-0 flex-1 lg:flex-none">
              <button
                onClick={() => (showCategories ? setLeaving(true) : openCategory(null))}
                className="h-11 w-11 shrink-0 rounded-full bg-white/[0.08] text-[#f4d58d] ring-1 ring-white/15 hover:bg-white/15 active:scale-95 flex items-center justify-center transition-all"
                title={showCategories ? 'Back to Tables (Esc)' : 'Back to categories (Esc)'}
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <p className="kridha-wordmark text-2xl sm:text-[1.75rem] leading-none truncate">{table.name}</p>
                <p className="mt-1 text-xs font-semibold text-[#b9c9bf]">
                  {table.seats} {table.seats === 1 ? 'guest' : 'guests'} · Counter order
                </p>
              </div>
            </div>

            <div className="relative order-last basis-full lg:order-none lg:basis-0 lg:flex-1">
              <Search className="w-[18px] h-[18px] text-[#e6bd5e] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search the menu"
                className="w-full h-11 pl-11 pr-14 rounded-full bg-white/[0.08] ring-1 ring-white/15 text-sm font-medium text-[#f8efd9] placeholder:text-[#b9c9bf]/80 focus:outline-hidden focus:ring-2 focus:ring-[#e6bd5e]/70 transition-shadow"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#f4d58d] hover:bg-white/10 rounded-full"
                  title="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <kbd className="hidden lg:block absolute right-4 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-white/10 text-xs font-mono text-[#b9c9bf]" title="Press / to search">
                  /
                </kbd>
              )}
            </div>

            {totalItemCount > 0 && (
              <button
                onClick={() => setShowReviewModal(true)}
                className="lg:hidden kridha-gold text-xs font-extrabold px-3 py-2 rounded-full flex items-center gap-1.5"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{totalItemCount} items</span>
              </button>
            )}
          </div>

          {/* Jump straight to another category */}
          {!showCategories && (
            <div className="menu-rise flex items-center gap-2">
              <button
                type="button"
                onClick={() => openCategory(null)}
                className="h-9 px-3.5 shrink-0 rounded-full bg-[#f8efd9] text-[#14231c] text-xs font-extrabold flex items-center gap-1.5 hover:bg-white active:scale-95 transition-all"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Categories
              </button>
              <div
                ref={chipsRef}
                onWheel={(e) => {
                  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY;
                }}
                className="relative flex gap-2 overflow-x-auto py-1 px-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,transparent,black_10px,black_calc(100%-36px),transparent)]"
              >
                {brandCategories.map((cat) => {
                  const on = !query && cat === selectedCategory;
                  return (
                    <button
                      key={cat}
                      type="button"
                      data-on={on || undefined}
                      onClick={() => openCategory(cat)}
                      className={`h-9 pl-1 pr-3.5 shrink-0 rounded-full flex items-center gap-2 text-xs font-bold whitespace-nowrap transition-colors ${
                        on ? 'kridha-gold-flat' : 'bg-white/[0.07] text-[#dfe8e2] hover:bg-white/15'
                      }`}
                    >
                      <img src={lightImage(getCategoryImageUrl(cat))} alt="" className="h-7 w-7 rounded-full object-cover" />
                      {cat}
                    </button>
                  );
                })}
                <span className="w-6 shrink-0" aria-hidden />
              </div>
            </div>
          )}
        </div>

        {/* Category windows, or the items of one category. The key starts each list at the top. */}
        <div key={query ? 'search' : selectedCategory ?? 'categories'} className="ot-scroll flex-1 overflow-y-auto px-3 sm:px-5 pt-2 pb-32 lg:pb-6">
          {showCategories ? (
            <div className="ot-windows pt-1">
              {brandCategories.map((cat, ci) => {
                const items = menuItems.filter((i) => i.category === cat);
                const inCart = items.reduce((n, i) => n + (cart[i.id]?.quantity || 0), 0);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => openCategory(cat)}
                    style={{
                      animationDelay: leaving
                        ? `${((brandCategories.length - 1 - ci) / Math.max(1, brandCategories.length - 1)) * LEAVE_SPREAD_MS}ms`
                        : `${120 + ci * 40}ms`,
                    }}
                    className={`${leaving ? 'menu-pop-out' : 'menu-pop'} ot-window ${inCart > 0 ? 'ot-window-on' : ''}`}
                  >
                    <span className="ot-window-pane block">
                      <img src={lightImage(getCategoryImageUrl(cat))} alt="" draggable={false} />
                    </span>
                    <span className="mt-2.5 block px-1 text-[13px] font-extrabold leading-tight text-[#f8efd9] break-words">{cat}</span>
                    {items.length > 0 && (
                      <span className="mt-0.5 block text-xs font-medium text-[#b9c9bf]">
                        {items.length} {items.length === 1 ? 'item' : 'items'}
                      </span>
                    )}
                    {inCart > 0 && (
                      <span
                        key={inCart}
                        className="ot-bump kridha-gold absolute top-1 right-1 min-w-8 h-8 px-2 rounded-full text-sm font-black flex! items-center justify-center"
                        title={`${inCart} in this order`}
                      >
                        {inCart}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="menu-rise flex items-baseline gap-3 mb-4 px-1">
                <h3 className="font-display text-xl sm:text-3xl font-semibold leading-tight text-[#f8efd9] break-words min-w-0">
                  {query ? `“${searchQuery.trim()}”` : selectedCategory}
                </h3>
                <span className="text-sm font-medium text-[#b9c9bf] whitespace-nowrap">
                  {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              {filteredItems.length === 0 ? (
                <div className="menu-rise flex flex-col items-center text-center py-16">
                  <Search className="w-9 h-9 text-[#e6bd5e]/70 mb-3" />
                  <p className="text-base font-bold text-[#f8efd9]">Nothing on the menu matches</p>
                  <p className="mt-1 text-sm text-[#b9c9bf]">Try a shorter word, or open a category.</p>
                </div>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-3.5">
                  {filteredItems.map((item, ii) => {
                    const currentQty = cart[item.id]?.quantity || 0;
                    // Same list as Menu Management: switched-off items are shown but cannot be ordered
                    const isSwitchedOff = !item.available;
                    const canAddMore = !isSwitchedOff;

                    return (
                      <div key={item.id} className="menu-rise" style={{ animationDelay: `${Math.min(ii, 14) * 30}ms` }}>
                        <div
                          data-item
                          onClick={(e) => {
                            if (!canAddMore) return;
                            flyToBill(e.currentTarget);
                            handleAddItem(item.id, item.name, item.price);
                          }}
                          className={`ot-item h-full p-2.5 flex items-stretch gap-3 ${
                            isSwitchedOff ? 'cursor-not-allowed opacity-60' : currentQty > 0 ? 'ot-item-live ot-item-on' : 'ot-item-live'
                          }`}
                        >
                          <div className="ot-item-photo w-[84px] h-[92px] shrink-0">
                            <img
                              src={lightImage(getMenuItemImage(item))}
                              alt={item.name}
                              className={`w-full h-full object-cover ${isSwitchedOff ? 'grayscale' : ''}`}
                              loading="lazy"
                              draggable={false}
                            />
                          </div>

                          <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5 py-0.5">
                            <div>
                              <h4 className="font-extrabold text-[#14231c] text-sm leading-snug break-words">
                                {/* long combo names may break after a plus sign */}
                                {item.name.replace(/\+/g, '+\u200B')}
                              </h4>
                              <ItemSubtitle item={item} className="mt-0.5 text-xs text-stone-500 truncate" />
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex items-center flex-wrap gap-1.5">
                                <span className="font-black text-[#14231c] text-base">₹{item.price}</span>
                                {isSwitchedOff && (
                                  <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-stone-200 text-stone-600">Out of stock</span>
                                )}
                              </span>

                              {/* Instant Quantity Controls */}
                              <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                                {currentQty === 0 ? (
                                  <button
                                    id={`add-btn-${item.id}`}
                                    disabled={!canAddMore}
                                    aria-label={`Add ${item.name}`}
                                    onClick={(e) => {
                                      flyToBill(e.currentTarget);
                                      handleAddItem(item.id, item.name, item.price);
                                    }}
                                    className={`w-10 h-9 rounded-full flex items-center justify-center transition-transform ${
                                      canAddMore ? 'kridha-gold-flat hover:scale-105 active:scale-90' : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                                    }`}
                                  >
                                    <Plus className="w-[18px] h-[18px]" />
                                  </button>
                                ) : (
                                  <div className="flex items-center gap-1 rounded-full bg-[#14231c] p-1">
                                    <button
                                      aria-label={`One less ${item.name}`}
                                      onClick={() => handleDecreaseItem(item.id)}
                                      className="w-7 h-7 rounded-full text-[#f4d58d] hover:bg-white/15 flex items-center justify-center active:scale-90 transition-transform"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="w-6 text-center font-black text-white text-sm">
                                      <span key={currentQty} className="ot-bump">{currentQty}</span>
                                    </span>
                                    <button
                                      disabled={!canAddMore}
                                      aria-label={`One more ${item.name}`}
                                      onClick={(e) => {
                                        flyToBill(e.currentTarget);
                                        handleAddItem(item.id, item.name, item.price);
                                      }}
                                      className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform ${
                                        canAddMore ? 'kridha-gold-flat active:scale-90' : 'bg-stone-600 text-stone-400 cursor-not-allowed'
                                      }`}
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Right Column: the bill, always visible on the counter PC */}
      <aside className={`${leaving ? 'menu-slide-out' : 'menu-slide-in'} relative hidden lg:flex lg:w-[380px] xl:w-[420px] shrink-0 flex-col min-h-0 py-4 pr-5 gap-3`}>
        <div className="ot-bill-shadow flex-1 min-h-0 flex flex-col">
          <div className="ot-bill flex-1 min-h-0 flex flex-col pb-5">
            {/* Bill head */}
            <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <span ref={billRef} className="h-11 w-11 shrink-0 rounded-full bg-[#14231c] text-[#f4d58d] flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-semibold text-[#14231c] leading-tight truncate">{table.name} order</h3>
                  <p className="text-xs font-medium text-stone-500">
                    {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
                  </p>
                </div>
              </div>
              {totalItemCount > 0 && (
                <button
                  type="button"
                  onClick={() => setCart({})}
                  className="text-xs font-bold text-rose-700 hover:bg-rose-50 px-3 py-1.5 rounded-full transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="ot-cut mx-5 shrink-0" />

            {/* Bill lines */}
            <div ref={linesRef} className="flex-1 overflow-y-auto px-5 py-1 min-h-0 [scrollbar-width:thin]">
              {cartItemsList.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-6">
                  <p className="font-display text-lg font-semibold text-[#14231c]">The bill is empty</p>
                  <p className="text-sm text-stone-500 mt-1 max-w-[220px]">Pick a category, then tap an item to add it here.</p>
                </div>
              ) : (
                cartItemsList.map((item) => (
                  <div key={item.menuItemId} className="ot-line group py-2.5 flex items-center gap-2.5 border-b border-stone-200/70 last:border-b-0">
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-[#14231c] text-[13px] leading-snug block break-words">{item.name.replace(/\+/g, '+\u200B')}</span>
                      <span className="text-xs text-stone-500">₹{item.price} each</span>
                    </div>
                    <div className="flex items-center rounded-full bg-[#efe6d2] p-0.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`One less ${item.name}`}
                        onClick={() => handleDecreaseItem(item.menuItemId)}
                        className="w-7 h-7 rounded-full text-[#14231c] hover:bg-white flex items-center justify-center active:scale-90 transition-all"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center font-black text-sm text-[#14231c]">
                        <span key={item.quantity} className="ot-bump">{item.quantity}</span>
                      </span>
                      <button
                        type="button"
                        aria-label={`One more ${item.name}`}
                        onClick={() => handleAddItem(item.menuItemId, item.name, item.price)}
                        className="w-7 h-7 rounded-full bg-[#14231c] text-[#f4d58d] hover:bg-[#1d3a2b] flex items-center justify-center active:scale-90 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="font-black text-[#14231c] text-sm w-14 text-right tabular-nums shrink-0">₹{item.price * item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.menuItemId)}
                      className="p-1 -mr-1 text-stone-400 hover:text-rose-600 rounded-full shrink-0"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Bill total */}
            <div className="ot-cut mx-5 shrink-0" />
            <div className="px-5 pt-3 pb-1 flex items-baseline justify-between shrink-0">
              <span className="text-sm font-bold text-stone-600">Total due</span>
              <span className="text-3xl font-black text-[#14231c] tabular-nums">
                <span key={subtotal} className="ot-bump">₹{subtotal}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Payment, print and send */}
        <div className="shrink-0 space-y-2.5">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-black/25 ring-1 ring-white/10" role="group" aria-label="Payment mode">
            {(
              [
                ['upi', 'UPI', QrCode],
                ['cash', 'Cash', Banknote],
                ['later', 'Pay later', Clock],
              ] as const
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={paymentMethod === mode}
                title={mode === 'later' ? 'Pay after order' : undefined}
                onClick={() => setPaymentMethod(mode)}
                className={`h-10 rounded-xl flex items-center justify-center gap-1.5 text-[13px] font-extrabold transition-colors ${
                  paymentMethod === mode ? 'kridha-gold-flat' : 'text-[#dfe8e2] hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {paymentMethod === 'cash' && subtotal > 0 && (
            <div className="ot-line rounded-2xl bg-white/[0.08] px-4 py-2 flex items-center justify-between gap-2 text-sm">
              <label className="flex items-center gap-2 font-bold text-[#dfe8e2]">
                Cash
                <input
                  type="number"
                  value={cashTendered}
                  onChange={(e) =>
                    setCashTendered(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  className="w-24 px-3 py-1 text-right bg-[#fbf7ee] text-[#14231c] rounded-full text-sm font-black tabular-nums focus:outline-hidden focus:ring-2 focus:ring-[#e6bd5e]"
                />
              </label>
              <span className={`font-black tabular-nums ${changeToReturn >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                {changeToReturn >= 0 ? `Change ₹${changeToReturn}` : `Short ₹${Math.abs(changeToReturn)}`}
              </span>
            </div>
          )}

          {/* Direct Print Toggle */}
          <label className="flex items-center justify-between gap-3 px-4 py-2 rounded-2xl bg-white/[0.06] cursor-pointer">
            <span className="flex items-center gap-3 min-w-0">
              <Printer className="w-[18px] h-[18px] text-[#e6bd5e] shrink-0" />
              <span className="min-w-0">
                <span className="text-[13px] font-bold text-[#f8efd9] block">Print bill and KOT</span>
                <span className="text-xs text-[#b9c9bf] block truncate">
                  {settings?.billPrinterName || 'BILL'} + {settings?.kitchenPrinterName || 'KITCHEN'}
                </span>
              </span>
            </span>
            <span className="relative inline-flex shrink-0">
              <input
                type="checkbox"
                checked={autoPrintKot}
                onChange={(e) => {
                  setAutoPrintKot(e.target.checked);
                  localStorage.setItem('kridha_cafe_auto_print', e.target.checked ? 'true' : 'false');
                }}
                className="sr-only peer"
              />
              <span className="w-11 h-6 rounded-full bg-white/20 transition-colors peer-checked:bg-emerald-500 peer-focus-visible:ring-2 peer-focus-visible:ring-[#e6bd5e] after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
            </span>
          </label>

          <button
            type="button"
            disabled={cartItemsList.length === 0 || isSending}
            onClick={handleSendToKitchen}
            className={`w-full h-[52px] rounded-2xl text-base font-black flex items-center justify-center gap-2 transition-all ${
              cartItemsList.length === 0 || isSending
                ? 'bg-white/10 text-white/45 cursor-not-allowed'
                : 'kridha-gold hover:brightness-105 active:translate-y-0.5 cursor-pointer'
            }`}
          >
            <Send className="w-[18px] h-[18px]" />
            <span>{isSending ? 'Sending…' : 'Confirm & send to kitchen'}</span>
          </button>
        </div>
      </aside>

      {/* Sticky Bottom Cart Bar (Small Screens Only) */}
      {totalItemCount > 0 && (
        <div className="lg:hidden fixed sm:sticky bottom-0 left-0 right-0 z-20 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
          <div ref={barRef} className="ot-line max-w-md mx-auto flex items-center justify-between gap-3 rounded-2xl bg-[#fffdf7] p-3 pl-4 shadow-[0_18px_34px_-12px_rgba(0,0,0,0.8)]">
            <div>
              <span className="block font-black text-xl leading-none text-[#14231c] tabular-nums">
                <span key={subtotal} className="ot-bump">₹{subtotal}</span>
              </span>
              <span className="mt-1 block text-xs font-medium text-stone-500">
                {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} for {table.name}
              </span>
            </div>

            <button
              id="view-order-cart-btn"
              onClick={() => setShowReviewModal(true)}
              className="kridha-gold px-5 py-2.5 font-extrabold rounded-xl text-sm flex items-center gap-2 active:translate-y-0.5 transition-transform"
            >
              <span>View order</span>
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Order Review & Send to Kitchen Modal */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowReviewModal(false)}>
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[85dvh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="kridha-night p-4 flex items-center justify-between">
              <div>
                <h3 className="kridha-wordmark text-xl">{table.name} order</h3>
                <p className="text-xs text-[#b9c9bf]">Check the items before payment</p>
              </div>
              <button
                onClick={() => setShowReviewModal(false)}
                aria-label="Close"
                className="p-2 rounded-full text-[#f4d58d] hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Items List */}
            <div className="p-4 overflow-y-auto divide-y divide-stone-100 flex-1 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 pb-1">
                Ordered Items ({totalItemCount})
              </div>
              {cartItemsList.map((item) => (
                <div key={item.menuItemId} className="pt-2 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-stone-800 text-sm">{item.name}</span>
                    <div className="text-xs text-stone-500">
                      ₹{item.price} × {item.quantity}
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <span className="font-bold text-stone-900 text-sm">
                      ₹{item.price * item.quantity}
                    </span>
                    <div className="flex items-center bg-[#efe6d2] p-0.5 rounded-full">
                      <button
                        onClick={() => handleDecreaseItem(item.menuItemId)}
                        className="w-8 h-8 rounded-full text-[#14231c] hover:bg-white flex items-center justify-center"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center font-bold text-xs">{item.quantity}</span>
                      <button
                        onClick={() => handleAddItem(item.menuItemId, item.name, item.price)}
                        className="w-8 h-8 rounded-full bg-[#14231c] text-[#f4d58d] flex items-center justify-center"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-stone-50 border-t border-stone-200 space-y-2.5">
              <div className="flex justify-between items-center text-sm px-1">
                <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
                  Total Due ({totalItemCount} Items)
                </span>
                <span className="text-2xl font-black text-[#14231c]">₹{subtotal}</span>
              </div>
              <button
                id="send-to-kitchen-primary-btn"
                onClick={handleReviewConfirm}
                className="kridha-gold w-full py-3.5 font-extrabold rounded-xl text-base flex items-center justify-center space-x-2 transition-all active:scale-95 cursor-pointer"
              >
                <CreditCard className="w-5 h-5" />
                <span>Proceed to payment</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowPaymentModal(false)}>
          <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200" onClick={e => e.stopPropagation()}>
            <div className="kridha-night p-4 sm:p-5 flex items-center justify-between">
              <div>
                <h3 className="kridha-wordmark text-xl">
                  Collect payment
                </h3>
                <p className="text-xs text-[#b9c9bf]">
                  {table.name}
                </p>
              </div>
              <button
                onClick={() => setShowPaymentModal(false)}
                aria-label="Close"
                className="p-2 rounded-full text-[#f4d58d] hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs sm:text-sm">
              <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200/80 flex justify-between items-center">
                <div>
                  <span className="text-xs text-stone-500 font-bold block uppercase">Total Due</span>
                  <span className="text-2xl font-black text-stone-900">
                    ₹{subtotal}
                  </span>
                </div>
              </div>

              {/* Mode */}
              <div>
                <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                  Payment Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all ${
                      paymentMethod === 'upi'
                        ? 'bg-[#14231c] text-[#f4d58d] ring-2 ring-[#e6bd5e]'
                        : 'text-stone-700 bg-white ring-1 ring-stone-200'
                    }`}
                  >
                    <QrCode className="w-5 h-5 mb-1" />
                    <span className="font-extrabold text-xs">UPI</span>
                    <span className="text-[11px] opacity-70">QR Code</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cash')}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all ${
                      paymentMethod === 'cash'
                        ? 'bg-[#14231c] text-[#f4d58d] ring-2 ring-[#e6bd5e]'
                        : 'text-stone-700 bg-white ring-1 ring-stone-200'
                    }`}
                  >
                    <Banknote className="w-5 h-5 mb-1" />
                    <span className="font-extrabold text-xs">Cash</span>
                    <span className="text-[11px] opacity-70">Cash Box</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('later')}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all ${
                      paymentMethod === 'later'
                        ? 'bg-[#14231c] text-[#f4d58d] ring-2 ring-[#e6bd5e]'
                        : 'text-stone-700 bg-white ring-1 ring-stone-200'
                    }`}
                  >
                    <Clock className="w-5 h-5 mb-1" />
                    <span className="font-extrabold text-xs">Pay After Order</span>
                    <span className="text-[11px] opacity-70">When served</span>
                  </button>
                </div>
              </div>

              {paymentMethod === 'cash' && (
                <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-600">Cash Received:</span>
                    <input
                      type="number"
                      value={cashTendered}
                      onChange={(e) =>
                        setCashTendered(e.target.value === '' ? '' : Number(e.target.value))
                      }
                      className="w-28 px-2.5 py-1 text-right bg-white border border-stone-300 rounded-lg text-sm font-bold font-mono"
                    />
                  </div>
                  <div className="pt-2 border-t border-stone-200 flex items-center justify-between text-xs">
                    <span className="font-bold text-stone-600">Change:</span>
                    <span
                      className={`font-black font-mono text-sm ${
                        changeToReturn >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {changeToReturn >= 0 ? `₹${changeToReturn}` : `Short ₹${Math.abs(changeToReturn)}`}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 bg-stone-50 border-t border-stone-200">
              <div className="flex items-center justify-between px-3 py-2 bg-white rounded-xl mb-3 border border-stone-200">
                <div className="flex items-center space-x-2">
                  <Printer className="w-4 h-4 text-stone-600" />
                  <div>
                    <span className="text-xs font-bold text-stone-800 block">Direct Bill &amp; KOT Print</span>
                    <span className="text-[11px] text-stone-500 block">
                      {settings?.billPrinterName || 'BILL'} + {settings?.kitchenPrinterName || 'KITCHEN'} (TVS RP 3200 LITE)
                    </span>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoPrintKot}
                    onChange={(e) => {
                      setAutoPrintKot(e.target.checked);
                      localStorage.setItem('kridha_cafe_auto_print', e.target.checked ? 'true' : 'false');
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              <button
                onClick={handleSendToKitchen}
                disabled={isSending}
                className="kridha-gold w-full py-3.5 disabled:opacity-60 font-black rounded-xl text-sm flex items-center justify-center space-x-2 transition-all active:scale-95 cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>{isSending ? 'Sending…' : paymentMethod === 'later' ? 'Send to kitchen' : 'Confirm payment & send to kitchen'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
