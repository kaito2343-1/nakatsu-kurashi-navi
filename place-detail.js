// 一覧・お気に入り・ホームで同じ詳細を表示。通信なしで開き、承認済みの差分だけ後から反映する。
(function () {
  "use strict";
  if (!window.nakatsuPlace || !["home", "shops", "favorites"].includes(document.body.dataset.page)) return;
  const { icon, info, escape: esc, url } = window.nakatsuPlace;
  const dialog = document.createElement("dialog");
  dialog.id = "placeSheet";
  dialog.setAttribute("aria-labelledby", "placeTitle");
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  let active, opener, savedY, anchorTop, toastTimer, closing = false;
  const lookup = id => facilities.find(f => f.id === window.nakatsuListings.id(id));
  const requested = () => {
    const id = new URL(location.href).searchParams.get("place");
    return /^\d+$/.test(id || "") ? lookup(id) : null;
  };

  function feedback(message) {
    const region = find(".sheet-feedback");
    if (!dialog.open || !region) return showToast(message);
    region.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { region.textContent = ""; }, 2200);
  }
  async function copy(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      feedback(label + "をコピーしました");
    } catch {
      window.prompt(label + "をコピーしてください", value);
    }
  }
  async function share(f) {
    const data = { title: f.name + "｜中津くらしナビ", text: f.name + "を中津くらしナビで見る", url: url(f) };
    try {
      if (navigator.share) return await navigator.share(data);
    } catch (e) {
      if (e.name === "AbortError") return;
    }
    return copy(data.url, "リンク");
  }
  function outbound(href, label) {
    if (!/^https?:\/\//i.test(href || "")) return "";
    return '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + label + icon("external") + '</a>';
  }
  function fact(kind, label, value, action = "") {
    return '<div><dt>' + icon(kind) + label + '</dt><dd>' + esc(value) + action + '</dd></div>';
  }
  function paint(f) {
    const details = info(f);
    const { phoneOnly, hours, closed, phone, address, tel, map, liveText, status, notes } = details;
    const credited = !details.photo && window.nakatsuPhoto?.(f);
    const image = details.photo || credited?.src || "";
    const links = outbound(f.officialUrl, f.directoryLink ? "公式サイト・店舗検索" : "公式情報") + outbound(getInstagramUrl(f), "Instagram");
    const tags = (f.tags || []).filter(t => !/確認|実店舗|候補|公式|URL|Instagram|データ|情報追加/.test(t));
    const copyBtn = '<button type="button" data-act="copy" aria-label="住所をコピー">' + icon("copy") + 'コピー</button>';
    const heading = f.ownerHours ? "店舗が営業情報を更新" : f.reviewed ? f.sourceMemo : f.fieldReview ? "下記の項目のみ照合。他の情報は要確認です。" :
      details.verified && f.dynamicSource && /^20\d{2}-\d{2}-\d{2}$/.test(f.updatedAt) ? "店舗情報の更新日" : "掲載内容は未確認です。最新情報は公式窓口にご確認ください。";
    const date = !f.ownerHours && (f.reviewed || (details.verified && f.dynamicSource && /^20\d{2}-\d{2}-\d{2}$/.test(f.updatedAt))) && f.updatedAt && f.updatedAt !== "要確認" ?
      '<time>' + esc(f.updatedAt) + (f.reviewed ? ' 確認' : '') + '</time>' : "";
    const officialNote = !f.ownerHours && f.memo && (f.reviewed || !/候補|追加|現地情報|確認してください。$/.test(f.memo));
    const preset = window.NAKATSU_CATEGORY_PRESETS.slice(2).find(p => window.NAKATSU_MATCHES_PRESET(f,p)) ||
      window.NAKATSU_CATEGORY_PRESETS.find(p => p.key === "飲食店" && window.NAKATSU_MATCHES_PRESET(f,p));
    const more = preset && !phoneOnly ? '<a href="shops.html?category=' + encodeURIComponent(preset.key) + '">' + esc(preset.label) + 'をもっと見る</a>' : "";
    const labels = {address:"住所", phone:"電話", hours:"時間", closed:"定休日", officialUrl:"施設案内", point:"座標", winter2026:"年末年始"};
    const nowJst = new Date(Date.now()+32400000).toISOString().slice(0,10);
    const winter = f.winter2026 && nowJst >= "2026-12-25" && nowJst <= "2027-01-05";
    const fieldLinks = Object.entries(f.fieldReview?.sources || {})
      .filter(([key,url]) => labels[key] && key !== "point" && (key !== "winter2026" || winter) && /^https:\/\//.test(url))
      .map(([key,url]) => '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+labels[key]+'</a>');
    const evidence = (winter ? '<p><strong>2026年末〜2027年始</strong> '+esc(f.winter2026)+'</p>' : '') +
      (fieldLinks.length ? '<p>'+esc(f.fieldReview.date)+' 照合元　'+fieldLinks.join(' ・ ')+'</p>' : '') +
      (f.point?.asOf ? '<p>一部の座標は<a href="https://data.bodik.jp/dataset/442038_public">中津市公共施設一覧（中津市）</a>を加工して作成（2024年9月18日時点・<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>）</p>' : '');
    const nearby = f.point ? '<p>位置情報は<a href="' + esc(f.point.source) + '" target="_blank" rel="noopener noreferrer">施設案内の地図</a>で確認（' + esc(f.point.checked) + '）</p>' : "";
    const title = status.label || (phoneOnly ? "電話相談" : "営業時間は要確認");
    dialog.innerHTML =
      '<div class="sheet-bar"><span>' + esc(f.category || "中津市") + '</span>' +
        '<button data-act="favorite" aria-label="お気に入りに追加・解除" aria-pressed="' + state.favorites.includes(f.id) + '">' + icon("star") + '</button>' +
        '<button data-act="share" aria-label="共有">' + icon("share") + '</button>' +
        '<button data-act="close" autofocus aria-label="閉じる">' + icon("close") + '</button></div>' +
      '<div class="sheet-body">' +
        '<div class="sheet-hero">' +
          (image ? '<img alt="" decoding="async" referrerpolicy="no-referrer" src="' + esc(image) + '">' : '') +
          '<h2 id="placeTitle">' + esc(f.name) + '</h2>' +
          '<div class="sheet-status"><span class="place-state is-' + status.state + '">' + esc(title) + '</span>' +
            (liveText ? '<span>' + esc(liveText) + '</span>' : "") + '</div></div>' +
        '<div class="sheet-inner">' + (credited ? window.nakatsuPhotoCredit(credited) : '') + notes +
          '<dl class="sheet-facts">' +
            fact("clock", phoneOnly ? "受付時間" : "営業時間", hours || "要確認") +
            (closed ? fact("calendar", phoneOnly ? "休み" : "定休日", closed) : "") +
            (phoneOnly ? "" : fact("pin", "住所", address || "番地は確認中です", address ? copyBtn : "")) +
            (phone ? fact("call", "電話", phone) : "") +
          '</dl>' +
          (officialNote ? '<p class="sheet-note">' + esc(f.memo) + '</p>' : "") +
          (links ? '<div class="sheet-links">' + links + '</div>' : "") +
          (f.description && !/候補|確認中|データ追加/.test(f.description) ?
            '<p class="sheet-description">' + esc(f.description) + '</p>' : "") +
          (tags.length ? '<ul class="sheet-tags">' + tags.slice(0, 5).map(t => '<li>' + esc(t) + '</li>').join("") + '</ul>' : "") +
          '<div class="sheet-source">' + date + evidence + nearby + more + '<p>' + esc(heading) + '</p>' +
            '<a href="business.html">掲載情報の修正を依頼する</a></div>' +
        '</div></div>' +
      '<div class="sheet-feedback" role="status"></div>' +
      '<div class="sheet-actions">' +
        (map ? '<a href="' + esc(map) + '" target="_blank" rel="noopener noreferrer">' + icon("pin") +
          (address ? "地図で見る" : "地図で検索") + '</a>' : "") +
        (tel ? '<a href="' + tel + '">' + icon("call") + '電話する</a>' : "") +
      '</div>';
    const img = find(".sheet-hero img");
    if (img) img.addEventListener("error", () => img.remove(), { once: true });
  }

  // 画面を開いたままでも受付終了時刻や混雑案内の有効期限を反映。
  let statusTimer;
  function updateStatus() {
    clearTimeout(statusTimer);
    if (!active || document.hidden) return;
    const {status, phoneOnly, liveText} = info(active);
    const region = find(".sheet-status");
    const badge = region.firstElementChild;
    badge.className = "place-state is-" + status.state;
    badge.textContent = status.label || (phoneOnly ? "電話相談" : "営業時間は要確認");
    if (!liveText && region.lastElementChild !== badge) region.lastElementChild.remove();
    statusTimer = setTimeout(updateStatus, 60000 - Date.now() % 60000 + 50);
  }
  document.addEventListener("visibilitychange", updateStatus);

  function open(f, from) {
    if (!f || dialog.open) return;
    active = f;
    opener = from;
    savedY = window.scrollY;
    anchorTop = from?.getBoundingClientRect().top;
    paint(f);
    document.documentElement.classList.add("place-modal");
    dialog.showModal();
    updateStatus();
    find(".sheet-body").scrollTop = 0;
  }

  function hide() {
    closing = false;
    if (!dialog.open) return;
    clearTimeout(statusTimer);
    dialog.close();
    document.documentElement.classList.remove("place-modal");
    // お気に入り変更などで一覧が再描画されても、同じ店舗の操作位置を復元。
    const selector = opener?.classList.contains("place-open") ? ".place-open" : "[data-place]";
    const card = document.getElementById("facility-" + active.id);
    const target = opener?.isConnected ? opener : card?.querySelector(selector) ||
      document.querySelector('.nk-place-link[data-place="' + active.id + '"]');
    target?.focus({preventScroll: true});
    const top = target && anchorTop !== undefined
      ? window.scrollY + target.getBoundingClientRect().top - anchorTop : savedY;
    window.scrollTo({ top, behavior: "instant" });
    dialog.replaceChildren();
    active = opener = null;
  }

  function dismiss() {
    if (closing) return;
    // サイト内で開いた場合は履歴をひとつ戻す。共有URLからの訪問はサイト内に留める。
    if (history.state?.naviPlace === active.id) {
      closing = true;
      history.back();
    } else {
      const current = new URL(location.href);
      current.searchParams.delete("place");
      history.replaceState(history.state, "", current);
      hide();
    }
  }
  function sync() {
    const f = requested();
    if (active && active !== f) hide();
    if (f && !dialog.open) open(f, null);
  }

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const trigger = event.target.closest("a[data-place], #cardList .share-btn");
    if (!trigger) return;
    const f = lookup(trigger.dataset.place || trigger.closest(".card")?.dataset.id);
    if (!f) return;
    if (trigger.classList.contains("share-btn")) return share(f);
    if (!dialog.showModal) return;
    const current = new URL(location.href);
    current.searchParams.set("place", f.id);
    current.hash = "";
    try {
      history.pushState({ ...history.state, naviPlace: f.id }, "", current);
    } catch {
      return; // 履歴を更新できない環境では通常の詳細リンクを使う。
    }
    event.preventDefault();
    open(f, trigger);
  });
  dialog.addEventListener("click", event => {
    if (event.target === dialog) {
      const b = dialog.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dismiss();
      return;
    }
    const action = event.target.closest("button")?.dataset.act;
    if (action === "close") dismiss();
    if (action === "share") share(active);
    if (action === "copy") copy(active.address, "住所");
    if (action === "favorite") {
      const id = active.id;
      const previous = state.favorites.includes(id);
      toggleFavorite(id);
      const added = state.favorites.includes(id);
      find('[data-act="favorite"]').setAttribute("aria-pressed", String(added));
      const home = document.querySelector('[data-favorite-id="' + id + '"]');
      if (home) {
        home.setAttribute("aria-pressed", String(added));
        home.textContent = added ? "★" : "☆";
      }
      feedback(previous === added ? "お気に入りを保存できません" :
        added ? "お気に入りに追加しました" : "お気に入りから外しました");
    }
  });
  dialog.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
  window.addEventListener("popstate", sync);
  window.addEventListener("storage", () => {
    if (active) find('[data-act="favorite"]').setAttribute("aria-pressed", String(state.favorites.includes(active.id)));
  });
  document.addEventListener("nakatsu:app-ready", sync, {once: true});
  document.addEventListener("nakatsu:facilities-updated", () => {
    if (!active) return sync();
    const y = find(".sheet-body").scrollTop;
    const action = document.activeElement?.dataset.act;
    const link = document.activeElement?.closest("#placeSheet a")?.getAttribute("href");
    paint(active);
    find(".sheet-body").scrollTop = y;
    const next = link ? Array.from(dialog.querySelectorAll("a")).find(a => a.getAttribute("href") === link)
      : action && find('[data-act="' + action + '"]');
    (next || find('[data-act="close"]')).focus({preventScroll: true});
  });
})();
