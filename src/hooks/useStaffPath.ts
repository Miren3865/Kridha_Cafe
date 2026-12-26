/**
 * The staff app's page is in the address (/admin/orders, /waiter/tables, /kitchen), so the browser's
 * Back and Forward, a refresh and a bookmark all work. vercel.json lets these addresses open on the website.
 */
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { Table } from '../types';

const listeners = new Set<() => void>();
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  window.addEventListener('popstate', tell);
  return () => {
    listeners.delete(tell);
    window.removeEventListener('popstate', tell);
  };
};
const currentPath = () => window.location.pathname;

/** Opens a page. `replace`: Back does not return to the one shown now. */
export const goTo = (path: string, replace = false) => {
  if (path === currentPath()) return;
  if (replace) window.history.replaceState(window.history.state, '', path);
  else window.history.pushState({ kridhaStaff: true }, '', path);
  listeners.forEach((tell) => tell());
};

/** The page's own Back button: the same as the browser's, or `fallback` when this page was opened directly. */
export const goBack = (fallback: string) => {
  if (window.history.state?.kridhaStaff) window.history.back();
  else goTo(fallback, true);
};

/** The parts of the address after the area: /admin/pos/orders → ['pos', 'orders']; null in another area. */
export const useStaffPath = (area: string): string[] | null => {
  const [first, ...rest] = useSyncExternalStore(subscribe, currentPath).split('/').filter(Boolean);
  return first === area ? rest : null;
};

/** For a screen with only one page. */
export const useStaffHome = (path: string) => useEffect(() => goTo(path, true), [path]);

/** The table whose id is in the address, as it was when it was opened; null while the tables load or if there is none. */
export const useTableInPath = (id: string | undefined, tables: Table[]) => {
  const open = useRef<Table | null>(null);
  if (!id) open.current = null;
  else if (open.current?.id !== id) open.current = tables.find((t) => encodeURIComponent(t.id) === id) ?? null;
  return open.current;
};

export const useOpenTable = (base: string) =>
  useCallback((table: Table) => goTo(`${base}/table/${encodeURIComponent(table.id)}`), [base]);
