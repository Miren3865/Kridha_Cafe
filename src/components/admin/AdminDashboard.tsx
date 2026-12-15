import React, { useState } from 'react';
import { useCafe } from '../../context/CafeContext';
import {
  TrendingUp,
  ShoppingBag,
  Coins,
  ArrowUpRight,
} from 'lucide-react';
import { getCafeBusinessDate, getCafeYesterdayDate } from '../../utils/dateUtils';

interface AdminDashboardProps {
  onNavigate: (tab: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigate }) => {
  const { orders, expenses, tables } = useCafe();

  const [currentPage, setCurrentPage] = useState(1);

  const todayBusinessDate = getCafeBusinessDate();
  // When it is after 5 PM, orders placed during this calendar day (before 5 PM)
  // belong to yesterday's business date, but orders placed AFTER 5 PM today belong
  // to today's business date (i.e. tomorrow's calendar date per the date utility).
  // So we need to also include orders whose o.date equals the current calendar day.
  const calendarToday = new Date();
  const calendarTodayStr = `${calendarToday.getFullYear()}-${String(calendarToday.getMonth() + 1).padStart(2, '0')}-${String(calendarToday.getDate()).padStart(2, '0')}`;

  // Completed orders for current cafe business cycle (5 PM to 5 AM)
  // Include both todayBusinessDate AND calendarToday so that orders placed any time
  // today (before AND after the 5 PM cutoff) show on today's dashboard.
  const completedOrders = orders.filter((o) =>
    o.status === 'completed' &&
    (!o.date || o.date === todayBusinessDate || o.date === calendarTodayStr)
  );

  const todaySales = completedOrders.reduce((sum, o) => sum + o.total, 0);

  const activeOrders = orders.filter(
    (o) => o.status === 'new' || o.status === 'preparing' || o.status === 'ready' || o.status === 'served'
  );
  const activeOrdersCount = activeOrders.length;
  const todayOrdersCount = completedOrders.length;
  const avgOrderValue = todayOrdersCount > 0 ? Math.round(todaySales / todayOrdersCount) : 0;

  // Today's expenses for current cafe business cycle
  const todayExpenses = expenses.filter(e => !e.date || e.date === todayBusinessDate || e.date === calendarTodayStr).reduce((sum, e) => sum + e.amount, 0);
  const estimatedNet = todaySales - todayExpenses;

  // Hourly Sales Data for Chart (8 AM to 8 PM)
  const hourlyLabels = [
    '8 AM',
    '9 AM',
    '10 AM',
    '11 AM',
    '12 PM',
    '1 PM',
    '2 PM',
    '3 PM',
    '4 PM',
    '5 PM',
    '6 PM',
    '7 PM',
    '8 PM',
  ];

  const hourlySales = new Array(13).fill(0);
  completedOrders.forEach((o) => {
    const timeStr = o.completedAt || o.createdAt;
    if (!timeStr) return;

    let hour = -1;
    if (timeStr.includes('T') || timeStr.includes('-')) {
      const d = new Date(timeStr);
      if (!isNaN(d.getTime())) hour = d.getHours();
    } else {
      const match = timeStr.match(/(\d+):/);
      if (match) {
        let h = parseInt(match[1], 10);
        if (timeStr.toUpperCase().includes('PM') && h < 12) h += 12;
        if (timeStr.toUpperCase().includes('AM') && h === 12) h = 0;
        hour = h;
      }
    }

    if (hour >= 8 && hour <= 20) {
      hourlySales[hour - 8] += o.total;
    }
  });
  const maxSaleHour = Math.max(...hourlySales, 1);

  const itemsPerPage = 5;
  const totalPages = Math.ceil(orders.length / itemsPerPage);
  const paginatedOrders = orders.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Dashboard Header & Filters */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">DASHBOARD</h2>
          <p className="text-xs text-stone-500">Overview of today's cafe operations and metrics</p>
        </div>

      </div>

      {/* Top Section: Multi-colored Pastel Cafe Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Today's Sales - Matcha / Fresh Sage */}
        <div className="col-span-1 bg-gradient-to-br from-emerald-50/80 via-teal-50/40 to-white p-5 rounded-2xl border border-emerald-200/80 shadow-2xs card-interactive animate-page-enter stagger-1 group">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Today's Sales</p>
            <div className="w-7 h-7 rounded-lg bg-emerald-100/80 flex items-center justify-center text-emerald-700 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black mt-2 text-stone-900">₹{todaySales.toLocaleString()}</p>
          <p className="text-xs text-emerald-700/90 font-medium mt-1">Based on completed orders</p>
        </div>

        {/* Active Orders - Sky Breeze */}
        <div className="col-span-1 bg-gradient-to-br from-sky-50/80 via-blue-50/40 to-white p-5 rounded-2xl border border-sky-200/80 shadow-2xs card-interactive animate-page-enter stagger-2 group">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-sky-800 uppercase tracking-wider">Active Orders</p>
            <div className="w-7 h-7 rounded-lg bg-sky-100/80 flex items-center justify-center text-sky-700 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
              <ShoppingBag className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black mt-2 text-stone-900">{activeOrdersCount}</p>
          <p className="text-xs text-sky-700/90 font-medium mt-1">Orders in progress</p>
        </div>

        {/* Estimated Net Profit - Honey Caramel */}
        <div className="col-span-2 lg:col-span-1 bg-gradient-to-br from-amber-50/80 via-yellow-50/40 to-white p-5 rounded-2xl border border-amber-200/80 shadow-2xs card-interactive animate-page-enter stagger-3 group">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-amber-800 uppercase tracking-wider">Est. Net Profit</p>
            <div className="w-7 h-7 rounded-lg bg-amber-100/80 flex items-center justify-center text-amber-700 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
              <Coins className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className={`text-2xl sm:text-3xl font-black mt-2 ${estimatedNet < 0 ? 'text-rose-600' : 'text-stone-900'}`}>
            {estimatedNet < 0 ? '-' : ''}₹{Math.abs(estimatedNet).toLocaleString()}
          </p>
          <p className="text-xs text-amber-700/90 font-medium mt-1">Expenses: ₹{todayExpenses.toLocaleString()}</p>
        </div>
      </div>

      {/* Main Grid: Orders Table + Table Availability */}
      <div className="flex flex-col lg:flex-row gap-6 items-stretch">
        {/* Left Column (Col 8) */}
        <div className="w-full lg:w-2/3 flex flex-col gap-6">
          {/* Recent Live Orders Table */}
          <div className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs overflow-hidden flex flex-col">
            <div className="p-5 border-b border-stone-100 flex justify-between items-center bg-[#FAF7F2]/60">
              <h2 className="font-extrabold text-stone-900 text-sm">Recent Live Orders</h2>
              <button
                onClick={() => onNavigate('orders')}
                className="text-xs font-bold text-amber-700 hover:text-amber-900 uppercase tracking-wider hover:underline"
              >
                View All Orders
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-stone-50 text-[10px] uppercase tracking-wider text-stone-400 font-bold">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Table</th>
                    <th className="px-5 py-3">Waiter</th>
                    <th className="px-5 py-3">Items</th>
                    <th className="px-5 py-3">Total</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-sm">
                  {paginatedOrders.map((ord) => {
                    const summary = ord.items
                      .map((it) => `${it.quantity}x ${it.name}`)
                      .slice(0, 2)
                      .join(', ');
                    const hasMore = ord.items.length > 2;

                    return (
                      <tr key={ord.id} className="hover:bg-stone-50/60 transition-colors">
                        <td className="px-5 py-4 font-bold text-stone-900 font-mono">
                          {ord.orderNumber}
                        </td>
                        <td className="px-5 py-4 text-stone-700">{ord.tableNumber}</td>
                        <td className="px-5 py-4 text-stone-600">{ord.waiterName}</td>
                        <td className="px-5 py-4 text-stone-600 max-w-[180px] truncate" title={summary}>
                          {summary}
                          {hasMore && '...'}
                        </td>
                        <td className="px-5 py-4 font-semibold text-stone-900">₹{ord.total}</td>
                        <td className="px-5 py-4">
                          {ord.status === 'ready' && (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-green-100 text-green-700 uppercase">
                              Ready
                            </span>
                          )}
                          {ord.status === 'served' && (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 uppercase">
                              Served
                            </span>
                          )}
                          {ord.status === 'preparing' && (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 uppercase">
                              Preparing
                            </span>
                          )}
                          {ord.status === 'new' && (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 uppercase">
                              New
                            </span>
                          )}
                          {ord.status === 'completed' && (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-stone-100 text-stone-600 uppercase">
                              Done
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-stone-100 flex items-center justify-between bg-stone-50/50 mt-auto">
              <span className="text-xs text-stone-500 font-medium">
                Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, orders.length)} of {orders.length} orders
              </span>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 text-xs font-bold text-stone-600 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages || totalPages === 0}
                  className="px-3 py-1.5 text-xs font-bold text-stone-600 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Table Availability */}
        <div className="w-full lg:w-1/3 flex flex-col gap-6">
          {/* Table Availability Card */}
                      <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-stone-800">Table Availability</h2>
                <button
                  onClick={() => onNavigate('tables')}
                  className="text-[11px] font-bold text-[#B45309] uppercase tracking-wider hover:underline"
                >
                  Floor Plan
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {tables.slice(0, 6).map((tbl) => {
                  const isReady = tbl.status === 'ready';
                  const isServed = tbl.status === 'served';
                  const isActive = tbl.status === 'occupied' || tbl.status === 'preparing';

                  if (isReady) {
                    return (
                      <div
                        key={tbl.id}
                        className="aspect-square rounded-xl border border-emerald-500 bg-emerald-50 flex flex-col items-center justify-center p-2"
                      >
                        <p className="text-[10px] font-bold text-emerald-800">{tbl.number}</p>
                        <p className="text-[10px] font-bold text-emerald-700 uppercase mt-1">Ready</p>
                      </div>
                    );
                  }

                  if (isServed) {
                    return (
                      <div
                        key={tbl.id}
                        className="aspect-square rounded-xl border border-indigo-300 bg-indigo-50 flex flex-col items-center justify-center p-2"
                      >
                        <p className="text-[10px] font-bold text-indigo-900">{tbl.number}</p>
                        <p className="text-[10px] font-bold text-indigo-700 uppercase mt-1">Served</p>
                      </div>
                    );
                  }

                  if (isActive) {
                    return (
                      <div
                        key={tbl.id}
                        className="aspect-square rounded-xl border border-stone-200 bg-stone-900 text-white flex flex-col items-center justify-center p-2"
                      >
                        <p className="text-[10px] font-bold text-stone-400">{tbl.number}</p>
                        <p className="text-[10px] font-bold text-orange-400 uppercase mt-1">Active</p>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={tbl.id}
                      className="aspect-square rounded-xl border border-stone-100 bg-stone-50 flex flex-col items-center justify-center p-2"
                    >
                      <p className="text-[10px] font-bold text-stone-400">{tbl.number}</p>
                      <p className="text-[10px] font-bold text-green-600 uppercase mt-1">Free</p>
                    </div>
                  );
                })}
              </div>
            </div>
        </div>
      </div>

      {/* Hourly Sales Chart */}
      <div className="bg-gradient-to-br from-white via-[#FCFAF5] to-amber-50/20 border border-stone-200/90 shadow-2xs rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-extrabold text-stone-900 text-base">Sales Velocity</h3>
            <p className="text-xs text-stone-500">Hourly operational transaction volume</p>
          </div>
          <button
            onClick={() => onNavigate('sales')}
            className="text-xs font-bold text-amber-700 hover:text-amber-900 uppercase tracking-wider hover:underline flex items-center space-x-1"
          >
            <span>Sales Analytics</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="h-44 sm:h-48 flex items-end gap-2 sm:gap-4 pt-6 pb-2 px-1">
          {hourlyLabels.map((hour, idx) => {
            const amount = hourlySales[idx];
            const heightPercent = Math.round((amount / maxSaleHour) * 100);

            return (
              <div key={hour} className="flex-1 flex flex-col items-center group relative h-full justify-end cursor-pointer">
                <div className="absolute -top-7 hidden group-hover:flex bg-amber-950/90 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap shadow-md z-10 animate-modal-spring pointer-events-none">
                  ₹{amount}
                </div>
                <div
                  style={{
                    height: `${heightPercent}%`,
                    animationDelay: `${idx * 45}ms`
                  }}
                  className="w-full bg-gradient-to-t from-amber-500 via-orange-400 to-amber-300 group-hover:from-amber-600 group-hover:to-orange-500 rounded-t-lg transition-all duration-300 shadow-2xs animate-bar-grow group-hover:scale-y-105"
                />
                <span className="text-[10px] sm:text-xs text-stone-400 font-medium mt-2 whitespace-nowrap group-hover:text-amber-800 transition-colors">
                  {hour}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
