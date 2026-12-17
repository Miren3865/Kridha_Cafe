import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Search, ShoppingBag, X } from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { useModalClose } from '../../hooks/useModalClose';
import { getCalendarDate, getYesterdayDate } from '../../utils/dateUtils';
import { getOrderItemImage, lightImage } from '../../utils/menuImages';
import { Order, OrderItem } from '../../types';
import { menuMatcher } from '../../utils/menuSearch';

interface ItemSale {
  key: string;
  name: string;
  category: string;
  image: string;
  quantity: number;
  income: number;
}

type SortBy = 'quantity' | 'income';

const HISTORY_DAYS = 30;

const itemKey = (item: OrderItem) => item.menuItemId || item.name;
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return getCalendarDate(d);
};
const formatDay = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

// How one item sold on each of the last 30 days, up to the chosen date
const ItemHistoryModal: React.FC<{ item: ItemSale; date: string; completed: Order[]; onClose: () => void }> = ({
  item,
  date,
  completed,
  onClose,
}) => {
  useModalClose(onClose);

  const days = useMemo(() => {
    const byDate = new Map<string, { quantity: number; income: number }>();
    for (let i = 0; i < HISTORY_DAYS; i++) byDate.set(addDays(date, -i), { quantity: 0, income: 0 });
    completed.forEach((order) => {
      const day = byDate.get(order.date);
      if (!day) return;
      order.items.forEach((it) => {
        if (itemKey(it) !== item.key) return;
        day.quantity += it.quantity;
        day.income += it.price * it.quantity;
      });
    });
    return [...byDate].map(([day, totals]) => ({ day, ...totals }));
  }, [completed, date, item.key]);

  const totalQuantity = days.reduce((sum, d) => sum + d.quantity, 0);
  const totalIncome = days.reduce((sum, d) => sum + d.income, 0);
  const maxQuantity = Math.max(...days.map((d) => d.quantity), 1);

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-stone-900/35 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-lg max-h-[88vh] flex flex-col shadow-2xl overflow-hidden animate-modal-spring"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-stone-100 bg-[#FAF7F2]/60 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-extrabold text-stone-900 text-base">{item.name}</h3>
            <p className="text-xs text-stone-500 mt-0.5">Last {HISTORY_DAYS} days, up to {formatDay(date)}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 p-5 pb-3">
          <div className="rounded-2xl border border-sky-200/90 bg-sky-50/60 p-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700">Sold</span>
            <div className="text-xl font-black text-sky-950">{totalQuantity}</div>
          </div>
          <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/60 p-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Income</span>
            <div className="text-xl font-black text-emerald-950">{rupees(totalIncome)}</div>
          </div>
        </div>

        <div className="overflow-y-auto px-5 pb-5 divide-y divide-stone-100">
          {days.map((d) => (
            <div key={d.day} className={`flex items-center gap-3 py-2.5 text-xs ${d.quantity ? 'text-stone-800' : 'text-stone-400'}`}>
              <span className="w-28 shrink-0 font-medium">{formatDay(d.day)}</span>
              <div className="flex-1 h-1.5 rounded-full bg-stone-100 overflow-hidden">
                <div className="h-full rounded-full bg-amber-500" style={{ width: `${(d.quantity / maxQuantity) * 100}%` }} />
              </div>
              <span className="w-14 text-right font-bold">{d.quantity ? `${d.quantity} sold` : '—'}</span>
              <span className="w-16 text-right font-extrabold">{d.quantity ? rupees(d.income) : '—'}</span>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
};

export const AdminItemSales: React.FC = () => {
  const { orders, menuItems } = useCafe();
  const today = getCalendarDate();
  const yesterday = getYesterdayDate();
  const [date, setDate] = useState(today);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('quantity');
  const [openItem, setOpenItem] = useState<ItemSale | null>(null);

  // Same rule as the Sales page: only completed (paid) orders count
  const completed = useMemo(() => orders.filter((o) => o.status === 'completed'), [orders]);

  const sales = useMemo(() => {
    const categoryById = new Map<string, string>(menuItems.map((m) => [m.id, m.category]));
    const byItem = new Map<string, ItemSale>();
    completed
      .filter((o) => o.date === date)
      .forEach((order) =>
        order.items.forEach((item) => {
          const key = itemKey(item);
          const sale: ItemSale = byItem.get(key) ?? {
            key,
            name: item.name,
            category: categoryById.get(item.menuItemId) ?? '',
            image: lightImage(getOrderItemImage(item, menuItems)),
            quantity: 0,
            income: 0,
          };
          sale.quantity += item.quantity;
          sale.income += item.price * item.quantity;
          byItem.set(key, sale);
        })
      );
    return [...byItem.values()];
  }, [completed, menuItems, date]);

  const totalQuantity = sales.reduce((sum, s) => sum + s.quantity, 0);
  const totalIncome = sales.reduce((sum, s) => sum + s.income, 0);
  const bestSeller = sales.reduce<ItemSale | null>((best, s) => (!best || s.quantity > best.quantity ? s : best), null);

  const query = search.trim().toLowerCase();
  const matches = menuMatcher(query);
  const rows = sales
    .filter((s) => matches(s) || s.category.toLowerCase().includes(query))
    .sort((a, b) => b[sortBy] - a[sortBy] || a.name.localeCompare(b.name));

  const quickDay = (label: string, value: string) => (
    <button
      onClick={() => setDate(value)}
      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
        date === value ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Header & day picker */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">ITEM SALES</h2>
          <p className="text-xs text-stone-500">How many of each item sold in a day, and its income</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {quickDay('Today', today)}
          {quickDay('Yesterday', yesterday)}
          <div className="flex items-center bg-white border border-stone-200 rounded-xl">
            <button onClick={() => setDate(addDays(date, -1))} aria-label="Previous day" className="p-2 text-stone-500 hover:text-stone-900">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              aria-label="Choose a day"
              value={date}
              max={today}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="text-xs font-semibold text-stone-800 bg-transparent focus:outline-hidden"
            />
            <button
              onClick={() => setDate(addDays(date, 1))}
              disabled={date >= today}
              aria-label="Next day"
              className="p-2 text-stone-500 hover:text-stone-900 disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Day summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-gradient-to-br from-emerald-50 via-emerald-50/40 to-teal-50/30 border border-emerald-200/90 rounded-2xl p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block mb-1">Total Income</span>
          <div className="text-2xl font-black text-emerald-950">{rupees(totalIncome)}</div>
        </div>
        <div className="bg-gradient-to-br from-sky-50 via-sky-50/40 to-blue-50/30 border border-sky-200/90 rounded-2xl p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700 block mb-1">Items Sold</span>
          <div className="text-2xl font-black text-sky-950">{totalQuantity}</div>
        </div>
        <div className="bg-gradient-to-br from-indigo-50 via-indigo-50/40 to-purple-50/30 border border-indigo-200/90 rounded-2xl p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 block mb-1">Different Items</span>
          <div className="text-2xl font-black text-indigo-950">{sales.length}</div>
        </div>
        <div className="bg-gradient-to-br from-amber-50 via-amber-50/40 to-orange-50/30 border border-amber-200/90 rounded-2xl p-4 shadow-sm min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 block mb-1">Best Seller</span>
          <div className="text-base font-black text-amber-950 leading-8 truncate" title={bestSeller?.name}>
            {bestSeller ? bestSeller.name : '—'}
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-extrabold text-stone-900 text-base">{formatDay(date)}</h3>
            <p className="text-xs text-stone-400">Completed orders only. Click an item to see its last {HISTORY_DAYS} days.</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-stone-200 flex-1 sm:w-52">
              <Search className="w-4 h-4 text-stone-400 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item..."
                className="text-xs text-stone-800 bg-transparent w-full min-w-0 focus:outline-hidden"
              />
            </div>
            <div className="flex bg-stone-100 p-1 rounded-xl border border-stone-200 shrink-0">
              {(['quantity', 'income'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSortBy(s)}
                  title={`Highest ${s} first`}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold ${sortBy === s ? 'bg-white text-amber-900 shadow-2xs' : 'text-stone-500'}`}
                >
                  {s === 'quantity' ? 'Qty' : 'Income'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="py-14 text-center">
            <ShoppingBag className="w-8 h-8 text-stone-300 mx-auto" />
            <p className="text-sm font-bold text-stone-600 mt-3">{sales.length ? 'No item matches your search' : 'No items sold on this day'}</p>
          </div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm max-sm:[&_th]:px-1.5 max-sm:[&_td]:px-1.5">
            <thead>
              <tr className="border-b border-stone-200 text-stone-400 font-semibold uppercase text-[11px] tracking-wider">
                <th className="pb-2.5">Item</th>
                <th className="pb-2.5 hidden md:table-cell">Category</th>
                <th className="pb-2.5 text-right">Sold</th>
                <th className="pb-2.5 text-right">Income</th>
                <th className="pb-2.5 text-right hidden md:table-cell">Share of income</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-stone-800">
              {rows.map((s) => (
                <tr key={s.key} onClick={() => setOpenItem(s)} className="hover:bg-amber-50/50 cursor-pointer transition-colors">
                  <td className="py-2.5 whitespace-normal">
                    <button type="button" className="flex items-center gap-3 text-left cursor-pointer">
                      <img src={s.image} alt="" loading="lazy" className="w-10 h-10 rounded-xl object-cover border border-stone-200 shrink-0" />
                      <span className="font-bold text-stone-900">{s.name}</span>
                    </button>
                  </td>
                  <td className="py-2.5 text-stone-500 text-xs hidden md:table-cell">{s.category || '—'}</td>
                  <td className="py-2.5 text-right font-extrabold">{s.quantity}</td>
                  <td className="py-2.5 text-right font-extrabold text-emerald-800">{rupees(s.income)}</td>
                  <td className="py-2.5 text-right text-stone-500 hidden md:table-cell">
                    {totalIncome > 0 ? `${((s.income / totalIncome) * 100).toFixed(1)}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            {!query && (
              <tfoot>
                <tr className="border-t-2 border-stone-200 font-black text-stone-900">
                  <td className="pt-3">Total</td>
                  <td className="hidden md:table-cell" />
                  <td className="pt-3 text-right">{totalQuantity}</td>
                  <td className="pt-3 text-right">{rupees(totalIncome)}</td>
                  <td className="hidden md:table-cell" />
                </tr>
              </tfoot>
            )}
          </table>
        )}
      </div>

      {openItem && <ItemHistoryModal item={openItem} date={date} completed={completed} onClose={() => setOpenItem(null)} />}
    </div>
  );
};
