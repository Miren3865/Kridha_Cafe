import React, { useEffect } from 'react';
import { useCafe } from '../../context/CafeContext';
import { goBack, goTo, useOpenTable, useStaffPath, useTableInPath } from '../../hooks/useStaffPath';
import { WaiterHome } from './WaiterHome';
import { WaiterActiveOrders } from './WaiterActiveOrders';
import { WaiterTables } from './WaiterTables';
import { WaiterProfile } from './WaiterProfile';
import { WaiterOrderTaking } from './WaiterOrderTaking';
import { WaiterHeader, CounterTab } from './WaiterHeader';
import { Home, ClipboardList, Grid } from 'lucide-react';

const TABS: CounterTab[] = ['home', 'orders', 'tables', 'profile'];
const setActiveTab = (tab: CounterTab) => goTo(`/waiter/${tab}`);

export const WaiterView: React.FC = () => {
  const { isMobileFrame, orders, tables } = useCafe();
  const [page, tableId] = useStaffPath('waiter') ?? [];
  const activeTab = TABS.find((t) => t === page) ?? 'home';
  const known = page === activeTab || (page === 'table' && !!tableId);
  useEffect(() => {
    if (!known) goTo('/waiter/home', true);
  }, [known]);
  const activeTableForOrder = useTableInPath(page === 'table' ? tableId : undefined, tables);
  const handleSelectTable = useOpenTable('/waiter');

  // Active orders badge count (including served & ready)
  const activeOrdersCount = orders.filter(
    (o) => o.status === 'new' || o.status === 'preparing' || o.status === 'ready' || o.status === 'served'
  ).length;

  const handleOrderSent = () => {
    goTo('/waiter/orders', true); // Jump straight to active orders so waiter sees it!
  };

  // The actual waiter UI content
  const waiterContent = (
    <div className="flex-1 flex flex-col h-full kridha-page relative overflow-hidden min-h-0">
      {/* If currently taking order on a table */}
      {activeTableForOrder ? (
        <WaiterOrderTaking
          table={activeTableForOrder}
          onBack={() => goBack('/waiter/home')}
          onOrderSent={handleOrderSent}
        />
      ) : (
        <>
          <WaiterHeader
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            activeOrdersCount={activeOrdersCount}
          />

          {/* Main Tab Screen */}
          {activeTab === 'home' && (
            <WaiterHome
              hideHeader
              onSelectTable={handleSelectTable}
              onNavigateToOrders={() => setActiveTab('orders')}
              onNavigateToTables={() => setActiveTab('tables')}
              onNavigateToProfile={() => setActiveTab('profile')}
            />
          )}

          {activeTab === 'orders' && (
            <WaiterActiveOrders hideHeader onSelectTableForOrder={(tblId) => { }} />
          )}

          {activeTab === 'tables' && (
            <WaiterTables hideHeader onSelectTable={handleSelectTable} />
          )}

          {activeTab === 'profile' && <WaiterProfile />}

          {/* Fixed Bottom Navigation (Small Screens Only; Desktop uses WaiterHeader nav) */}
          <nav
            id="waiter-bottom-nav"
            className="md:hidden fixed bottom-0 left-0 right-0 z-30 kridha-night shadow-[0_-10px_30px_-16px_rgba(0,0,0,0.7)] rounded-t-3xl px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around"
          >
            <button
              id="waiter-nav-home"
              onClick={() => setActiveTab('home')}
              aria-current={activeTab === 'home' ? 'page' : undefined}
              className={`btn-interactive flex flex-col items-center justify-center py-1.5 min-w-20 px-4 rounded-2xl transition-all ${activeTab === 'home'
                  ? 'kridha-gold font-black'
                  : 'text-[#a9beb2] hover:text-white font-semibold'
                }`}
            >
              <Home className="w-5 h-5 mb-0.5" />
              <span className="text-[11px]">Home</span>
            </button>

            <button
              id="waiter-nav-orders"
              onClick={() => setActiveTab('orders')}
              aria-current={activeTab === 'orders' ? 'page' : undefined}
              className={`btn-interactive relative flex flex-col items-center justify-center py-1.5 min-w-20 px-4 rounded-2xl transition-all ${activeTab === 'orders'
                  ? 'kridha-gold font-black'
                  : 'text-[#a9beb2] hover:text-white font-semibold'
                }`}
            >
              <ClipboardList className="w-5 h-5 mb-0.5" />
              <span className="text-[11px]">Orders</span>
              {activeOrdersCount > 0 && (
                <span className="absolute top-0.5 right-3 min-w-5 h-5 px-1 bg-rose-600 text-white rounded-full text-[11px] font-black flex items-center justify-center shadow-xs animate-live-pulse">
                  {activeOrdersCount}
                </span>
              )}
            </button>

            <button
              id="waiter-nav-tables"
              onClick={() => setActiveTab('tables')}
              aria-current={activeTab === 'tables' ? 'page' : undefined}
              className={`btn-interactive flex flex-col items-center justify-center py-1.5 min-w-20 px-4 rounded-2xl transition-all ${activeTab === 'tables'
                  ? 'kridha-gold font-black'
                  : 'text-[#a9beb2] hover:text-white font-semibold'
                }`}
            >
              <Grid className="w-5 h-5 mb-0.5" />
              <span className="text-[11px]">Tables</span>
            </button>
          </nav>
        </>
      )}
    </div>
  );

  // If in simulated mobile frame on desktop
  if (isMobileFrame) {
    return (
      <div className="min-h-screen kridha-page flex flex-col items-center justify-center p-2 sm:p-6">
        <div className="w-full max-w-[420px] h-[780px] max-h-[92vh] bg-white rounded-[38px] shadow-2xl border-[9px] border-stone-900 overflow-hidden relative flex flex-col">
          {/* Phone Speaker Notch */}
          <div className="w-28 h-4 bg-stone-900 rounded-b-xl mx-auto absolute top-0 left-1/2 -translate-x-1/2 z-40 flex items-center justify-center">
            <div className="w-8 h-1 bg-stone-700 rounded-full" />
          </div>
          <div className="flex-1 overflow-hidden pt-2 flex flex-col">{waiterContent}</div>
        </div>
      </div>
    );
  }

  // Full-width (default responsive mobile-first container)
  return (
    <div className="h-screen h-[100dvh] w-full flex flex-col kridha-page relative overflow-hidden">
      {waiterContent}
    </div>
  );
};
