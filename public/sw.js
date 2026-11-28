/* MediVox AI service worker: caches the app shell so the app opens without internet.
   API calls (Gemini, openFDA) are never cached; the app queues them while offline. */
const VERSION = "medivox-shell-v2";
const PAGES = ["/", "/assistant", "/medicines", "/voice", "/how-it-works", "/profiles", "/settings", "/privacy", "/report", "/offline"];
const STATIC = ["/manifest.webmanifest", "/recorder-worklet.js", "/icons/icon-192.png", "/icons/icon-512.png", "/favicon.ico"];

async function precache() {
  const cache = await caches.open(VERSION);
  await cache.addAll(STATIC).catch(() => {});
  const assets = new Set();
  for (const page of PAGES) {
    try {
      const res = await fetch(page, { credentials: "same-origin" });
      if (!res.ok) continue;
      await cache.put(page, res.clone());
      const html = await res.text();
      for (const m of html.matchAll(/\/_next\/static\/[^"'\s)]+/g)) assets.add(m[0].replace(/\\u0026/g, "&"));
    } catch {
      // Keep going: a page that fails now is cached on the next visit.
    }
  }
  await Promise.all([...assets].map((url) => cache.add(url).catch(() => {})));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("medivox-shell") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Pages: network first (fresh content and a fresh CSP nonce), cached copy when offline.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(url.pathname)) || (await caches.match("/offline")) || Response.error()),
    );
    return;
  }

  // Hashed build files never change: cache first.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Everything else on our origin: stale-while-revalidate.
  event.respondWith(
    caches.match(req).then((hit) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit || Response.error());
      return hit || network;
    }),
  );
});
