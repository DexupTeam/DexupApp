// Servi à la place de sw.js sur l'ancienne adresse (dexup.netlify.app, voir netlify.toml). Sans lui,
// les appareils qui ont déjà l'app continueraient de la lire dans leur cache et ne verraient jamais la
// redirection vers app.dexup.fr : il vide ce cache, se désinscrit, puis recharge les pages ouvertes.
// Les données locales (IndexedDB, localStorage) ne sont pas touchées.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    for (const key of await caches.keys()) await caches.delete(key);
    const pages = await self.clients.matchAll({ type: 'window' });
    await self.registration.unregister();
    await Promise.all(pages.map((page) => page.navigate(page.url).catch(() => {})));
  })());
});
