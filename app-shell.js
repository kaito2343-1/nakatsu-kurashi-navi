(function () {
  "use strict";

  const page = document.body.dataset.page;
  const listings = ["home","shops","favorites","rankings"].includes(page);
  const SCRIPTS = listings ? [
    "catalog.js?v=19", "supabase-config.js?v=3", "shop-profile-public.js?v=6",
    "dynamic-facilities-extra.js?v=8", "photo-catalog.js?v=4", "core-upgrade.js?v=24"
  ] : [];
  if (page === "shops" || page === "favorites") {
    SCRIPTS.push("phase2-features.js?v=12", "search-ux-upgrade.js?v=9");
    if (page === "shops") SCRIPTS.push("nearby.js?v=5","explore.js?v=7");
  }
  if (["home","shops","favorites"].includes(page)) SCRIPTS.push("place-detail.js?v=13");
  if (page === "rankings") SCRIPTS.push("ranking.js?v=4");

  function getBasePath() {
    var current = document.currentScript && document.currentScript.src;

    if (!current) {
      return "./";
    }

    return current.replace(/app-shell\.js.*$/, "");
  }

  var BASE = getBasePath();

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
    if (SCRIPTS[0] === "catalog.js?v=19" && typeof DecompressionStream === "function") {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4500);
      try {
        const res = await fetch(BASE+"listings.bin?v=10", {signal:ctrl.signal});
        if (!res.ok) throw Error("catalog");
        const rows = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).json();
        if (!Array.isArray(rows) || !rows.length) throw Error("empty");
        window.nakatsuReadyRows = rows;
        await loadScripts(["catalog-runtime.js?v=9"]);
        if (typeof facilities !== "undefined") SCRIPTS.shift();
        delete window.nakatsuReadyRows;
      } catch { /* Use the complete catalog when offline or unsupported. */ }
      finally { clearTimeout(timer); }
    }
    await loadScripts(SCRIPTS);
    if (listings && (typeof facilities === "undefined" || !window.nakatsuCategoryCounts)) {
      const notice = document.createElement("p");
      notice.setAttribute("role","alert");
      notice.textContent = "掲載データを読み込めませんでした。";
      const link = document.createElement("a");
      link.href = "places/";
      link.textContent = "施設一覧から探す";
      const retry = document.createElement("button");
      retry.textContent = "再読み込み";
      retry.onclick = () => location.reload();
      notice.append(link, "　", retry);
      document.querySelector("#resultCount, #homeCategoryRail, #categoryRanking")?.before(notice);
      return;
    }
    if (listings && !document.getElementById("homeCategoryRail")) {
      // Recompute time-sensitive badges after a background tab becomes visible.
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && !document.querySelector("dialog[open]")) window.render();
      });
    }
    document.dispatchEvent(new CustomEvent("nakatsu:app-ready"));
  }

  // 公開ページだけをオフライン用に準備する。登録に失敗しても通常の検索は使える。
  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(BASE + "service-worker.js")
        .catch(error => console.warn("オフライン準備失敗", error));
    }, { once: true });
  }


  // Let the browser fetch the scripts while the catalog is being decoded.
  // Their execution order is still controlled by loadScripts.
  if (listings && typeof DecompressionStream === "function") {
    for (const src of SCRIPTS.slice(1)) {
      if (document.querySelector('link[rel="preload"][href="'+src+'"]')) continue;
      const hint = document.createElement("link");
      hint.rel = "preload";
      hint.as = "script";
      hint.href = BASE + src;
      document.head.appendChild(hint);
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
