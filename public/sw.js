// Appka funguje aj bez signálu. Stránka sa skúša zo siete, súbory so zmeneným menom idú z pamäte.
const CACHE = 'training-1'
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './manifest.webmanifest', './icons/icon-192.png'])).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (e.request.mode === 'navigate') { e.respondWith((async () => { const c = await caches.open(CACHE); try { const r = await fetch(e.request, { signal: AbortSignal.timeout(4000) }); if (r.ok) await c.put('./', r.clone()); return r } catch { return (await c.match('./')) ?? Response.error() } })()); return }
  e.respondWith((async () => { const c = await caches.open(CACHE), hit = await c.match(e.request); if (hit) return hit; const r = await fetch(e.request); if (r.ok) await c.put(e.request, r.clone()); return r })())
})
