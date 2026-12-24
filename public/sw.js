// Appka funguje aj bez signálu. Stránka sa skúša zo siete, súbory so zmeneným menom idú z pamäte.
// Fotky a dáta zo servera sem nikdy nejdú: ukladá sa iba to, čo je z adresy samotnej appky.
const CACHE = 'training-__BUILD__'
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './manifest.webmanifest', './icons/icon-192.png', '__FILES__'])).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('training-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (e.request.mode === 'navigate') { e.respondWith((async () => { const c = await caches.open(CACHE); try { const r = await fetch(e.request, { signal: AbortSignal.timeout(4000) }); if (r.ok) await c.put('./', r.clone()); return r } catch { return (await c.match('./', { ignoreVary: true })) ?? Response.error() } })()); return }
  e.respondWith((async () => { const c = await caches.open(CACHE), hit = await c.match(e.request, { ignoreVary: true }); if (hit) return hit; const r = await fetch(e.request); if (r.ok && u.pathname.includes('/assets/')) await c.put(e.request, r.clone()); return r })())
})
