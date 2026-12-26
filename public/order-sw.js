// Shows order status notifications on the customer's phone (Android only allows them from here).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// a tap opens the customer's menu page again
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/?app=1', self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((pages) => {
      // the staff app can be open in this browser too: only the customer's own page will do
      const own = pages.filter((p) => p.url === url || /[?&](t|app|table)=/.test(p.url));
      const page = own.find((p) => p.url === url) || own[0];
      return page ? page.focus() : self.clients.openWindow(url);
    })
  );
});

// A status sent by the café (api/push.js): it arrives also when the app and the page are closed.
const TEXTS = {
  en: {
    token: 'Token number #.',
    new: ['Order received', 'We have received your order.'],
    preparing: ['Preparing', 'Your order is being prepared.'],
    ready: ['Ready to serve', 'Your order is ready.'],
    completed: ['Complete', 'Your order is complete. Thank you for visiting Kridha.'],
  },
  gu: {
    token: 'ટોકન નંબર #.',
    new: ['ઓર્ડર મળી ગયો', 'તમારો ઓર્ડર અમને મળી ગયો છે.'],
    preparing: ['આપનો ઓર્ડર તૈયાર થઈ રહ્યો છે', 'તમારો ઓર્ડર તૈયાર થઈ રહ્યો છે.'],
    ready: ['આપનો ઓર્ડર પીરસવા માટે તૈયાર છે', 'તમારો ઓર્ડર તૈયાર છે.'],
    completed: ['ઓર્ડર પૂરો થયો', 'તમારો ઓર્ડર પૂરો થયો છે. Kridha માં પધારવા બદલ આભાર.'],
  },
  hi: {
    token: 'टोकन नंबर #।',
    new: ['ऑर्डर मिल गया', 'आपका ऑर्डर हमें मिल गया है।'],
    preparing: ['ऑर्डर तैयार हो रहा है', 'आपका ऑर्डर तैयार हो रहा है।'],
    ready: ['ऑर्डर तैयार है', 'आपका ऑर्डर तैयार है।'],
    completed: ['ऑर्डर पूरा हुआ', 'आपका ऑर्डर पूरा हो गया है। Kridha में आने के लिए धन्यवाद।'],
  },
};
self.addEventListener('push', (e) => {
  let order = {};
  try {
    order = e.data.json();
  } catch {
    // shown without details: a push must always show something
  }
  const lang = TEXTS[order.lang] ? order.lang : 'en';
  const [title, text] = TEXTS[lang][order.stage] || ['Kridha', ''];
  const tag = `order-${order.orderId}`; // the same as the page's own notification (orderVoice.ts): one per order
  e.waitUntil(
    self.registration.getNotifications({ tag }).then((shown) => {
      // the open page has already told this step: replace it without a second ring
      const again = shown.some((n) => n.data && n.data.stage === order.stage);
      return self.registration.showNotification(title, {
        body: [order.token == null ? '' : TEXTS[lang].token.replace('#', order.token), text].filter(Boolean).join(' '),
        lang,
        icon: '/logo-round.png',
        tag,
        renotify: !again,
        data: { url: '/?app=1', stage: order.stage },
        ...(!again && { vibrate: [200, 100, 200] }),
      });
    })
  );
});

// Nothing is saved on the phone, so customers always get the newest menu. Without internet the
// installed app shows this page instead of the browser's error.
const OFFLINE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kridha</title>
<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;box-sizing:border-box;background:#10201a;color:#c6d3cb;font-family:sans-serif;text-align:center}h1{margin:0;color:#ffcf87}p{margin:0;font-size:16px}button{margin-top:12px;border:0;border-radius:16px;padding:16px 28px;background:#ffcf87;color:#10201a;font-size:16px;font-weight:700}</style></head>
<body><h1>Kridha</h1><p>No internet. Please connect and try again.</p><p>ઇન્ટરનેટ નથી. કનેક્ટ કરીને ફરી પ્રયાસ કરો.</p><p>इंटरनेट नहीं है। कनेक्ट करके फिर कोशिश करें।</p><button onclick="location.reload()">Try again · ફરી પ્રયાસ કરો</button></body></html>`;
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(
    fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
  );
});
