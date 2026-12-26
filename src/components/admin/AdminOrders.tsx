import React, { useEffect, useState } from 'react';
import { useCafe } from '../../context/CafeContext';
import { Order } from '../../types';
import {
  Search, X, CalendarX, Eye, Clock, User, CreditCard,
  UtensilsCrossed, Hash, Table, CheckCircle2, ChefHat,
  ShoppingBag, Banknote, Smartphone, Printer, Receipt,
} from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge';
import { useModalClose } from '../../hooks/useModalClose';
import { getCalendarDate } from '../../utils/dateUtils';
import { getOrderItemImage } from '../../utils/menuImages';
import { KotData, BillData } from '../../utils/kotGenerator';
import { sendKotToPrinter, sendBillToPrinter } from '../../utils/printerService';

// ─── Helpers ───────────────────────────────────────────────────────────────

const paymentIcon: Record<string, React.ReactNode> = {
  upi: <Smartphone className="w-3.5 h-3.5 text-amber-600" />,
  cash: <Banknote className="w-3.5 h-3.5 text-amber-600" />,
  card: <CreditCard className="w-3.5 h-3.5 text-amber-600" />,
};

/** Orders shown at once in the long lists; "Show more" adds as many again. */
export const LIST_STEP = 50;
export const ShowMore: React.FC<{ shown: number; total: number; onMore: () => void }> = ({ shown, total, onMore }) =>
  shown >= total ? null : (
    <div className="flex items-center justify-center gap-3 border-t border-stone-100 p-4">
      <span className="text-xs font-semibold text-stone-500" translate="no">{shown} / {total}</span>
      <button type="button" onClick={onMore} className="btn-interactive min-h-10 rounded-xl bg-amber-100 px-5 text-sm font-bold text-amber-900 hover:bg-amber-200">
        Show more
      </button>
    </div>
  );

/** Phones: an order as a row that fits the screen, with its status and total in view (the table needs a wide screen). */
export const OrderRows: React.FC<{ orders: Order[]; onOpen?: (order: Order) => void }> = ({ orders, onOpen }) => (
  <ul className="md:hidden">
    {orders.map((o, i) => (
      <li key={o.id} className={i ? 'border-t border-stone-100' : ''}>
        <button type="button" disabled={!onOpen} onClick={() => onOpen?.(o)} className="flex w-full items-start gap-3 px-4 py-3.5 text-left active:bg-amber-50">
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="text-[15px] font-extrabold text-stone-900">{o.tableNumber}</span>
              <span className="font-mono text-xs font-bold text-amber-800" translate="no">#{o.orderNumber}</span>
            </span>
            {o.customerName && <span className="block truncate text-xs font-bold text-amber-700">{o.customerName}</span>}
            <span className="mt-0.5 line-clamp-2 text-xs leading-5 text-stone-600">{o.items.map((it) => `${it.quantity}× ${it.name}`).join(', ')}</span>
            <span className="mt-1 block text-[11px] font-semibold text-stone-500" translate="no">
              {o.date ? new Date(o.date).toLocaleDateString('en-GB') : ''}{o.createdAt && !o.createdAt.includes('T') ? ` · ${o.createdAt}` : ''}
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1.5">
            <span className={`text-base font-black ${o.status === 'cancelled' ? 'text-stone-400 line-through' : 'text-stone-900'}`}>₹{o.total.toLocaleString('en-IN')}</span>
            <StatusBadge status={o.status} />
            {o.paymentMethod && <span className="text-[11px] font-bold uppercase text-stone-500">{o.paymentMethod}</span>}
            {o.checkPayment && o.status !== 'cancelled' && <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[11px] font-bold text-rose-700">Check UPI</span>}
          </span>
        </button>
      </li>
    ))}
  </ul>
);

// ─── Order Detail Modal ─────────────────────────────────────────────────────

const OrderDetailModal: React.FC<{ order: Order; onClose: () => void }> = ({ order, onClose }) => {
  const { menuItems, settings } = useCafe();

  const dateStr = order.date
    ? new Date(order.date).toLocaleDateString('en-GB')
    : '—';

  const paymentKey = (order.paymentMethod || 'cash').toLowerCase();

  // Group items by batch
  const batches: Record<number, typeof order.items> = {};
  order.items.forEach(item => {
    const b = item.batch ?? 1;
    if (!batches[b]) batches[b] = [];
    batches[b].push(item);
  });
  const batchNums = Object.keys(batches).map(Number).sort((a, b) => a - b);

  useModalClose(onClose);

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-stone-900/35 backdrop-blur-md animate-fade-in"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          className="pointer-events-auto w-full max-w-lg max-h-[90vh] bg-[#FAFAF9] rounded-3xl shadow-2xl border border-stone-200/80 flex flex-col overflow-hidden animate-modal-spring"
          onClick={e => e.stopPropagation()}
        >
          <div className="overflow-y-auto flex-1">
            {/* Header band */}
            <div className="bg-gradient-to-br from-amber-50/90 via-[#FFFDF7] to-orange-50/70 p-6 text-stone-900 border-b border-amber-200/80 relative">
              <button
                onClick={onClose}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-200/70 hover:bg-stone-300/80 text-stone-700 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-start justify-between pr-10">
                <div>
                  <p className="text-[11px] uppercase tracking-widest text-amber-800 font-bold mb-1">Order Receipt</p>
                  <h2 className="text-3xl font-black tracking-tight text-stone-900">{order.orderNumber}</h2>
                  <p className="text-sm text-stone-500 mt-0.5">{dateStr} · {order.createdAt || '—'}</p>
                </div>
                <StatusBadge status={order.status} size="md" />
              </div>

              {/* Meta row */}
              <div className={`mt-5 grid ${order.customerName ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'} gap-2.5`}>
                {[
                  ...(order.customerName ? [{ icon: <User className="w-3.5 h-3.5 text-amber-600" />, label: 'Customer', value: order.customerName }] : []),
                  { icon: <Table className="w-3.5 h-3.5 text-amber-600" />, label: 'Table', value: order.tableNumber },
                  { icon: <User className="w-3.5 h-3.5 text-amber-600" />, label: 'Waiter', value: order.waiterName },
                  { icon: paymentIcon[paymentKey] || <Banknote className="w-3.5 h-3.5 text-amber-600" />, label: 'Payment', value: (order.paymentMethod || 'Not paid').toUpperCase() },
                ].map(({ icon, label, value }) => (
                  <div key={label} className="bg-white rounded-2xl px-3 py-2.5 border border-amber-200/90 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-stone-500 mb-1">
                      {icon}
                      <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{label}</span>
                    </div>
                    <p className="text-xs font-black text-stone-900 truncate">{value}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="p-5 space-y-5 flex-1">

              {/* Items — grouped by batch */}
              <div>
                <p className="text-[11px] uppercase tracking-widest text-stone-400 font-bold mb-3 flex items-center gap-1.5">
                  <UtensilsCrossed className="w-3.5 h-3.5" /> Items Ordered
                </p>

                <div className="space-y-3">
                  {batchNums.map((batchNum) => (
                    <div key={batchNum}>
                      {batchNum > 1 && (
                        <div className="flex items-center gap-2 mb-2">
                          <div className="h-px flex-1 bg-amber-200" />
                          <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider px-2 py-0.5 bg-amber-50 rounded-full border border-amber-200">
                            Addition {batchNum - 1}
                          </span>
                          <div className="h-px flex-1 bg-amber-200" />
                        </div>
                      )}
                      <div className="bg-white rounded-2xl border border-stone-100 overflow-hidden">
                        {batches[batchNum].map((item, idx) => {

                          return (
                            <div
                              key={idx}
                              className={`flex items-center justify-between px-4 py-3 ${idx < batches[batchNum].length - 1 ? 'border-b border-stone-50' : ''}`}
                            >
                              <div className="flex items-center gap-3">
                                <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-700 text-[11px] font-black flex items-center justify-center flex-shrink-0">
                                  {item.quantity}
                                </span>
                                <div className="w-8 h-8 rounded-lg bg-white border border-stone-200 p-0.5 shrink-0 flex items-center justify-center shadow-2xs overflow-hidden">
                                  <img
                                    src={getOrderItemImage(item, menuItems)}
                                    alt={item.name}
                                    className="max-h-full max-w-full object-contain"
                                  />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <p className="text-sm font-semibold text-stone-800">{item.name}</p>
                                    {item.notes && <p className="text-sm font-semibold text-orange-700">{item.notes}</p>}
                                  </div>
                                  {item.category && <p className="text-[11px] text-stone-400 mt-0.5">{item.category}</p>}
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-sm font-bold text-stone-900 font-mono">₹{item.price * item.quantity}</p>
                                {item.quantity > 1 && (
                                  <p className="text-[11px] text-stone-400 font-mono">₹{item.price} each</p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Notes */}
              {order.notes && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3">
                  <p className="text-[11px] uppercase tracking-wider text-amber-600 font-bold mb-1">Special Notes</p>
                  <p className="text-sm text-amber-900">{order.notes}</p>
                </div>
              )}

              {/* Bill summary */}
              <div className="bg-white border border-stone-100 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-stone-50">
                  <p className="text-[11px] uppercase tracking-widest text-stone-400 font-bold">Bill Summary</p>
                </div>
                <div className="px-4 py-3 space-y-2">
                  <div className="flex justify-between text-sm text-stone-600">
                    <span>Subtotal</span>
                    <span className="font-mono">₹{order.subtotal}</span>
                  </div>
                  {order.tax > 0 && (
                    <div className="flex justify-between text-sm text-stone-500">
                      <span>Tax</span>
                      <span className="font-mono">₹{order.tax}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-stone-100 flex justify-between text-base font-extrabold text-stone-900">
                    <span>Total</span>
                    <span className="font-mono text-amber-700">₹{order.total}</span>
                  </div>
                </div>
              </div>

              {/* Timeline */}
              <div>
                <p className="text-[11px] uppercase tracking-widest text-stone-400 font-bold mb-3 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Timeline
                </p>
                <div className="space-y-2">
                  {[
                    { label: 'Order Placed', time: order.createdAt, always: true },
                    { label: 'Completed', time: order.completedAt, always: false },
                    { label: 'Cancelled', time: order.cancelledAt, always: false },
                  ]
                    .filter(e => e.always || e.time)
                    .map((event, idx, arr) => (
                      <div key={event.label} className="flex items-start gap-3">
                        <div className="flex flex-col items-center">
                          <div className={`w-2.5 h-2.5 rounded-full mt-0.5 ${event.time ? 'bg-amber-500' : 'bg-stone-200'}`} />
                          {idx < arr.length - 1 && <div className="w-px flex-1 bg-stone-200 my-1 min-h-[12px]" />}
                        </div>
                        <div className="pb-2">
                          <p className="text-xs font-semibold text-stone-700">{event.label}</p>
                          <p className="text-[11px] text-stone-400">{event.time || '—'}</p>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 pb-5 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const billData: BillData = {
                      orderNumber: order.orderNumber,
                      tokenNumber: order.tokenNumber,
                      tableName: order.tableNumber,
                      customerName: order.customerName || 'Guest',
                      waiterName: order.waiterName,
                      items: order.items,
                      notes: order.notes || undefined,
                      paymentMethod: order.paymentMethod,
                      date: order.date,
                      time: order.createdAt,
                      subtotal: order.subtotal,
                      tax: order.tax,
                      total: order.total,
                      paidOnline: order.paidOnline,
                      qrTableName: order.qrRequestId ? order.tableNumber : undefined,
                    };
                    sendBillToPrinter(billData, settings);
                  }}
                  className="py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Print Bill ({settings?.billPrinterName || 'BILL'})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const kotData: KotData = {
                      orderNumber: order.orderNumber,
                      tokenNumber: order.tokenNumber,
                      tableName: order.tableNumber,
                      customerName: order.customerName || 'Guest',
                      waiterName: order.waiterName,
                      items: order.items,
                      notes: order.notes || undefined,
                      paymentMethod: order.paymentMethod,
                      date: order.date,
                      time: order.createdAt,
                      isDuplicate: true,
                    };
                    sendKotToPrinter(kotData, settings);
                  }}
                  className="py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print KOT ({settings?.kitchenPrinterName || 'KITCHEN'})</span>
                </button>
              </div>
              <button
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold transition-colors border border-stone-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(24px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0)     scale(1); }
        }
      `}</style>
    </>
  );
};

// ─── Main Component ─────────────────────────────────────────────────────────

export const AdminOrders: React.FC = () => {
  const { orders, menuItems } = useCafe();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [shown, setShown] = useState(LIST_STEP);
  useEffect(() => setShown(LIST_STEP), [search, statusFilter, fromDate, toDate]);

  const hasActiveFilters = fromDate || toDate || search || statusFilter !== 'all';

  const clearFilters = () => {
    setFromDate('');
    setToDate('');
    setSearch('');
    setStatusFilter('all');
  };

  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      o.tableNumber.toLowerCase().includes(search.toLowerCase()) ||
      (o.customerName && o.customerName.toLowerCase().includes(search.toLowerCase())) ||
      o.waiterName.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter === 'all' || (statusFilter === 'new' ? (o.status === 'new' || o.status === 'preparing' || o.status === 'ready') : o.status === statusFilter);

    let matchesDate = true;
    if (fromDate || toDate) {
      const orderDate = o.date || getCalendarDate();
      if (fromDate && orderDate < fromDate) matchesDate = false;
      if (toDate && orderDate > toDate) matchesDate = false;
    }

    return matchesSearch && matchesStatus && matchesDate;
  }).sort((a, b) => {
    // Extract numerical part from orderNumber (e.g. #1044 -> 1044) to sort descending
    const numA = parseInt(a.orderNumber.replace(/[^0-9]/g, ''), 10) || 0;
    const numB = parseInt(b.orderNumber.replace(/[^0-9]/g, ''), 10) || 0;
    return numB - numA;
  });

  return (
    <>
      <div className="space-y-6 animate-page-enter">
        {/* Header + Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">ORDER AUDIT LOG</h2>
            <p className="text-xs text-stone-500">Live order queue, kitchen tickets, and billing histories</p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
            {/* Date Range + Clear */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center space-x-2 bg-white px-3 py-2 rounded-xl border border-stone-200">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="text-xs text-stone-800 bg-transparent focus:outline-hidden w-full sm:w-[110px]"
                />
                <span className="text-xs text-stone-400">to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="text-xs text-stone-800 bg-transparent focus:outline-hidden w-full sm:w-[110px]"
                />
              </div>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  title="Clear all filters"
                  aria-label="Clear all filters"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-100 transition-colors whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>



            {/* Search */}
            <div className="flex items-center space-x-2 bg-white px-3 py-2 rounded-xl border border-stone-200 w-full sm:w-64">
              <Search className="w-4 h-4 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order, table, waiter..."
                className="text-xs text-stone-800 bg-transparent w-full focus:outline-hidden"
              />
              {search && (
                <button onClick={() => setSearch('')} aria-label="Clear search" className="text-stone-400 hover:text-stone-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Status chips with distinct pastel colors */}
        <div className="flex space-x-2 overflow-x-auto py-1 px-2 -mx-2 no-scrollbar">
          {(
            [
              { id: 'all', label: `All Orders (${orders.length})`, active: 'bg-amber-100 text-amber-900 border-amber-300' },
              { id: 'new', label: 'Active', active: 'bg-sky-100 text-sky-900 border-sky-300' },
              { id: 'completed', label: 'Completed', active: 'bg-stone-200 text-stone-900 border-stone-300' },
              { id: 'cancelled', label: 'Cancelled', active: 'bg-red-100 text-red-800 border-red-300' },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              onClick={() => setStatusFilter(st.id)}
              className={`min-h-10 px-3.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap border ${statusFilter === st.id
                  ? `${st.active} shadow-2xs`
                  : 'bg-white border-stone-200 text-stone-600 hover:bg-[#F7F4EE]'
                }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
          {filteredOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center">
                <CalendarX className="w-8 h-8 text-stone-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-700">No Orders Found</h3>
                <p className="text-sm text-stone-400 mt-1 max-w-xs mx-auto">
                  {hasActiveFilters
                    ? 'No orders match your current filters. Try adjusting the date range or clearing the filters.'
                    : 'No orders have been placed yet. Orders will appear here once customers start ordering.'}
                </p>
              </div>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  Clear All Filters
                </button>
              )}
            </div>
          ) : (
            <>
            <OrderRows orders={filteredOrders.slice(0, shown)} onOpen={setSelectedOrder} />
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-stone-50 text-[11px] uppercase tracking-wider text-stone-400 font-bold border-b border-stone-100">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Table</th>
                    <th className="px-5 py-3">Waiter</th>
                    <th className="px-5 py-3">Items Summary</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-stone-800">
                  {filteredOrders.slice(0, shown).map((ord) => (
                    <tr
                      key={ord.id}
                      onClick={() => setSelectedOrder(ord)}
                      className="table-row-interactive hover:bg-amber-50/50 cursor-pointer group"
                    >
                      <td className="px-5 py-4 text-stone-600 font-medium whitespace-nowrap">
                        {ord.date
                          ? new Date(ord.date).toLocaleDateString('en-GB')
                          : new Date().toLocaleDateString('en-GB')}
                      </td>
                      <td className="px-5 py-4 font-mono font-bold text-stone-900">{ord.orderNumber}</td>
                      <td className="px-5 py-4 font-semibold text-stone-700">
                        <div>{ord.tableNumber}</div>
                        {ord.customerName && <div className="text-[11px] text-amber-700 font-bold">{ord.customerName}</div>}
                      </td>
                      <td className="px-5 py-4 text-stone-600">{ord.waiterName}</td>
                      <td className="px-5 py-4 text-stone-600 max-w-xs truncate text-xs">
                        {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={ord.status} />
                      </td>
                      <td className="px-5 py-4 uppercase text-[11px] font-mono text-stone-500">
                        {ord.paymentMethod || '—'}
                        {ord.checkPayment && ord.status !== 'cancelled' && (
                          <div className="mt-1 w-fit whitespace-nowrap rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 font-sans text-[11px] font-bold normal-case text-rose-700">
                            Check UPI
                          </div>
                        )}
                      </td>
                      <td className={`px-5 py-4 font-bold font-mono text-right ${ord.status === 'cancelled' ? 'text-stone-400 line-through' : 'text-stone-900'}`}>
                        ₹{ord.total}
                      </td>
                      <td className="px-4 py-4">
                        <span className="flex items-center gap-1 text-amber-700 text-xs font-semibold whitespace-nowrap">
                          <Eye className="w-3.5 h-3.5" /> View
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ShowMore shown={Math.min(shown, filteredOrders.length)} total={filteredOrders.length} onMore={() => setShown((n) => n + LIST_STEP)} />
            </>
          )}
        </div>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <OrderDetailModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />
      )}
    </>
  );
};
