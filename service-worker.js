/* ============================================================
   中津くらしナビ service-worker.js

   HTMLはネット優先、CSS・JS・画像はキャッシュ優先です。
   公開ページの読み込み構成を変更した場合はバージョンを更新します。
   ============================================================ */

const CACHE_VERSION = "v13";

const CACHE_NAME =
  "nakatsu-kurashi-navi-" + CACHE_VERSION;

const APP_SHELL = [
  "./",
  "./index.html",
  "./shops.html",
  "./tourism.html",
  "./rankings.html",
  "./favorites.html",
  "./business.html",

  "./style.css?v=9",
  "./design-refresh.css?v=2",
  "./manifest.webmanifest",
  "./app-shell.js?v=17",
  "./local-app-theme.css?v=4",
  "./local-app-theme.js?v=1",
  "./supabase-auth.js?v=2",
  "./phase4-shop-status.js?v=1",
  "./shop-dashboard.js?v=5",

  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

/* インストール */
self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(
        APP_SHELL.map(function (url) {
          return cache.add(url).catch(function (error) {
            console.warn(
              "[service-worker] キャッシュ失敗:",
              url,
              error
            );
          });
        })
      );
    })
  );

  self.skipWaiting();
});

/* 古いキャッシュを削除 */
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) {
            return (
              key.indexOf(
                "nakatsu-kurashi-navi-"
              ) === 0 &&
              key !== CACHE_NAME
            );
          })
          .map(function (key) {
            return caches.delete(key);
          })
      );
    })
  );

  if (self.registration.navigationPreload) {
    event.waitUntil(self.registration.navigationPreload.enable().catch(() => {}));
  }
  event.waitUntil(self.clients.claim());
});

/* 通信処理 */
self.addEventListener("fetch", function (event) {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  /* 外部サイトのファイルは通常通信 */
  if (url.origin !== self.location.origin) {
    return;
  }

  // 管理画面をオフラインの古い版に戻さない。
  if (/\/(admin|shop-dashboard)\.html$/.test(url.pathname)) return;

  /* HTMLページはネット優先 */
  if (request.mode === "navigate") {
    event.respondWith(
      Promise.resolve(event.preloadResponse)
        .catch(() => undefined)
        .then(response => response || fetch(request))
        .then(function (response) {
          const copy = response.clone();

          caches
            .open(CACHE_NAME)
            .then(function (cache) {
              cache.put(request, copy);
            });

          return response;
        })
        .catch(function () {
          return caches
            .match(request)
            .then(function (cached) {
              return (
                cached ||
                caches.match("./index.html") ||
                caches.match("./")
              );
            });
        })
    );

    return;
  }

  /* CSS・JS・画像はキャッシュ優先 */
  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) {
        return cached;
      }

      return fetch(request)
        .then(function (response) {
          if (
            response &&
            response.status === 200 &&
            response.type === "basic"
          ) {
            const copy = response.clone();

            caches
              .open(CACHE_NAME)
              .then(function (cache) {
                cache.put(request, copy);
              });
          }

          return response;
        })
        .catch(function () {
          return new Response("", {
            status: 408,
            statusText: "Offline"
          });
        });
    })
  );
});
