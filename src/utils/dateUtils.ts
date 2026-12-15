/**
 * Local calendar date (YYYY-MM-DD). The cafe day runs from 12:00 AM to 12:00 AM.
 */
export function getCalendarDate(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDate(d: Date = new Date()): string {
  return getCalendarDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
}
