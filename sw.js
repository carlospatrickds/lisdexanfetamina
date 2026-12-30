// Permite abrir o app sem internet. Os registros do diário ficam no localStorage, não aqui.
// Ao mudar a lista APP, aumente o número da versão.
const PREFIX = 'diario-lisdex-';
const CACHE = PREFIX + 'v1';
const APP = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});

// O domínio github.io é dividido com outros apps: apaga só os caches antigos deste.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Com internet, usa sempre a versão publicada; sem internet, a última guardada.
async function networkFirst(req, key) {
  const cache = await caches.open(CACHE);
  try {
    // Sem isto, o cache do navegador (10 min no GitHub Pages) pode devolver a versão anterior.
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok) await cache.put(key, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(key);
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') await cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // O vídeo é pedido em partes (resposta 206), que o cache não aceita: vai direto para a rede.
  if (url.pathname.endsWith('.mp4')) return;
  if (FONTS.includes(url.origin)) e.respondWith(cacheFirst(req));
  else if (url.origin === location.origin) e.respondWith(networkFirst(req, req.mode === 'navigate' ? './' : req));
});
