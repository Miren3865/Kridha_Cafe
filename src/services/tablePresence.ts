/**
 * Who has a table's QR menu open right now.
 *
 * The customer's phone writes tablePresence/{its own id} = { tableId, code, at, name, phone } when the menu
 * opens and again every 45 seconds while it stays on screen. The staff screens read the
 * collection and show a table as "browsing" while a write is under 2 minutes old.
 * The database rules (firestore.rules) check the table's QR code, as for orders.
 */
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../firebase';

export const TABLE_PRESENCE = 'tablePresence';
const BEAT_MS = 45_000;
/** A table counts as browsing while its last beat is this recent. */
export const PRESENCE_FRESH_MS = 2 * 60_000;

/** This browser tab's id: 20 letters and numbers, kept for the tab's life. */
const presenceId = () => {
  const KEY = 'kridha_presence_id';
  let id = '';
  try {
    id = sessionStorage.getItem(KEY) || '';
  } catch {
    /* private mode */
  }
  if (!/^[A-Za-z0-9]{20}$/.test(id)) {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const bytes = crypto.getRandomValues(new Uint8Array(20));
    id = Array.from(bytes, (b) => abc[b % abc.length]).join('');
    try {
      sessionStorage.setItem(KEY, id);
    } catch {
      /* private mode */
    }
  }
  return id;
};

/**
 * Customer side: says "this table's menu is open" until the returned function is called, which
 * takes it away at once (also while the phone is locked or on another app).
 */
export const startPresence = (tableId: string, code: string, who: { name?: string; phone: string }): (() => void) => {
  const ref = doc(db, TABLE_PRESENCE, presenceId());
  let warned = false;
  // left out when the published database rules do not know them yet, so the table still shows
  let person: Record<string, string> = { phone: who.phone, ...(who.name && { name: who.name }) };
  let stopped = false;
  const beat = () => {
    if (document.visibilityState !== 'visible') return; // phone locked or another app: stop saying so
    setDoc(ref, { tableId, code, at: serverTimestamp(), ...person }).catch((err) => {
      if (err?.code === 'permission-denied' && person.phone) {
        person = {};
        if (!stopped) beat();
        return;
      }
      if (!warned) console.warn('Table presence not saved (database rules published?):', err?.code || err);
      warned = true;
    });
  };
  const leave = () => deleteDoc(ref).catch(() => {}); // the staff see it go at once
  beat();
  const timer = setInterval(beat, BEAT_MS);
  const onShow = () => (document.visibilityState === 'visible' ? beat() : leave());
  document.addEventListener('visibilitychange', onShow);
  window.addEventListener('pagehide', leave);
  return () => {
    stopped = true;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onShow);
    window.removeEventListener('pagehide', leave);
    leave();
  };
};

export interface Browsing {
  tableId: string;
  at: number;
  /** Missing for a menu page opened before names were sent. */
  name?: string;
  phone?: string;
}

/** Staff side: table ids with a QR menu open now, and who has it open. Old entries (over an hour) are cleaned away. */
export const useBrowsingTables = (enabled = true): { tableIds: Set<string>; people: Browsing[] } => {
  const [entries, setEntries] = useState<Browsing[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    const t = setInterval(() => setNow(Date.now()), 20_000);
    const unsub = onSnapshot(
      collection(db, TABLE_PRESENCE),
      (snap) => {
        const list: Browsing[] = [];
        snap.docs.forEach((d) => {
          const data = d.data();
          // a write still on its way has no server time yet: that is now
          const raw = data.at;
          const at = Number(raw?.toMillis?.() ?? (raw instanceof Date ? raw.getTime() : typeof raw === 'number' ? raw : 0)) || Date.now();
          if (Date.now() - at > 60 * 60_000) deleteDoc(d.ref).catch(() => {});
          else list.push({ tableId: String(data.tableId), at, name: data.name, phone: data.phone });
        });
        setEntries(list);
        setNow(Date.now());
      },
      () => setEntries([]) // rules not published yet: nothing to show
    );
    return () => {
      clearInterval(t);
      unsub();
    };
  }, [enabled]);

  // the same set object while nothing changes, so the maps do not redraw for nothing
  const people = useMemo(() => entries.filter((e) => now - e.at < PRESENCE_FRESH_MS), [entries, now]);
  const key = [...new Set(people.map((e) => e.tableId))].sort().join(',');
  const tableIds = useMemo(() => new Set(key ? key.split(',') : []), [key]);
  return { tableIds, people };
};
