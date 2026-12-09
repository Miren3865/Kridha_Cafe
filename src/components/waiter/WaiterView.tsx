import React, { useState } from 'react';
import { useCafe } from '../../context/CafeContext';
import { Table } from '../../types';
import { WaiterHome } from './WaiterHome';
import { WaiterActiveOrders } from './WaiterActiveOrders';
import { WaiterTables } from './WaiterTables';
import { WaiterProfile } from './WaiterProfile';
import { WaiterOrderTaking } from './WaiterOrderTaking';
import { WaiterHeader, CounterTab } from './WaiterHeader';
import { Home, ClipboardList, Grid } from 'lucide-react';

export const WaiterView: React.FC = () => {
  const { isMobileFrame, orders, currentUser, users } = useCafe();
  const [activeTab, setActiveTab] = useState<CounterTab>('home');
  const [activeTableForOrder, setActiveTableForOrder] = useState<Table | null>(null);

  // Resolve waiter's Associated Brand directly from their user profile (JB Cafe or KUNAFA)
  const liveUserRecord = users.find((u) => u.id === currentUser?.id);
  const waiterBrand: 'JB Cafe' | 'KUNAFA' =
    (liveUserRecord?.brand || currentUser?.brand) === 'KUNAFA' ? 'KUNAFA' : 'JB Cafe';

  // Active orders badge count (including served & ready)
  const activeOrdersCount = orders.filter(
    (o) => o.status === 'new' || o.status === 'preparing' || o.status === 'ready' || o.status === 'served'
  ).length;

  const handleSelectTable = (table: Table) => {
    setActiveTableForOrder(table);
  };

  const handleOrderSent = () => {
    setActiveTableForOrder(null);
    setActiveTab('orders'); // Jump straight to active orders so waiter sees it!
  };

  // The actual waiter UI content
  const waiterContent = (
    <div className="flex-1 flex flex-col h-full bg-[#F9F8F6] relative select-none overflow-hidden min-h-0">
      {/* If currently taking order on a table */}
      {activeTableForOrder ? (
        <WaiterOrderTaking
          table={activeTableForOrder}
          selectedBrand={waiterBrand}
          onBack={() => setActiveTableForOrder(null)}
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
            className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-t border-[#EFE7DA] shadow-lg px-2 py-1.5 flex items-center justify-around"
          >
            <button
              id="waiter-nav-home"
              onClick={() => setActiveTab('home')}
              className={`btn-interactive flex flex-col items-center justify-center py-1.5 px-4 rounded-2xl transition-all ${activeTab === 'home'
                  ? 'text-amber-900 font-black bg-amber-100/90 border border-amber-300 shadow-xs'
                  : 'text-stone-400 hover:text-stone-600 font-medium'
                }`}
            >
              <Home className="w-5 h-5 mb-0.5" />
              <span className="text-[10px]">Home</span>
            </button>

            <button
              id="waiter-nav-orders"
              onClick={() => setActiveTab('orders')}
              className={`btn-interactive relative flex flex-col items-center justify-center py-1.5 px-4 rounded-2xl transition-all ${activeTab === 'orders'
                  ? 'text-sky-900 font-black bg-sky-100/90 border border-sky-300 shadow-xs'
                  : 'text-stone-400 hover:text-stone-600 font-medium'
                }`}
            >
              <ClipboardList className="w-5 h-5 mb-0.5" />
              <span className="text-[10px]">Orders</span>
              {activeOrdersCount > 0 && (
                <span className="absolute top-1 right-2 w-4 h-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-full text-[9px] font-black flex items-center justify-center shadow-xs animate-live-pulse">
                  {activeOrdersCount}
                </span>
              )}
            </button>

            <button
              id="waiter-nav-tables"
              onClick={() => setActiveTab('tables')}
              className={`btn-interactive flex flex-col items-center justify-center py-1.5 px-4 rounded-2xl transition-all ${activeTab === 'tables'
                  ? 'text-emerald-900 font-black bg-emerald-100/90 border border-emerald-300 shadow-xs'
                  : 'text-stone-400 hover:text-stone-600 font-medium'
                }`}
            >
              <Grid className="w-5 h-5 mb-0.5" />
              <span className="text-[10px]">Tables</span>
            </button>
          </nav>
        </>
      )}
    </div>
  );

  // If in simulated mobile frame on desktop
  if (isMobileFrame) {
    return (
      <div className="min-h-screen bg-[#F9F8F6] flex flex-col items-center justify-center p-2 sm:p-6">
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
    <div className="h-screen h-[100dvh] w-full flex flex-col bg-[#F9F8F6] relative overflow-hidden">
      {waiterContent}
    </div>
  );
};
