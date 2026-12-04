// Heizbuch – Service Worker nur für Kessel-Hinweise (Web Push). Speichert absichtlich nichts zwischen.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch { m = { title: "Heizbuch", body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(m.title || "Heizbuch", {
    body: m.body || "", tag: m.tag || "eta", renotify: true, icon: "icon-192.png", badge: "icon-192.png", data: { url: m.url || "./" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope)) { c.focus(); return; }
    return self.clients.openWindow(url);
  }));
});
