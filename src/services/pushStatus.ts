/** Staff side: an order moved on, so the customer's phone gets a notification, also with the app closed (api/push.js). */
import { auth } from '../firebase';
import type { BoardStage } from '../utils/boardStages';

/** The last step sent from this screen, by QR request id. */
const sent = new Map<string, BoardStage>();

export const pushStatus = async (orderId: string, stage: BoardStage, token?: number) => {
  if (sent.get(orderId) === stage || !auth.currentUser) return;
  sent.set(orderId, stage);
  try {
    const user = auth.currentUser;
    const send = async () =>
      fetch('/api/push', {
        method: 'POST',
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, stage, token }),
      });
    let res = await send().catch(() => null);
    if (!res) {
      // the internet dropped for a moment: once more, unless the order has moved on since
      await new Promise((resolve) => setTimeout(resolve, 4000));
      if (sent.get(orderId) !== stage) return;
      res = await send();
    }
    if (!res.ok) console.warn('Customer notification not sent:', res.status);
  } catch (err) {
    console.warn('Customer notification not sent:', err);
  }
};
