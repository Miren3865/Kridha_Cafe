import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, Crown, IndianRupee, Phone, Repeat, Search, ShoppingBag, Users, X } from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { Order } from '../../types';
import { getOrderItemImage } from '../../utils/menuImages';
import { useModalClose } from '../../hooks/useModalClose';

/** A customer, known by the mobile number they gave on the table QR menu. */
type Customer = {
  phone: string;
  name: string;
  orders: Order[];        // newest first
  visits: number;         // days they came
  spent: number;          // not counting cancelled orders
  firstVisit: string;     // YYYY-MM-DD
  lastVisit: string;
  favourites: { name: string; qty: number; sample: Order['items'][number] }[];
};

type SortKey = 'recent' | 'visits' | 'spent';

const day = (o: Order) => o.tokenDate ?? o.date;
const money = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const niceDate = (d: string) => {
  const [y, m, dd] = d.split('-').map(Number);
  if (!y) return d;
  return new Date(y, m - 1, dd).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};
const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '#';

export const AdminCustomers: React.FC = () => {
  const { orders, menuItems } = useCafe();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('recent');
  const [openPhone, setOpenPhone] = useState<string | null>(null);

  const customers = useMemo(() => {
    const byPhone = new Map<string, Order[]>();
    for (const o of orders) {
      const phone = (o.customerPhone || '').replace(/\D/g, '').slice(-10);
      if (phone.length !== 10) continue;
      if (!byPhone.has(phone)) byPhone.set(phone, []);
      byPhone.get(phone)!.push(o);
    }
    const list: Customer[] = [];
    for (const [phone, list0] of byPhone) {
      const sorted = [...list0].sort((a, b) => (day(b) + b.id).localeCompare(day(a) + a.id));
      const kept = sorted.filter((o) => o.status !== 'cancelled');
      if (kept.length === 0) continue; // only cancelled orders: never really came
      const named = sorted.find((o) => o.customerName && o.customerName !== phone && !/guest$/i.test(o.customerName));
      const days = new Set(kept.map(day));
      const counts = new Map<string, { name: string; qty: number; sample: Order['items'][number] }>();
      for (const o of kept) {
        for (const i of o.items) {
          const k = i.name.trim().toLowerCase();
          const c = counts.get(k) ?? { name: i.name, qty: 0, sample: i };
          c.qty += i.quantity;
          counts.set(k, c);
        }
      }
      const dates = [...days].sort();
      list.push({
        phone,
        name: named?.customerName || 'Guest',
        orders: sorted,
        visits: days.size,
        spent: kept.reduce((s, o) => s + (o.total || 0), 0),
        firstVisit: dates[0] ?? day(sorted[0]),
        lastVisit: dates[dates.length - 1] ?? day(sorted[0]),
        favourites: [...counts.values()].sort((a, b) => b.qty - a.qty).slice(0, 5),
      });
    }
    return list;
  }, [orders]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    const list = customers.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || (digits.length > 0 && c.phone.includes(digits))
    );
    return list.sort((a, b) =>
      sort === 'visits' ? b.visits - a.visits || b.spent - a.spent
      : sort === 'spent' ? b.spent - a.spent
      : b.lastVisit.localeCompare(a.lastVisit) || b.visits - a.visits
    );
  }, [customers, search, sort]);

  const stats = useMemo(() => {
    const month = new Date().toISOString().slice(0, 7);
    const repeat = customers.filter((c) => c.visits > 1).length;
    const visitsThisMonth = customers.reduce(
      (n, c) => n + new Set(c.orders.filter((o) => o.status !== 'cancelled' && day(o).startsWith(month)).map(day)).size,
      0
    );
    const allVisits = customers.reduce((n, c) => n + c.visits, 0);
    const allSpent = customers.reduce((n, c) => n + c.spent, 0);
    return { total: customers.length, repeat, visitsThisMonth, avg: allVisits ? allSpent / allVisits : 0 };
  }, [customers]);

  const open = customers.find((c) => c.phone === openPhone) || null;
  const topVisits = customers.reduce((m, c) => Math.max(m, c.visits), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">Customers</h2>
          <p className="text-xs text-stone-500">Every customer who ordered from the table QR menu: visits, orders and favourites</p>
        </div>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat icon={<Users className="h-5 w-5" />} label="Customers" value={String(stats.total)} tone="from-[#1d3a2b] to-[#0e1c15] text-white" />
        <Stat icon={<Repeat className="h-5 w-5" />} label="Came back" value={String(stats.repeat)} hint={stats.total ? `${Math.round((stats.repeat / stats.total) * 100)}% of customers` : undefined} />
        <Stat icon={<CalendarDays className="h-5 w-5" />} label="Visits this month" value={String(stats.visitsThisMonth)} />
        <Stat icon={<IndianRupee className="h-5 w-5" />} label="Spend per visit" value={money(stats.avg)} />
      </div>

      <div className="rounded-2xl bg-white p-4 sm:p-5 shadow-xs ring-1 ring-stone-200/90">
        {/* Search and sort */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-700/70" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or mobile number"
              className="w-full rounded-xl bg-stone-50 py-2.5 pl-10 pr-3 text-sm ring-1 ring-stone-200 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="kridha-switch shrink-0">
            {([['recent', 'Last visit'], ['visits', 'Most visits'], ['spent', 'Top spend']] as [SortKey, string][]).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSort(k)}
                className={`px-3.5 py-1.5 text-xs ${sort === k ? 'kridha-gold-flat' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {shown.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
              <Users className="h-6 w-6" />
            </span>
            <p className="font-bold text-stone-800">{customers.length ? 'No customer matches' : 'No customers yet'}</p>
            <p className="max-w-sm text-xs text-stone-500">
              {customers.length
                ? 'Try another name or number.'
                : 'Customers show here once they order from the table QR menu with their mobile number.'}
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  <th className="pb-2.5">Customer</th>
                  <th className="pb-2.5">Visits</th>
                  <th className="pb-2.5">Orders</th>
                  <th className="pb-2.5">Spent</th>
                  <th className="pb-2.5">Last visit</th>
                  <th className="pb-2.5">Favourite</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-stone-800">
                {shown.map((c) => (
                  <tr
                    key={c.phone}
                    onClick={() => setOpenPhone(c.phone)}
                    className="cursor-pointer transition-colors hover:bg-amber-50/60"
                  >
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-100 to-orange-100 text-sm font-black text-amber-900 ring-1 ring-amber-200">
                          {initials(c.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate font-bold text-stone-900">
                            {c.name}
                            {c.visits === topVisits && c.visits > 1 && <Crown className="h-3.5 w-3.5 text-amber-500" />}
                          </p>
                          <p className="font-mono text-xs text-stone-500">{c.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-black ${c.visits > 1 ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-stone-100 text-stone-600'}`}>
                        {c.visits}×
                      </span>
                    </td>
                    <td className="py-3 font-semibold">{c.orders.length}</td>
                    <td className="py-3 font-bold text-stone-900">{money(c.spent)}</td>
                    <td className="py-3 text-stone-600">{niceDate(c.lastVisit)}</td>
                    <td className="py-3">
                      {c.favourites[0] && (
                        <span className="inline-flex max-w-[220px] items-center gap-2 rounded-full bg-stone-50 py-1 pl-1 pr-3 ring-1 ring-stone-200">
                          <img src={getOrderItemImage(c.favourites[0].sample, menuItems)} alt="" className="h-6 w-6 rounded-full object-cover" />
                          <span className="truncate text-xs font-semibold">{c.favourites[0].name}</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {open && <CustomerPanel customer={open} menuItems={menuItems} onClose={() => setOpenPhone(null)} />}
    </div>
  );
};

const Stat: React.FC<{ icon: React.ReactNode; label: string; value: string; hint?: string; tone?: string }> = ({ icon, label, value, hint, tone }) => (
  <div className={`rounded-2xl p-4 shadow-xs ring-1 ring-stone-200/90 ${tone ? `bg-gradient-to-br ${tone}` : 'bg-white text-stone-900'}`}>
    <div className="flex items-center gap-2">
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tone ? 'bg-amber-400/20 text-amber-300' : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'}`}>
        {icon}
      </span>
      <span className={`text-[11px] font-bold uppercase tracking-wider ${tone ? 'text-white/60' : 'text-stone-500'}`}>{label}</span>
    </div>
    <p className="mt-3 text-2xl font-black tracking-tight">{value}</p>
    {hint && <p className="mt-0.5 text-xs text-stone-500">{hint}</p>}
  </div>
);

/** One customer: totals, favourites and every order, newest first. */
const CustomerPanel: React.FC<{
  customer: Customer;
  menuItems: ReturnType<typeof useCafe>['menuItems'];
  onClose: () => void;
}> = ({ customer: c, menuItems, onClose }) => {
  useModalClose(onClose);

  // orders by the day of the visit
  const visits = useMemo(() => {
    const m = new Map<string, Order[]>();
    for (const o of c.orders) {
      if (!m.has(day(o))) m.set(day(o), []);
      m.get(day(o))!.push(o);
    }
    return [...m.entries()];
  }, [c.orders]);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex justify-end bg-stone-950/40 backdrop-blur-[2px]" onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="staff-app flex h-full w-full max-w-xl flex-col bg-[#f6f1e6] shadow-2xl animate-modal-spring"
      >
        <div className="kridha-night relative px-6 pb-5 pt-6 text-white">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 rounded-xl bg-white/10 p-2 text-white/80 hover:bg-white/20"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-4">
            <span className="kridha-gold flex h-14 w-14 items-center justify-center rounded-2xl text-lg font-black">{initials(c.name)}</span>
            <div className="min-w-0">
              <h3 className="font-display truncate text-2xl font-semibold">{c.name}</h3>
              <a href={`tel:${c.phone}`} className="mt-0.5 flex items-center gap-1.5 font-mono text-sm text-amber-200/90 hover:text-amber-100">
                <Phone className="h-3.5 w-3.5" /> {c.phone}
              </a>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {[
              ['Visits', `${c.visits}`],
              ['Orders', `${c.orders.length}`],
              ['Spent', money(c.spent)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-white/[0.07] px-3 py-2.5 ring-1 ring-white/10">
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">{k}</p>
                <p className="mt-0.5 text-lg font-black">{v}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-white/55">
            First visit {niceDate(c.firstVisit)} · Last visit {niceDate(c.lastVisit)}
          </p>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
          {c.favourites.length > 0 && (
            <section>
              <h4 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-stone-500">Favourites</h4>
              <div className="flex flex-wrap gap-2">
                {c.favourites.map((f) => (
                  <span key={f.name} className="flex items-center gap-2 rounded-xl bg-white py-1.5 pl-1.5 pr-3 ring-1 ring-stone-200">
                    <img src={getOrderItemImage(f.sample, menuItems)} alt="" className="h-8 w-8 rounded-lg object-cover" />
                    <span className="text-xs font-bold text-stone-800">{f.name}</span>
                    <span className="rounded-md bg-[#14231c] px-1.5 py-0.5 text-[11px] font-black text-amber-300">×{f.qty}</span>
                  </span>
                ))}
              </div>
            </section>
          )}

          <section>
            <h4 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-stone-500">Visits</h4>
            <ol className="relative space-y-5 border-l-2 border-amber-200 pl-5">
              {visits.map(([d, list]) => (
                <li key={d} className="relative">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-amber-500 ring-4 ring-[#f6f1e6]" />
                  <p className="text-sm font-extrabold text-stone-900">{niceDate(d)}</p>
                  <div className="mt-2 space-y-2.5">
                    {list.map((o) => (
                      <div key={o.id} className="rounded-2xl bg-white p-3.5 shadow-xs ring-1 ring-stone-200">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="rounded-lg bg-[#14231c] px-2 py-1 font-black text-amber-300">
                            Token {o.tokenNumber ?? o.orderNumber}
                          </span>
                          <span className="font-semibold text-stone-700">{o.tableNumber}</span>
                          <span className="text-stone-400">· {o.createdAt}</span>
                          <StatusPill order={o} />
                          <span className="ml-auto text-sm font-black text-stone-900">{money(o.total)}</span>
                        </div>
                        <ul className="mt-2.5 space-y-1.5">
                          {o.items.map((i, k) => (
                            <li key={k} className="flex items-center gap-2.5 text-sm">
                              <img src={getOrderItemImage(i, menuItems)} alt="" className="h-8 w-8 rounded-lg object-cover" />
                              <span className="min-w-0 flex-1 truncate font-semibold text-stone-800">{i.name}</span>
                              <span className="text-xs font-bold text-stone-500">×{i.quantity}</span>
                              <span className="w-16 text-right text-xs font-semibold text-stone-600">{money(i.price * i.quantity)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="border-t border-stone-200 bg-white/70 px-6 py-3 text-xs text-stone-500 flex items-center gap-1.5">
          <ShoppingBag className="h-3.5 w-3.5 text-amber-700" /> Orders placed from the table QR menu with this mobile number
        </div>
      </aside>
    </div>,
    document.body
  );
};

const StatusPill: React.FC<{ order: Order }> = ({ order }) => {
  const map: Record<string, string> = {
    completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    cancelled: 'bg-rose-50 text-rose-700 ring-rose-200',
  };
  const label = order.status === 'completed' ? 'Paid' : order.status === 'cancelled' ? 'Cancelled' : 'In progress';
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${map[order.status] ?? 'bg-amber-50 text-amber-800 ring-amber-200'}`}>
      {label}
    </span>
  );
};
