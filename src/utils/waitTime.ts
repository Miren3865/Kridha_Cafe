import { Order } from '../types';

/** Longer than this is a forgotten order or a wrong clock, not a wait. */
const MAX_MINUTES = 10 * 60;

/** Order times are saved as the clock showed them ("10:43 AM", "22:43"), with the day beside them. */
const toMillis = (stamp: string, day: string): number | null => {
  if (stamp.includes('T')) return Date.parse(stamp) || null;
  const found = /(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*([ap])?/i.exec(stamp);
  const [y, m, d] = day.split('-').map(Number);
  if (!found || !d) return null;
  let hour = Number(found[1]);
  if (found[3]) hour = (hour % 12) + (found[3].toLowerCase() === 'p' ? 12 : 0);
  return new Date(y, m - 1, d, hour, Number(found[2])).getTime();
};

/** Whole minutes since the order came in, or since `stamp`; null when that cannot be told. */
export const waitMinutes = (order: Order, now: number, stamp: string = order.createdAt): number | null => {
  const day = order.tokenDate ?? order.date;
  if (!stamp || !day) return null;
  const placed = toMillis(order.createdAt, day);
  let at = toMillis(stamp, day);
  if (at === null) return null;
  if (placed !== null && at < placed) at += 24 * 60 * 60 * 1000; // got ready after midnight
  const minutes = Math.floor((now - at) / 60000);
  return minutes < -1 || minutes > MAX_MINUTES ? null : Math.max(0, minutes);
};
