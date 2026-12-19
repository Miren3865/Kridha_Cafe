/**
 * publicSettings/mostLoved: the items that sold most in the last 30 days, best first, for the
 * customer's home page. Customers may not read orders, so an admin screen works it out and saves
 * only the item ids. Anyone can read it, only an admin can change it.
 */
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { MenuItem, Order } from '../types';
import { getCalendarDate } from '../utils/dateUtils';
import { PUBLIC_SETTINGS } from './customerOrders';

export const MOST_LOVED_ID = 'mostLoved';
const DAYS = 30;
/** More than the page shows, so it stays full when an item is switched off. */
const KEEP = 12;
/** Sold a lot, but nobody's favourite dish. */
const NOT_A_FAVOURITE = /\b(water|pani|bott(le|el)|extra)\b/i;

export const topSellers = (orders: Order[], menuItems: MenuItem[]): string[] => {
  const now = new Date();
  const since = getCalendarDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - DAYS));
  const onMenu = new Map(menuItems.map((m) => [m.id, m]));
  const sold = new Map<string, number>();
  for (const order of orders) {
    if (order.status === 'cancelled' || order.date < since) continue;
    for (const { menuItemId, quantity } of order.items) {
      const item = onMenu.get(menuItemId);
      if (item && !NOT_A_FAVOURITE.test(item.name)) sold.set(menuItemId, (sold.get(menuItemId) ?? 0) + quantity);
    }
  }
  return [...sold]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, KEEP)
    .map(([id]) => id);
};

/** Saves the list, only when it is different from what customers see now. */
export const saveMostLoved = async (itemIds: string[]) => {
  const ref = doc(db, PUBLIC_SETTINGS, MOST_LOVED_ID);
  const saved = (await getDoc(ref)).data()?.itemIds;
  if (Array.isArray(saved) && saved.join() === itemIds.join()) return;
  await setDoc(ref, { itemIds });
};
