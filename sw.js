// PROTOTYPE - NOT FOR PRODUCTION
// Keeps the game playable offline when it is installed from a web page. Raise V at each release.
const V = 'etd-8', FILES = ['./', 'index.html', 'style.css', 'guerre.css', 'config.js', 'manifest.webmanifest', 'assets/pixel.ttf', 'assets/icon-192.png', 'assets/icon-512.png', ...['data', 'sim', 'feats', 'own', 'lang', 'guerre', 'font', 'sprites', 'render', 'gl', 'meshes', 'models', 'sculpt', 'towers', 'heroes', 'scene', 'island', 'art', 'audio', 'guerre-ui', 'guerre-son', 'guerre-3d', 'main', 'atelier'].map(f => `js/${f}.js`)];
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
