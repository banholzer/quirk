// Keeps the whole app on the device, so it starts without a network. A new
// version is fetched in the background and waits; the page asks for it only
// while no game is running (see js/offline.js).
const VERSION = 'dev'; // replaced by the deploy workflow
const CACHE = `quirk-${VERSION}`;
const FILES = [
  './',
  'manifest.webmanifest',
  'qr.svg',
  'quirk-qr-en.pdf',
  'quirk-qr.pdf',
  'css/base.css',
  'css/app.css',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'js/app.js',
  'js/awake.js',
  'js/draw.js',
  'js/game.js',
  'js/install.js',
  'js/offline.js',
  'js/reorder.js',
  'js/sound.js',
  'js/speech.js',
  'js/store.js',
  'js/texts.js',
  'js/version.js',
];

self.addEventListener('install', (event) => {
  // "reload" goes past the browser's HTTP cache, which may hold old files.
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter((key) => key.startsWith('quirk-') && key !== CACHE);
    await Promise.all(old.map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'activate') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  if (VERSION === 'dev' || event.request.method !== 'GET') return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(event.request, { ignoreSearch: true })) ?? fetch(event.request);
  })());
});
