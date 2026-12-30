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
    const data = { title: f.name + "｜中津暮らしナビ", text: f.name + "を中津暮らしナビで見る", url: url(f) };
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
  function visit(f) {
    const v = f.visitInfo;
    if (!v || f.dynamicSource || v.source !== f.officialUrl) return "";
    const lines = [["駐車場",v.parking],["予約",v.reservation],["サービス",v.services?.join("・")],["メニュー",v.menu]];
    return '<section class="visit"><h3>お出かけメモ</h3>' +
      lines.filter(([,value]) => value).map(([label,value]) => '<p><b>'+label+'</b>　'+esc(value)+'</p>').join("") +
      (v.menuUrl ? outbound(v.menuUrl,"店舗別メニュー") : "") +
      '<small>'+outbound(v.source,"公式案内")+"　"+esc(v.checked)+" 確認</small></section>";
  }
  function hoursBar(f, hours) {
    if (f.civic?.kind==="hospital" || !hours || !f.reviewed || f.ownerHours) return "";
    const m = hours.normalize("NFKC").match(/^(\d{1,2}):(\d\d)\s*[〜~-]\s*(\d{1,2}):(\d\d)(?:\(最終入館[^)]+\))?$/);
    if (!m || +m[2]>59 || +m[4]>59) return "";
    const start=+m[1]*60 + +m[2], end=+m[3]*60 + +m[4];
    if (start>=end || end>1440) return "";
    return '<div class="hours-bar" aria-hidden="true">通常の時間帯<div><i style="left:'+start/14.4+'%;width:'+(end-start)/14.4+'%"></i></div><span>0時</span><span>12時</span><span>24時</span></div>';
  }
  function surroundings(f) {
    if (!f.point || f.dynamicSource) return "";
    const rad = Math.PI/180, lat=f.point.lat*rad;
    const rows=[];
    for (const other of facilities) {
      if (other.id===f.id || other.civic?.kind==="educational_institution" || other.dynamicSource || !other.point) continue;
      const b=other.point.lat*rad, dl=(other.point.lng-f.point.lng)*rad;
      const metres=12742000*Math.asin(Math.sqrt(Math.sin((b-lat)/2)**2+Math.cos(lat)*Math.cos(b)*Math.sin(dl/2)**2));
      if (metres<=3000) rows.push({other,metres});
    }
    if (!rows.length) return "";
    return '<section class="around"><h3>この近くを探す</h3><small>この施設からの直線距離・3km以内</small>'+
      rows.sort((a,b)=>a.metres-b.metres).slice(0,3).map(({other,metres})=>{
        const distance=metres<50 ? "50m未満" : "約"+(metres<1000 ? Math.round(metres/10)*10+"m" : (metres/1000).toFixed(1)+"km");
        return '<a href="shops.html?place='+Number(other.id)+'"><span>'+esc(other.name)+'</span><b>'+distance+'　›</b></a>';
      }).join("")+'</section>';
  }
  function gallery(f, image) {
    const slides=[];
    const add=(src,label,credit)=>{
      if (src && !slides.some(p=>p.src===src)) slides.push({src,label,credit});
    };
    add(image,f.name);
    for (const src of f.publicPhotos || []) if (/^https:\/\//i.test(src)) add(src,f.name);
    const exact=window.nakatsuPhoto?.(f);
    if (exact) add(exact.src,exact.title,exact);
    if (f.dynamicSource) return slides;
    if (f.id===6003 && f.name==="珈琲館 ゆめタウン中津店" && f.officialUrl===f.visitInfo?.source) {
      const building=lookup(21);
      const photo=building && window.nakatsuPhoto?.(building);
      if (photo) add(photo.src,"入居施設の外観・"+building.name,photo);
    }
    const card=window.nakatsuPlace.photoForCard?.(f);
    if (card?.building) add(card.src,"入居施設の外観・"+card.building,card);
    if (exact && (f.id===20 || f.id===6001)) {
      const sibling=lookup(f.id===20 ? 6001 : 20);
      const shot=sibling && window.nakatsuPhoto?.(sibling);
      if (shot) add(shot.src,(f.id===20?"併設施設・":"入居施設・")+shot.title,shot);
    }
    return slides;
  }
  function showPhotos(slides) {
    if (!slides.length) return;
    const hero=find(".sheet-hero"), caption=find(".shot-caption"), credit=find(".shot-credit");
    const image=document.createElement("img");
    image.referrerPolicy="no-referrer";
    hero.prepend(image);
    let index=0, start;
    function draw(delta) {
      index=(index+delta+slides.length)%slides.length;
      const shot=slides[index];
      image.alt=shot.label;
      image.src=shot.src;
      caption.textContent=(slides.length>1 ? (index+1)+" / "+slides.length+"　" : "")+shot.label;
      credit.innerHTML=shot.credit ? window.nakatsuPhotoCredit(shot.credit) : "";
      for (const btn of hero.querySelectorAll("[data-step]")) btn.hidden=slides.length<2;
    }
    image.onerror=()=>{
      slides.splice(index,1);
      if (slides.length) return draw(0);
      image.remove();
      caption.parentElement.remove();
      credit.remove();
    };
    hero.querySelectorAll("[data-step]").forEach(btn=>btn.onclick=()=>draw(Number(btn.dataset.step)));
    hero.addEventListener("touchstart",e=>{start=e.touches.length===1 ? e.touches[0] : null;},{passive:true});
    hero.addEventListener("touchend",e=>{
      if (!start || slides.length<2) return;
      const dx=e.changedTouches[0].clientX-start.clientX;
      if (Math.abs(dx)>50 && Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-start.clientY)) draw(dx<0?1:-1);
      start=null;
    });
    draw(0);
  }
  let paintedDay;
  function paint(f) {
    const details = info(f);
    const { phoneOnly, hours, closed, phone, address, tel, map, liveText, status, notes } = details;
    const slides = gallery(f,details.photo);
    const links = outbound(f.officialUrl, f.civic?.kind==="park" ? "市の写真・公園案内" : f.civic && f.officialUrl===f.point.source ? "市の公開資料" : f.directoryLink ? "公式サイト・店舗検索" : "公式情報") + outbound(getInstagramUrl(f), "Instagram");
    const tags = (f.tags || []).filter(t => !/確認|実店舗|候補|公式|URL|Instagram|データ|情報追加/.test(t));
    const copyBtn = '<button type="button" data-act="copy" aria-label="住所をコピー">' + icon("copy") + 'コピー</button>';
    const heading = status.suspended ? "再開の発表があるまで通常時間を表示しません。" : f.ownerHours ? "店舗が営業情報を更新" : f.reviewed ? f.sourceMemo : f.fieldReview ? "下記の項目のみ照合。他の情報は要確認です。" :
      details.verified && f.dynamicSource && /^20\d{2}-\d{2}-\d{2}$/.test(f.updatedAt) ? "店舗情報の更新日" : "掲載内容は未確認です。最新情報は公式窓口にご確認ください。";
    const date = !status.suspended && !f.ownerHours && (f.reviewed || (details.verified && f.dynamicSource && /^20\d{2}-\d{2}-\d{2}$/.test(f.updatedAt))) && f.updatedAt && f.updatedAt !== "要確認" ?
      '<time>' + esc(f.updatedAt) + (f.reviewed ? ' 確認' : '') + '</time>' : "";
    const officialNote = !status.suspended && !f.ownerHours && window.nakatsuPlace.currentMemo(f) && (f.reviewed || !/候補|追加|現地情報|確認してください。$/.test(f.memo));
    const preset = window.NAKATSU_CATEGORY_PRESETS.slice(2).find(p => window.NAKATSU_MATCHES_PRESET(f,p)) ||
      window.NAKATSU_CATEGORY_PRESETS.find(p => p.key === "飲食店" && window.NAKATSU_MATCHES_PRESET(f,p));
    const more = preset && !phoneOnly ? '<a href="shops.html?category=' + encodeURIComponent(preset.key) + '">' + esc(preset.label) + 'をもっと見る</a>' : "";
    const labels = {address:"住所", phone:"電話", hours:"時間", closed:"定休日", officialUrl:"施設案内", point:"座標", winter2026:"年末年始"};
    const nowJst = new Date(Date.now()+32400000).toISOString().slice(0,10);
    paintedDay = nowJst;
    const winter = f.winter2026 && nowJst >= "2026-12-25" && nowJst <= "2027-01-05";
    const fieldLinks = status.suspended ? [] : Object.entries(f.fieldReview?.sources || {})
      .filter(([key,url]) => labels[key] && key !== "point" && (key !== "winter2026" || winter) && /^https:\/\//.test(url))
      .map(([key,url]) => '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+labels[key]+'</a>');
    const special = !f.ownerHours && f.special && nowJst >= f.special.checked &&
      nowJst <= Object.keys(f.special.days).sort().pop() && /^https:\/\//.test(f.special.source);
    const evidence = (status.suspended ? '<p>'+outbound(f.temporaryNotice.source,"公式の休業案内")+'（'+esc(f.temporaryNotice.checked)+'確認）</p>' : '') +
      (!f.ownerHours && /^https:\/\//.test(f.hoursSource) ? '<p>営業時間　<a href="'+esc(f.hoursSource)+'">公式案内</a>（'+esc(f.hoursChecked)+'確認）</p>' : '') +
      (winter ? '<p><strong>2026年末〜2027年始</strong> '+esc(f.winter2026)+'</p>' : '') +
      (fieldLinks.length ? '<p>'+esc(f.fieldReview.date)+' 照合元　'+fieldLinks.join(' ・ ')+'</p>' : '') +
      (f.civic?.kind==="park" ? '<p>所在地の出典　<a href="https://www.city-nakatsu.jp/doc/2011100109140/">中津市都市公園一覧</a></p>' : f.civic ? '<p>出典　<a href="'+esc(f.point.source)+'">'+esc(f.civic.title)+'</a>（中津市、'+esc(f.civic.asOf)+'更新）を加工。<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p>' : '') +
      (f.point?.asOf ? '<p>一部の座標は<a href="https://data.bodik.jp/dataset/442038_public">中津市公共施設一覧（中津市）</a>を加工して作成（2024年9月18日時点・<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>）</p>' : '');
    const nearby = f.point && !f.civic ? '<p>位置情報は<a href="' + esc(f.point.source) + '" target="_blank" rel="noopener noreferrer">施設案内の地図</a>で確認（' + esc(f.point.checked) + '）</p>' : "";
    const title = status.label || (phoneOnly ? "電話相談" : "営業時間は要確認");
    dialog.innerHTML =
      '<div class="sheet-bar"><span>' + esc(window.nakatsuPlace.displayCategory(f)) + '</span>' +
        '<button data-act="favorite" aria-label="お気に入りに追加・解除" aria-pressed="' + state.favorites.includes(f.id) + '">' + icon("star") + '</button>' +
        '<button data-act="share" aria-label="共有">' + icon("share") + '</button>' +
        '<button data-act="close" autofocus aria-label="閉じる">' + icon("close") + '</button></div>' +
      '<div class="sheet-body">' +
        '<div class="sheet-hero">' +
          (slides.length ? '<div class="shot-nav"><button data-step="-1" aria-label="前の写真">‹</button><span class="shot-caption" aria-live="polite"></span><button data-step="1" aria-label="次の写真">›</button></div>' : '') +
          '<h2 id="placeTitle">' + esc(f.name) + '</h2>' +
          '<div class="sheet-status"><span class="place-state is-' + status.state + '">' + esc(title) + '</span>' +
            (liveText ? '<span>' + esc(liveText) + '</span>' : "") + '</div></div>' +
        '<div class="sheet-inner">' + '<div class="shot-credit"></div>' + notes + (links ? '<div class="sheet-links">' + links + '</div>' : "") +
          '<dl class="sheet-facts">' +
            (["educational_institution","park"].includes(f.civic?.kind) ? "" : fact("clock", f.civic?.kind==="hospital" || phoneOnly ? "受付時間" : status.suspended ? "休業情報" : status.hours ? "本日の案内" : "営業時間", hours || "要確認", status.hours ? "" : hoursBar(f,hours))) +
            (closed ? fact("calendar", phoneOnly ? "休み" : "定休日", closed) : "") +
            (phoneOnly ? "" : fact("pin", "住所", address || "番地は確認中です", address ? copyBtn : "")) +
            (phone ? fact("call", "電話", phone) : "") +
          '</dl>' +
          (officialNote && !(special && status.hours && f.id===6002) ? '<p class="sheet-note">' + esc(f.memo) + '</p>' : "") +
          (special ? '<p class="sheet-note"><strong>年末年始のご案内</strong><br>'+esc(f.special.summary)+
            ' <a href="'+esc(f.special.source)+'" target="_blank" rel="noopener noreferrer">公式案内 ↗</a>（'+esc(f.special.checked)+'確認）</p>' : '') +
          visit(f) +
          (!status.suspended && f.description && !/候補|確認中|データ追加/.test(f.description) ?
            '<p class="sheet-description">' + esc(f.description) + '</p>' : "") +
          (tags.length ? '<ul class="sheet-tags">' + tags.slice(0, 5).map(t => '<li>' + esc(t) + '</li>').join("") + '</ul>' : "") +
          surroundings(f) +
          (f.point && !f.dynamicSource ? '<a class="search-near" href="shops.html?around='+Number(f.id)+'">ここから近い順ですべて見る　→</a>' : '') +
          '<div class="sheet-source">' + date + evidence + nearby + more + '<p>' + esc(heading) + '</p>' +
            '<a href="business.html">掲載情報の修正を依頼する</a></div>' +
        '</div></div>' +
      '<div class="sheet-feedback" role="status"></div>' +
      '<div class="sheet-actions">' +
        (map ? '<a href="' + esc(map) + '" target="_blank" rel="noopener noreferrer">' + icon("pin") +
          (address ? "地図で見る" : "地図で検索") + '</a>' : "") +
        (tel ? '<a href="' + tel + '">' + icon("call") + '電話する</a>' : "") +
      '</div>';
    showPhotos(slides);

  }

  // 画面を開いたままでも受付終了時刻や混雑案内の有効期限を反映。
  let statusTimer;
  function updateStatus() {
    clearTimeout(statusTimer);
    if (!active || document.hidden) return;
    if (paintedDay !== new Date(Date.now()+32400000).toISOString().slice(0,10)) {
      const scroll = find(".sheet-body").scrollTop;
      const action = document.activeElement?.dataset.act;
      paint(active);
      find(".sheet-body").scrollTop = scroll;
      if (action) find('[data-act="'+CSS.escape(action)+'"]')?.focus({preventScroll:true});
    }
    const {status, phoneOnly, liveText} = info(active);
    const region = find(".sheet-status");
    const badge = region.firstElementChild;
    badge.className = "place-state is-" + status.state;
    badge.textContent = status.label || (phoneOnly ? "電話相談" : "営業時間は要確認");
    if (!liveText && region.lastElementChild !== badge) region.lastElementChild.remove();
    statusTimer = setTimeout(updateStatus, 60000 - Date.now() % 60000 + 50);
  }
  document.addEventListener("visibilitychange", updateStatus);

  // Limit optional item reporting to retail and dining. Do not tag care,
  // education, assistance, owner-submitted or other unclassified records.
  const shops = new Set("スーパー・コンビニ カフェ・喫茶店 ファッション 定食・ランチ ラーメン 飲食店 雑貨・買い物 居酒屋・夜ご飯 焼肉・寿司 弁当・惣菜 居酒屋 安いご飯 パン屋 カフェ スーパー 肉料理・ランチ ペット用品 からあげ 洋菓子".split(" "));
  function open(f, from) {
    if (!f || dialog.open) return;
    active = f;
    opener = from;
    savedY = window.scrollY;
    anchorTop = from?.getBoundingClientRect().top;
    paint(f);
    document.documentElement.classList.add("place-modal");
    dialog.showModal();
    delete dialog.dataset.listing;
    if (!f.dynamicSource && Number.isSafeInteger(f.id) && f.id > 0 &&
        (shops.has(f.category) || [20,21,2084].includes(f.id))) {
      dialog.dataset.listing = 'n' + f.id;
      document.dispatchEvent(new CustomEvent('nakatsu:listing-open'));
    }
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
