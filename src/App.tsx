import React, { useEffect } from 'react';
import { CafeProvider, useCafe } from './context/CafeContext';
import { LoginView } from './components/auth/LoginView';
import { ForcePasswordChangeView } from './components/auth/ForcePasswordChangeView';
import { WaiterView } from './components/waiter/WaiterView';
import { AdminView } from './components/admin/AdminView';
import { PaymentPendingPanel } from './components/common/PaymentPendingPanel';
import { NoDashboardView } from './components/common/NoDashboardView';
import { KitchenView } from './components/kitchen/KitchenView';
import { TvDisplay } from './components/tv/TvDisplay';
import { addWords } from './i18n';
import { STAFF_WORDS } from './i18n/staffWords';

addWords(STAFF_WORDS);

const MainAppContent: React.FC = () => {
  const { isLoggedIn, isAuthLoading, currentRole, requiresPasswordChange } = useCafe();

  // Globally prevent mouse wheel from changing number input values
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'number') {
        (target as HTMLInputElement).blur();
      }
    };
    
    // Add event listener to the window
    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', handleWheel);
    };
  }, []);

  // Wait for Firebase Auth to resolve before rendering anything
  // This prevents the login-page flash when the user is already logged in
  if (isAuthLoading) {
    return (
      <div className="staff-splash">
        <span className="staff-splash-ring">
          <img src="/logo-round.png" alt="Kridha" />
        </span>
      </div>
    );
  }

  return (
    <div className="staff-app min-h-screen bg-[#f6f1e6] flex flex-col font-sans text-stone-900 antialiased">
      {/* Main View Router based on Authentication and Current Role */}
      {!isLoggedIn ? (
        <LoginView />
      ) : currentRole === 'tv' ? (
        <TvDisplay /> // no password change first: nobody types on a TV
      ) : requiresPasswordChange ? (
        <ForcePasswordChangeView />
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          {currentRole === 'waiter' && <WaiterView />}
          {(currentRole === 'admin') && <AdminView />}
          {currentRole === 'kitchen' && <KitchenView />}
          {/* only the admin confirms payments */}
          {currentRole === 'admin' && <PaymentPendingPanel />}
          {(currentRole === 'others' || (currentRole as string) === 'cook') && (
            <NoDashboardView />
          )}
        </div>
      )}
    </div>
  );
};

export function App() {
  return (
    <CafeProvider>
      <MainAppContent />
    </CafeProvider>
  );
}

export default App;
