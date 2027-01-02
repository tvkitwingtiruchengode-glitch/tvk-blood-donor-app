importScripts('https://www.gstatic.com/firebasejs/11.0.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging-compat.js');
importScripts('./firebase-config.js?v=20270102i');

const cfg = self.TVK_FIREBASE_CONFIG;
if (cfg && cfg.apiKey && !String(cfg.apiKey).startsWith('REPLACE_')) {
  firebase.initializeApp(cfg);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const title = payload?.notification?.title || 'TVK Blood Donor Alert';
    const body = payload?.notification?.body || 'New update in Tiruchengode blood donor network.';
    self.registration.showNotification(title, {
      body,
      icon: './assets/tvk-emblem.png',
      badge: './assets/tvk-emblem.png',
      data: payload?.data || {}
    });
  });
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('./');
    })
  );
});
