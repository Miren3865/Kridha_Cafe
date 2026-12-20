/** Staff side: an order moved on, so the customer's phone gets a notification, also with the app closed (api/push.js). */
import { auth } from '../firebase';
import type { BoardStage } from '../utils/boardStages';

/** The last step sent from this screen, by QR request id. */
const sent = new Map<string, BoardStage>();

export const pushStatus = async (orderId: string, stage: BoardStage, token?: number) => {
  if (stage === 'new' || sent.get(orderId) === stage || !auth.currentUser) return;
  sent.set(orderId, stage);
  try {
    const res = await fetch('/api/push', {
      method: 'POST',
      headers: { Authorization: `Bearer ${await auth.currentUser.getIdToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, stage, token }),
    });
    if (!res.ok) console.warn('Customer notification not sent:', res.status);
  } catch (err) {
    console.warn('Customer notification not sent:', err);
  }
};
