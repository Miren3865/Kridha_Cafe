import React, { useState } from 'react';
import { CafeLogo } from '../common/CafeLogo';
import { useCafe } from '../../context/CafeContext';
import { LogOut, Home, ClipboardList, Grid, User } from 'lucide-react';
import { useModalClose } from '../../hooks/useModalClose';
import { SoundToggle } from '../common/SoundToggle';
import { LanguageSwitch } from '../common/LanguageSwitch';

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

  // The screens always say the café's name; the bill name (Settings) may be the company's
  const cafeName = 'KRIDHA CAFE';

  const initials = (currentUser?.name || 'Rahul')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="kridha-night text-white px-4 sm:px-6 py-3 flex items-center justify-between gap-4 shadow-[0_10px_30px_-18px_rgba(0,0,0,0.8)] shrink-0 z-30">
      {/* Left: Cafe Name & Logo */}
      <div className="flex items-center space-x-2.5 min-w-0">
        <CafeLogo src={settings?.logoUrl} className="w-10 h-10" ring="ring-2 ring-amber-300/60" />
        <div className="min-w-0">
          <h1 className="kridha-wordmark text-2xl leading-none truncate">
            <span className="sm:hidden">Kridha</span>
            <span className="hidden sm:inline">{cafeName}</span>
          </h1>
          <span className="hidden md:block text-[11px] font-bold uppercase tracking-[0.25em] text-amber-200/70 mt-1">
            Counter PC POS
          </span>
        </div>
      </div>

      {/* Center: Desktop PC Navigation Bar */}
      {onSelectTab && (
        <nav className="hidden md:flex items-center gap-1 bg-white/[0.07] p-1 rounded-2xl ring-1 ring-white/10">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className={`flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'home'
                ? 'kridha-gold-flat'
                : 'text-[#b9c9bf] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Floor Map</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('orders')}
            className={`relative flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'orders'
                ? 'kridha-gold-flat'
                : 'text-[#b9c9bf] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Active Orders</span>
            {activeOrdersCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 bg-[#10201a] text-[#f4d58d] rounded-full text-[11px] font-black leading-none">
                {activeOrdersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('tables')}
            className={`flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'tables'
                ? 'kridha-gold-flat'
                : 'text-[#b9c9bf] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>All Tables</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            className={`flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'profile'
                ? 'kridha-gold-flat'
                : 'text-[#b9c9bf] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Shift</span>
          </button>
        </nav>
      )}

      {/* Right: Profile Avatar & Name */}
      <div className="flex items-center space-x-2.5 relative">
        <LanguageSwitch />
        <span className="text-sm font-semibold text-[#d9e3dc] hidden sm:inline-block">
          Hello, {currentUser?.name || 'Rahul'}
        </span>
        <button
          type="button"
          aria-label="Profile"
          aria-expanded={isAvatarMenuOpen}
          onClick={() => setIsAvatarMenuOpen(!isAvatarMenuOpen)}
          className="w-10 h-10 rounded-full kridha-gold font-black flex items-center justify-center text-xs sm:text-sm cursor-pointer hover:scale-105 transition-all"
        >
          {initials}
        </button>

        {/* Dropdown Menu */}
        {isAvatarMenuOpen && (
          <div className="absolute top-full right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-stone-100 overflow-hidden z-50 animate-in slide-in-from-top-2 duration-200">
            <div className="p-3 border-b border-stone-100 text-stone-800">
              <p className="text-xs font-bold truncate">{currentUser?.name || 'Waiter'}</p>
              <p className="text-[11px] text-stone-500 truncate">{currentUser?.email || 'waiter@brewandbite.com'}</p>
            </div>
            <div className="p-1.5">
              <SoundToggle compact />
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
