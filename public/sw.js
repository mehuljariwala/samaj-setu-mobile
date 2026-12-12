// Phone alerts from the samaj (lib/push.ts, components/app/phone-alerts.tsx).
// Only shows what is pushed and opens the app when tapped; it caches nothing,
// so the app loads exactly as it does without it.

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'ગુજરાતી ખત્રી સમાજ', {
      body: data.body || '',
      icon: '/icon-192.png',
      lang: 'gu',
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(self.clients.openWindow(url));
});
