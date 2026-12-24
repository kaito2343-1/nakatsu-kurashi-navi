// 公開ページだけを保存。ログイン・管理画面・外部API・検索語を含むURLは保存しない。
const PREFIX = "nakatsu-kurashi-navi-";
const CACHE = PREFIX + "v27";
const pages = [
  "index.html", "shops.html", "tourism.html", "rankings.html", "favorites.html", "business.html", "articles.html"
];
const assets = [
  "edition.css?v=1", "analytics.js?v=1",
  "app-shell.js?v=25", ...(typeof DecompressionStream === "function" ? ["listings.bin?v=1","catalog-runtime.js?v=1"] : ["catalog.js?v=9"]), "supabase-config.js?v=3",
  "shop-profile-public.js?v=5", "dynamic-facilities-extra.js?v=7", "ui-extra.js?v=2",
  "core-upgrade.js?v=9", "design-refresh.js?v=2", "phase2-features.js?v=5",
  "local-app-theme.js?v=1", "search-ux-upgrade.js?v=4", "ranking.js?v=2",
  "photo-catalog.js?v=1", "articles.css?v=1",
  "photos/aeon.webp", "photos/cinema.webp", "photos/karaage.webp", "photos/road.webp", "photos/station.webp", "photos/youme.webp",
  "place-detail.js?v=2", "place-detail.css?v=2",
  "style.css?v=9", "design-refresh.css?v=2", "local-app-theme.css?v=6",
  "journal.css?v=3", "journal.js?v=3", "coffee.webp", "food.webp", "nakatsu-castle-hero.webp", "manifest.webmanifest", "icons/favicon-32.png",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"
];
const absolute = path => new URL(path, self.registration.scope).href;
const pageUrls = new Set(pages.map(absolute));
const assetUrls = new Set(assets.map(absolute));

self.addEventListener("install", event => {
  // 一部だけの新版に切り替えない。
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Reuse unchanged assets on the v26 → v27 upgrade.
    const oldName = PREFIX + "v26";
    const missing = [...pages];
    const previous = (await caches.keys()).includes(oldName) ? await caches.open(oldName) : null;
    await Promise.all(assets.map(async path => {
      const hit = previous && await previous.match(absolute(path));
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
