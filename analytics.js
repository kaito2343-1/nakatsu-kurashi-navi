// Google Analytics: only the verified public property, only after opt-in.
(() => {
  const campaigns = {
  "f01_post01": "social",
  "s01_greeting": "story",
  "f02_post02": "social",
  "s02_question": "story",
  "f03_post03": "social",
  "n01_nenmatsu": "social",
  "sn01_nenmatsu_story": "story",
  "s03_site_guide": "story",
  "r01_reel01": "social",
  "f04_post04": "social",
  "s04_new_post_gourmet": "story",
  "f05_post05": "social",
  "s05_weekend_event": "story",
  "f06_post06": "social",
  "s06_life_check": "story",
  "r02_reel02": "social",
  "f07_post07": "social",
  "s07_outing": "story",
  "f08_post08": "social",
  "s08_parenting_question": "story",
  "f09_carousel_a": "social",
  "s09_saved_post": "story",
  "r03_saved_posts": "social",
  "f10_post09": "social",
  "s10_weekly": "story",
  "f11_pr01_sample": "social",
  "s11_store_question": "story",
  "f12_carousel_b": "social",
  "s12_weekend": "story",
  "r04_weekend": "social",
  "f13_pr02_sample": "social",
  "s13_day30_review": "story"
};
  const id = "G-15CY42G819";
  const scope = "/nakatsu-kurashi-navi/";
  const origin = "https://kaito2343-1.github.io";
  if (!/^G-[A-Z0-9]{6,20}$/.test(id) || location.origin !== origin ||
      !location.pathname.startsWith(scope)) return;
  const route = location.pathname.slice(scope.length);
  if (!/^(?:|(?:index|shops|tourism|rankings|favorites|business|articles|family|station|yabakei|karaage|day|changes|cafe|nakadono|market|season|ig|event-\d{8}-[a-z]+)\.html|places\/(?:index\.html|\d+\.html)?)$/.test(route)) return;
  // Only public pages on the original host. Keep local data and auth callbacks there.
  if (location.hostname === "kaito2343-1.github.io" && window.top === window.self) {
    const path = route.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
    const next = new URL("https://nakatsu-navi.pages.dev/" + path);
    if (/[?&#](?:access_token|refresh_token|token_hash|code|error_description)=/i.test(location.href)) return;
    next.search = location.search;
    next.hash = location.hash;
    let stay = !navigator.onLine || matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    try {
      const saved = JSON.parse(localStorage.getItem("nakatsu_kurashi_navi_favorites") || "[]");
      stay ||= !Array.isArray(saved) || saved.length > 0;
    } catch { stay = true; }
    if (!stay) {
      location.replace(next.href);
      return;
    }
    const note = document.createElement("aside");
    note.style.cssText = "padding:16px;background:#fff6df;color:#173b36;line-height:1.6;text-align:center";
    note.textContent = "サイトが移転しました。お気に入りはこの端末の旧サイトに残ります。";
    const link = document.createElement("a");
    link.href = next.href;
    link.textContent = "新サイトで開く ↗";
    link.style.cssText = "display:inline-block;padding:10px;color:#00544c;text-decoration:underline";
    note.append(link);
    document.body.prepend(note);
    return;
  }
  const key = "nakatsu:analytics:v1";
  const optedOut = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";
  const ownerKey = "nakatsu:owner:v1";
  let choice = null, canStore = true, owner = false;
  const automated = navigator.webdriver === true;
  try { owner = localStorage.getItem(ownerKey) === "1"; choice = localStorage.getItem(key); } catch { canStore = false; }

  const panel = document.createElement("details");
  panel.style.cssText = "margin:16px auto 124px;max-width:640px;padding:14px;background:white;color:#153c32;font:14px/1.8 system-ui";
  panel.innerHTML = '<summary style="cursor:pointer">アクセス解析の設定・プライバシーポリシー</summary><p>中津暮らしナビのアクセス解析に関するプライバシーポリシー：当サイトは利用状況の把握と改善のため、同意した方に限り Google Analytics 4 を使用します。Google に閲覧ページ（検索語や URL のクエリ・ハッシュを除く）、外部参照元のサイト、AIサービスのリンクからの訪問（参照元または所定の流入タグで判別したサービス名と判別方法）、対象の飲食・小売店の詳細画面を開いた際の掲載ID、表示形式、直前の特集の種類、Instagram用の案内ページで選んだ項目と指定のキャンペーン識別子、操作の種類（電話・地図・掲載依頼リンクのクリック、関心を示した掲載プランの種類、日程の選択、検索の実行、検索の種類と結果の有無、絞り込みの種類、詳細を開く前の離脱）、閲覧・利用状況、ブラウザ・端末等に関する情報が送信されます。氏名・問い合わせ内容・フォーム入力・電話番号・地図リンクの詳細は計測イベントに含めません。Cookie 等の識別子を利用しますが、広告用のデータ収集・パーソナライズは無効に設定しています。</p><p>Google によるデータの取り扱いについては <a href="https://policies.google.com/technologies/partner-sites?hl=ja">Google のサービスを使用するサイトやアプリから収集した情報の Google による使用</a> と <a href="https://policies.google.com/privacy?hl=ja">Google のプライバシーポリシー</a> をご覧ください。アクセス解析への同意は任意で、ここからいつでも変更・撤回できます。拒否しても通常のサイト閲覧に影響はありません。</p><button type="button">同意する</button> <button type="button">同意しない</button>';
  panel.open = !choice || optedOut || !canStore;
  document.body.append(panel);
  const stop = () => { window["ga-disable-" + id] = true; };
  const clearAnalyticsCookies = () => {
    try {
      for (const pair of document.cookie.split(";")) {
        const name = pair.trim().split("=")[0];
        if (/^nakatsu_ga(?:_|$)/.test(name)) {
          document.cookie = name + "=; Max-Age=0; Path=" + scope + "; Secure; SameSite=Lax";
        }
      }
    } catch { /* cookie access may be restricted; tracking still disabled */ }
  };
  if (owner || automated || optedOut || !canStore) {
    stop();
    clearAnalyticsCookies();
    const note = document.createElement("p");
    note.textContent = owner ? "運営者モードが有効なため計測しません。" :
      automated ? "自動テストのため計測しません。" : optedOut ? "ブラウザーのプライバシー設定により計測は無効です。" : "同意の保存が利用できないため計測は無効です。";
    panel.append(note);
    panel.querySelectorAll("button").forEach(btn => { btn.disabled = true; });
    return;
  }
  panel.querySelectorAll("button").forEach((btn, i) => {
    const value = i ? "no" : "yes";
    btn.disabled = choice === value;
    btn.onclick = () => {
      try {
        if (value === "yes" && localStorage.getItem(ownerKey) === "1") return;
        localStorage.setItem(key, value);
      } catch { return; }
      if (value === "no") {
        stop();
        clearAnalyticsCookies();
        location.reload();
        return;
      }
      // Start on the landing page. Reloading here would lose the original
      // navigation signal on the visitor's first opt-in.
      window["ga-disable-" + id] = false;
      panel.querySelectorAll("button").forEach(button => { button.disabled = button === btn; });
      panel.open = false;
      startAnalytics();
    };
  });
  if (choice !== "yes") { stop(); clearAnalyticsCookies(); return; }
  startAnalytics();

  function startAnalytics() {
    window.addEventListener("storage", e => {
      if (e.key === ownerKey || ((!e.key || e.key === key) && e.newValue !== "yes")) {
        stop();
        clearAnalyticsCookies();
      }
    });

    window.addEventListener("pageshow", e => {
      if (!e.persisted) return;
      try {
        if (localStorage.getItem(ownerKey) !== "1" && localStorage.getItem(key) === "yes") return;
      } catch {}
      stop();
      clearAnalyticsCookies();
    });

    // External origins only: never send paths, query strings, hashes or credentials from referrers.
    let referrer = "";
    try {
      const url = new URL(document.referrer);
      if ((url.protocol === "https:" || url.protocol === "http:") && url.origin !== origin) referrer = url.origin;
    } catch { /* no valid referrer */ }
    const page = {
      page_location: origin + location.pathname,
      page_referrer: referrer,
      page_title: location.pathname
    };
    // Public launch links only. Do not pass free-form query values to Google.
    if (route === "ig.html") {
      const q = new URLSearchParams(location.search);
      const medium = q.get("utm_medium"), content = q.get("utm_content");
      if (q.get("utm_source")==="instagram" && q.get("utm_campaign")==="launch30" &&
          ["profile","story","social"].includes(medium)) {
        Object.assign(page,{campaign_source:"instagram",campaign_medium:medium,campaign_name:"launch30"});
        if (medium!=="profile" && (campaigns[content]===medium || (medium==="story" && /^s(?:0[1-9]|1[0-3])_story(?:0[1-9]|1[0-3])$/.test(content))))
          page.campaign_content=content;
      }
    }
    window.dataLayer = window.dataLayer || [];
    function tag() { window.dataLayer.push(arguments); }
    tag("consent", "default", {analytics_storage:"granted", ad_storage:"denied",
      ad_user_data:"denied", ad_personalization:"denied"});
    tag("js", new Date());
    tag("set", {...page, cookie_prefix:"nakatsu", cookie_domain:"none", cookie_path:scope,
      cookie_flags:"SameSite=Lax;Secure", allow_google_signals:false, allow_ad_personalization_signals:false});
    tag("config", id, {...page, send_page_view:false});
    tag("event", "page_view", page);
    // Referral clicks and tagged landings are different from citations. Fixed event
    // names are visible in GA4 without account changes or storing visitor history.
    const aiSites = new Map([
      ["https://chatgpt.com", "chatgpt"], ["https://chat.openai.com", "chatgpt"],
      ["https://www.perplexity.ai", "perplexity"], ["https://perplexity.ai", "perplexity"],
      ["https://gemini.google.com", "gemini"], ["https://copilot.microsoft.com", "copilot"],
      ["https://claude.ai", "claude"]
    ]);
    const navigation = performance.getEntriesByType("navigation")[0]?.type;
    if (navigation === "navigate" && window.self === window.top && !document.prerendering) {
      const source = aiSites.get(referrer);
      const tags = new URLSearchParams(location.search).getAll("utm_source");
      if (source) {
        tag("event", "ai_referral_" + source);
      } else if (!document.referrer && tags.length === 1 && tags[0] === "chatgpt.com") {
        // A tag can be copied. Never attribute it to a verified referring host.
        tag("event", "ai_tagged_chatgpt");
      }
    }
    // One event per opening. Repainting a favorite or updating hours is not a view.
    // Only reviewed shops carry a marker. A URL alone never authorizes an ID.
    const place = /^places\/([1-9]\d{0,8})\.html$/.exec(route);
    const entry = {};
    if (place && document.querySelector("main")?.dataset.listing === "n" + place[1]) {
      entry.listing_id = "n" + place[1];
      entry.listing_surface = "page";
      try {
        const prior = new URL(document.referrer);
        const guide = /^(cafe|nakadono|market|family|station|yabakei|karaage)\.html$/.exec(prior.pathname.slice(scope.length));
        if (prior.origin === origin && prior.pathname.startsWith(scope) && guide) entry.from_guide = guide[1];
      } catch { /* direct visit */ }
      tag("event","listing_view",entry);
    }
    function listing(){
      const code = document.querySelector("#placeSheet[open]")?.dataset.listing;
      return /^n[1-9][0-9]{0,8}$/.test(code || "") ? {listing_id:code, listing_surface:"sheet"} : {};
    }
    document.addEventListener("nakatsu:listing-open", () => {
      if (window["ga-disable-" + id]) return;
      const params = listing();
      if (params.listing_id) tag("event","listing_view",params);
    });
    document.addEventListener("click", e => {
      if (window["ga-disable-" + id]) return;
      if (e.target.closest?.(".day-picks button")) tag("event","event_date_select");
      const a = e.target.closest?.("a");
      if (!a) return;
      if (route === "ig.html" && (Object.hasOwn(campaigns,a.dataset.topic) || /^(?:season|market|cafe|nakadono|day|business|ig_top|ig_search|ig_life|ig_event|f(?:0[1-9]|1[0-3])_post(?:0[1-9]|1[0-3])|r0[1-4]_reel0[1-4])$/.test(a.dataset.topic || "")))
        tag("event","ig_link_click",{topic:a.dataset.topic});
      const detail = a.closest("#placeSheet .sheet-actions") ? listing() : entry;
      // A click is intent only. Never send the external form URL or any answers.
      if (route === "business.html" && ["profile","article","sponsor"].includes(a.dataset.interest))
        tag("event","listing_interest_click",{plan:a.dataset.interest});
      else if (a.hostname === "forms.gle") tag("event","listing_form_open");
      else if (a.protocol === "tel:") tag("event", "phone_click",detail);
      else if (a.hostname === "www.google.com" && a.pathname.startsWith("/maps")) tag("event", "map_click",detail);
    });
    // Only a fixed public vocabulary. No free text, counts, saved lists or coordinates.
    const publicTerms = new Map([
      ["からあげ","karaage"],["唐揚げ","karaage"],["カフェ","cafe"],["ラーメン","ramen"],
      ["ランチ","lunch"],["居酒屋","izakaya"],["スーパー","market"],["駐車場","parking"]
    ]);
    function result() {
      const size = document.getElementById("resultCount")?.dataset.size;
      return !size ? "unknown" : size === "0" ? "empty" : "matches";
    }
    let browsing = false;
    document.addEventListener("submit", event => {
      if (window["ga-disable-" + id] || !event.target.matches(".j-search,#searchForm")) return;
      if (route === "favorites.html") return tag("event","directory_search");
      const term = event.target.querySelector("input")?.value.trim().normalize("NFKC");
      browsing = route === "shops.html";
      tag("event","directory_search",{term_group:publicTerms.get(term) || "other",result_state:result()});
    });
    if (route === "shops.html") {
      const filters = new Map([["booking","booking"],["hasParking","parking"],["openNowToggle","open_now"]]);
      document.addEventListener("change", event => {
        const kind = filters.get(event.target.id);
        if (window["ga-disable-" + id] || !kind || !event.isTrusted) return;
        browsing = true;
        tag("event","directory_filter",{filter_type:kind,result_state:result()});
      });
      document.addEventListener("click", event => {
        if (event.target.closest?.("[data-place],.map-btn,.tel-btn,.share-btn,.fav-btn")) browsing=false;
      },true);
      window.addEventListener("pagehide", () => {
        if (browsing && !window["ga-disable-" + id]) tag("event","directory_leave",{result_state:result()});
        browsing=false;
      });
    }
    const script = document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.append(script);
  }
})();
