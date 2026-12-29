// Lecture hors connexion : les fichiers du site sont gardés en cache, les appels au serveur jamais.
const CACHE = "cdc-v0.14";
const SHELL = ["./", "index.html", "config.js", "assets/styles.css?v=0.9", "assets/common.js?v=0.4", "assets/regles.js?v=0.6",
  "assets/regles-ui.js?v=0.3", "assets/vote.js?v=0.6", "assets/logo.png?v=1", "assets/sceau.png?v=1", "manifest.webmanifest"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.hostname.endsWith("supabase.co")) return;
  const cacheable = url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(url.hostname);
  if (!cacheable) return;
  // Réseau d'abord (règles à jour), cache en secours.
  e.respondWith(fetch(e.request).then(r => {
    if (r && (r.ok || r.type === "opaque")) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: url.origin === location.origin && url.pathname.endsWith("/") })
    .then(m => m || caches.match("index.html"))));
});
