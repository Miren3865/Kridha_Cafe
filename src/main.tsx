import {StrictMode, Suspense, lazy} from 'react';
import {createRoot} from 'react-dom/client';
import './index.css';
import {startLanguage} from './i18n';
import {startCustomerPwa} from './services/customerPwa';

startLanguage();

// The customer website is a second deployment of this project with VITE_CUSTOMER_ONLY=true.
// Vite resolves this at build time, so the staff app is not even part of that website.
const App =
  import.meta.env.VITE_CUSTOMER_ONLY === 'true' ? null : lazy(() => import('./App.tsx'));
const CustomerApp = lazy(() =>
  import('./components/customer/CustomerApp').then((m) => ({default: m.CustomerApp})),
);

// A table QR code opens "?t=<secret code>": customers get their own menu, not the staff app.
// Old "?table=5" links also stay out of the staff app and ask to scan again.
const params = new URLSearchParams(window.location.search);
// "?app=1" is the customer app's icon on a phone: it opens on the table scanner.
const isCustomer = App === null || params.has('t') || params.has('table') || params.has('app');
if (isCustomer) startCustomerPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}>
      {isCustomer || App === null ? (
        <CustomerApp code={params.get('t') ?? ''} />
      ) : (
        <App />
      )}
    </Suspense>
  </StrictMode>,
);
