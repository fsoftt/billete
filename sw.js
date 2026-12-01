// Limpieza: la app vivió antes en /billete/ con su propio service worker. Este archivo reemplaza
// a ese worker y lo elimina para que no sirva archivos viejos desde la caché.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k === 'billete-v1') await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
})()));
