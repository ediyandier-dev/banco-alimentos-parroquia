/* Service worker: recibe los avisos de los jueves y abre el portal al tocarlos */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { b: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.t || "Reparto de comida", {
    body: d.b || "Toca para abrir.",
    icon: "icono/familias-192.png", badge: "icono/aviso.png",
    tag: d.tag || "ig", renotify: true,
    data: { url: new URL(d.url || "./familia.html", self.registration.scope).href },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data && e.notification.data.url;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) if (w.url.includes("familia.html")) { await w.focus(); return w.navigate(url); }
    return self.clients.openWindow(url);
  })());
});
