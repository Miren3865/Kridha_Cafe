import React, { useEffect, useState, useMemo } from 'react';
import { useCafe } from '../../context/CafeContext';
import { Order } from '../../types';
import {
  TrendingUp,
  CreditCard,
  QrCode,
  Banknote,
  Calendar,
  ArrowDownUp,
  Download,
} from 'lucide-react';
import { LIST_STEP, OrderRows, ShowMore } from './AdminOrders';
import { getCalendarDate, getYesterdayDate } from '../../utils/dateUtils';

type DateFilter = 'All Time' | 'Today' | 'Yesterday' | 'This Week' | 'This Month' | 'Custom Date';

export const AdminSales: React.FC = () => {
  const { orders } = useCafe();
  const [selectedFilter, setSelectedFilter] = useState<DateFilter>('All Time');
  const [customDate, setCustomDate] = useState(getCalendarDate());
  const [shown, setShown] = useState(LIST_STEP);
  useEffect(() => setShown(LIST_STEP), [selectedFilter, customDate]);

  const todayStr = getCalendarDate();
  const yesterdayStr = getYesterdayDate();

  // Filter completed orders according to selection
  const filteredOrders = useMemo(() => {
    const completed = orders.filter((o) => o.status === 'completed');

    let finalOrders = completed;

    if (selectedFilter === 'All Time') {
      // no-op, keep all
    } else if (selectedFilter === 'Today') {
      finalOrders = completed.filter((o) => o.date === todayStr);
    } else if (selectedFilter === 'Yesterday') {
      finalOrders = completed.filter((o) => o.date === yesterdayStr);
    } else if (selectedFilter === 'This Week') {
      const oneWeekAgo = getCalendarDate(new Date(Date.now() - 7 * 86400000));
      finalOrders = completed.filter((o) => o.date >= oneWeekAgo && o.date <= todayStr);
    } else if (selectedFilter === 'This Month') {
      const currentMonth = todayStr.substring(0, 7);
      finalOrders = completed.filter((o) => o.date.startsWith(currentMonth));
    } else if (selectedFilter === 'Custom Date') {
      finalOrders = completed.filter((o) => o.date === customDate);
    }

    return finalOrders;
  }, [orders, selectedFilter, customDate, todayStr, yesterdayStr])
  .sort((a, b) => {
    const numA = parseInt(a.orderNumber.replace(/[^0-9]/g, ''), 10) || 0;
    const numB = parseInt(b.orderNumber.replace(/[^0-9]/g, ''), 10) || 0;
    return numB - numA;
  });

  // Aggregations
  const totalSales = filteredOrders.reduce((sum, o) => sum + o.total, 0);
  const totalOrders = filteredOrders.length;
  const avgOrderValue = totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0;

  const cashSales = filteredOrders
    .filter((o) => o.paymentMethod === 'cash')
    .reduce((sum, o) => sum + o.total, 0);

  const upiSales = filteredOrders
    .filter((o) => o.paymentMethod === 'upi')
    .reduce((sum, o) => sum + o.total, 0);

  const cardSales = filteredOrders
    .filter((o) => o.paymentMethod === 'card')
    .reduce((sum, o) => sum + o.total, 0);

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Header & Date Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">SALES OVERVIEW</h2>
          <p className="text-xs text-stone-500">Revenue, payment channels, and audit records</p>
        </div>

      </div>

      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 py-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:px-0">
        {(['All Time', 'Today', 'Yesterday', 'This Week', 'This Month', 'Custom Date'] as const).map((filter) => (
          <button
            key={filter}
            type="button"
            aria-pressed={selectedFilter === filter}
            onClick={() => setSelectedFilter(filter)}
            className={`min-h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-xs font-bold transition-colors ${
              selectedFilter === filter ? 'kridha-gold-flat' : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-amber-50'
            }`}
          >
            {filter}
          </button>
        ))}
      </div>

      {/* If custom date is picked */}
      {selectedFilter === 'Custom Date' && (
        <div className="flex items-center space-x-2 bg-white p-3 rounded-xl border border-stone-200 w-fit">
          <Calendar className="w-4 h-4 text-stone-400" />
          <input
            type="date"
            value={customDate}
            onChange={(e) => setCustomDate(e.target.value)}
            className="text-xs font-medium text-stone-800 focus:outline-hidden"
          />
        </div>
      )}

      {/* 6 Summary Cards (Section 11) */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 sm:gap-4">
        {/* Total Sales */}
        <div className="card-interactive stagger-1 col-span-2 sm:col-span-1 bg-gradient-to-br from-emerald-50 via-emerald-50/40 to-teal-50/30 border border-emerald-200/90 rounded-2xl p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block mb-1">
            Total Sales
          </span>
          <div className="text-2xl font-black text-emerald-950">₹{totalSales.toLocaleString()}</div>
        </div>

        {/* Total Orders */}
        <div className="card-interactive stagger-2 bg-gradient-to-br from-sky-50 via-sky-50/40 to-blue-50/30 border border-sky-200/90 rounded-2xl p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700 block mb-1">
            Total Orders
          </span>
          <div className="text-2xl font-black text-sky-950">{totalOrders}</div>
        </div>

        {/* Average Order Value */}
        <div className="card-interactive stagger-3 bg-gradient-to-br from-amber-50 via-amber-50/40 to-orange-50/30 border border-amber-200/90 rounded-2xl p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 block mb-1">
            Avg Value
          </span>
          <div className="text-2xl font-black text-amber-950">₹{avgOrderValue}</div>
        </div>

        {/* Cash Sales */}
        <div className="card-interactive stagger-4 bg-gradient-to-br from-orange-50 via-orange-50/40 to-amber-50/30 border border-orange-200/90 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center space-x-1 text-orange-700 mb-1">
            <Banknote className="w-3.5 h-3.5 text-orange-600" />
            <span className="text-[11px] font-bold uppercase tracking-wider">Cash</span>
          </div>
          <div className="text-xl font-bold text-orange-950">₹{cashSales.toLocaleString()}</div>
        </div>

        {/* UPI Sales */}
        <div className="card-interactive stagger-5 bg-gradient-to-br from-teal-50 via-teal-50/40 to-emerald-50/30 border border-teal-200/90 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center space-x-1 text-teal-700 mb-1">
            <QrCode className="w-3.5 h-3.5 text-teal-600" />
            <span className="text-[11px] font-bold uppercase tracking-wider">UPI</span>
          </div>
          <div className="text-xl font-bold text-teal-950">₹{upiSales.toLocaleString()}</div>
        </div>

        {/* Card Sales */}
        <div className="card-interactive stagger-6 bg-gradient-to-br from-indigo-50 via-indigo-50/40 to-purple-50/30 border border-indigo-200/90 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center space-x-1 text-indigo-700 mb-1">
            <CreditCard className="w-3.5 h-3.5 text-indigo-600" />
            <span className="text-[11px] font-bold uppercase tracking-wider">Card</span>
          </div>
          <div className="text-xl font-bold text-indigo-950">₹{cardSales.toLocaleString()}</div>
        </div>
      </div>

      {/* Simple Sales Table (Section 11) */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-extrabold text-stone-900 text-base">Sales Receipts</h3>
            <p className="text-xs text-stone-400">
              Showing {filteredOrders.length} completed transactions
            </p>
          </div>
        </div>

        {filteredOrders.length === 0 && <p className="py-10 text-center text-sm font-semibold text-stone-500">No sales in this period</p>}
        <div className="-mx-4"><OrderRows orders={filteredOrders.slice(0, shown)} /></div>
        <div className={`overflow-x-auto ${filteredOrders.length ? 'hidden md:block' : 'hidden'}`}>
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-stone-400 font-semibold uppercase text-[11px] tracking-wider">
                <th className="pb-2.5">Order</th>
                <th className="pb-2.5">Date</th>
                <th className="pb-2.5">Time</th>
                <th className="pb-2.5">Table</th>
                <th className="pb-2.5">Waiter</th>
                <th className="pb-2.5">Payment</th>
                <th className="pb-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-stone-800">
              {filteredOrders.slice(0, shown).map((ord) => {
                const dateDisplay = ord.date
                  ? new Date(ord.date).toLocaleDateString('en-GB')
                  : new Date().toLocaleDateString('en-GB');
                const timeDisplay = ord.completedAt || ord.createdAt;

                return (
                  <tr key={ord.id} className="table-row-interactive hover:bg-stone-50/80 transition-colors">
                    <td className="py-3 font-mono font-bold text-stone-900">{ord.orderNumber}</td>
                    <td className="py-3 text-stone-500">{dateDisplay}</td>
                    <td className="py-3 text-stone-500">{timeDisplay}</td>
                    <td className="py-3 font-semibold">{ord.tableNumber}</td>
                    <td className="py-3 text-stone-600">{ord.waiterName}</td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider border ${
                          ord.paymentMethod === 'upi'
                            ? 'bg-teal-50 text-teal-800 border-teal-200'
                            : ord.paymentMethod === 'card'
                            ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                            : 'bg-orange-50 text-orange-800 border-orange-200'
                        }`}
                      >
                        {ord.paymentMethod === 'upi' && <QrCode className="w-3 h-3 text-teal-600" />}
                        {ord.paymentMethod === 'card' && <CreditCard className="w-3 h-3 text-indigo-600" />}
                        {ord.paymentMethod === 'cash' && <Banknote className="w-3 h-3 text-orange-600" />}
                        <span>{ord.paymentMethod || 'UPI'}</span>
                      </span>
                    </td>
                    <td className="py-3 font-extrabold text-stone-900 text-right">
                      ₹{ord.total}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <ShowMore shown={Math.min(shown, filteredOrders.length)} total={filteredOrders.length} onMore={() => setShown((n) => n + LIST_STEP)} />
      </div>
    </div>
  );
};
