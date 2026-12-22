(function () {
  "use strict";

  var STYLES = [
    "style.css?v=9",
    "design-refresh.css?v=2",
    "local-app-theme.css?v=2"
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
    "dynamic-facilities-extra.js?v=5",

    "ranking.js?v=1",
    "ui-extra.js?v=2",
    "about-extra.js?v=1",

    "core-upgrade.js?v=2",

    "design-refresh.js?v=2",
    "phase2-features.js?v=2",

    "local-app-theme.js?v=1",
    "search-ux-upgrade.js?v=2"
  ];

  var OPTIONAL = [
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
    "supabase-auth.js?v=2",
    "phase4-shop-status.js?v=1",
    "status-note-extra.js?v=2",
    "phase6-business-upgrade.js?v=7",
    "phase6-position-fix.js?v=1",
    "shop-profile-public.js?v=3"
  ];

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

  // 通信は並行にし、実行は定義順を守る。外部SDKを待たずに検索を開始する。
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
      loadScripts(OPTIONAL);
    });
  }

  loadStyles();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
