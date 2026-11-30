/* Pikku Norppa: lets the game open with no signal.
   Online, the newest files are always fetched; the copy kept here is only the fallback. */
const CACHE = 'pikku-norppa-v305-typing-keyboard';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'css/blackjack-table.css', 'css/clinic.css', 'css/geezer.css', 'vendor/three.min.js',
  'js/data.js', 'js/lang.js', 'js/theme.js', 'js/install.js', 'js/appearance.js', 'js/clinic.js', 'js/sim.js', 'js/sweep.js', 'js/coffee.js', 'js/astro.js', 'js/audio.js', 'js/props.js', 'js/seal.js', 'js/fx.js', 'js/world.js', 'js/ui.js', 'js/games.js', 'art/typing-saimaa.webp', 'art/sauna-pull.webp', 'art/sauna-loyly.webp', 'js/typing-art.js', 'js/arcade.js', 'js/pill.js', 'js/track.js', 'js/online.js', 'js/board.js', 'js/geezer-glb.js', 'js/geezer-3d.js', 'js/geezer.js', 'js/dlc-food.js', 'js/dlc-wear.js', 'js/dlc-decor.js', 'js/dlc-window.js', 'js/dlc-litter.js', 'js/dlc-dave.js', 'js/dlc-person.js', 'js/dlc-keepy.js', 'js/dlc-scran.js', 'js/dlc-swim.js', 'js/dlc-shower.js', 'js/dlc-toast.js', 'js/dlc-bin.js', 'js/dlc-words.js', 'js/main.js',
  'fonts/dynapuff-600.woff2', 'fonts/nunito-600.woff2', 'fonts/nunito-800.woff2',
  'icons/favicon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const key = url.origin + url.pathname;            // ignore ?query so one copy serves all
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(key);
    const fresh = fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res && res.ok) cache.put(key, res.clone());
      return res;
    });
    if (!cached) return fresh;
    // give the network a moment; if it is slow or gone, use the kept copy
    const patience = new Promise((resolve) => setTimeout(() => resolve(cached), 2500));
    return Promise.race([fresh.catch(() => cached), patience]);
  })());
});
