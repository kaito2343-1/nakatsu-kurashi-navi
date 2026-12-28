/* ============================================================
   中津暮らしナビ 改善パッチ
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
    { key: "飲食店", icon: "🍽️", group: /パン屋|洋菓子|飲食|ご飯|弁当|惣菜|ランチ|定食|ラーメン|居酒屋|焼肉|寿司|からあげ|食堂|レストラン|喫茶|^カフェ|焼き鳥|テイクアウト/ },
    { key: "居酒屋", icon: "🍺", group: /居酒屋|酒場|焼き鳥/, tags: ["居酒屋", "大衆酒場"] },
    { key: "ラーメン", icon: "🍜", group: /ラーメン|中華そば|らーめん/, tags: ["ラーメン", "中華そば"] },
    { key: "カフェ", icon: "☕", group: /^カフェ|喫茶/, tags: ["カフェ", "喫茶店"] },
    { key: "病院", icon: "🏥", group: /病院|歯医者|歯科|クリニック|医院|診療所/ },
    { key: "公園", label:"公園・広場", group:/公園|広場/, tags:["公園"] },
    { key: "教育", label: "学校・幼稚園", group: /学校|幼稚園|こども園|短期大学/ },
    { key: "薬局", icon: "💊", group: /薬局|ドラッグストア/ },
    { key: "駐車場", icon: "🅿️", group: /駐車場|パーキング/ },
    { key: "スーパー", label: "スーパー・コンビニ", icon: "🛒", group: /スーパー|コンビニ|ショッピング/, tags: ["スーパー", "コンビニ", "ショッピングモール"] },
    { key: "買い物", label: "服・雑貨・買い物", icon: "🛍️", group: /ファッション|雑貨|買い物|ペット用品/ },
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
      .replace(/溪/g, "渓").replace(/澤/g, "沢").replace(/(?:唐|から)揚げ?|唐あげ/g, "からあげ")
      .replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96));
  }

  // 検索対象は掲載情報の更新時だけ変わる。キー入力ごとの全件結合を避ける。
  let searchIndex = new WeakMap();
  const wordPresets = new Map(CATEGORY_PRESETS.flatMap(p =>
    [[normalizeText(p.key), p], [normalizeText(p.label), p]]));
  function facilityText(facility) {
    const cached = searchIndex.get(facility);
    if (cached !== undefined) return cached;
    const source = [
      facility.name, facility.category, facility.description, facility.address,
      facility.memo, (facility.tags || []).join(" "), (facility.aliases || []).join(" ")
    ].join(" ");
    const text = normalizeText(source);
    searchIndex.set(facility, text);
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

  // Match aliases in addition to literal queries, preserving other stores with similar names.
  const synonyms = new Map(Object.entries({
    "ミスド":"ミスタードーナツ","マック":"マクドナルド","マクド":"マクドナルド",
    "スタバ":"スターバックス","セブン":"セブンイレブン","ファミマ":"ファミリーマート",
    "ナカツエキ":"中津駅","ナカツジョウ":"中津城","ナカツシヤクショ":"中津市役所",
    "ヤバケイ":"耶馬渓","アオノドウモン":"青ノ洞門",
    "イオン三光":"イオンモール三光"
  }));
  function matchesWords(facility, terms) {
    if (!terms.length) return true;
    for (const {word, preset, alias} of terms) {
      if (preset ? !matchesPreset(facility, preset) : !(facilityText(facility).includes(word) || (alias && facilityText(facility).includes(alias)))) return false;
    }
    return true;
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

  const icons = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>',
    call: '<path d="M7 3H4a2 2 0 0 0-2 2c1 9 8 16 17 17a2 2 0 0 0 2-2v-3l-5-3-2 2a16 16 0 0 1-6-6l2-2Z"/>',
    share: '<path d="M12 15V2m-4 4 4-4 4 4M6 10H4v11h16V10h-2"/>',
    star: '<path d="m12 2 3.1 6.4 7.1 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7.1-1Z"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    arrow: '<path d="m9 5 7 7-7 7"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16H3V3h13v1"/>',
    external: '<path d="M10 5H4v15h15v-6M13 4h7v7m0-7-9 9"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4"/>'
  };
  function icon(key) {
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[key] + '</svg>';
  }
  function detailUrl(f) {
    const url = new URL("shops.html", location.href);
    url.searchParams.set("q", f.name);
    url.searchParams.set("place", f.id);
    url.hash = "facility-" + f.id;
    return url.href;
  }
  function known(value) {
    const label = String(value || "").trim();
    return !label || /確認中|^要確認$|^未確認$|^不明$|^[-ー]$/.test(label) ? "" : label;
  }
  function placeInfo(f) {
    const address = /^(大分県)?中津市(周辺|内(\s*複数店舗)?)?$/.test(f.address) ? "" : known(f.address);
    const phone = known(f.phone);
    const number = phone.normalize("NFKC").replace(/[\s()ー-]/g, "");
    const tel = /^(?:\+?\d{3,15}|#\d{3,5})$/.test(number) ? "tel:" + number.replace("#", "%23") : "";
    const phoneOnly = !address && /ホットライン|専用電話|ダイヤル/.test(f.name);
    const map = phoneOnly ? "" : getMapUrl({
      name: f.name, address: address || "大分県中津市",
      mapUrl: /^https?:\/\//i.test(f.mapUrl || "") ? f.mapUrl : ""
    });
    const status = window.getOpenStatus(f);
    const live = window.nakatsuShopUpdates?.status(f);
    const liveText = live && live !== "臨時休業" ? live + "（" +
      new Date(f.shopStatus.updated).toLocaleTimeString("ja-JP", {
        timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit"
      }) + "更新）" : "";
    const notes = [["店舗のおすすめ", f.recommendation], ["店舗からのお知らせ", f.shopNotice]]
      .filter(([, value]) => value)
      .map(([label, value]) => '<p class="shop-update"><strong>' + label + "</strong>" + safeText(value) + "</p>").join("");
    return { address, phone, tel, map, phoneOnly, status, liveText, notes,
      hours: status.hours || known(f.hours), closed: status.hours ? "" : known(f.closed), photo: getFacilityImageUrl(f),
      verified: isFacilityVerified(f), url: detailUrl(f) };
  }
  window.nakatsuPlace = { icon, info: placeInfo, escape: safeText, url: detailUrl, photoForCard };

  // 中津の曜日・時刻を使う。曖昧な記載や曜日ごとに異なる時間は推測しない。
  window.getOpenStatus = function (facility, at = Date.now()) {
    const unknown = { state: "unknown", label: "" };
    if (window.nakatsuShopUpdates?.status(facility) === "臨時休業") {
      return { state: "closed", label: "臨時休業" };
    }
    // A municipal address check is not confirmation of reception or consultation hours.
    if (facility.civic?.kind === "hospital") return {state:"unknown",label:"受診前に要確認"};
    if (facility.civic?.kind === "educational_institution") return {state:"unknown",label:"所在地案内"};
    if (facility.civic?.kind === "park") return {state:"unknown",label:"市の公園情報"};
    if (facility.special && !facility.reviewed && !facility.ownerHours) {
      const exceptional = window.nakatsuHours?.evaluate(facility, new Date(at + 9 * 3600000));
      if (exceptional) return exceptional;
    }
    if (facility.id && !facility.reviewed && !facility.ownerHours &&
        !(facility.dynamicSource && facility.verified) && (facility.sourceMemo || facility.updatedAt)) return unknown;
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
    const terms = normalizeText(state.keyword.slice(0, 120)).split(/\s+/).filter(Boolean)
      .map(word => ({ word, alias:synonyms.get(word), preset: wordPresets.get(word) }));

    const reviewedOnly = document.getElementById("reviewOnly")?.checked;
    const photosOnly = document.getElementById("pictures")?.getAttribute("aria-pressed") === "true";
    const directOnly = photosOnly && document.getElementById('directPhoto')?.checked;
    const results = facilities.filter(function (facility) {
      if (photosOnly && !getFacilityImageUrl(facility)) {
        const shot = photoForCard(facility);
        if (!shot || (directOnly && shot.building)) return false;
      }
      if (state.distances && state.radius && state.distances.get(facility.id) > state.radius) return false;
      if (state.distances && !state.distances.has(facility.id)) return false;
      if (reviewedOnly && !facility.reviewed) return false;
      if (state.favoritesOnly && !state.favorites.includes(facility.id)) return false;
      if (!matchesPreset(facility, preset) || !matchesWords(facility, terms)) return false;

      if (state.openNowOnly) {
        const openStatus = window.getOpenStatus(facility);
        if (openStatus.state !== "open") return false;
      }

      return true;
    });
    if (state.distances) return results.sort((a,b) => state.distances.get(a.id)-state.distances.get(b.id));
    if (photosOnly && !terms.length) {
      const direct = f => !!getFacilityImageUrl(f) || !!window.nakatsuPhoto?.(f);
      return results.sort((a,b)=>Number(direct(b))-Number(direct(a)));
    }
    if (terms.length) {
      const rank = f => {
        const name = normalizeText(f.name);
        return (name === terms.map(t=>t.word).join(" ") ? 100 : 0) +
          terms.reduce((score,t)=>score+Number(name.includes(t.word) || !!(t.alias && name.includes(t.alias)))*5,0) + Number(!!f.reviewed);
      };
      const scores = new Map(results.map(f => [f, rank(f)]));
      results.sort((a,b) => scores.get(b)-scores.get(a));
    }
    return results;
  };

  document.addEventListener("error", event => {
    if (event.target.matches?.(".listing-photo img")) event.target.closest("figure").hidden = true;
  }, true);

  function photoForCard(f) {
    const exact = window.nakatsuPhoto?.(f);
    if (exact) return exact;
    // Use only catalog-confirmed tenants, never infer tenancy from a name or search hit.
    if (f.dynamicSource || !f.reviewed || !/^https:\/\/(www\.izumi\.jp\/tenpo\/nakatsu\/shop\/|sankoh\.aeonmall\.jp\/shop\/|www\.aena\.co\.jp\/)/.test(f.officialUrl)) return null;
    const mall = f.address.includes("ゆめタウン中津 ") ? 21 : f.address.includes("イオンモール三光 ") ? 20 : null;
    const building = mall && facilities.find(item => item.id === mall);
    const photo = building && window.nakatsuPhoto?.(building);
    return photo ? {...photo, building:building.name} : null;
  }
  window.createCardHtml = function (f) {
    const info = placeInfo(f);
    const { status, hours, address, phone, map } = info;
    const favorite = state.favorites.includes(f.id);
    const name = safeText(f.name);
    const link = 'data-place="' + safeText(f.id) + '" aria-haspopup="dialog" href="' + safeText(info.url) + '"';
    function row(kind, label, value) {
      return value ? '<div><dt aria-label="' + label + '">' + icon(kind) + '</dt><dd>' + safeText(value) + '</dd></div>' : "";
    }
    const credit = !info.photo && photoForCard(f);
    const src = info.photo || credit?.src;
    const art = src ? "" : ([
      [/ドラッグ|薬局|薬店/,"medicine"],
      [/からあげ|唐揚|から揚|ぶんごや/,"chicken"],
      [/寿司|すし|鮨|スシロー/,"sushi"],
      [/焼肉|ホルモン/,"grill"],
      [/バーガー|マクドナルド/,"burger"],
      [/弁当|惣菜|ほっともっと/,"bento"],
      [/ランドリー/,"wash"],
      [/美容室|床屋|理容|ヘアー/,"barber"],
      [/ホテル|旅館/,"inn"],
      [/駐車場|パーキング/,"parking"],
      [/ガソリンスタンド|石油|給油|ENEOS/,"gas"],
      [/車・ガソリン|自動車|カー用品/,"car"],
      [/支所|公民館|コミュニティー|分館/,"branch"],
      [/市役所|消防|公共施設|官公庁/,"hall"],
      [/病院|薬局|医療|歯医|クリニック/,"health"],
      [/ラーメン|らーめん|中華そば/,"ramen"],
      [/喫茶|カフェ|珈琲/,"coffee"],
      [/銀行|ATM|手続|税務|郵便/,"paper"],
      [/学校|幼稚園|こども園|短期大学|教育|児童|子育て/,"school"],
      [/市場|スーパー|コンビニ|買い物|モール/,"market"],
      [/競技場|体育館|スポーツ|アリーナ/,"sport"],
      [/博物館|中津城|資料館/,"castle"],
      [/海岸|釣り|漁港/,"sea"],
      [/居酒屋|酒場/,"bar"],
      [/定食|ランチ|肉料理|安いご飯|レストラン/,"meal"],
      [/公園|渓谷|温泉|観光|道の駅|耶馬/,"valley"],
      [/相談|電話|ダイヤル/,"notice"]
    ].find(([re])=>re.test(f.name+" "+f.category))?.[1] || "street");
    const local = /^(chicken|bento|sushi|grill|bar|meal|burger|barber|wash|car|gas|medicine|inn|parking|street|river)$/.test(art);
    const figure = src ? '<figure class="listing-photo"><a ' + link + '><img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' +
      safeText(src) + '" alt="' + (credit?.building ? safeText(credit.building)+'の外観' : credit ? safeText(credit.title) : name) + '"></a>' +
      (credit?.building ? '<span class="mall-photo">入居施設　'+safeText(credit.building)+'</span>' : '') +
      (credit ? '<figcaption><details><summary>写真の出典 ・ '+safeText(credit.date.slice(0,4))+'年撮影</summary>' + window.nakatsuPhotoCredit(credit) + '</details></figcaption>' : "") + '</figure>' : "";
    const km = state.distances?.get(f.id);
    const proximity = km === undefined ? "" : row("pin","直線距離",(state.originId ? "出発地" : "現在地") + "から" + (km < .05 ? "50m未満" : "約" + (km < 1 ? Math.round(km*100)*10 + "m" : km.toFixed(1) + "km")));
    const preview = proximity + row("clock", f.civic?.kind==="hospital" ? "受付時間" : "営業時間", hours) + row("pin", "住所", address.replace(/^大分県中津市/, "")) +
      row("call", "電話", phone);
    const stateText = status.label || (info.phoneOnly ? "電話相談" : "時間は要確認");
    return '<article class="card place-card" data-art="' + (art || "photo") + '" id="facility-' + safeText(f.id) + '" data-id="' + safeText(f.id) + '">' +
      figure + '<div class="place-top"><div class="place-heading">' +
        '<div class="place-labels"><span class="card-category">' + safeText(f.category || "その他") + '</span>' +
        '<span class="place-state is-' + status.state + '">' + safeText(stateText) + '</span></div>' +
        '<h3 class="card-title"><a ' + link + '>' + name + '</a></h3></div>' +
        '<button class="fav-btn" type="button" data-id="' + safeText(f.id) + '" aria-label="' + name +
          'をお気に入りに追加・解除" aria-pressed="' + favorite + '">' + icon("star") + '</button></div>' +
      (info.liveText ? '<strong class="place-live">' + safeText(info.liveText) + '</strong>' : "") +
      (art ? '<div class="postcard-row"><div class="art-stamp"><i aria-hidden="true" class="postcard '+(local?"local ":"")+'art-'+art+'"></i><small>イラスト</small></div>' : '') +
      (preview ? '<dl class="place-preview">' + preview + '</dl>' :
        '<p class="card-desc">' + safeText(f.description || "詳しい情報は確認中です。") + '</p>') +
      (art ? '</div>' : '') +
      info.notes +
      '<div class="card-actions">' +
        '<a class="place-open" ' + link + '>詳細を見る' + icon("arrow") + '</a>' +
        (map ? '<a class="map-btn" href="' + safeText(map) + '" target="_blank" rel="noopener noreferrer">' + icon("pin") + (address ? '地図' : '地図検索') + '</a>' :
          info.tel ? '<a class="tel-btn" href="' + info.tel + '">' + icon("call") + '電話</a>' : "") +
        '<button type="button" class="share-btn" aria-label="' + name + 'を共有">' + icon("share") + '</button>' +
      '</div></article>';
  };

  let navCounts;
  let navSize = -1;
  document.addEventListener("nakatsu:facilities-updated", () => {
    searchIndex = new WeakMap();
    navSize = -1;
  });
  window.renderCategoryNav = function () {
    const nav = document.getElementById("categoryScroll");
    if (!nav || typeof facilities === "undefined") return;

    if (navSize !== facilities.length) {
      normalizeAllFacilities();
      navCounts = categoryCounts(facilities);
      navSize = facilities.length;
    }
    let html = "";

    const pictures = {"飲食店":"meal","居酒屋":"bar","ラーメン":"ramen","カフェ":"coffee","公園":"valley","教育":"school","病院":"health","薬局":"medicine","駐車場":"parking","スーパー":"market","買い物":"street","観光":"castle","生活":"branch"};
    navCounts.forEach(function (preset) {
      const art = pictures[preset.key];
      const local = ["meal","bar","medicine","parking","street"].includes(art);
      const count = preset.count;
      const active = state.category === preset.key ? "active" : "";

      html += '<button class="cat-btn ' + active + '" aria-pressed="' + Boolean(active) + '" type="button" data-category="' + safeText(preset.key) + '">' +
        (art && document.getElementById("showMap") ? '<i aria-hidden="true" class="postcard '+(local?'local ':'')+'art-'+art+'"></i>' : '') +
        safeText(preset.label) +
        ' <span class="cat-count">(' + count + ')</span>' +
      '</button>';
    });

    if (nav.dataset.markup === html) return;
    const focused = nav.contains(document.activeElement);
    const previousLeft = nav.scrollLeft;
    nav.dataset.markup = html;
    nav.innerHTML = html;
    nav.scrollLeft = previousLeft;
    if (focused) nav.querySelector("[aria-pressed=true]")?.focus({preventScroll:true});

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
    btn.textContent = "お気に入り";
    btn.setAttribute("aria-label","お気に入りのみ");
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
    state.keyword = state.keyword.slice(0,120);
    if (keywordInput) keywordInput.value = state.keyword;
    const review = document.getElementById("reviewOnly");
    if (review) {
      review.checked = saved?.reviewed ?? (params.get("reviewed") === "1");
      review.onchange = () => window.render();
      resetBtn.addEventListener("click", () => { review.checked = false; }, true);
    }
    if (openNowToggle) openNowToggle.checked = state.openNowOnly;

    // 定番の検索例は他のカテゴリを見ている途中でも単独で機能させる。
    document.querySelectorAll("[data-quick-search]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.category = "all";
        state.favoritesOnly = false;
        state.openNowOnly = false;
        if (openNowToggle) openNowToggle.checked = false;
        resetBtn?.click();
        state.keyword = button.dataset.quickSearch;
        keywordInput.value = state.keyword;
        window.render();
      }, { capture: true });
    });

    if (searchForm) {
      searchForm.addEventListener("submit", function (e) {
        e.preventDefault();
        state.keyword = keywordInput ? keywordInput.value.slice(0,120).trim() : "";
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
      console.error("中津暮らしナビ改善パッチでエラー:", error);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeUpgrade);
  } else {
    initializeUpgrade();
  }
})();

