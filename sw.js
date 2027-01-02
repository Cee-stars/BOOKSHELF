// BOOKSHELF — オフライン用のキャッシュ
const CACHE = "bookshelf-v7";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-512.png"];
// 表紙。1 枚でも取れないと addAll は全部やめてしまうので、こちらは 1 枚ずつ入れる
const COVERS = [
  "./covers/sample-other-way-home.jpg", "./covers/sample-maple-street.jpg",
  "./covers/sample-golden-drop.jpg", "./covers/sample-corner-cafe.jpg",
  "./covers/sample-winter-phones.jpg", "./covers/sample-as-winter-approaches.jpg",
  "./covers/sample-productive-days-nyc.jpg", "./covers/sample-broken-clock.jpg",
  "./covers/sample-rooms-music.jpg", "./covers/sample-by-time.jpg",
  "./covers/sample-ten-rings.jpg", "./covers/tandokuko-01.jpg"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES).then(() =>
        Promise.all(COVERS.map(u => c.add(u).catch(() => {})))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ネットがあれば最新を取り、無ければキャッシュを返す
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;

  // このサイト以外（GitHub API など）には手を出さない。
  // 横取りするとトークン付きの応答をキャッシュしてしまい、
  // 通信に失敗したときには index.html が返ってしまうため。
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    fetch(req)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then(r => {
        if (r) return r;
        // ページを開こうとしたときだけ、控えの index.html を返す
        if (req.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      }))
  );
});
