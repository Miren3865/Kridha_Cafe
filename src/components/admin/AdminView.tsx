import React, { useEffect, useState } from 'react';
import { useModalClose } from '../../hooks/useModalClose';
import { goBack, goTo, useOpenTable, useStaffPath, useTableInPath } from '../../hooks/useStaffPath';
import { CafeLogo } from '../common/CafeLogo';
import { useCafe } from '../../context/CafeContext';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { AdminDashboard } from './AdminDashboard';
import { AdminOrders } from './AdminOrders';
import { AdminSales } from './AdminSales';
import { AdminItemSales } from './AdminItemSales';
import { AdminExpenses } from './AdminExpenses';
import { AdminMenu } from './AdminMenu';
import { AdminTables } from './AdminTables';
import { AdminUsers } from './AdminUsers';
import { AdminReports } from './AdminReports';
import { AdminSettings } from './AdminSettings';
import { WaiterHome } from '../waiter/WaiterHome';
import { WaiterActiveOrders } from '../waiter/WaiterActiveOrders';
import { WaiterOrderTaking } from '../waiter/WaiterOrderTaking';
import {
  LayoutDashboard,
  ClipboardList,
  TrendingUp,
  Receipt,
  ShoppingBag,
  UtensilsCrossed,
  Grid,
  Users,
  BarChart3,
  Settings,
  Monitor,
  Map,
  Menu as MenuIcon,
  X,
  LogOut,
  ChevronsLeft,
  ChevronsRight,
  ChefHat,
  Contact,
  Palette,
} from 'lucide-react';
import { AdminTheme } from './AdminTheme';
import { AdminCustomers } from './AdminCustomers';
import { KitchenBoard } from '../kitchen/KitchenView';

const ADMIN_TABS = ['dashboard', 'pos', 'orders', 'kitchen', 'customers', 'sales', 'item-sales', 'expenses', 'menu', 'tables', 'theme', 'users', 'reports', 'settings'] as const;
type AdminTab = (typeof ADMIN_TABS)[number];

export const AdminView: React.FC = () => {
  const { currentUser, logout, orders, tables, showConfirm } = useCafe();
  const [page, sub, tableId] = useStaffPath('admin') ?? [];
  const inAddress = ADMIN_TABS.find((t) => t === page);
  // without a page in the address: the one this PC had open last (it may no longer exist)
  const activeTab: AdminTab = inAddress ?? ADMIN_TABS.find((t) => t === localStorage.getItem('adminActiveTab')) ?? 'dashboard';
  useEffect(() => {
    if (!inAddress) goTo(`/admin/${activeTab}`, true);
    localStorage.setItem('adminActiveTab', activeTab);
    window.scrollTo(0, 0); // the new page starts at its top, not where the last one was left
  }, [inAddress, activeTab]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useModalClose(() => setMobileMenuOpen(false), mobileMenuOpen);
  // Wide screens only: the sidebar can shrink to its icons, and stays as it was left.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('adminSidebarCollapsed') === '1');
  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem('adminSidebarCollapsed', c ? '0' : '1');
      return !c;
    });
  };
  const c = collapsed;
  const posSubTab = sub === 'orders' ? 'orders' : 'floor';
  const setPosSubTab = (tab: 'floor' | 'orders') => goTo(tab === 'orders' ? '/admin/pos/orders' : '/admin/pos');
  const posSelectedTable = useTableInPath(activeTab === 'pos' && sub === 'table' ? tableId : undefined, tables);
  const openPosTable = useOpenTable('/admin/pos');

  // Badge indicators
  const activeOrdersCount = orders.filter(
    (o) => o.status === 'new' || o.status === 'preparing' || o.status === 'ready'
  ).length;
  const counterActiveOrdersCount = orders.filter(
    (o) => o.status !== 'completed' && o.status !== 'cancelled' && o.status !== 'served'
  ).length;

  // grouped only to make the menu easier to scan; the order of the pages is unchanged
  const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ReactNode; group: string; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-[18px] h-[18px]" />, group: 'Service' },
    { id: 'pos', label: 'Counter POS', icon: <Monitor className="w-[18px] h-[18px]" />, group: 'Service', badge: counterActiveOrdersCount > 0 ? counterActiveOrdersCount : undefined },
    { id: 'orders', label: 'Orders', icon: <ClipboardList className="w-[18px] h-[18px]" />, group: 'Service', badge: activeOrdersCount > 0 ? activeOrdersCount : undefined },
    { id: 'kitchen', label: 'Kitchen', icon: <ChefHat className="w-[18px] h-[18px]" />, group: 'Service' },
    { id: 'customers', label: 'Customers', icon: <Contact className="w-[18px] h-[18px]" />, group: 'Service' },
    { id: 'sales', label: 'Sales', icon: <TrendingUp className="w-[18px] h-[18px]" />, group: 'Money' },
    { id: 'item-sales', label: 'Item Sales', icon: <ShoppingBag className="w-[18px] h-[18px]" />, group: 'Money' },
    { id: 'expenses', label: 'Expenses', icon: <Receipt className="w-[18px] h-[18px]" />, group: 'Money' },
    { id: 'menu', label: 'Menu', icon: <UtensilsCrossed className="w-[18px] h-[18px]" />, group: 'Setup' },
    { id: 'tables', label: 'Tables', icon: <Grid className="w-[18px] h-[18px]" />, group: 'Setup' },
    { id: 'theme', label: 'Customer Theme', icon: <Palette className="w-[18px] h-[18px]" />, group: 'Setup' },
    { id: 'users', label: 'Users', icon: <Users className="w-[18px] h-[18px]" />, group: 'Setup' },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="w-[18px] h-[18px]" />, group: 'More' },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-[18px] h-[18px]" />, group: 'More' },
  ];

  const handleTabSelect = (tab: AdminTab) => {
    goTo(`/admin/${tab}`);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen kridha-page flex flex-col md:flex-row">
      {/* Mobile Top bar */}
      <div className="md:hidden kridha-night text-white px-4 py-3 flex items-center justify-between sticky top-0 z-30 shadow-lg">
        <div className="flex items-center space-x-2.5">
          <CafeLogo className="w-10 h-10" ring="ring-2 ring-amber-300/60" />
          <div>
            <span className="kridha-wordmark text-2xl leading-none block">Kridha</span>
            <span className="text-[11px] text-amber-200/70 block uppercase tracking-[0.3em] font-bold">Admin</span>
          </div>
        </div>

        <LanguageSwitch className="ml-auto mr-2.5" />
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15 text-amber-100"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <MenuIcon className="w-5 h-5" />}
        </button>
      </div>

      {/* Phones: a touch beside the open menu closes it */}
      {mobileMenuOpen && <div aria-hidden onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 z-[35] bg-black/55 backdrop-blur-[2px] md:hidden" />}

      {/* Sidebar */}
      <aside
        className={`kridha-night fixed md:sticky top-0 left-0 z-40 h-[100dvh] md:h-screen w-72 md:w-64 ${c ? 'md:w-[84px]' : ''} text-[#c9d6ce] flex flex-col transition-[transform,width] duration-200 ease-in-out shadow-2xl md:shadow-[8px_0_30px_-18px_rgba(0,0,0,0.6)] ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Collapse / expand (wide screens) */}
        <button
          type="button"
          onClick={toggleCollapsed}
          title={c ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={c ? 'Expand sidebar' : 'Collapse sidebar'}
          className="kridha-gold absolute -right-3.5 top-9 z-50 hidden md:flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-[#f6f1e6] transition-transform hover:scale-110"
        >
          {c ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </button>

        {/* Brand */}
        <div className={`pt-6 pb-5 hidden md:flex items-center gap-3 ${c ? 'justify-center px-2' : 'px-5'}`}>
          <CafeLogo className={c ? 'w-11 h-11' : 'w-12 h-12'} ring="ring-2 ring-amber-300/60" />
          <div className={c ? 'hidden' : ''}>
            <p className="kridha-wordmark text-[2rem] leading-none">Kridha</p>
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.25em] text-amber-200/70 mt-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Admin
            </p>
          </div>
        </div>
        <div className="mx-5 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent hidden md:block" />

        <nav className={`flex-1 overflow-y-auto no-scrollbar py-4 ${c ? 'md:px-2.5 px-3' : 'px-3'}`}>
          {NAV_ITEMS.map((item, index) => {
            const isActive = activeTab === item.id;
            const firstOfGroup = index === 0 || NAV_ITEMS[index - 1].group !== item.group;

            return (
              <React.Fragment key={item.id}>
                {firstOfGroup && (
                  <p className={`px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#7f978a] ${index === 0 ? '' : 'pt-4'} ${c ? 'md:hidden' : ''}`}>
                    {item.group}
                  </p>
                )}
                {firstOfGroup && c && index > 0 && <div className="hidden md:block mx-3 my-3 h-px bg-white/10" />}
                <button
                  id={`admin-nav-${item.id}`}
                  onClick={() => handleTabSelect(item.id)}
                  title={c ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative w-full flex items-center justify-between ${c ? 'md:justify-center md:px-0' : ''} px-3.5 py-3 md:py-2.5 my-0.5 rounded-2xl text-[13px] transition-all ${
                    isActive
                      ? 'kridha-gold font-extrabold'
                      : 'text-[#b9c9bf] hover:text-white hover:bg-white/[0.06] font-semibold'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className={isActive ? 'text-[#10201a]' : 'text-amber-200/60 group-hover:text-amber-200'}>{item.icon}</span>
                    <span className={c ? 'md:hidden' : ''}>{item.label}</span>
                  </span>

                  {item.badge !== undefined && (
                    <span
                      className={`${c ? 'md:absolute md:-top-1 md:right-1.5 md:min-w-4 md:px-1 md:py-0 md:text-[11px]' : ''} min-w-5 px-1.5 py-0.5 rounded-full text-[11px] font-black text-center ${
                        isActive ? 'bg-[#10201a] text-[#f4d58d]' : 'bg-amber-400/90 text-[#10201a]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* User and sign out */}
        <div className="p-3">
          <div className={`mb-2.5 hidden md:flex ${c ? 'justify-center' : ''}`}>
            <LanguageSwitch iconOnly={c} className={c ? '' : 'w-full justify-center'} />
          </div>
          <div className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-white/[0.06] ring-1 ring-white/10 ${c ? 'md:flex-col md:px-1.5' : ''}`}>
            <div className="flex items-center gap-2.5 min-w-0" title={c ? currentUser?.name : undefined}>
              <div className="w-9 h-9 shrink-0 rounded-full kridha-gold flex items-center justify-center text-xs font-black">
                {currentUser?.name?.slice(0, 2).toUpperCase() || 'AD'}
              </div>
              <div className={`text-left min-w-0 ${c ? 'md:hidden' : ''}`}>
                <p className="text-xs font-bold text-white leading-tight truncate">
                  {currentUser?.name || 'Administrator'}
                </p>
                <span className="block text-[11px] text-[#8fa79b] truncate">{currentUser?.email || 'admin@cafe.demo'}</span>
              </div>
            </div>

            <button
              onClick={() => {
                showConfirm(
                  'Logout',
                  'Are you sure you want to sign out?',
                  () => logout(),
                  { isDestructive: true, confirmText: 'Sign Out' }
                );
              }}
              className="p-2 rounded-xl text-[#a9beb2] hover:text-rose-200 hover:bg-rose-500/20 transition-colors"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        className={`flex-1 min-w-0 ${
          activeTab === 'pos' || activeTab === 'kitchen'
            ? 'p-0 flex flex-col h-[calc(100dvh-65px)] md:h-screen overflow-hidden bg-[#f6f1e6]'
            : activeTab === 'theme'
            ? 'px-3 py-4 sm:p-8' // the window scrolls, so the preview can stay in view
            : 'px-3 py-4 sm:p-8 overflow-y-auto'
        }`}
      >
        {activeTab === 'dashboard' && <AdminDashboard onNavigate={(t) => handleTabSelect(t as AdminTab)} />}
        {activeTab === 'pos' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {posSelectedTable ? (
              <WaiterOrderTaking
                table={posSelectedTable}
                onBack={() => goBack('/admin/pos')}
                onOrderSent={() => goTo('/admin/pos/orders', true)}
              />
            ) : (
              <>
                {/* Counter POS Sub-navigation Bar */}
                <div className="bg-white/80 backdrop-blur border-b border-stone-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shrink-0">
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-stone-900 tracking-tight">
                      Counter PC Order Terminal
                    </h2>
                    <p className="hidden sm:block text-[11px] text-stone-500">
                      Select any table to place a counter order or manage active tickets
                    </p>
                  </div>

                  <div className="kridha-switch">
                    <button
                      type="button"
                      onClick={() => setPosSubTab('floor')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                        posSubTab === 'floor'
                          ? 'kridha-gold-flat'
                          : ''
                      }`}
                    >
                      <Map className="w-3.5 h-3.5" />
                      <span>Floor Map</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPosSubTab('orders')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                        posSubTab === 'orders'
                          ? 'kridha-gold-flat'
                          : ''
                      }`}
                    >
                      <ClipboardList className="w-3.5 h-3.5" />
                      <span>Active Orders</span>
                      {counterActiveOrdersCount > 0 && (
                        <span className="px-1.5 py-0.5 bg-amber-600 text-white rounded-full text-[11px] font-black leading-none">
                          {counterActiveOrdersCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {posSubTab === 'floor' ? (
                  <WaiterHome
                    hideHeader
                    onSelectTable={openPosTable}
                    onNavigateToOrders={() => setPosSubTab('orders')}
                    onNavigateToTables={() => handleTabSelect('tables')}
                    onNavigateToProfile={() => handleTabSelect('settings')}
                  />
                ) : (
                  <WaiterActiveOrders hideHeader />
                )}
              </>
            )}
          </div>
        )}
        {activeTab === 'orders' && <AdminOrders />}
        {activeTab === 'kitchen' && <KitchenBoard inAdmin />}
        {activeTab === 'customers' && <AdminCustomers />}
        {activeTab === 'sales' && <AdminSales />}
        {activeTab === 'item-sales' && <AdminItemSales />}
        {activeTab === 'expenses' && <AdminExpenses />}
        {activeTab === 'menu' && <AdminMenu />}
        {activeTab === 'tables' && <AdminTables />}
        {activeTab === 'theme' && <AdminTheme />}
        {activeTab === 'users' && <AdminUsers />}
        {activeTab === 'reports' && <AdminReports />}
        {activeTab === 'settings' && <AdminSettings />}
      </main>
    </div>
  );
};
