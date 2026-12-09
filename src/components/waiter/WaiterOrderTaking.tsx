import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useCafe } from '../../context/CafeContext';
import { Table, MenuItemCategory, OrderItem, PaymentMethod } from '../../types';
import {
  Search,
  Plus,
  Minus,
  Send,
  X,
  CheckCircle2,
  FileText,
  ShoppingBag,
  ArrowLeft,
  QrCode,
  Banknote,
  CreditCard,
  User,
  Printer,
  Download,
  Trash2,
} from 'lucide-react';
import { useModalClose } from '../../hooks/useModalClose';
import { getMenuItemImage } from '../../utils/menuImages';
import { downloadKotPdf, printKotTicket, printBillTicket, KotData, BillData } from '../../utils/kotGenerator';
import { sendKotToPrinter, sendBillToPrinter, resolvePrinterMode } from '../../utils/printerService';

interface WaiterOrderTakingProps {
  table: Table;
  onBack: () => void;
  onOrderSent: () => void;
  selectedBrand?: 'JB Cafe' | 'KUNAFA';
  onBrandChange?: (brand: 'JB Cafe' | 'KUNAFA') => void;
}

const CATEGORIES: MenuItemCategory[] = [
  'All',
  'Tea & Coffee',
  'Snacks',
  'Sandwich',
  'Burger',
  'Garlic Bread',
  'Pizza',
  'Hot Dog',
  'Frankie',
  'Maggi',
  'Pasta',
  'French Fries',
  'Starter',
  'Noodles',
  'Mocktail',
  'Soup',
  'Rice',
  'Shake',
  'Cold Coffee',
  'Soft Drink',
  'Sizzling Brownie',
  'Cheesecake',
  'Cookie Tin',
  'Coffee Tiramisu',
  'Kunafa',
  'Dessert Can',
  'Chocolate Bowl',
  'Baklava',
  'Kunafa Cheese Bomb',
  'Bombolinis',
  'Chocolate Bar',
];

const KUNAFA_CATEGORIES: Exclude<MenuItemCategory, 'All'>[] = [
  'Sizzling Brownie',
  'Cheesecake',
  'Cookie Tin',
  'Coffee Tiramisu',
  'Kunafa',
  'Dessert Can',
  'Chocolate Bowl',
  'Baklava',
  'Kunafa Cheese Bomb',
  'Bombolinis',
  'Chocolate Bar',
];

export const WaiterOrderTaking: React.FC<WaiterOrderTakingProps> = ({
  table,
  onBack,
  onOrderSent,
  selectedBrand = 'JB Cafe',
  onBrandChange,
}) => {
  const { menuItems, createOrder, currentUser, stockItems, settings, markOrderPrinted } = useCafe();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [selectedCategory, setSelectedCategory] = useState<MenuItemCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<Record<string, OrderItem>>({});
  const [customerName, setCustomerName] = useState('');
  const [customerNameError, setCustomerNameError] = useState(false);
  const [notes, setNotes] = useState('');
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [cashTendered, setCashTendered] = useState<number | ''>('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [lastKotData, setLastKotData] = useState<KotData | null>(null);
  const [lastBillData, setLastBillData] = useState<BillData | null>(null);
  const [autoPrintKot, setAutoPrintKot] = useState<boolean>(() => {
    const saved = localStorage.getItem('jb_cafe_auto_print');
    // Default ON for counter POS direct printing unless explicitly turned OFF
    return saved !== 'false';
  });

  // Reset category filter when switching brands
  useEffect(() => {
    setSelectedCategory('All');
  }, [selectedBrand]);

  // PC keyboard ergonomics: auto-focus search, '/' or Ctrl+K to search, Esc to clear or go back
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      searchInputRef.current?.focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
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
        } else if (!isInput) {
          onBack();
        } else {
          target.blur();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchQuery, showReviewModal, showPaymentModal, isSuccess, onBack]);

  // Dynamically compute categories for the selected brand
  const brandCategories: MenuItemCategory[] = useMemo(() => {
    const isKunafa = selectedBrand === 'KUNAFA';
    const brandItems = menuItems.filter((i) => {
      const isItemKunafa = i.brand === 'KUNAFA' || KUNAFA_CATEGORIES.includes(i.category as any);
      return isKunafa ? isItemKunafa : !isItemKunafa;
    });
    const presentCats = new Set(brandItems.map((i) => i.category));

    const masterList = isKunafa
      ? KUNAFA_CATEGORIES
      : CATEGORIES.filter((c) => c !== 'All' && !KUNAFA_CATEGORIES.includes(c as any));

    const filteredMaster = presentCats.size > 0
      ? masterList.filter((c) => presentCats.has(c as any))
      : masterList;

    return ['All', ...filteredMaster];
  }, [menuItems, selectedBrand]);

  // Calculate how much of each stock item is currently reserved in the cart
  const usedStockMap = useMemo(() => {
    const map: Record<string, number> = {};
    (Object.values(cart) as OrderItem[]).forEach((cartItem) => {
      const menuItem = menuItems.find(m => m.id === cartItem.menuItemId || m.name === cartItem.name);
      if (menuItem && menuItem.ingredients) {
        menuItem.ingredients.forEach(ing => {
          map[ing.stockItemId] = (map[ing.stockItemId] || 0) + (ing.amount * cartItem.quantity);
        });
      }
    });
    return map;
  }, [cart, menuItems]);

  const getAdditionalAvailable = (menuItem: typeof menuItems[0]) => {
    if (!menuItem.ingredients || menuItem.ingredients.length === 0) return null;
    
    let maxQty = Infinity;
    for (const ing of menuItem.ingredients) {
      const stock = stockItems.find((s) => s.id === ing.stockItemId);
      if (!stock || ing.amount <= 0) return 0;
      
      const usedAmount = usedStockMap[ing.stockItemId] || 0;
      const remainingStock = Math.max(0, stock.available - usedAmount);
      
      const possible = Math.floor(remainingStock / ing.amount);
      if (possible < maxQty) maxQty = possible;
    }
    return maxQty === Infinity ? null : maxQty;
  };
  useModalClose(() => {
    if (showPaymentModal) setShowPaymentModal(false);
    else if (showReviewModal) setShowReviewModal(false);
  }, showReviewModal || showPaymentModal);

  // Filter items strictly by selected brand and category
  const filteredItems = menuItems.filter((item) => {
    if (!item.available) return false;
    const isItemKunafa = item.brand === 'KUNAFA' || KUNAFA_CATEGORIES.includes(item.category as any);
    const itemBrand = isItemKunafa ? 'KUNAFA' : 'JB Cafe';
    if (itemBrand !== selectedBrand) return false;

    const matchesCategory =
      selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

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

  const cartItemsList: OrderItem[] = Object.values(cart);
  const totalItemCount = cartItemsList.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItemsList.reduce((sum, item) => sum + item.price * item.quantity, 0);

  // Sync default cash tendered with subtotal as items change on desktop POS
  useEffect(() => {
    setCashTendered(subtotal > 0 ? subtotal : '');
  }, [subtotal]);

  const handleReviewConfirm = () => {
    const resolvedName = customerName.trim() || `${table.name} Guest`;
    setCustomerName(resolvedName);
    setCustomerNameError(false);
    setShowReviewModal(false);
    setShowPaymentModal(true);
    setCashTendered(subtotal);
  };

  const handleSendToKitchen = () => {
    if (cartItemsList.length === 0) return;
    const resolvedCustomer = customerName.trim() || `${table.name} Guest`;

    // Always create a new order instead of appending
    const created = createOrder({
      tableId: table.id,
      items: cartItemsList,
      customerName: resolvedCustomer,
      notes: notes.trim() ? notes.trim() : undefined,
      waiterId: currentUser?.id,
      waiterName: currentUser?.name,
      paymentMethod,
    });

    // Auto-save KOT PDF for kitchen printer/records
    const firstOrder = Array.isArray(created) ? created[0] : created;
    const orderNum = Array.isArray(created)
      ? created.map((o) => o.orderNumber.replace('#', '')).join(', ')
      : firstOrder?.orderNumber?.replace('#', '');

    const kotData: KotData = {
      orderNumber: orderNum,
      tableName: table.name,
      customerName: resolvedCustomer,
      waiterName: currentUser?.name,
      items: cartItemsList,
      notes: notes.trim() ? notes.trim() : undefined,
      paymentMethod,
      brand: selectedBrand,
      date: firstOrder?.date,
      time: firstOrder?.createdAt,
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

    const createdList = Array.isArray(created) ? created : [created];
    const effectiveMode = resolvePrinterMode(settings);

    // Print KOT -> KITCHEN printer & Customer Bill -> BILL printer
    if (autoPrintKot) {
      createdList.forEach((ord) => ord?.id && markOrderPrinted(ord.id));

      if (settings?.autoPrintKot !== false) {
        sendKotToPrinter(kotData, settings)
          .then((res) => {
            if (!res.success && res.fallbackToBrowser && effectiveMode === 'usb') {
              printKotTicket(kotData);
            }
          })
          .catch(() => {
            if (effectiveMode === 'usb') printKotTicket(kotData);
          });
      }

      if (settings?.autoPrintBill !== false) {
        sendBillToPrinter(billData, settings)
          .then((res) => {
            if (!res.success && res.fallbackToBrowser && effectiveMode === 'usb') {
              printBillTicket(billData);
            }
          })
          .catch(() => {
            if (effectiveMode === 'usb') printBillTicket(billData);
          });
      }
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
      <div className="flex flex-col items-center justify-center p-8 min-h-[450px] text-center bg-white rounded-2xl shadow-sm border border-stone-100">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-4 animate-bounce">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <h2 className="text-xl font-bold text-stone-900">Order Sent to Kitchen!</h2>
        <p className="text-sm text-stone-500 mt-1">
          {table.name} • {totalItemCount} items (₹{subtotal})
        </p>

        <div className="mt-4 flex flex-col items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-50 text-amber-900 text-xs font-bold rounded-full border border-amber-200 shadow-2xs">
            <Printer className="w-3.5 h-3.5 text-amber-600" />
            {resolvePrinterMode(settings) === 'lan'
              ? `TVS RP 3200 LITE Dual LAN (${settings?.billPrinterName || 'BILL'} + ${settings?.kitchenPrinterName || 'KITCHEN'})`
              : 'TVS RP 3200 LITE (USB Default)'}
          </span>

          {(lastKotData || lastBillData) && (
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              {lastBillData && (
                <button
                  type="button"
                  onClick={() => {
                    sendBillToPrinter(lastBillData, settings)
                      .then((res) => {
                        if (!res.success && res.fallbackToBrowser) printBillTicket(lastBillData);
                      })
                      .catch(() => printBillTicket(lastBillData));
                  }}
                  className="px-3.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold rounded-xl border border-amber-300 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-700" />
                  Print Bill ({settings?.billPrinterName || 'BILL'})
                </button>
              )}
              {lastKotData && (
                <button
                  type="button"
                  onClick={() => {
                    sendKotToPrinter(lastKotData, settings)
                      .then((res) => {
                        if (!res.success && res.fallbackToBrowser) printKotTicket(lastKotData);
                      })
                      .catch(() => printKotTicket(lastKotData));
                  }}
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
          KOT printed & ready for table
        </span>

        <button
          onClick={onOrderSent}
          className="mt-6 px-6 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl transition-all active:scale-95 cursor-pointer"
        >
          Return to Tables
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col lg:flex-row h-full bg-[#F8F6F0] relative min-h-0 overflow-hidden">
      {/* Left Column: Menu Selection */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top Header */}
        <div className="bg-white border-b border-stone-200/80 px-4 py-3 flex items-center justify-between gap-3 sticky top-0 z-10 shadow-xs shrink-0">
          <div className="flex items-center space-x-2.5 min-w-0">
            <button
              onClick={onBack}
              className="p-1.5 -ml-1 text-stone-600 hover:text-stone-900 rounded-lg hover:bg-stone-100 flex items-center gap-1"
              title="Back to Tables (Esc)"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <span className="font-extrabold text-stone-900 text-base">{table.name}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 font-medium">
                  {table.seats} Guests
                </span>
                {onBrandChange ? (
                  <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5">
                    {(['JB Cafe', 'KUNAFA'] as const).map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => onBrandChange(b)}
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                          selectedBrand === b
                            ? 'bg-white text-amber-900 shadow-2xs'
                            : 'text-stone-500 hover:text-stone-800'
                        }`}
                      >
                        {b === 'KUNAFA' ? 'Kunafa' : 'JB Cafe'}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-bold border ${
                      selectedBrand === 'KUNAFA'
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-orange-50 text-orange-800 border-orange-200'
                    }`}
                  >
                    {selectedBrand === 'KUNAFA' ? 'Kunafa' : 'JB Cafe'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-stone-500">Counter Order Entry • Press <kbd className="px-1 py-0.5 bg-stone-100 border border-stone-200 rounded text-[10px] font-mono">/</kbd> to search</p>
            </div>
          </div>

          {totalItemCount > 0 && (
            <button
              onClick={() => setShowReviewModal(true)}
              className="lg:hidden text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg flex items-center space-x-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-amber-600" />
              <span>{totalItemCount} items</span>
            </button>
          )}
        </div>

        {/* Search & Fast Category Filters */}
        <div className="p-3 sm:px-4 bg-white border-b border-stone-100 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${selectedBrand === 'KUNAFA' ? 'kunafa, cheesecake...' : 'cappuccino, sandwich...'} (Shortcut: /)`}
              className="w-full pl-9 pr-9 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm text-stone-800 placeholder-stone-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="absolute right-2.5 top-2 p-0.5 text-stone-400 hover:text-stone-700 rounded"
                title="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Categories Pills */}
          <div className="flex lg:flex-wrap gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 no-scrollbar">
            {brandCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200/80'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Menu Item Cards Grid */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 pb-28 lg:pb-6">
          {filteredItems.length === 0 ? (
            <div className="text-center py-12 text-stone-400">
              <p className="text-sm">No items found.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3">
              {filteredItems.map((item) => {
                const currentQty = cart[item.id]?.quantity || 0;
                const additionalAvailable = getAdditionalAvailable(item);
                const isOutOfStock = additionalAvailable !== null && additionalAvailable <= 0 && currentQty === 0;
                const canAddMore = additionalAvailable === null || additionalAvailable > 0;

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (canAddMore) handleAddItem(item.id, item.name, item.price);
                    }}
                    className={`bg-white border rounded-xl p-3 flex items-center justify-between transition-all gap-3 ${
                      isOutOfStock
                        ? 'border-red-200 bg-red-50/30 opacity-75 cursor-not-allowed'
                        : currentQty > 0
                        ? 'border-amber-400 ring-2 ring-amber-400/20 bg-amber-50/20 shadow-sm cursor-pointer'
                        : 'border-stone-200/80 shadow-xs hover:shadow-sm hover:border-amber-300 cursor-pointer'
                    }`}
                  >
                    {/* Item category image with uniform pure white background */}
                    <div className="w-14 h-14 rounded-xl bg-white border border-stone-200/80 p-1 shrink-0 flex items-center justify-center shadow-2xs overflow-hidden">
                      <img
                        src={getMenuItemImage(item)}
                        alt={item.name}
                        className="max-h-full max-w-full object-contain"
                        loading="lazy"
                      />
                    </div>

                    <div className="pr-1 flex-1 min-w-0">
                      <h4 className="font-bold text-stone-900 text-sm leading-snug line-clamp-2">
                        {item.name}
                      </h4>
                      <div className="flex items-center flex-wrap gap-1.5 mt-1">
                        <span className="font-bold text-amber-700 text-sm inline-block">
                          ₹{item.price}
                        </span>
                        {additionalAvailable !== null && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-sm font-bold ${additionalAvailable > 0 ? 'bg-amber-100 text-amber-800' : currentQty > 0 ? 'bg-orange-100 text-orange-800' : 'bg-red-100 text-red-800'}`}>
                            {additionalAvailable > 0 ? `${additionalAvailable} left` : currentQty > 0 ? 'Limit' : 'Out'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Instant Quantity Controls */}
                    <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                      {currentQty === 0 ? (
                        <button
                          id={`add-btn-${item.id}`}
                          disabled={!canAddMore}
                          onClick={() => handleAddItem(item.id, item.name, item.price)}
                          className={`w-9 h-9 rounded-xl border font-bold flex items-center justify-center transition-colors shadow-xs ${!canAddMore ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed' : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-300 active:scale-95'}`}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      ) : (
                        <div className="flex items-center space-x-1 bg-stone-100 p-1 rounded-xl border border-stone-200">
                          <button
                            onClick={() => handleDecreaseItem(item.id)}
                            className="w-7 h-7 rounded-lg bg-white text-stone-700 hover:bg-stone-50 flex items-center justify-center shadow-xs font-bold active:scale-95"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-5 text-center font-bold text-stone-900 text-xs">
                            {currentQty}
                          </span>
                          <button
                            disabled={!canAddMore}
                            onClick={() => handleAddItem(item.id, item.name, item.price)}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shadow-xs font-bold ${!canAddMore ? 'bg-stone-200 text-stone-400 cursor-not-allowed' : 'bg-amber-600 hover:bg-amber-700 text-white active:scale-95'}`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Always-Visible Desktop PC Counter Cart & Checkout Panel */}
      <aside className="hidden lg:flex lg:w-[400px] xl:w-[430px] shrink-0 flex-col bg-white border-l border-stone-200 min-h-0 shadow-sm">
        {/* Panel Header */}
        <div className="px-4 py-3 border-b border-stone-200 bg-gradient-to-r from-amber-50 via-[#FAF7F2] to-orange-50/70 flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-extrabold text-stone-900 text-sm flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-amber-600" />
              <span>Counter Order — {table.name}</span>
            </h3>
            <p className="text-[11px] text-stone-500">
              {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} selected
            </p>
          </div>
          {totalItemCount > 0 && (
            <button
              type="button"
              onClick={() => setCart({})}
              className="text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        {/* Customer Details & Notes */}
        <div className="p-3.5 bg-stone-50/80 border-b border-stone-200 space-y-2 shrink-0">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-stone-700 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-amber-600" />
                <span>Customer Name</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setCustomerName(`${table.name} Guest`);
                  setCustomerNameError(false);
                }}
                className="text-[10px] font-bold text-amber-700 hover:text-amber-900 bg-amber-100/70 hover:bg-amber-100 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
              >
                + Quick &quot;{table.name} Guest&quot;
              </button>
            </div>
            <input
              type="text"
              value={customerName}
              onChange={(e) => {
                setCustomerName(e.target.value);
                if (customerNameError) setCustomerNameError(false);
              }}
              placeholder={`e.g. Guest (default: ${table.name} Guest)`}
              className="w-full px-3 py-1.5 bg-white border border-stone-300 rounded-xl text-xs text-stone-900 placeholder-stone-400 focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-stone-600 mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-stone-400" />
              <span>Kitchen Notes (Optional)</span>
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Less sugar, extra spicy..."
              className="w-full px-3 py-1.5 bg-white border border-stone-300 rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
          </div>
        </div>

        {/* Cart Items Scroll Area */}
        <div className="flex-1 overflow-y-auto px-4 py-2 divide-y divide-stone-100 min-h-0">
          {cartItemsList.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-10 text-stone-400">
              <ShoppingBag className="w-10 h-10 text-stone-300 mb-2" />
              <p className="text-sm font-semibold text-stone-500">Cart is empty</p>
              <p className="text-xs text-stone-400 mt-1 max-w-[220px]">
                Click items on the left to build the order for {table.name}.
              </p>
            </div>
          ) : (
            cartItemsList.map((item) => (
              <div key={item.menuItemId} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-stone-800 text-xs block truncate">{item.name}</span>
                  <span className="text-[11px] text-stone-500">
                    ₹{item.price} × {item.quantity}
                  </span>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <div className="flex items-center space-x-1 bg-stone-100 p-0.5 rounded-lg border border-stone-200">
                    <button
                      type="button"
                      onClick={() => handleDecreaseItem(item.menuItemId)}
                      className="w-6 h-6 rounded bg-white text-stone-700 flex items-center justify-center text-xs hover:bg-stone-50"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-5 text-center font-bold text-xs">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => handleAddItem(item.menuItemId, item.name, item.price)}
                      className="w-6 h-6 rounded bg-amber-600 text-white flex items-center justify-center text-xs hover:bg-amber-700"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="font-bold text-stone-900 text-xs w-12 text-right">
                    ₹{item.price * item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.menuItemId)}
                    className="p-1 text-stone-400 hover:text-rose-600 rounded"
                    title="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Checkout Footer */}
        <div className="p-3.5 bg-stone-50 border-t border-stone-200 space-y-3 shrink-0">
          {/* Payment Mode */}
          <div>
            <label className="block text-[10px] font-extrabold text-stone-500 uppercase tracking-wider mb-1.5">
              Payment Mode
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setPaymentMethod('upi')}
                className={`py-2 px-2 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-extrabold transition-all ${
                  paymentMethod === 'upi'
                    ? 'border-teal-400 bg-teal-50 text-teal-900 ring-1 ring-teal-400/40'
                    : 'border-stone-200 text-stone-600 bg-white hover:bg-stone-50'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 text-teal-600" />
                <span>UPI</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`py-2 px-2 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-extrabold transition-all ${
                  paymentMethod === 'cash'
                    ? 'border-orange-400 bg-orange-50 text-orange-900 ring-1 ring-orange-400/40'
                    : 'border-stone-200 text-stone-600 bg-white hover:bg-stone-50'
                }`}
              >
                <Banknote className="w-3.5 h-3.5 text-orange-600" />
                <span>Cash</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`py-2 px-2 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-extrabold transition-all ${
                  paymentMethod === 'card'
                    ? 'border-indigo-400 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-400/40'
                    : 'border-stone-200 text-stone-600 bg-white hover:bg-stone-50'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 text-indigo-600" />
                <span>Card</span>
              </button>
            </div>
          </div>

          {paymentMethod === 'cash' && subtotal > 0 && (
            <div className="bg-white border border-stone-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-stone-600">Cash:</span>
                <input
                  type="number"
                  value={cashTendered}
                  onChange={(e) =>
                    setCashTendered(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  className="w-20 px-2 py-1 text-right bg-stone-50 border border-stone-300 rounded-lg text-xs font-bold font-mono"
                />
              </div>
              <span
                className={`font-black font-mono ${
                  changeToReturn >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {changeToReturn >= 0 ? `Change: ₹${changeToReturn}` : `Short: ₹${Math.abs(changeToReturn)}`}
              </span>
            </div>
          )}

          {/* Direct Print Toggle */}
          <div className="flex items-center justify-between px-3 py-2 bg-white rounded-xl border border-stone-200">
            <div className="flex items-center space-x-2">
              <Printer className="w-4 h-4 text-stone-600 shrink-0" />
              <div>
                <span className="text-xs font-bold text-stone-800 block">Direct Bill &amp; KOT Print</span>
                <span className="text-[10px] text-stone-500 block">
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
                  localStorage.setItem('jb_cafe_auto_print', e.target.checked ? 'true' : 'false');
                }}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>

          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">Total Due</span>
            <span className="text-xl font-black text-amber-700">₹{subtotal}</span>
          </div>

          <button
            type="button"
            disabled={cartItemsList.length === 0}
            onClick={handleSendToKitchen}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-300 disabled:cursor-not-allowed text-white font-black rounded-xl text-sm shadow-md flex items-center justify-center space-x-2 transition-all active:scale-95 cursor-pointer"
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>CONFIRM &amp; SEND TO KITCHEN</span>
          </button>
        </div>
      </aside>

      {/* Sticky Bottom Cart Bar (Small Screens Only) */}
      {totalItemCount > 0 && (
        <div className="lg:hidden fixed sm:sticky bottom-14 sm:bottom-0 left-0 right-0 z-20 bg-gradient-to-r from-amber-50 via-[#FFFDF7] to-orange-50 border-t border-amber-200/90 text-stone-900 p-3.5 shadow-2xl">
          <div className="max-w-md mx-auto flex items-center justify-between">
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-black text-lg text-stone-900">₹{subtotal}</span>
                <span className="text-xs text-amber-900 bg-amber-100/80 border border-amber-200 px-2 py-0.5 rounded-md font-bold">
                  {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
                </span>
              </div>
              <p className="text-[11px] text-amber-800 font-bold">Ready for {table.name}</p>
            </div>

            <button
              id="view-order-cart-btn"
              onClick={() => setShowReviewModal(true)}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center space-x-1.5 active:scale-95"
            >
              <span>View Order</span>
              <Send className="w-4 h-4 text-amber-200" />
            </button>
          </div>
        </div>
      )}

      {/* Order Review & Send to Kitchen Modal */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowReviewModal(false)}>
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="p-4 border-b border-amber-200/70 flex items-center justify-between bg-gradient-to-r from-amber-50 via-[#FAF7F2] to-orange-50/80">
              <div>
                <h3 className="font-extrabold text-stone-900 text-base">{table.name} — Order Review</h3>
                <p className="text-xs text-stone-500">Confirm items before sending to kitchen</p>
              </div>
              <button
                onClick={() => setShowReviewModal(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Customer Details & Notes (Top, always visible even with many items) */}
            <div className="p-3.5 sm:p-4 bg-stone-50/90 border-b border-stone-200 space-y-2.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-amber-600" />
                    <span>Customer Name</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerName(`${table.name} Guest`);
                      setCustomerNameError(false);
                    }}
                    className="text-[10px] font-bold text-amber-700 hover:text-amber-900 bg-amber-100/70 hover:bg-amber-100 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                  >
                    + Quick &quot;{table.name} Guest&quot;
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (customerNameError) setCustomerNameError(false);
                    }}
                    placeholder={`e.g. Miren Savani (or leave blank for ${table.name} Guest)`}
                    className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs sm:text-sm text-stone-900 placeholder-stone-400 focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all font-medium shadow-2xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-stone-400" />
                  <span>Kitchen Notes / Instructions (Optional)</span>
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Less sugar, extra spicy, warm milk..."
                  className="w-full px-3 py-1.5 bg-white border border-stone-300 rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500 shadow-2xs"
                />
              </div>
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
                    <div className="flex items-center space-x-1 bg-stone-100 p-0.5 rounded-lg border border-stone-200">
                      <button
                        onClick={() => handleDecreaseItem(item.menuItemId)}
                        className="w-6 h-6 rounded bg-white text-stone-700 flex items-center justify-center text-xs hover:bg-stone-50 transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center font-bold text-xs">{item.quantity}</span>
                      <button
                        onClick={() => handleAddItem(item.menuItemId, item.name, item.price)}
                        className="w-6 h-6 rounded bg-amber-600 text-white flex items-center justify-center text-xs hover:bg-amber-700 transition-colors"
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
                <span className="text-lg font-black text-amber-700">₹{subtotal}</span>
              </div>
              <button
                id="send-to-kitchen-primary-btn"
                onClick={handleReviewConfirm}
                className="w-full py-3.5 bg-amber-600 hover:bg-amber-700 text-white font-extrabold rounded-xl text-base shadow-lg shadow-amber-600/30 flex items-center justify-center space-x-2 transition-all active:scale-95 cursor-pointer"
              >
                <CreditCard className="w-5 h-5" />
                <span>PROCEED TO PAYMENT</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowPaymentModal(false)}>
          <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200" onClick={e => e.stopPropagation()}>
            <div className="p-4 sm:p-5 border-b border-amber-200/70 flex items-center justify-between bg-gradient-to-r from-amber-50 via-[#FAF7F2] to-orange-50/80">
              <div>
                <h3 className="font-black text-stone-900 text-lg">
                  Collect Payment
                </h3>
                <p className="text-xs text-stone-500 font-mono">
                  {table.name}{customerName ? ` • Customer: ${customerName}` : ''}
                </p>
              </div>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-200"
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
                        ? 'border-teal-300 bg-teal-50 text-teal-950 ring-2 ring-teal-500/20 shadow-xs'
                        : 'border-stone-200 text-stone-600 bg-white'
                    }`}
                  >
                    <QrCode className="w-5 h-5 text-teal-600 mb-1" />
                    <span className="font-extrabold text-xs">UPI</span>
                    <span className="text-[10px] text-stone-400">QR Code</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cash')}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all ${
                      paymentMethod === 'cash'
                        ? 'border-orange-300 bg-orange-50 text-orange-950 ring-2 ring-orange-500/20 shadow-xs'
                        : 'border-stone-200 text-stone-600 bg-white'
                    }`}
                  >
                    <Banknote className="w-5 h-5 text-orange-600 mb-1" />
                    <span className="font-extrabold text-xs">Cash</span>
                    <span className="text-[10px] text-stone-400">Cash Box</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all ${
                      paymentMethod === 'card'
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-950 ring-2 ring-indigo-500/20 shadow-xs'
                        : 'border-stone-200 text-stone-600 bg-white'
                    }`}
                  >
                    <CreditCard className="w-5 h-5 text-indigo-600 mb-1" />
                    <span className="font-extrabold text-xs">Card</span>
                    <span className="text-[10px] text-stone-400">POS Swipe</span>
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
                    <span className="text-[10px] text-stone-500 block">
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
                      localStorage.setItem('jb_cafe_auto_print', e.target.checked ? 'true' : 'false');
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              <button
                onClick={handleSendToKitchen}
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm shadow-md flex items-center justify-center space-x-2 transition-all active:scale-95 cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>CONFIRM PAYMENT & SEND TO KITCHEN</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
