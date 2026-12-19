// Shows order status notifications on the customer's phone (Android only allows them from here).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// a tap opens the customer's menu page again
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data && e.notification.data.url;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((pages) => {
      const page = pages.find((p) => p.url === url) || pages[0];
      if (page) return page.focus();
      return url ? self.clients.openWindow(url) : undefined;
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
