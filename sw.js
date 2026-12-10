/* Service worker for offline use. The build fills in VERSION and FILES (see offline-plugin.ts). */
const VERSION = "19d464cb188a";
const CACHE = `route-desk-${VERSION}`;
const FILES = [
  "./",
  "./assets/IBMPlexMono-500-latin-DSY6xOcd.woff2",
  "./assets/IBMPlexMono-500-latin-ext-CAhNIIs5.woff2",
  "./assets/IBMPlexMono-700-latin-7sUh57Bg.woff2",
  "./assets/IBMPlexMono-700-latin-ext-Dhimjc7-.woff2",
  "./assets/ZenKakuGothicNew-400-latin-BEdayliK.woff2",
  "./assets/ZenKakuGothicNew-500-latin-Dfjj7AIU.woff2",
  "./assets/ZenKakuGothicNew-700-latin-Dgv0FPyh.woff2",
  "./assets/ZenKakuGothicNew-900-latin-Br6kKb4x.woff2",
  "./assets/index-BTVW7g8b.css",
  "./assets/index-DRcrdOXZ.js",
  "./assets/worker-BCr_dgBQ.js",
  "./favicon.svg",
  "./index.html"
];
const BASE = self.registration.scope;
const resolveUrl = (path) => new URL(path, BASE).toString();

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((path) => new Request(resolveUrl(path), { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("route-desk-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "version") event.source?.postMessage({ type: "version", version: VERSION });
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (!req.url.startsWith(BASE)) return;

  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const stored = () =>
          cache.match(resolveUrl("./index.html"), { ignoreVary: true }).then((r) => r || cache.match(BASE, { ignoreVary: true }));
        try {
          const net = fetch(req);
          const timeout = new Promise((resolve) => setTimeout(resolve, 3000, null));
          const res = await Promise.race([net, timeout]);
          if (res && res.ok) return res;
          return (await stored()) || (await net);
        } catch {
          const s = await stored();
          if (s) return s;
          throw new Error("offline and not stored");
        }
      })(),
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true, ignoreVary: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.type === "basic") cache.put(req, res.clone());
      return res;
    }),
  );
});
