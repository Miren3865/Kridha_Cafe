import React, { useState } from 'react';
import { useCafe } from '../../context/CafeContext';
import {
  TrendingUp,
  ShoppingBag,
  Coins,
  ArrowUpRight,
} from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge';
import { OrderRows } from './AdminOrders';
import { TableStatus } from '../../types';
import { getCalendarDate } from '../../utils/dateUtils';

interface AdminDashboardProps {
  onNavigate: (tab: string) => void;
}

/** Every table's colour and word on the dashboard. */
const TABLE_LOOK: Record<TableStatus, { label: string; box: string }> = {
  available: { label: 'Free', box: 'bg-stone-50 text-emerald-700 ring-1 ring-stone-200' },
  occupied: { label: 'Active', box: 'bg-stone-900 text-amber-300' },
  preparing: { label: 'Active', box: 'bg-stone-900 text-amber-300' },
  ready: { label: 'Ready', box: 'bg-emerald-600 text-white' },
  served: { label: 'Served', box: 'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200' },
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigate }) => {
  const { orders, expenses, tables } = useCafe();

  const [currentPage, setCurrentPage] = useState(1);

  const today = getCalendarDate();

  // Today's completed orders (12 AM to 12 AM)
  const completedOrders = orders.filter((o) =>
    o.status === 'completed' &&
    (!o.date || o.date === today)
  );

  const todaySales = completedOrders.reduce((sum, o) => sum + o.total, 0);

  const activeOrders = orders.filter(
    (o) => o.status === 'new' || o.status === 'preparing' || o.status === 'ready' || o.status === 'served'
  );
  const activeOrdersCount = activeOrders.length;
  const todayOrdersCount = completedOrders.length;
  const avgOrderValue = todayOrdersCount > 0 ? Math.round(todaySales / todayOrdersCount) : 0;

  // Today's expenses
  const todayExpenses = expenses.filter(e => !e.date || e.date === today).reduce((sum, e) => sum + e.amount, 0);
  const estimatedNet = todaySales - todayExpenses;

  // Sales by the hour: 8 AM to 8 PM, and longer when something was sold earlier or later
  const byHour = new Array(24).fill(0);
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

    if (hour >= 0 && hour <= 23) byHour[hour] += o.total;
  });
  const soldAt = byHour.flatMap((amount, h) => (amount ? [h] : []));
  const firstHour = Math.min(8, ...soldAt);
  const hourlySales = byHour.slice(firstHour, Math.max(20, ...soldAt) + 1);
  const hourlyLabels = hourlySales.map((_, i) => {
    const h = firstHour + i;
    return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
  });
  const maxSaleHour = Math.max(...hourlySales, 1);

  const itemsPerPage = 5;
  const totalPages = Math.ceil(orders.length / itemsPerPage);
  // newest first: the bill number only goes up
  const newestFirst = [...orders].sort((a, b) => (b.billNumber ?? (Number(b.orderNumber) || 0)) - (a.billNumber ?? (Number(a.orderNumber) || 0)));
  const paginatedOrders = newestFirst.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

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

            <OrderRows orders={paginatedOrders} />
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-stone-50 text-[11px] uppercase tracking-wider text-stone-400 font-bold">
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
                          <StatusBadge status={ord.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-stone-100 flex items-center justify-between bg-stone-50/50 mt-auto">
              <span className="text-xs text-stone-500 font-medium">
                Showing {orders.length ? (currentPage - 1) * itemsPerPage + 1 : 0} to {Math.min(currentPage * itemsPerPage, orders.length)} of {orders.length} orders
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
                <div>
                  <h2 className="font-bold text-stone-800">Table Availability</h2>
                  <p className="mt-0.5 text-xs font-semibold text-emerald-700">{`${tables.filter((t) => t.status === 'available').length} of ${tables.length} free`}</p>
                </div>
                <button
                  onClick={() => onNavigate('tables')}
                  className="text-[11px] font-bold text-[#B45309] uppercase tracking-wider hover:underline"
                >
                  Floor Plan
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7 lg:grid-cols-4">
                {tables.map((tbl) => {
                  const look = TABLE_LOOK[tbl.status] ?? TABLE_LOOK.available;
                  return (
                    <button
                      key={tbl.id}
                      type="button"
                      onClick={() => onNavigate('pos')}
                      className={`flex min-h-16 flex-col items-center justify-center rounded-xl p-1.5 transition-transform hover:-translate-y-0.5 ${look.box}`}
                    >
                      <span className="text-base font-black leading-5" translate="no">{tbl.number}</span>
                      <span className="mt-0.5 text-[11px] font-bold leading-4">{look.label}</span>
                    </button>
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

        <div className="h-44 sm:h-48 flex items-end gap-1 sm:gap-4 pt-6 pb-2 px-1">
          {hourlyLabels.map((hour, idx) => {
            const amount = hourlySales[idx];
            const heightPercent = Math.round((amount / maxSaleHour) * 100);

            return (
              <div key={hour} className="flex-1 flex flex-col items-center group relative h-full justify-end cursor-pointer">
                <div className={`absolute -top-6 bg-amber-950/90 text-white text-[11px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap shadow-md z-10 pointer-events-none ${amount === maxSaleHour ? 'flex' : 'hidden group-hover:flex'}`}>
                  ₹{amount}
                </div>
                <div
                  style={{
                    height: `${heightPercent}%`,
                    animationDelay: `${idx * 45}ms`
                  }}
                  className="w-full bg-gradient-to-t from-amber-500 via-orange-400 to-amber-300 group-hover:from-amber-600 group-hover:to-orange-500 rounded-t-lg transition-all duration-300 shadow-2xs animate-bar-grow group-hover:scale-y-105"
                />
                <span className="text-[11px] sm:text-xs text-stone-500 font-medium mt-2 whitespace-nowrap group-hover:text-amber-800 transition-colors">
                  <span className={idx % 3 ? 'hidden sm:inline' : ''}>{hour}</span>
                  {idx % 3 !== 0 && <span className="sm:hidden" aria-hidden>&nbsp;</span>}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
