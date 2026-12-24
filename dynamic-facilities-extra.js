// 公開ページは認証セッションを使わず、掲載用フィールドだけを読み取る。
(function () {
  "use strict";

  const config = window.NAKATSU_SUPABASE_CONFIG;
  if (!config?.enabled || !config.url || !config.publicKey || !config.table) return;
  const columns = [
    "id", "is_published", "name", "category", "description", "address", "phone",
    "hours", "closed", "map_url", "official_url", "instagram", "image_url",
    "tags", "memo", "verified", "updated_at"
  ];
  const text = value => typeof value === "string" ? value.trim() : "";
  const webLink = value => /^https?:\/\//i.test(text(value)) ? text(value) : "";
  let loading = false;

  async function read(table, select, filters = {}) {
    const url = new URL("/rest/v1/" + encodeURIComponent(table), config.url);
    url.search = new URLSearchParams({ select, ...filters });
    const headers = { apikey: config.publicKey, Accept: "application/json" };
    // 旧形式の anon JWT との互換性を維持する。
    if (config.publicKey.startsWith("eyJ")) headers.Authorization = "Bearer " + config.publicKey;
    const controller = new AbortController();
    // 初回はCORSの事前通信と本体の2往復。基本一覧はこの待ち時間中も利用可能。
    const timeout = setTimeout(() => controller.abort(), 16000);
    try {
      const response = await fetch(url, { headers, signal: controller.signal, credentials: "omit", cache: "no-store" });
      if (!response.ok) throw new Error(table + " HTTP " + response.status);
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error(table + " invalid response");
      return rows;
    } finally {
      clearTimeout(timeout);
    }
  }

  // 既存のお気に入りで使う数値 ID を維持する。
  function dynamicId(id) {
    const base = Number(config.dynamicIdBase || 900000);
    if (Number.isSafeInteger(Number(id))) return base + Number(id);
    let hash = 0;
    for (const c of String(id)) hash = (hash * 31 + c.charCodeAt(0)) | 0;
    return base + Math.abs(hash % 90000);
  }

  function convert(row) {
    const tags = Array.isArray(row.tags) ? row.tags : text(row.tags).split(",");
    return {
      id: dynamicId(row.id), supabaseId: row.id, dynamicSource: "supabase",
      name: text(row.name), category: text(row.category) || "その他",
      description: text(row.description), address: text(row.address), phone: text(row.phone),
      hours: text(row.hours), closed: text(row.closed), mapUrl: webLink(row.map_url),
      officialUrl: webLink(row.official_url), imageUrl: webLink(row.image_url),
      instagram: text(row.instagram), tags: tags.map(text).filter(Boolean),
      memo: text(row.memo), verified: row.verified === true, updatedAt: text(row.updated_at).slice(0, 10)
    };
  }

  function mergeRows(rows) {
    const key = f => JSON.stringify([f.name.trim(), text(f.address)]);
    const byPlace = new Map(facilities.map(f => [key(f), f]));
    const ids = new Set(facilities.map(f => f.id));
    const added = [];
    for (const row of rows) {
      if (row?.is_published !== true || !text(row.name) || row.id == null || row.id === "") continue;
      const item = convert(row);
      // 初期登録時の名前だけの行は、所在地・連絡先等が揃うまで案内しない。
      if (!item.address && !item.phone && !item.officialUrl && !item.mapUrl) continue;
      if (byPlace.has(key(item)) || ids.has(item.id)) continue;
      byPlace.set(key(item), item);
      ids.add(item.id);
      added.push(item);
    }
    facilities.push(...added);
    window.NAKATSU_DYNAMIC_FACILITIES = facilities.filter(f => f.dynamicSource === "supabase");
    return added.length;
  }

  function report(message, canRetry) {
    const target = document.getElementById("resultCount") || document.getElementById("homeCategoryRail") || document.getElementById("categoryRanking");
    if (!target) return;
    let status = document.getElementById("dynamicFacilitiesStatus");
    if (!status) {
      status = document.createElement("div");
      status.id = "dynamicFacilitiesStatus";
      status.setAttribute("role", "status");
      (target.closest(".shops-results-head") || target).after(status);
    }
    status.hidden = !message;
    status.toggleAttribute("data-loading", !!message && !canRetry);
    status.textContent = message;
    if (canRetry) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "再読み込み";
      button.addEventListener("click", refresh);
      status.append(button);
    }
  }

  // 公開施設は写真等の応答を待たずに検索可能にする。店舗発信の情報は照合後にまとめて表示。
  async function refresh() {
    if (loading || typeof facilities === "undefined") return;
    loading = true;
    report("店舗の更新情報を確認中…", false);
    let pending = 0;
    let frame;
    function publish() {
      const added = pending;
      pending = 0;
      document.dispatchEvent(new CustomEvent("nakatsu:facilities-updated", { detail: { added } }));
      window.render();
    }
    try {
      const listings = read(config.table, columns.join(","), {
        is_published: "eq.true", order: "sort_order.asc.nullslast,id.asc"
      }).then(rows => {
        pending = mergeRows(rows);
        if (pending) frame = requestAnimationFrame(publish);
      });
      const [result, updates] = await Promise.allSettled([
        listings,
        window.nakatsuShopUpdates.read(read)
      ]);
      // 同じフレーム内で揃ったら再描画を一度にまとめる。
      if (frame !== undefined) cancelAnimationFrame(frame);
      const changed = updates.status === "fulfilled" && window.nakatsuShopUpdates.apply(facilities, updates.value);
      if (pending || changed) publish();
      const failures = [result, updates, ...(updates.value || [])].filter(r => r.status === "rejected");
      failures.forEach(r => console.warn("[公開データ]", r.reason.message));
      report(failures.length ? "一部の更新情報を取得できませんでした。掲載済みの情報は検索できます。" : "", !!failures.length);
    } catch (error) {
      console.warn("[公開データ]", error.message);
      report("店舗の更新情報を確認できませんでした。", true);
    } finally {
      loading = false;
    }
  }

  document.addEventListener("nakatsu:app-ready", refresh, { once: true });
})();
