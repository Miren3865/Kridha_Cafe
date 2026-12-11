/**
 * Automatic check of a table QR order's UPI payment, run on the counter PC only.
 *
 * The browser cannot call Paytm itself, so it asks the local printer service
 * (kridha-dual-printer.bat, http://localhost:8080), which asks Paytm for Business by our
 * order id. The Paytm MID is kept on this PC only (localStorage), never in the database.
 *
 * Paytm's status address is not an official API for Paytm for Business accounts: when it
 * fails or changes, the order simply stays "Payment pending" and staff use "Mark Paid".
 */

const LOCAL_SERVICE_URL = 'http://localhost:8080';
const MID_KEY = 'kridha_paytm_mid';
export const MID_PATTERN = /^[A-Za-z0-9]{6,40}$/;

export const loadPaytmMid = (): string => {
  try {
    return localStorage.getItem(MID_KEY) || '';
  } catch {
    return '';
  }
};

export const savePaytmMid = (mid: string) => {
  try {
    if (mid) localStorage.setItem(MID_KEY, mid);
    else localStorage.removeItem(MID_KEY);
  } catch {
    // storage blocked: the PC simply does not check payments automatically
  }
};

export type PaymentCheck =
  | { state: 'paid'; amount: number; ref: string }
  | { state: 'not_paid' }
  /** The printer service or Paytm could not be reached; try again later. */
  | { state: 'unknown'; reason: string };

const toPaise = (value: unknown): number | null => {
  const text = String(value ?? '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  return Math.round(Number(text) * 100);
};

/** Asks Paytm (through the local printer service) whether this order id was paid. */
export async function checkPaytmPayment(mid: string, orderId: string): Promise<PaymentCheck> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${LOCAL_SERVICE_URL}/payment-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mid, orderId }),
      signal: controller.signal,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body?.success || typeof body.data !== 'object' || !body.data) {
      return { state: 'unknown', reason: body?.error || 'Printer service did not answer (update kridha-dual-printer.bat?)' };
    }
    const data = body.data as Record<string, unknown>;
    if (data.STATUS !== 'TXN_SUCCESS') return { state: 'not_paid' };
    // never trust the status alone: it must be this order, in rupees, with a reference
    if (data.ORDERID !== orderId) return { state: 'unknown', reason: 'Paytm answered for another order' };
    if ((data.CURRENCY ?? 'INR') !== 'INR') return { state: 'unknown', reason: 'Payment is not in INR' };
    const paise = toPaise(data.TXNAMOUNT);
    if (paise === null) return { state: 'unknown', reason: 'Paytm sent no amount' };
    const ref = String(data.BANKTXNID || data.TXNID || '').trim();
    if (!ref) return { state: 'unknown', reason: 'Paytm sent no transaction reference' };
    return { state: 'paid', amount: paise / 100, ref };
  } catch {
    return { state: 'unknown', reason: 'Printer service is not running' };
  } finally {
    clearTimeout(timer);
  }
}

export const samePaise = (a: number, b: number) => Math.round(a * 100) === Math.round(b * 100);
