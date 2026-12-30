const CACHE = "orbit-v11";
const LIB_CACHE = "orbit-lib-v1"; // large report-reading files: saved the first time a report is opened
const ASSETS = ["./", "./index.html", "./health-rules.js", "./lab-reader.js", "./meal-photo.js", "./manifest.json", "./icon-192.png", "./icon-512.png"];
const LIBS = /\/(pdf\.min\.mjs|pdf\.worker\.min\.mjs|tesseract\.min\.js|ocr-worker\.min\.js|tesseract-core[\w-]*\.wasm\.js|eng\.traineddata\.gz)$/;
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache:"reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("orbit-") && k !== CACHE && k !== LIB_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const lib = LIBS.test(new URL(e.request.url).pathname);
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (lib && r.ok) { const copy = r.clone(); e.waitUntil(caches.open(LIB_CACHE).then(c => c.put(e.request, copy))); }
    return r;
  })));
});
