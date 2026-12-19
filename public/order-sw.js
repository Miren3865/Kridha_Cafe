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
