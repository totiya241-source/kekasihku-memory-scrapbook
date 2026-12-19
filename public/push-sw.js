// Background reminders only: shows the notification a push carries and opens the app on tap.
// It is separate from the offline worker (/sw.js) and has no fetch handler, so it never touches
// the offline cache. Registered with scope /push/ by src/lib/push-client.ts.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || "KEGIATAN KEKASIHKU ❤️";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "Ada pengingat jadwal buat kamu, sayang ❤️",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: data.tag || "jadwal",
      renotify: true,
      data: { url: "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((c) => new URL(c.url).origin === self.location.origin);
      if (open) return open.focus();
      return self.clients.openWindow("/");
    })(),
  );
});
