(function () {
  "use strict";

  var STYLES = [
    "style.css?v=9",
    "design-refresh.css?v=2",
    "local-app-theme.css?v=3"
  ];

  var SCRIPTS = [
    "script.js?v=10",

    "data/izakaya2-extra.js?v=1",
    "data/ramen-extra.js?v=1",
    "data/parking-extra.js?v=1",
    "data/cafe-extra.js?v=1",
    "data/lunch-extra.js?v=2",
    "data/yakiniku-sushi-extra.js?v=1",
    "data/shopping-extra.js?v=1",
    "data/hotel-extra.js?v=1",
    "data/beauty-extra.js?v=1",
    "data/car-extra.js?v=1",

    "bulk-facilities-001.js?v=1",
    "bulk-facilities-002.js?v=1",
    "bulk-facilities-003.js?v=1",
    "bulk-facilities-004.js?v=1",

    "safety-cleanup-extra.js?v=1",
    "official-url-extra.js?v=1",
    "official-url-extra-002.js?v=1",
    "official-url-extra-003.js?v=1",
    "real-only-extra.js?v=1",
    "instagram-extra-001.js?v=1",
    "instagram-extra-002.js?v=1",

    "supabase-config.js?v=3",
    "shop-profile-public.js?v=4",
    "dynamic-facilities-extra.js?v=6",

    "ui-extra.js?v=2",

    "core-upgrade.js?v=3",

    "design-refresh.js?v=2",
    "phase2-features.js?v=2",

    "local-app-theme.js?v=1",
    "search-ux-upgrade.js?v=2"
  ];

  // 公開ページは読み取り専用。店舗ログイン用の SDK は店舗ポータルでのみ使う。
  const page = document.body.dataset.page;
  if (page === "rankings") SCRIPTS.push("ranking.js?v=2");
  if (page === "tourism" || page === "business") {
    SCRIPTS = ["ui-extra.js?v=2", "design-refresh.js?v=2", "local-app-theme.js?v=1"];
  }

  function getBasePath() {
    var current = document.currentScript && document.currentScript.src;

    if (!current) {
      return "./";
    }

    return current.replace(/app-shell\.js.*$/, "");
  }

  var BASE = getBasePath();

  function loadStyles() {
    STYLES.forEach(function (href) {
      var link = document.createElement("link");

      link.rel = "stylesheet";
      link.href = BASE + href;

      document.head.appendChild(link);
    });
  }

  // 通信は並行にし、実行は定義順を守る。追加データは基本の一覧が描画されてから取得する。
  function loadScripts(list) {
    return Promise.all(list.map(function (src) {
      return new Promise(function (resolve) {
        var script = document.createElement("script");
        script.async = false;
        script.src = /^https?:/.test(src) ? src : BASE + src;
        script.onload = resolve;
        script.onerror = function () {
          console.warn("[app-shell] 読み込み失敗:", src);
          resolve();
        };
        document.body.appendChild(script);
      });
    }));
  }

  function start() {
    loadScripts(SCRIPTS).then(function () {
      document.dispatchEvent(new CustomEvent("nakatsu:app-ready"));
    });
  }

  loadStyles();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
