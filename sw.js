// BOOKSHELF — オフライン用のキャッシュ
const CACHE = "bookshelf-v11";
// これが無いと始まらないもの
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-512.png"];
// 表紙
const COVERS = [
  "./covers/sample-other-way-home.jpg", "./covers/sample-maple-street.jpg",
  "./covers/sample-golden-drop.jpg", "./covers/sample-corner-cafe.jpg",
  "./covers/sample-winter-phones.jpg", "./covers/sample-as-winter-approaches.jpg",
  "./covers/sample-productive-days-nyc.jpg", "./covers/sample-broken-clock.jpg",
  "./covers/sample-rooms-music.jpg", "./covers/sample-by-time.jpg",
  "./covers/sample-ten-rings.jpg", "./covers/tandokuko-01.jpg",
  "./covers/sample-language-of-flowers.jpg", "./covers/sample-odyssey.jpg"
];
// 長い本の本文。取れなくても止めない（次に開いたときにまた取りに行く）
const BOOKS = ["./books/odyssey.json"];

// 1 つずつ入れる。1 つ失敗しても、ほかと install 全体は止めない。
//   ・addAll は 1 つでもこけると全部やめてしまう。すると install が失敗し、
//     activate が一度も走らないので、古いキャッシュが永久に残る。
//   ・cache:"reload" にしないと、配信側の max-age（GitHub Pages は 600 秒）
//     のせいで、新しいキャッシュの中に古い index.html が入ることがある。
function put(c, u){
  return fetch(new Request(u, {cache: "reload"}))
    .then(res => (res && res.ok) ? c.put(u, res) : null)
    .catch(() => null);
}

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(FILES.concat(COVERS).concat(BOOKS).map(u => put(c, u))))
      .catch(() => null)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  // 古いキャッシュの掃除は、install の成否と切り離す（install がこけても必ず走る）
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .catch(() => null)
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

  // 控えを返すときは、必ずいまの版のキャッシュから。
  // caches.match(req) は名前を指定しないと、オリジン内の全キャッシュを
  // 作られた順に探すので、消し損ねた古いキャッシュの方が勝ってしまう。
  const fromCache = r =>
    caches.match(r, {cacheName: CACHE}).catch(() => undefined);

  e.respondWith(
    fetch(req)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => fromCache(req).then(r => {
        if (r) return r;
        // ページを開こうとしたときだけ、控えの index.html を返す
        if (req.mode === "navigate") return fromCache("./index.html").then(x => x || Response.error());
        return Response.error();
      }))
  );
});
