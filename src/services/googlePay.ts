/**
 * Paying with Google Pay from the browser (Chrome on Android). Unlike a upi:// link, Google Pay
 * tells the page how the payment ended, so an order is placed only on SUCCESS, never because the
 * customer merely came back to the page.
 * https://developers.google.com/pay/india/api/web/create-payment-method
 *
 * Google must first approve the café's UPI ID for web payments. Without that a payment can fail, so the
 * button is off until the admin turns it on (PaymentSettings.googlePay).
 *
 * The answer comes through the customer's phone, so staff still see "Check UPI" on the order.
 */
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { CUSTOMER_ORDERS, PaymentSettings, formatAmount } from './customerOrders';
import { samePaise } from './paymentCheck';

const METHOD = 'https://tez.google.com/pay';
/** Merchant category: fast food and cafés. */
const CATEGORY = '5814';

const makeRequest = (settings: PaymentSettings, amount: number, orderId: string, note: string) =>
  new PaymentRequest(
    [
      {
        supportedMethods: METHOD,
        data: {
          pa: settings.upiId,
          pn: settings.payeeName || 'Kridha',
          tr: orderId,
          mc: CATEGORY,
          url: window.location.origin,
          tn: note,
        },
      },
    ],
    { total: { label: 'Total', amount: { currency: 'INR', value: formatAmount(amount) } } }
  );

/** True when this browser can open Google Pay and hear back from it. */
export const canUseGooglePay = async (settings: PaymentSettings, amount: number, orderId: string) => {
  if (!settings.googlePay || !('PaymentRequest' in window) || !/Android/i.test(navigator.userAgent)) return false;
  try {
    return await makeRequest(settings, amount, orderId, '').canMakePayment();
  } catch {
    return false;
  }
};

/** paid: money sent. not_paid: cancelled, closed or failed. unknown: no clear answer, staff check it. */
export type GooglePayResult = 'paid' | 'not_paid' | 'unknown';

/** Call from a tap. */
export const payWithGooglePay = async (
  settings: PaymentSettings,
  amount: number,
  orderId: string,
  note: string
): Promise<GooglePayResult> => {
  let response: PaymentResponse;
  try {
    response = await makeRequest(settings, amount, orderId, note).show();
  } catch (err) {
    console.error(err);
    return 'not_paid';
  }
  try {
    const { tezResponse } = response.details as { tezResponse?: string | Record<string, unknown> };
    const answer = (typeof tezResponse === 'string' ? JSON.parse(tezResponse) : tezResponse) ?? {};
    const status = String(answer.Status ?? '').toUpperCase();
    const right =
      (answer.txnRef === undefined || answer.txnRef === orderId) &&
      (answer.amount === undefined || samePaise(Number(answer.amount), amount));
    const result = status === 'SUCCESS' && right ? 'paid' : status === 'FAILURE' ? 'not_paid' : 'unknown';
    await response.complete(result === 'paid' ? 'success' : result === 'not_paid' ? 'fail' : 'unknown').catch(() => {});
    return result;
  } catch (err) {
    console.error(err);
    return 'unknown';
  }
};

/** Tells the counter that Google Pay reported the payment done: it then places the order. */
export const reportPaid = async (orderId: string) => {
  for (let attempt = 0; ; attempt++) {
    try {
      await updateDoc(doc(db, CUSTOMER_ORDERS, orderId), { customerPaidAt: serverTimestamp() });
      return;
    } catch (err) {
      console.error(err);
      // refused: already placed, or closed by the staff
      if (attempt >= 2 || (err as { code?: string }).code === 'permission-denied') return;
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
};
