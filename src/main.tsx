import {StrictMode, Suspense, lazy} from 'react';
import {createRoot} from 'react-dom/client';
import './index.css';

const App = lazy(() => import('./App.tsx'));
const CustomerApp = lazy(() =>
  import('./components/customer/CustomerApp').then((m) => ({default: m.CustomerApp})),
);

// A table QR code opens "?table=5": customers get their own menu, not the staff app.
const tableNumber = new URLSearchParams(window.location.search).get('table');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}>
      {tableNumber !== null ? <CustomerApp tableNumber={tableNumber} /> : <App />}
    </Suspense>
  </StrictMode>,
);
