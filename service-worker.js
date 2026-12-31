// 公開ページだけを保存。ログイン・管理画面・外部API・検索語を含むURLは保存しない。
const PREFIX = "nakatsu-kurashi-navi-";
const CACHE = PREFIX + "v75";
const pages = [
  "index.html", "shops.html", "tourism.html", "rankings.html", "favorites.html", "business.html", "articles.html",
  "season.html","market.html","ig.html","changes.html","day.html","cafe.html","nakadono.html","station.html","family.html","karaage.html","yabakei.html"
];
const assets = [
  "morning.css?v=2","photos/nakakura.webp",
  "analytics.js?v=14","analytics.js?v=13","analytics.js?v=12","analytics.js?v=11","analytics.js?v=10","analytics.js?v=9","analytics.js?v=8","analytics.js?v=7","analytics.js?v=6","business.css?v=1","analytics.js?v=5",
  "changes.css?v=1","changes.js?v=3",
  "day.css?v=1","analytics.js?v=4","town.css?v=6","town.js?v=6","guide.css?v=2","guide.css?v=1","directory-search.css?v=2","analytics.js?v=2","directory.css?v=3","directory-groups.css?v=1",
  "app-shell.js?v=49","explore.css?v=9", ...(typeof DecompressionStream === "function" ? ["listings.bin?v=10","catalog-runtime.js?v=9"] : ["catalog.js?v=19"]),
  "supabase-config.js?v=3","shop-profile-public.js?v=6","dynamic-facilities-extra.js?v=8",
  "core-upgrade.js?v=24","phase2-features.js?v=12","search-ux-upgrade.js?v=9","nearby.js?v=5","explore.js?v=7","ranking.js?v=4",
  "photo-catalog.js?v=4","articles.css?v=2","place-detail.js?v=13","place-detail.css?v=6",
  "photos/landmarks/moat.webp","photos/landmarks/ninomaru.webp","photos/landmarks/hall.webp","photos/landmarks/bridge.webp","photos/landmarks/tunnel.webp",
  "photos/aeon.webp","photos/cinema.webp","photos/karaage.webp","photos/road.webp","photos/station.webp","photos/youme.webp",
  "plans.js?v=2","saved.css?v=3","journal.css?v=16","journal.js?v=23","today.js?v=7","today.css?v=5","postcards.css?v=3","postcards.webp","shops-art.webp","photos/search-castle.webp","photos/shops-art-mini.webp","photos/postcards-mini.webp","castle-small.webp","castle.webp","manifest.webmanifest","icons/favicon-32.png",
  "icons/icon-192.png","icons/icon-512.png","icons/icon-192-maskable.png","icons/icon-512-maskable.png","icons/apple-touch-icon.png"
];
const absolute = path => new URL(path, self.registration.scope).href;
const pageUrls = new Set(pages.map(absolute));
const assetUrls = new Set(assets.map(absolute));

self.addEventListener("install", event => {
  // 一部だけの新版に切り替えない。
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Reuse only static assets. Dot refreshes the catalog under the same URL.
    const oldName = PREFIX + "v74";
    const missing = [...pages];
    const previous = (await caches.keys()).includes(oldName) ? await caches.open(oldName) : null;
    await Promise.all(assets.map(async path => {
      const hit = !/^(?:listings\.bin|catalog(?:-runtime)?\.js|directory\.css)\?/.test(path) && !/^(analytics|core-upgrade|supabase-config)\.js/.test(path) && previous && await previous.match(absolute(path));
      if (hit && hit.ok) await cache.put(absolute(path), hit);
      else missing.push(path);
    }));
    await cache.addAll(missing.map(path =>
      new Request(absolute(path), { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (assetUrls.has(url.href)) {
    event.respondWith(caches.match(request, { cacheName: CACHE }).then(hit => hit || fetch(request)));
    return;
  }
  if (request.mode !== "navigate") return;
  url.search = "";
  url.hash = "";
  const key = url.href === self.registration.scope ? absolute("index.html") : url.href;
  if (key.startsWith(absolute("places/"))) {
    const file = key.slice(absolute("places/").length);
    if (file && !/^(?:index|[0-9]+)\.html$/.test(file)) return;
    // Do not persist visit history. Open the equivalent local listing when the network fails.
    event.respondWith((async () => {
      try {
        if (self.navigator.onLine !== false) {
          const response = await fetch(request);
          if (response.status < 500) return response;
        }
      } catch {}
      const place = file.match(/^(\d+)\.html$/);
      return Response.redirect(absolute("shops.html" + (place ? "?place=" + place[1] : "")), 302);
    })());
    return;
  }
  if (!pageUrls.has(key)) return;
  event.respondWith((async () => {
    let response;
    try {
      response = await fetch(request);
      if (response.status < 500) return response;
    } catch { /* 通信断でも同じ画面の検索条件を維持する */ }
    return (await caches.match(key, { cacheName: CACHE })) || response ||
      new Response("接続を確認して再読み込みしてください。", {
        status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
  })());
});
