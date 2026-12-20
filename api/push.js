/**
 * Sends an order's new status to the customer's phone, also when the Kridha app or page is closed there.
 * Called by the staff screens (src/services/pushStatus.ts). Runs on Vercel and needs VAPID_PRIVATE_KEY there.
 *
 * It reads pushSubscriptions/{order} with the caller's own login, so the database rules let only staff send.
 */
import { createECDH } from 'node:crypto';
import { sendNotification } from 'web-push';

const STAGES = ['new', 'preparing', 'ready', 'completed'];
/** The phone makers' own notification servers: nothing is ever sent to another address. */
const PUSH_HOST = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\//;

const publicKeyOf = (privateKey) => {
  const ecdh = createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.from(privateKey, 'base64url'));
  return ecdh.getPublicKey().toString('base64url');
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const project = process.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (!privateKey || !project) return res.status(503).json({ error: 'VAPID_PRIVATE_KEY is not set on the server' });

  const { orderId, stage, token } = req.body ?? {};
  const authorization = req.headers.authorization;
  if (!/^[A-Za-z0-9]{20}$/.test(orderId ?? '') || !STAGES.includes(stage) || !authorization?.startsWith('Bearer '))
    return res.status(400).end();

  const record = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/pushSubscriptions/${orderId}`;
  const headers = { Authorization: authorization, 'Content-Type': 'application/json' };
  const remove = () => fetch(record, { method: 'DELETE', headers });

  try {
    const found = await fetch(record, { headers });
    if (found.status === 404) return res.status(200).json({ sent: false }); // this phone did not ask for it
    if (!found.ok) return res.status(found.status === 401 || found.status === 403 ? 403 : 502).end();
    const { fields, updateTime } = await found.json();
    const value = (name) => fields[name]?.stringValue;

    // every staff screen reports the same step: the first one sends it
    if (STAGES.indexOf(stage) <= STAGES.indexOf(value('sent') ?? '')) return res.status(200).json({ sent: false });
    const claimed = await fetch(`${record}?updateMask.fieldPaths=sent&currentDocument.updateTime=${encodeURIComponent(updateTime)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ fields: { sent: { stringValue: stage } } }),
    });
    if (!claimed.ok) return res.status(200).json({ sent: false });

    const endpoint = value('endpoint') ?? '';
    if (!PUSH_HOST.test(endpoint)) return res.status(400).end();
    try {
      await sendNotification(
        { endpoint, keys: { p256dh: value('p256dh'), auth: value('auth') } },
        JSON.stringify({ orderId, stage, token: Number.isInteger(token) ? token : undefined, lang: value('lang') }),
        {
          TTL: 60 * 60,
          urgency: 'high', // a sleeping phone shows it at once
          vapidDetails: { subject: 'https://kridha-cafe.vercel.app', publicKey: publicKeyOf(privateKey), privateKey },
        }
      );
    } catch (err) {
      if (err.statusCode !== 404 && err.statusCode !== 410) throw err;
      await remove(); // the app was removed from the phone, or notifications were turned off
      return res.status(200).json({ sent: false });
    }
    if (stage === 'completed') await remove();
    return res.status(200).json({ sent: true });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: 'The notification could not be sent' });
  }
}
