import React from 'react';
import { ChefHat, LogOut, User as UserIcon } from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { LanguageSwitch } from './LanguageSwitch';

/** What a signed-in user sees when their role has no screen yet (Kitchen, Others). */
export const NoDashboardView: React.FC = () => {
  const { currentUser, currentRole, logout } = useCafe();
  const isKitchen = currentRole === 'kitchen';

  return (
    <div className="kridha-page flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-xl ring-1 ring-stone-200">
        <img src="/logo-round.png" alt="Kridha" className="mx-auto h-16 w-16 rounded-full ring-2 ring-amber-500/40" />
        <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-800 ring-1 ring-orange-200">
          {isKitchen ? <ChefHat className="h-3.5 w-3.5" /> : <UserIcon className="h-3.5 w-3.5" />}
          {isKitchen ? 'Kitchen' : 'Others'}
        </div>
        <LanguageSwitch className="ml-2 !bg-[#14251f]" />
        <h2 className="mt-3 text-2xl text-stone-900">Hi, {currentUser?.name || 'there'}</h2>
        <p className="mt-2 text-sm text-stone-500">
          {isKitchen ? 'The kitchen screen is not ready yet.' : 'Your role does not have dashboard access.'}
        </p>
        <button
          type="button"
          onClick={logout}
          className="kridha-gold mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </div>
    </div>
  );
};
