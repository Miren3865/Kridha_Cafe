import React, { useState } from 'react';
import { useCafe } from '../../context/CafeContext';
import { Coffee, LogOut, Home, ClipboardList, Grid, User } from 'lucide-react';
import { useModalClose } from '../../hooks/useModalClose';

export type CounterTab = 'home' | 'orders' | 'tables' | 'profile';

interface WaiterHeaderProps {
  activeTab?: CounterTab;
  onSelectTab?: (tab: CounterTab) => void;
  activeOrdersCount?: number;
}

export const WaiterHeader: React.FC<WaiterHeaderProps> = ({
  activeTab,
  onSelectTab,
  activeOrdersCount = 0,
}) => {
  const { currentUser, settings, logout, showConfirm } = useCafe();
  const [isAvatarMenuOpen, setIsAvatarMenuOpen] = useState(false);

  useModalClose(() => setIsAvatarMenuOpen(false), isAvatarMenuOpen);

  const cafeName = settings?.cafeName || 'JB PAVILION & CAFE';

  const initials = (currentUser?.name || 'Rahul')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="bg-gradient-to-r from-amber-50 via-[#FAF7F2] to-orange-50/80 text-stone-900 border-b border-amber-200/80 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 shadow-2xs shrink-0 z-30">
      {/* Left: Cafe Name & Logo */}
      <div className="flex items-center space-x-2.5 min-w-0">
        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-amber-600 shadow-sm overflow-hidden shrink-0 border-2 border-amber-200/80">
          {settings?.logoUrl ? (
            <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-contain p-0.5" />
          ) : (
            <Coffee className="w-5 h-5 text-amber-700" />
          )}
        </div>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-stone-900 truncate">
            {cafeName}
          </h1>
          <span className="hidden md:block text-[10px] font-bold uppercase tracking-widest text-amber-700/80 -mt-0.5">
            Counter PC POS
          </span>
        </div>
      </div>

      {/* Center: Desktop PC Navigation Bar */}
      {onSelectTab && (
        <nav className="hidden md:flex items-center gap-1.5 bg-white/80 p-1 rounded-2xl border border-amber-200/70 shadow-2xs">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'home'
                ? 'bg-amber-100 text-amber-950 shadow-2xs'
                : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100/70'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Floor Map</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('orders')}
            className={`relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'orders'
                ? 'bg-sky-100 text-sky-950 shadow-2xs'
                : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100/70'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Active Orders</span>
            {activeOrdersCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 bg-amber-600 text-white rounded-full text-[10px] font-black leading-none">
                {activeOrdersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('tables')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'tables'
                ? 'bg-emerald-100 text-emerald-950 shadow-2xs'
                : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100/70'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>All Tables</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'profile'
                ? 'bg-stone-200 text-stone-900 shadow-2xs'
                : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100/70'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Shift</span>
          </button>
        </nav>
      )}

      {/* Right: Profile Avatar & Name */}
      <div className="flex items-center space-x-2.5 relative">
        <span className="text-sm font-semibold text-stone-800 hidden sm:inline-block">
          Hello, {currentUser?.name || 'Rahul'}
        </span>
        <span className="text-sm font-semibold text-stone-800 sm:hidden">
          {currentUser?.name?.split(' ')[0] || 'Rahul'}
        </span>
        <div
          onClick={() => setIsAvatarMenuOpen(!isAvatarMenuOpen)}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-amber-100 to-orange-100 text-amber-900 font-black flex items-center justify-center text-xs sm:text-sm shadow-xs border-2 border-amber-300 cursor-pointer hover:scale-105 transition-all"
        >
          {initials}
        </div>

        {/* Dropdown Menu */}
        {isAvatarMenuOpen && (
          <div className="absolute top-full right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-stone-100 overflow-hidden z-50 animate-in slide-in-from-top-2 duration-200">
            <div className="p-3 border-b border-stone-100 text-stone-800">
              <p className="text-xs font-bold truncate">{currentUser?.name || 'Waiter'}</p>
              <p className="text-[10px] text-stone-500 truncate">{currentUser?.email || 'waiter@brewandbite.com'}</p>
            </div>
            <div className="p-1.5">
              <button
                onClick={() => {
                  setIsAvatarMenuOpen(false);
                  showConfirm(
                    'Logout',
                    'Are you sure you want to log out?',
                    () => logout(),
                    { isDestructive: true, confirmText: 'Logout' }
                  );
                }}
                className="w-full flex items-center space-x-2.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors font-medium"
              >
                <LogOut className="w-4 h-4 text-red-500" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
