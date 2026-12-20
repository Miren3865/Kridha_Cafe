/**
 * Customer side: lets the café reach this phone about an order while the app or page is closed.
 * The phone's push address is kept in pushSubscriptions/{order}; only staff can read it (api/push.js sends).
 */
import { useEffect, useSyncExternalStore } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useLang } from '../i18n';

/** Goes with VAPID_PRIVATE_KEY on the server: change both together. */
const PUBLIC_KEY =
  'BHCptylyURsE7pzp22d_xYWrNc_FwU-o-Wr02n0jVHQv99jO-VrMcEzjnzo63CJfrAhX9gJpeA9AQg5RP4C3v0o';

const supported = typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;

const listeners = new Set<() => void>();
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  document.addEventListener('visibilitychange', tell); // changed in the phone's settings meanwhile
  return () => {
    listeners.delete(tell);
    document.removeEventListener('visibilitychange', tell);
  };
};
/** Whether this phone allows notifications; null where there are none (an iPhone's browser: only the installed app has them). */
export const notifyPermission = () => (supported ? Notification.permission : null);
export const useNotifyPermission = () => useSyncExternalStore(subscribe, notifyPermission);

export const worker = () => navigator.serviceWorker.register('/order-sw.js').then(() => navigator.serviceWorker.ready);

/** Call from a tap. */
export const askToNotify = async () => {
  try {
    await Notification.requestPermission();
  } catch (err) {
    console.error(err);
  }
  listeners.forEach((tell) => tell());
};

const keyBytes = () => {
  const text = atob(PUBLIC_KEY.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
};

const pushAddress = async () => {
  const { pushManager } = await worker();
  if (!pushManager) return null;
  const options = { userVisibleOnly: true, applicationServerKey: keyBytes() };
  try {
    return await pushManager.subscribe(options);
  } catch (err) {
    const old = await pushManager.getSubscription();
    if (!old) throw err;
    await old.unsubscribe(); // made with an older key
    return pushManager.subscribe(options);
  }
};

/** Keeps this phone's address with each of these orders, as soon as the customer allows notifications. */
export const useOrderPush = (orderIds: string[]) => {
  const lang = useLang();
  const allowed = useNotifyPermission() === 'granted';
  const key = orderIds.join(',');
  useEffect(() => {
    if (!allowed || !key) return;
    let gone = false;
    pushAddress()
      .then((address) => {
        const { endpoint, keys } = address?.toJSON() ?? {};
        if (gone || !endpoint || !keys) return;
        return Promise.all(
          key.split(',').map((id) =>
            setDoc(doc(db, 'pushSubscriptions', id), { endpoint, p256dh: keys.p256dh, auth: keys.auth, lang, at: serverTimestamp() })
          )
        );
      })
      .catch((err) => console.warn('This phone cannot be reached while the app is closed.', err));
    return () => {
      gone = true;
    };
  }, [allowed, key, lang]);
};
