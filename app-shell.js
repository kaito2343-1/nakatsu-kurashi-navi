(function () {
  "use strict";

  var STYLES = [
    "style.css?v=9",
    "design-refresh.css?v=2",
    "local-app-theme.css?v=6"
  ];

  var SCRIPTS = [
    "catalog.js?v=9",
    "supabase-config.js?v=3",
    "shop-profile-public.js?v=5",
    "dynamic-facilities-extra.js?v=7",

    "ui-extra.js?v=2",

    "core-upgrade.js?v=9",

    "design-refresh.js?v=2",
    "phase2-features.js?v=5",

    "local-app-theme.js?v=1",
    "search-ux-upgrade.js?v=4"
  ];

  // 公開ページは読み取り専用。店舗ログイン用の SDK は店舗ポータルでのみ使う。
  const page = document.body.dataset.page;
  if (["home", "shops", "favorites"].includes(page)) {
    STYLES.push("place-detail.css?v=2");
    SCRIPTS.splice(SCRIPTS.indexOf("core-upgrade.js?v=9"), 0, "photo-catalog.js?v=1");
    SCRIPTS.push("place-detail.js?v=2");
  }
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

  async function start() {
    if (SCRIPTS[0] === "catalog.js?v=9" && typeof DecompressionStream === "function") {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4500);
      try {
        const res = await fetch(BASE+"listings.bin?v=1", {signal:ctrl.signal});
        if (!res.ok) throw Error("catalog");
        const rows = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).json();
        if (!Array.isArray(rows) || !rows.length) throw Error("empty");
        window.nakatsuReadyRows = rows;
        await loadScripts(["catalog-runtime.js?v=1"]);
        if (typeof facilities !== "undefined") SCRIPTS.shift();
        delete window.nakatsuReadyRows;
      } catch { /* Use the complete catalog when offline or unsupported. */ }
      finally { clearTimeout(timer); }
    }
    loadScripts(SCRIPTS).then(function () {
      document.dispatchEvent(new CustomEvent("nakatsu:app-ready"));
    });
  }

  // 公開ページだけをオフライン用に準備する。登録に失敗しても通常の検索は使える。
  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(BASE + "service-worker.js")
        .catch(error => console.warn("オフライン準備失敗", error));
    }, { once: true });
  }

  loadStyles();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
