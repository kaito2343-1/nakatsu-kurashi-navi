/* ============================================================
   中津くらしナビ 改善パッチ
   - 既存 facilities 配列を活かす
   - 目的別カテゴリで絞り込み
   - キーワード検索とカテゴリ検索を同時利用
   - mapUrlがない場合はGoogleマップ検索URLを自動生成
   - 確認済み / 要確認 / 最終更新日を表示
   ============================================================ */

(function () {
  // 一覧、ホーム、キーワードのカテゴリ名で同じ判定を使う。
  // 住所・紹介文の「駐車場あり」「病院の近く」などは施設の種類に含めない。
  const CATEGORY_PRESETS = [
    { key: "all", label: "すべて", icon: "🔎" },
    { key: "飲食店", icon: "🍽️", group: /飲食|ご飯|弁当|惣菜|ランチ|定食|ラーメン|居酒屋|焼肉|寿司|からあげ|食堂|レストラン|喫茶|^カフェ|焼き鳥|テイクアウト/ },
    { key: "居酒屋", icon: "🍺", group: /居酒屋|酒場|焼き鳥/, tags: ["居酒屋", "大衆酒場"] },
    { key: "ラーメン", icon: "🍜", group: /ラーメン|中華そば|らーめん/, tags: ["ラーメン", "中華そば"] },
    { key: "カフェ", icon: "☕", group: /^カフェ|喫茶/, tags: ["カフェ", "喫茶店"] },
    { key: "病院", icon: "🏥", group: /病院|歯医者|歯科|クリニック|医院|診療所/ },
    { key: "薬局", icon: "💊", group: /薬局|ドラッグストア/ },
    { key: "駐車場", icon: "🅿️", group: /駐車場|パーキング/ },
    { key: "スーパー", label: "スーパー・コンビニ", icon: "🛒", group: /スーパー|コンビニ|ショッピング|買い物/, tags: ["スーパー", "コンビニ", "ショッピングモール"] },
    { key: "観光", icon: "🏯", group: /観光|釣り場|公園|歴史|名所|温泉/, tags: ["観光", "歴史", "公園", "温泉", "名所", "絶景"] },
    { key: "生活", icon: "🏠", group: /生活|市役所|手続き|銀行|ATM|郵便|コインランドリー|相談|福祉|子育て|図書館|ホテル|美容|車・|修理|ガソリン/, tags: ["公共施設", "図書館", "交通"] }
  ];
  CATEGORY_PRESETS.forEach(function (preset) {
    if (!preset.label) preset.label = preset.key;
  });
  const isFavoritesPage = document.body.dataset.page === "favorites";

  function safeText(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizeText(value) {
    return String(value || "").normalize("NFKC").toLowerCase()
      .replace(/溪/g, "渓").replace(/澤/g, "沢").replace(/唐揚げ?/g, "からあげ")
      .replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96));
  }

  const searchIndex = new WeakMap();
  function facilityText(facility) {
    const source = [
      facility.name, facility.category, facility.description, facility.address,
      facility.memo, (facility.tags || []).join(" "), (facility.aliases || []).join(" ")
    ].join(" ");
    const cached = searchIndex.get(facility);
    if (cached && cached.source === source) return cached.text;
    const text = normalizeText(source);
    searchIndex.set(facility, { source, text });
    return text;
  }

  function matchesPreset(facility, preset) {
    if (!preset || preset.key === "all") return true;
    return preset.group.test(facility.category || "") ||
      Boolean(preset.tags && preset.tags.some(tag => (facility.tags || []).includes(tag)));
  }

  function getPresetByKey(key) {
    return CATEGORY_PRESETS.find(preset => preset.key === key || preset.label === key);
  }

  function categoryCounts(list) {
    return CATEGORY_PRESETS.map(preset => ({
      ...preset, count: list.filter(f => matchesPreset(f, preset)).length
    }));
  }

  function matchesWords(facility, terms) {
    if (!terms.length) return true;
    const text = facilityText(facility);
    return terms.every(({ word, preset }) => {
      if (preset) return matchesPreset(facility, preset);
      return text.includes(word);
    });
  }

  function isFacilityVerified(facility) {
    return facility.verified === true ||
      facility.verified === "true" ||
      facility.status === "確認済み" ||
      facility.status === "verified";
  }

  function getUpdatedAt(facility) {
    if (facility.updatedAt) return String(facility.updatedAt);
    if (facility.updated_at) return String(facility.updated_at);

    const memo = String(facility.sourceMemo || "");
    const match = memo.match(/(20\d{2})年\s*(\d{1,2})月/);
    if (match) {
      return match[1] + "/" + Number(match[2]);
    }

    return "要確認";
  }

  function normalizeFacility(facility) {
    if (!facility) return facility;

    if (!Array.isArray(facility.tags)) {
      facility.tags = facility.tags ? String(facility.tags).split(",").map(function (t) {
        return t.trim();
      }).filter(Boolean) : [];
    }

    if (!facility.updatedAt) {
      facility.updatedAt = getUpdatedAt(facility);
    }

    if (facility.status && facility.status === "確認済み") {
      facility.verified = true;
    }

    return facility;
  }

  function normalizeAllFacilities() {
    if (typeof facilities === "undefined" || !Array.isArray(facilities)) return;

    facilities.forEach(normalizeFacility);

    // 重複対策：同じ名前＋住所のカードをできるだけ減らす
    const seen = new Set();
    for (let i = facilities.length - 1; i >= 0; i--) {
      const f = facilities[i];
      const key = String(f.name || "") + "|" + String(f.address || "");
      if (!String(f.name || "").trim()) {
        facilities.splice(i, 1);
        continue;
      }
      if (seen.has(key)) {
        facilities.splice(i, 1);
      } else {
        seen.add(key);
      }
    }
  }

  function getSafeMapUrl(facility) {
    if (typeof getMapUrl === "function") {
      return getMapUrl(/^https?:\/\//i.test(facility.mapUrl || "") ? facility : { ...facility, mapUrl: "" });
    }

    if (facility.mapUrl) return facility.mapUrl;

    const query = (facility.name + " " + (facility.address || "大分県中津市")).trim();
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);
  }

  function getSafeInstagramUrl(facility) {
    if (typeof getInstagramUrl === "function") {
      return getInstagramUrl(facility);
    }
    return facility.instagram || facility.instagramUrl || "";
  }

  function infoValue(value) {
    return value
      ? safeText(value)
      : '<span class="value-unverified">要確認</span>';
  }

  // 中津の曜日・時刻を使う。曖昧な記載や曜日ごとに異なる時間は推測しない。
  window.getOpenStatus = function (facility, at = Date.now()) {
    const unknown = { state: "unknown", label: "" };
    if (window.nakatsuShopUpdates?.status(facility) === "臨時休業") {
      return { state: "closed", label: "臨時休業" };
    }
    const hours = String(facility.hours || "").normalize("NFKC").trim();
    const closed = String(facility.closed || "").normalize("NFKC");
    const now = new Date(at + 9 * 3600000);
    const specific = window.nakatsuHours?.evaluate(facility, now);
    if (specific) return specific;
    const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
    let weekday = now.getUTCDay();
    const fullDay = /^24時間(営業)?$/.test(hours);
    let open = fullDay;
    if (!fullDay) {
      const range = hours.replace(/([〜~–—-])翌/, "$1");
      const match = range.match(/^(\d{1,2}):([0-5]\d)\s*[-~〜–—]\s*(\d{1,2}):([0-5]\d)$/);
      if (!match) return unknown;
      const start = Number(match[1]) * 60 + Number(match[2]);
      const end = Number(match[3]) * 60 + Number(match[4]);
      if (hours.includes("翌") && start <= end) return unknown;
      if (start >= 1440 || end > 1440 || start === end) return unknown;
      if (start > end && minutes < end) weekday = (weekday + 6) % 7;
      open = start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
    }
    if (/祝日/.test(closed)) {
      const businessDay = weekday === now.getUTCDay() ? now : new Date(now.getTime() - 86400000);
      const holiday = window.nakatsuHours?.holiday(businessDay);
      if (holiday === undefined || /祝日.{0,8}(翌|営業|変更|除く)/.test(closed)) return unknown;
      if (holiday) return { state: "closed", label: "祝日休業" };
    }
    const regular = closed.replace(/祝日|定休日|年末年始|月末|臨時休業/g, "");
    if (/第[1-5]|隔週|[日月火水木金土]曜?日?\s*[~〜-]/.test(regular)) return unknown;
    const days = regular.split(/[、,・\s/]+/).map(day => day.replace(/^毎週/, "").replace(/曜日?$/, ""));
    if (days.includes("日月火水木金土"[weekday])) return { state: "closed", label: "定休日" };
    return open
      ? { state: "open", label: fullDay ? "24時間" : "営業時間内（目安）" }
      : { state: "closed", label: "営業時間外（目安）" };
  };

  window.getFilteredFacilities = function () {
    if (typeof facilities === "undefined" || !Array.isArray(facilities)) return [];

    const preset = getPresetByKey(state.category);
    const terms = normalizeText(state.keyword).split(/\s+/).filter(Boolean)
      .map(word => ({ word, preset: CATEGORY_PRESETS.find(p => normalizeText(p.key) === word || normalizeText(p.label) === word) }));

    return facilities.filter(function (facility) {
      normalizeFacility(facility);
      if (state.favoritesOnly && !state.favorites.includes(facility.id)) return false;
      if (!matchesPreset(facility, preset) || !matchesWords(facility, terms)) return false;

      if (state.openNowOnly) {
        const openStatus = window.getOpenStatus(facility);
        if (openStatus.state !== "open") return false;
      }

      return true;
    });
  };

  window.createCardHtml = function (facility) {
    normalizeFacility(facility);

    const isFavorite = state.favorites.indexOf(facility.id) !== -1;
    const verified = isFacilityVerified(facility);
    const openStatus = window.getOpenStatus(facility);
    const updatedAt = getUpdatedAt(facility);

    const imageUrl = typeof getFacilityImageUrl === "function" ? getFacilityImageUrl(facility) : "";
    const icon = verified || facility.reviewed ? "✅" : "⚠️";

    const iconHtml = imageUrl
      ? '<div class="card-icon card-photo"><img src="' + safeText(imageUrl) + '" alt="' + safeText(facility.name + "の写真") + '" loading="lazy" decoding="async"></div>'
      : '<div class="card-icon" aria-hidden="true">' + icon + '</div>';

    const verifiedBadge = facility.ownerHours
      ? '<span class="badge-verified is-verified">店舗が営業情報を更新</span>'
      : facility.reviewed
      ? '<span class="badge-verified is-verified">' + (facility.hours && !facility.hours.includes("確認中") ? "通常時間を確認" : "所在地を確認") + '</span>'
      : verified
      ? '<span class="badge-verified is-verified">✅ 確認済み</span>'
      : '<span class="badge-verified is-unverified">⚠️ 要確認</span>';

    const statusBadge = openStatus.label
      ? '<span class="badge-status ' + (openStatus.state === "open" ? "status-open" : openStatus.state === "closed" ? "status-closed" : "status-unknown") + '">' + safeText(openStatus.label) + '</span>'
      : "";

    const current = window.nakatsuShopUpdates?.status(facility);
    const liveStatus = current && current !== "臨時休業"
      ? '<span class="badge-status">' + safeText(current) + "（" +
        new Date(facility.shopStatus.updated).toLocaleTimeString("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit" }) +
        "更新）</span>" : "";
    const messages = [
      ["店舗のおすすめ", facility.recommendation],
      ["店舗からのお知らせ", facility.shopNotice]
    ].filter(([, value]) => value).map(([label, value]) =>
      '<p class="shop-update"><strong>' + label + "</strong>" + safeText(value) + "</p>"
    ).join("");

    const updatedBadge = facility.ownerHours || updatedAt === "要確認" ? "" :
      '<span class="badge-updated">情報確認：' + safeText(updatedAt) + '</span>';

    const tagsHtml = Array.isArray(facility.tags)
      ? facility.tags.filter(tag => tag !== "実店舗").map(function (tag) {
          return '<span class="tag">#' + safeText(tag) + '</span>';
        }).join("")
      : "";

    const sourceHtml = facility.sourceMemo && !facility.ownerHours
      ? '<p class="card-source">情報メモ：' + safeText(facility.sourceMemo) + '</p>'
      : "";

    const memoHtml = facility.memo && !facility.ownerHours
      ? '<p class="card-memo">' + safeText(facility.memo) + '</p>'
      : "";

    const mapButton = '<a class="map-btn" href="' + safeText(getSafeMapUrl(facility)) + '" target="_blank" rel="noopener">地図で見る</a>';

    const officialButton = /^https?:\/\//i.test(facility.officialUrl || "")
      ? '<a class="official-btn" href="' + safeText(facility.officialUrl) + '" target="_blank" rel="noopener">公式情報</a>'
      : "";

    const instaUrl = getSafeInstagramUrl(facility);
    const instaButton = instaUrl
      ? '<a class="insta-btn" href="' + safeText(instaUrl) + '" target="_blank" rel="noopener noreferrer">Instagram</a>'
      : "";

    const telButton = facility.phone
      ? '<a class="tel-btn" href="tel:' + encodeURIComponent(facility.phone) + '">電話する</a>'
      : "";

    return (
      '<article class="card" id="facility-' + safeText(facility.id) + '" data-id="' + safeText(facility.id) + '">' +
        '<div class="card-top">' +
          iconHtml +
          '<div class="card-top-text">' +
            '<span class="card-category">' + safeText(facility.category || "カテゴリ未設定") + '</span>' +
            '<h3 class="card-title">' + safeText(facility.name) + '</h3>' +
          '</div>' +
          '<button class="fav-btn" data-id="' + safeText(facility.id) + '" aria-label="お気に入りに追加・解除" aria-pressed="' + isFavorite + '">' +
            (isFavorite ? "★" : "☆") +
          '</button>' +
        '</div>' +

        '<div class="card-head-status">' +
          verifiedBadge +
          statusBadge + liveStatus +
          updatedBadge +
        '</div>' +

        '<p class="card-desc">' + safeText(facility.description || "施設情報を確認中です。") + '</p>' +

        messages +
        '<dl class="card-info">' +
          '<div class="card-info-row"><dt>営業時間</dt><dd>' + infoValue(facility.hours) + '</dd></div>' +
          '<div class="card-info-row"><dt>定休日</dt><dd>' + infoValue(facility.closed) + '</dd></div>' +
          '<div class="card-info-row"><dt>住所</dt><dd>' + infoValue(facility.address) + '</dd></div>' +
          '<div class="card-info-row"><dt>電話</dt><dd>' + infoValue(facility.phone) + '</dd></div>' +
        '</dl>' +

        sourceHtml +
        '<div class="tag-list">' + tagsHtml + '</div>' +
        memoHtml +

        '<div class="card-actions">' +
          mapButton +
          officialButton +
          instaButton +
          telButton +
        '</div>' +
      '</article>'
    );
  };

  let navCounts;
  let navSize = -1;
  document.addEventListener("nakatsu:facilities-updated", () => { navSize = -1; });
  window.renderCategoryNav = function () {
    const nav = document.getElementById("categoryScroll");
    if (!nav || typeof facilities === "undefined") return;

    if (navSize !== facilities.length) {
      normalizeAllFacilities();
      navCounts = categoryCounts(facilities);
      navSize = facilities.length;
    }
    let html = "";

    navCounts.forEach(function (preset) {
      const count = preset.count;
      const active = state.category === preset.key ? "active" : "";

      html += '<button class="cat-btn ' + active + '" aria-pressed="' + Boolean(active) + '" type="button" data-category="' + safeText(preset.key) + '">' +
        safeText(preset.icon + " " + preset.label) +
        ' <span class="cat-count">(' + count + ')</span>' +
      '</button>';
    });

    if (nav.dataset.markup === html) return;
    const previousLeft = nav.scrollLeft;
    nav.dataset.markup = html;
    nav.innerHTML = html;
    nav.scrollLeft = previousLeft;

    nav.querySelectorAll(".cat-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.category = btn.dataset.category;
        window.render();
      });
    });
  };

  window.renderFavOnlyButton = function () {
    const btn = document.getElementById("favOnlyBtn");
    if (!btn) return;

    const active = state.favoritesOnly;
    btn.setAttribute("aria-pressed", String(active));
    btn.classList.toggle("active", active);
    btn.textContent = active ? "⭐ お気に入り表示中" : "⭐ お気に入りだけ表示";
  };

  window.render = function () {
    normalizeAllFacilities();

    const list = document.getElementById("cardList");
    const resultCount = document.getElementById("resultCount");
    const noResult = document.getElementById("noResult");

    if (!list) return;

    window.renderCategoryNav();
    window.renderFavOnlyButton();

    const filtered = window.getFilteredFacilities();

    list.innerHTML = filtered.map(window.createCardHtml).join("");

    if (resultCount) {
      const catLabel = getPresetByKey(state.category).label;

      resultCount.textContent = filtered.length + "件表示中｜カテゴリ：" + catLabel +
        (state.keyword ? "｜検索：" + state.keyword : "");
    }

    if (noResult) {
      noResult.hidden = filtered.length !== 0;
    }

    list.querySelectorAll(".fav-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = Number(btn.dataset.id);
        if (typeof toggleFavorite === "function") {
          toggleFavorite(id, btn);
        }
      });
    });
  };

  function setupEvents() {
    const searchForm = document.getElementById("searchForm");
    const keywordInput = document.getElementById("keywordInput");
    const openNowToggle = document.getElementById("openNowToggle");
    const favOnlyBtn = document.getElementById("favOnlyBtn");
    const resetBtn = document.getElementById("resetBtn");
    const postRequestBtn = document.getElementById("postRequestBtn");
    const modal = document.getElementById("requestModal");
    const modalCloseBtn = document.getElementById("modalCloseBtn");

    const params = new URLSearchParams(location.search);
    // 戻る操作で復元。検索語は共有URLや通信ログには追加しない。
    const saved = history.state?.naviList;
    const initial = getPresetByKey(saved?.category ?? params.get("category"));
    state.category = initial && !isFavoritesPage ? initial.key : "all";
    state.keyword = (saved?.keyword ?? params.get("q") ?? "").trim();
    state.openNowOnly = !isFavoritesPage && (saved?.openNowOnly ?? (params.get("open") === "1"));
    state.favoritesOnly = isFavoritesPage || saved?.favoritesOnly === true;
    if (keywordInput) keywordInput.value = state.keyword;
    if (openNowToggle) openNowToggle.checked = state.openNowOnly;

    // 定番の検索例は他のカテゴリを見ている途中でも単独で機能させる。
    document.querySelectorAll("[data-quick-search]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.category = "all";
        state.favoritesOnly = false;
        state.openNowOnly = false;
        if (openNowToggle) openNowToggle.checked = false;
      }, { capture: true });
    });

    if (searchForm) {
      searchForm.addEventListener("submit", function (e) {
        e.preventDefault();
        state.keyword = keywordInput ? keywordInput.value.trim() : "";
        window.render();
      });
    }

    if (keywordInput) {
      function applyKeyword(event) {
        if (event.isComposing) return;
        const value = keywordInput.value.trim();
        if (event.type === "input" && event.inputType === "insertCompositionText" && value === state.keyword) return;
        state.keyword = value;
        window.render();
      }
      keywordInput.addEventListener("input", applyKeyword);
      keywordInput.addEventListener("compositionend", applyKeyword);
    }

    if (openNowToggle) {
      openNowToggle.addEventListener("change", function () {
        state.openNowOnly = openNowToggle.checked;
        window.render();
      });
    }

    if (favOnlyBtn) {
      favOnlyBtn.addEventListener("click", function () {
        state.favoritesOnly = !state.favoritesOnly;
        window.render();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state.category = "all";
        state.keyword = "";
        state.openNowOnly = false;
        state.favoritesOnly = isFavoritesPage;

        if (keywordInput) keywordInput.value = "";
        if (openNowToggle) openNowToggle.checked = false;

        window.render();
      });
    }

    if (postRequestBtn && modal) {
      postRequestBtn.addEventListener("click", function () {
        modal.hidden = false;
      });
    }

    if (modalCloseBtn && modal) {
      modalCloseBtn.addEventListener("click", function () {
        modal.hidden = true;
      });
    }

    if (modal) {
      modal.addEventListener("click", function (e) {
        if (e.target === modal) {
          modal.hidden = true;
        }
      });
    }
  }

  /* 後から読み込むファイル（phase1/phase2など）がカテゴリ判定を再利用できるように公開 */
  window.nakatsuCategoryCounts = categoryCounts;
  window.NAKATSU_CATEGORY_PRESETS = CATEGORY_PRESETS;
  window.NAKATSU_MATCHES_PRESET = matchesPreset;

  function initializeUpgrade() {
    try {
      if (typeof loadFavorites === "function") {
        loadFavorites();
      }

      normalizeAllFacilities();
      setupEvents();
      window.addEventListener("storage", event => {
        if (event.key && event.key !== FAVORITES_KEY) return;
        loadFavorites();
        window.render();
      });
      window.addEventListener("pageshow", function (event) {
        if (!event.persisted) return;
        loadFavorites();
        window.render();
      });
      document.addEventListener("nakatsu:app-ready", () => window.render(), { once: true });
    } catch (error) {
      console.error("中津くらしナビ改善パッチでエラー:", error);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeUpgrade);
  } else {
    initializeUpgrade();
  }
})();

