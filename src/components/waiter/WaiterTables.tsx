import React, { useState } from 'react';
import { useCafe } from '../../context/CafeContext';
import { Table, TableStatus, Order, PaymentMethod } from '../../types';
import { getOrderItemImage } from '../../utils/menuImages';
import {
  Users,
  Plus,
  CheckCircle2,
  Utensils,
  CreditCard,
  X,
  QrCode,
  Banknote,
  Flame,
  Check,
  Sparkles,
  Grid,
  Map,
  Clock,
} from 'lucide-react';
import { useModalClose } from '../../hooks/useModalClose';
import { WaiterHeader } from './WaiterHeader';
import { SeatMap } from '../common/SeatMap';

interface WaiterTablesProps {
  onSelectTable: (table: Table) => void;
  hideHeader?: boolean;
}

export const WaiterTables: React.FC<WaiterTablesProps> = ({ onSelectTable, hideHeader = false }) => {
  const { tables, orders, menuItems, serveOrder, completeOrder, servePreparedItems, toggleItemServed } = useCafe();
  const [filter, setFilter] = useState<'all' | TableStatus>('all');
  const [view, setView] = useState<'grid' | 'map'>('map');

  // Modal states for Table View
  const [activeTableModal, setActiveTableModal] = useState<Table | null>(null);
  const [paymentModalOrder, setPaymentModalOrder] = useState<Order | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [cashTendered, setCashTendered] = useState<number | ''>('');
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  useModalClose(() => setActiveTableModal(null), !!activeTableModal);
  useModalClose(() => setPaymentModalOrder(null), !!paymentModalOrder);

  const filteredTables = tables.filter((t) => {
    if (filter === 'all') return true;
    return t.status === filter;
  });

  const getStatusBadge = (status: TableStatus) => {
    switch (status) {
      case 'available':
        return {
          label: 'Available',
          bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          dot: 'bg-emerald-500',
        };
      case 'occupied':
        return {
          label: 'Order Taken',
          bg: 'bg-amber-50 text-amber-800 border-amber-200',
          dot: 'bg-amber-500',
        };
      case 'preparing':
        return {
          label: 'Preparing',
          bg: 'bg-blue-50 text-blue-700 border-blue-200',
          dot: 'bg-blue-500 animate-pulse',
        };
      case 'ready':
        return {
          label: 'Ready to Serve',
          bg: 'bg-emerald-600 text-white border-emerald-700 shadow-xs',
          dot: 'bg-white animate-ping',
        };
      case 'served':
        return {
          label: 'Served / Dining',
          bg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
          dot: 'bg-indigo-600',
        };
      default:
        return {
          label: 'Available',
          bg: 'bg-stone-50 text-stone-700 border-stone-200',
          dot: 'bg-stone-400',
        };
    }
  };

  const getActiveOrdersForTable = (tableId: string) => {
    return orders.filter(
      (o) =>
        (o.status === 'new' ||
          o.status === 'preparing' ||
          o.status === 'ready' ||
          o.status === 'served') &&
        o.tableId === tableId
    );
  };

  const handleCardClick = (table: Table) => {
    const activeOrders = getActiveOrdersForTable(table.id);
    if (activeOrders.length > 0) {
      setActiveTableModal(table);
    } else {
      onSelectTable(table);
    }
  };

  const handleServeTable = (orderId: string) => {
    serveOrder(orderId);
  };

  const handleOpenPayment = (order: Order) => {
    setActiveTableModal(null);
    if (order.paymentMethod) {
      completeOrder(order.id, order.paymentMethod);
      setPaymentModalOrder(order);
      setPaymentSuccess(true);
      setTimeout(() => {
        setPaymentSuccess(false);
        setPaymentModalOrder(null);
      }, 1400);
      return;
    }
    setPaymentModalOrder(order);
    setPaymentMethod('upi');
    setCashTendered(order.total);
  };

  const handleConfirmPayment = () => {
    if (!paymentModalOrder) return;
    completeOrder(paymentModalOrder.id, paymentMethod);
    setPaymentSuccess(true);
    setTimeout(() => {
      setPaymentSuccess(false);
      setPaymentModalOrder(null);
    }, 1400);
  };

  const activeOrdersInModal = activeTableModal
    ? getActiveOrdersForTable(activeTableModal.id)
    : [];

  const currentCash = typeof cashTendered === 'number' ? cashTendered : 0;
  const changeToReturn = paymentModalOrder ? currentCash - paymentModalOrder.total : 0;

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4 pb-20 md:pb-6 bg-[#F8F6F0] min-h-0">
      {!hideHeader && <WaiterHeader />}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">Café Floor Tables</h2>
          <p className="text-xs text-stone-500">Click a table to start order, serve, or collect payment</p>
        </div>
        {/* View toggle */}
        <div className="flex rounded-xl border border-stone-200 overflow-hidden shadow-xs">
          <button
            onClick={() => setView('map')}
            className={`px-3 py-1.5 flex items-center gap-1 text-[11px] font-bold transition-colors ${
              view === 'map' ? 'bg-stone-900 text-white' : 'bg-white text-stone-500 hover:bg-stone-50'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            Seat Map
          </button>
          <button
            onClick={() => setView('grid')}
            className={`px-3 py-1.5 flex items-center gap-1 text-[11px] font-bold transition-colors ${
              view === 'grid' ? 'bg-stone-900 text-white' : 'bg-white text-stone-500 hover:bg-stone-50'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Grid
          </button>
        </div>
      </div>

      {/* Filter Tabs — only in grid view */}
      {view === 'grid' && (
        <div className="flex space-x-1.5 overflow-x-auto pb-1 no-scrollbar">
        {(['all', 'available', 'occupied'] as const).map((st) => {
          const getActiveFilterStyle = (status: string) => {
            switch (status) {
              case 'all': return 'bg-amber-100 text-amber-950 border-amber-300 shadow-xs';
              case 'available': return 'bg-emerald-100 text-emerald-950 border-emerald-300 shadow-xs';
              case 'occupied': return 'bg-amber-100 text-amber-950 border-amber-300 shadow-xs';
              default: return 'bg-amber-100 text-amber-950 border-amber-300 shadow-xs';
            }
          };

          return (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize whitespace-nowrap transition-colors border ${filter === st
                  ? getActiveFilterStyle(st)
                  : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
            >
              {st === 'all'
                ? 'All Tables'
                : st === 'occupied'
                  ? 'Occupied'
                  : 'Available'}
            </button>
          );
        })}
      </div>
      )}

      {/* Seat Map View */}
      {view === 'map' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-stone-200/90 p-2 sm:p-4 md:p-5 shadow-sm">
          <SeatMap
            tables={tables}
            onTableClick={handleCardClick}
            interactive
            showControls={false}
            showLegend={false}
          />
        </div>
      )}

      {/* Table Cards Grid */}
      {view === 'grid' && (
        filteredTables.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[350px] text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-stone-200/50 flex items-center justify-center text-stone-400">
            <Utensils className="w-8 h-8 opacity-50" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-stone-700">
              {filter === 'available' ? 'No Available Tables' :
                filter === 'occupied' ? 'No Occupied Tables' :
                  'No tables here'}
            </h3>
            <p className="text-sm text-stone-500 max-w-[200px] mx-auto mt-1">
              {filter === 'available' ? 'All tables are currently occupied.' :
                filter === 'occupied' ? 'No tables currently have active orders.' :
                  'There are no tables currently matching this status.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filteredTables.map((table) => {
            const activeOrders = getActiveOrdersForTable(table.id);
            
            const isAllItemsServed = (o: Order) => o.items.length > 0 && o.items.every(i => i.served);
            const isPartiallyReady = (o: Order) => o.status === 'preparing' && o.items.some(i => ((i.prepared || 0) > (i.servedCount || 0)));
            const readyCount = activeOrders.filter(o => (o.status === 'ready' || isPartiallyReady(o)) && !isAllItemsServed(o)).length;
            const preparingCount = activeOrders.filter(o => o.status === 'preparing' && !isPartiallyReady(o) && !isAllItemsServed(o)).length;
            const newCount = activeOrders.filter(o => o.status === 'new' && !isAllItemsServed(o)).length;
            const servedCount = activeOrders.filter(o => o.status === 'served' || isAllItemsServed(o)).length;
            const kitchenCount = activeOrders.filter(o => o.status === 'preparing' && !isAllItemsServed(o)).length + newCount;

            // Check if ANY order is genuinely ready (status ready AND not all items served)
            const hasGenuinelyReady = readyCount > 0;
            const hasGenuinelyPreparing = preparingCount > 0 || kitchenCount > 0;
            const hasGenuinelyNew = newCount > 0;

            const allItemsServed = activeOrders.length > 0 && servedCount === activeOrders.length;

            let activeOrder = activeOrders.find(o => (o.status === 'ready' || isPartiallyReady(o)) && !isAllItemsServed(o));
            if (!activeOrder) activeOrder = activeOrders.find(o => o.status === 'served' || isAllItemsServed(o));
            if (!activeOrder) activeOrder = activeOrders.find(o => o.status === 'preparing' && !isAllItemsServed(o));
            if (!activeOrder) activeOrder = activeOrders.find(o => o.status === 'new' && !isAllItemsServed(o));
            if (!activeOrder) activeOrder = activeOrders.length > 0 ? activeOrders[0] : null;

            let effectiveStatus: typeof table.status = table.status;
            if (hasGenuinelyReady) effectiveStatus = 'ready';
            else if (hasGenuinelyPreparing) effectiveStatus = 'preparing';
            else if (hasGenuinelyNew) effectiveStatus = 'occupied';
            else if (allItemsServed) effectiveStatus = 'served';

            const badge = getStatusBadge(effectiveStatus);
            const isServed = (activeOrders.some(o => o.status === 'served') || allItemsServed) && !activeOrders.some(o => o.status === 'ready' && !o.items.every(i => i.served));
            const isReady = activeOrders.some(o => o.status === 'ready') && !allItemsServed;
            const unservedReadyCount = activeOrder ? activeOrder.items.reduce((sum, i) => sum + ((i.prepared || 0) > (i.servedCount || 0) ? ((i.prepared || 0) - (i.servedCount || 0)) : 0), 0) : 0;
            const isPartiallyReadyState = activeOrder?.status === 'preparing' && unservedReadyCount > 0;

            return (
              <div
                key={table.id}
                onClick={() => handleCardClick(table)}
                className={`bg-white rounded-3xl border p-5 sm:p-6 cursor-pointer transition-all shadow-sm hover:shadow-md active:scale-98 flex flex-col justify-between min-h-[180px] sm:min-h-[200px] ${isReady
                    ? 'border-emerald-500 ring-2 ring-emerald-500/30 shadow-emerald-50 bg-emerald-50/20'
                    : isServed
                      ? 'border-indigo-300 ring-1 ring-indigo-400/20 bg-indigo-50/10'
                      : table.status === 'occupied'
                        ? 'border-amber-200'
                        : 'border-stone-200/90'
                  }`}
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="font-extrabold text-stone-900 text-lg sm:text-2xl leading-none pt-1">{table.name}</span>
                    <span
                      className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-bold border whitespace-nowrap ${badge.bg}`}
                    >
                      <span className={`w-2 h-2 rounded-full shrink-0 ${badge.dot}`} />
                      <span>{badge.label}</span>
                    </span>
                  </div>
                  <div className="flex items-center space-x-1.5 text-stone-400 text-sm mt-1">
                    <Users className="w-4 h-4" />
                    <span>{table.seats} Seats</span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-sm">
                  {table.status === 'available' ? (
                    <span className="text-amber-700 font-bold flex items-center space-x-1.5">
                      <Plus className="w-4 h-4" />
                      <span>Take Order</span>
                    </span>
                  ) : activeOrders.length > 1 ? (
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-xs font-bold w-full">
                      {kitchenCount > 0 && (
                        <span className="text-amber-700 bg-amber-50 px-2 py-1 rounded-md border border-amber-200 flex items-center space-x-1">
                          <Clock className="w-3 h-3 text-amber-600" />
                          <span>{kitchenCount} Active</span>
                        </span>
                      )}
                      {readyCount > 0 && (
                        <span className="text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-100 flex items-center space-x-1">
                          <Utensils className="w-3 h-3" />
                          <span>{readyCount} Ready</span>
                        </span>
                      )}
                      {servedCount > 0 && (
                        <span className="text-indigo-700 bg-indigo-50 px-2 py-1 rounded-md border border-indigo-100 flex items-center space-x-1">
                          <Check className="w-3 h-3" />
                          <span>{servedCount} Served</span>
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="w-full flex items-center justify-end gap-2">
                      {table.status !== 'available' && activeOrder ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleServeTable(activeOrder.id);
                          }}
                          className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-xs flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                        >
                          <Utensils className="w-4 h-4" />
                          <span>Serve to Table</span>
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}

      {/* Active Table Details Modal */}
      {activeTableModal && activeOrdersInModal.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setActiveTableModal(null)}>
          <div className="bg-white rounded-3xl w-full max-w-md p-4 shadow-2xl space-y-3 animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-stone-100 pb-2.5">
              <div>
                <span className="text-xs font-mono font-bold text-[#B45309]">
                  {activeOrdersInModal.map(o => o.orderNumber).join(', ')}
                </span>
                <h3 className="text-xl font-black text-stone-900">{activeTableModal.name}</h3>
                <span className="text-xs text-stone-500">
                  Waiter: {activeOrdersInModal[0]?.waiterName}
                </span>
              </div>
              <button
                onClick={() => setActiveTableModal(null)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Items */}
            <div className="bg-stone-50 rounded-2xl p-3 border border-stone-100 shadow-inner max-h-[50vh] overflow-y-auto">
              <span className="font-black text-stone-400 uppercase tracking-widest text-[10px] mb-1.5 block">
                Ordered Items
              </span>
              <div className="space-y-4">
                {activeOrdersInModal.map((order) => (
                  <div key={order.id}>
                    <div className="flex justify-between items-center mb-1 border-b border-stone-200 pb-1">
                      <span className="font-black text-stone-500 text-[10px] uppercase">
                        Order {order.orderNumber}
                      </span>
                      <span className="text-[10px] font-bold text-stone-400 uppercase">
                        {order.status}
                      </span>
                    </div>
                    <div className="space-y-0 divide-y divide-stone-200/60">
                      {order.items.map((item, idx) => (
                        <div key={idx} className={`flex items-center justify-between py-1.5 transition-opacity ${item.served ? 'opacity-60' : ''}`}>
                          <div className="flex items-center space-x-3">
                            <button
                              onClick={() => {
                                if ((item.prepared || 0) >= item.quantity || item.served) {
                                  toggleItemServed(order.id, idx);
                                }
                              }}
                              disabled={(item.prepared || 0) < item.quantity && !item.served}
                              className={`w-5 h-5 rounded-md border shadow-sm flex items-center justify-center transition-all ${
                                item.served 
                                  ? 'bg-emerald-500 border-emerald-500 text-white shadow-emerald-500/20' 
                                  : ((item.prepared || 0) < item.quantity 
                                      ? 'bg-stone-100 border-stone-200 cursor-not-allowed opacity-50' 
                                      : 'bg-white border-stone-300 text-transparent hover:border-emerald-400')
                              }`}
                              title={(item.prepared || 0) < item.quantity && !item.served ? "Item not fully prepared yet" : "Mark as Served"}
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <div className="flex items-center space-x-2 flex-wrap">
                              <span className={`w-6 h-6 rounded bg-white border border-stone-200 flex items-center justify-center font-bold text-xs ${item.served ? 'text-stone-400' : 'text-stone-700'}`}>
                                {item.quantity}×
                              </span>
                              <div className="w-8 h-8 rounded-lg bg-white border border-stone-200 p-0.5 shrink-0 flex items-center justify-center shadow-2xs overflow-hidden">
                                <img
                                  src={getOrderItemImage(item, menuItems)}
                                  alt={item.name}
                                  className="max-h-full max-w-full object-contain"
                                  loading="lazy"
                                />
                              </div>
                              <span className={`font-semibold text-sm ${item.served ? 'line-through text-stone-500' : 'text-stone-800'}`}>
                                {item.name}
                              </span>
                              {!item.served && (
                                <>
                                  {(item.servedCount || 0) > 0 && (
                                    <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded-full">
                                      {item.servedCount}/{item.quantity} Served
                                    </span>
                                  )}
                                  {((item.prepared || 0) - (item.servedCount || 0)) > 0 && (
                                    <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                                      {((item.prepared || 0) - (item.servedCount || 0))} Ready
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center space-x-3">
                            <span className={`font-bold text-sm ${item.served ? 'text-stone-500' : 'text-stone-900'}`}>
                              ₹{item.price * item.quantity}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 pt-2 border-t-2 border-stone-200 border-dashed flex justify-between items-center">
                <span className="font-bold text-stone-500 text-sm uppercase tracking-wider">Total Amount</span>
                <span className="text-lg font-black text-[#B45309]">
                  ₹{activeOrdersInModal.reduce((sum, o) => sum + o.total, 0)}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2">
              {activeOrdersInModal.map(order => (
                <button
                  key={order.id}
                  onClick={() => {
                    handleServeTable(order.id);
                    if (activeOrdersInModal.length <= 1) setActiveTableModal(null);
                  }}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm rounded-xl shadow-md flex items-center justify-center space-x-2 transition-all active:scale-95 cursor-pointer"
                >
                  <Utensils className="w-4 h-4" />
                  <span>Serve {order.orderNumber} to {activeTableModal.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {paymentModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setPaymentModalOrder(null)}>
          <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200" onClick={e => e.stopPropagation()}>
            {paymentSuccess ? (
              <div className="p-8 text-center flex flex-col items-center justify-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center animate-bounce">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <h3 className="text-xl font-black text-stone-900">Payment Completed!</h3>
                <p className="text-sm text-stone-600">
                  {paymentModalOrder.tableNumber} is now freed and Available.
                </p>
              </div>
            ) : (
              <>
                <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
                  <div>
                    <h3 className="font-black text-stone-900 text-lg">
                      Settle Bill — {paymentModalOrder.tableNumber}
                    </h3>
                    <p className="text-xs text-stone-500 font-mono">
                      Order {paymentModalOrder.orderNumber}
                    </p>
                  </div>
                  <button
                    onClick={() => setPaymentModalOrder(null)}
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
                        ₹{paymentModalOrder.total}
                      </span>
                    </div>
                    <span className="text-xs bg-indigo-100 text-indigo-800 font-bold px-2.5 py-1 rounded-lg">
                      Served Table
                    </span>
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
                        className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all ${paymentMethod === 'upi'
                            ? 'border-amber-600 bg-amber-50/80 text-amber-950 ring-2 ring-amber-500/20 shadow-xs'
                            : 'border-stone-200 text-stone-600 bg-white'
                          }`}
                      >
                        <QrCode className="w-5 h-5 text-amber-600 mb-1" />
                        <span className="font-extrabold text-xs">UPI</span>
                        <span className="text-[10px] text-stone-400">QR Code</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('cash')}
                        className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all ${paymentMethod === 'cash'
                            ? 'border-amber-600 bg-amber-50/80 text-amber-950 ring-2 ring-amber-500/20 shadow-xs'
                            : 'border-stone-200 text-stone-600 bg-white'
                          }`}
                      >
                        <Banknote className="w-5 h-5 text-amber-600 mb-1" />
                        <span className="font-extrabold text-xs">Cash</span>
                        <span className="text-[10px] text-stone-400">Cash Box</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('card')}
                        className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all ${paymentMethod === 'card'
                            ? 'border-amber-600 bg-amber-50/80 text-amber-950 ring-2 ring-amber-500/20 shadow-xs'
                            : 'border-stone-200 text-stone-600 bg-white'
                          }`}
                      >
                        <CreditCard className="w-5 h-5 text-amber-600 mb-1" />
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
                          className={`font-black font-mono text-sm ${changeToReturn >= 0 ? 'text-emerald-700' : 'text-red-600'
                            }`}
                        >
                          {changeToReturn >= 0 ? `₹${changeToReturn}` : `Short ₹${Math.abs(changeToReturn)}`}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 bg-stone-50 border-t border-stone-200">
                  <button
                    onClick={handleConfirmPayment}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm shadow-md flex items-center justify-center space-x-2 transition-all active:scale-95"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>CONFIRM PAYMENT & FREE TABLE</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
