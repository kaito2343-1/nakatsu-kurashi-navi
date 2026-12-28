(function () {
  "use strict";
  function $(s, r) {
    return (r || document).querySelector(s);
  }
  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function toast(msg) {
    var el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(function () {
      el.classList.remove("show");
    }, 1800);
  }
  function timeAgo(iso) {
    var t = Date.parse(iso);
    if (!t) return "未更新";
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return "たった今";
    if (m < 60) return m + "分前";
    var h = Math.round(m / 60);
    if (h < 24) return h + "時間前";
    return Math.round(h / 24) + "日前";
  }
  var auth = window.NAKATSU_AUTH;
  var client = null;
  var STATUS = ["空きあり", "やや混雑", "満席", "臨時休業"];

  let sessionVersion = 0;
  let currentUser = null;
  let loadingVersion = 0;
  const portalMessage = $("#portalMessage");
  const formMessage = $("#loginMessage");
  const loginButton = $("#loginSubmit");
  const logoutButton = $("#logoutBtn");
  const normalizeName = (name) =>
    String(name ?? "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/\s+/g, "");

  async function init() {
    loginButton.disabled = true;
    try {
      client = auth?.client;
      if (!client) {
        showLogin("ログイン機能を読み込めませんでした。接続を確認して再読み込みしてください。");
        return;
      }
      if (typeof client.auth.onAuthStateChange === "function") {
        client.auth.onAuthStateChange((event, session) => {
          if (
            event === "SIGNED_OUT" ||
            (currentUser && session?.user && session.user.id !== currentUser)
          ) {
            showLogin("ログイン状態が変わりました。もう一度ログインしてください。");
          }
        });
      }
      const version = sessionVersion;
      const session = await auth.getSession();
      if (version !== sessionVersion) return;
      if (session?.user) await showPortal(session);
      else showLogin();
    } catch {
      showLogin("ログイン状態の確認に失敗しました。再度お試しください。");
    } finally {
      loginButton.disabled = !client;
    }
  }
  function showLogin(message = "") {
    sessionVersion++;
    currentUser = null;
    $("#loginView").hidden = false;
    $("#portalView").hidden = true;
    $("#shopList").replaceChildren();
    $("#portalLoading").hidden = true;
    $("#userEmail").textContent = "";
    $("#loginPassword").value = "";
    portalMessage.textContent = "";
    logoutButton.hidden = true;
    formMessage.textContent = message;
  }
  async function showPortal(session) {
    sessionVersion++;
    currentUser = session.user.id;
    $("#loginPassword").value = "";
    $("#loginView").hidden = true;
    $("#portalView").hidden = false;
    logoutButton.hidden = false;
    formMessage.textContent = "";
    portalMessage.textContent = "";
    $("#userEmail").textContent = session.user.email + " でログイン中";
    await loadShops(currentUser);
  }
  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!client || loginButton.disabled) return;
    const version = sessionVersion;
    loginButton.disabled = true;
    formMessage.textContent = "ログイン中…";
    try {
      const result = await auth.signIn($("#loginEmail").value.trim(), $("#loginPassword").value);
      if (version !== sessionVersion) return;
      if (result.error) {
        formMessage.textContent = "ログインできませんでした。入力内容と通信状態をご確認ください。";
        return;
      }
      const session = result.data?.session || (await auth.getSession());
      if (version !== sessionVersion) return;
      if (!session?.user) {
        formMessage.textContent = "ログイン状態を確認できません。再度お試しください。";
        return;
      }
      await showPortal(session);
    } catch {
      formMessage.textContent = "接続できません。通信状態を確認して再度お試しください。";
    } finally {
      $("#loginPassword").value = "";
      loginButton.disabled = false;
    }
  });
  logoutButton.addEventListener("click", async () => {
    if (logoutButton.disabled) return;
    logoutButton.disabled = true;
    try {
      const result = await auth.signOut();
      if (result?.error) throw result.error;
      showLogin();
      toast("ログアウトしました");
    } catch {
      portalMessage.textContent =
        "ログアウトを確認できませんでした。通信状態を確認して再度お試しください。";
    } finally {
      logoutButton.disabled = false;
    }
  });

  function verifyRows(result) {
    if (result?.error || !Array.isArray(result?.data)) throw new Error("読込失敗");
    return result.data;
  }
  async function readNames(ids) {
    const response = await fetch("catalog-names.json?v=1", { cache: "no-store" });
    if (!response.ok) throw new Error("照合失敗");
    const names = await response.json();
    const base = Number(window.NAKATSU_SUPABASE_CONFIG.dynamicIdBase || 900000);
    const dynamic = ids.filter((id) => id >= base).map((id) => id - base);
    if (dynamic.length) {
      const data = verifyRows(
        await client
          .from("facilities")
          .select("id,name,is_published")
          .eq("is_published", true)
          .in("id", dynamic),
      );
      for (const row of data) {
        if (row.is_published === true) names[base + Number(row.id)] = row.name;
      }
    }
    return names;
  }

  async function loadShops(userId) {
    const version = sessionVersion;
    const attempt = ++loadingVersion;
    const valid = () => version === sessionVersion && attempt === loadingVersion;
    $("#portalLoading").hidden = false;
    $("#portalEmpty").hidden = true;
    $("#loadError").hidden = true;
    $("#shopList").replaceChildren();
    try {
      const rows = verifyRows(
        await client
          .from("shop_owners")
          .select("facility_id,facility_name,approved")
          .eq("user_id", userId),
      );
      if (!valid()) return;
      if (!rows.length) {
        $("#portalEmpty").hidden = false;
        return;
      }
      const approvedIds = rows.filter((r) => r.approved === true).map((r) => Number(r.facility_id));
      const statusMap = {},
        photoMap = {},
        profileMap = {};
      let names = {};
      if (approvedIds.length) {
        const [registry, statuses, photos, profiles] = await Promise.all([
          readNames(approvedIds),
          client.from("shop_status").select("*").in("facility_id", approvedIds),
          client.from("shop_photos").select("*").in("facility_id", approvedIds),
          client.from("shop_profiles").select("*").in("facility_id", approvedIds),
        ]);
        if (!valid()) return;
        names = registry;
        for (const row of verifyRows(statuses)) statusMap[row.facility_id] = row;
        for (const row of verifyRows(photos)) photoMap[row.facility_id] = row;
        for (const row of verifyRows(profiles)) profileMap[row.facility_id] = row;
      }
      renderShops(rows, names, statusMap, photoMap, profileMap, userId);
    } catch {
      if (valid()) $("#loadError").hidden = false;
    } finally {
      if (valid()) $("#portalLoading").hidden = true;
    }
  }
  $("#reloadShops").addEventListener("click", () => {
    if (currentUser) loadShops(currentUser);
  });
  function renderShops(rows, names, statusMap, photoMap, profileMap, userId) {
    $("#shopList").innerHTML = rows
      .map(function (row) {
        if (row.approved !== true)
          return (
            '<article class="shop-card pending-card"><h2>' +
            esc(row.facility_name || "店舗") +
            "</h2><p>⏳ 現在、運営側の承認待ちです。</p></article>"
          );
        var id = String(row.facility_id),
          st = statusMap[id],
          photo = photoMap[id],
          profile = profileMap[id] || {};
        const publicName = normalizeName(names[id]);
        const entries = [row, st, profileMap[id]].filter(Boolean);
        if (
          !publicName ||
          !Number.isSafeInteger(Number(id)) ||
          entries.some((entry) => normalizeName(entry.facility_name) !== publicName)
        ) {
          return (
            '<article class="shop-card conflict-card"><h2>' +
            esc(row.facility_name || "店舗") +
            "</h2><p>公開情報と店舗ID・名称の対応を確認できないため、編集を停止しています。運営へ店舗ID " +
            esc(id) +
            " をお知らせください。</p></article>"
          );
        }
        const fresh =
          st &&
          Date.now() - Date.parse(st.updated_at) <= 3 * 3600000 &&
          Date.parse(st.updated_at) <= Date.now();
        var current = fresh && st.status ? st.status : "未設定",
          updated = st && st.updated_at ? timeAgo(st.updated_at) + "に更新" : "まだ更新されていません";
        return (
          '<article class="shop-card" data-id="' +
          esc(id) +
          '" data-name="' +
          esc(row.facility_name || "") +
          '">' +
          '<header class="shop-card-head"><div class="shop-title"><div class="shop-avatar">' +
          (photo && photo.photo_url ? '<img src="' + esc(photo.photo_url) + '" alt="">' : "🏪") +
          "</div><div><h2>" +
          esc(row.facility_name || "施設ID:" + id) +
          '</h2><p>店舗情報を管理できます</p></div></div><span class="approved-badge">承認済み</span></header>' +
          '<div class="shop-dashboard-grid">' +
          '<section class="panel"><p class="panel-label">LIVE STATUS</p><h3>現在の状況</h3><div class="current-status" data-status="' +
          esc(current) +
          '"><div><strong>' +
          esc(current) +
          "</strong><small>" +
          esc(updated) +
          '</small></div><span class="status-dot"></span></div><div class="status-buttons">' +
          STATUS.map(function (s) {
            return (
              '<button class="status-btn ' +
              (s === current ? "active" : "") +
              '" type="button" data-status="' +
              s +
              '">' +
              s +
              "</button>"
            );
          }).join("") +
          '</div><p aria-live="polite" class="save-message status-message"></p></section>' +
          '<section class="panel"><p class="panel-label">TODAY</p><h3>本日のおすすめ</h3><div class="profile-grid"><label class="full">おすすめ内容<textarea class="recommendation" rows="5" placeholder="例：本日限定ランチ、数量限定商品など">' +
          esc(profile.recommendation || "") +
          '</textarea></label></div><button class="primary-btn save-profile-btn" type="button">おすすめを更新</button><p aria-live="polite" class="save-message profile-message"></p></section>' +
          '<section class="panel"><p class="panel-label">PHOTO</p><h3>店舗写真</h3><div class="photo-preview">' +
          (photo && photo.photo_url
            ? '<img src="' + esc(photo.photo_url) + '" alt="店舗写真">'
            : "<span>店舗写真は未設定です</span>") +
          '</div><div class="photo-actions"><label class="file-label">写真を選ぶ<input class="photo-input" type="file" accept="image/jpeg,image/png,image/webp" hidden></label><button class="danger-btn remove-photo" type="button">写真を非表示</button></div><p aria-live="polite" class="save-message photo-message"></p></section>' +
          '<section class="panel"><p class="panel-label">BUSINESS HOURS</p><h3>営業時間・定休日</h3><div class="profile-grid"><label>営業時間<input class="hours-input" value="' +
          esc(profile.hours || "") +
          '" placeholder="11:00〜21:00"></label><label>定休日<input class="closed-input" value="' +
          esc(profile.closed || "") +
          '" placeholder="火曜日"></label><label class="full">臨時のお知らせ<textarea class="notice-input" rows="3" placeholder="臨時休業、営業時間変更など">' +
          esc(profile.notice || "") +
          '</textarea></label></div><button class="primary-btn save-business-btn" type="button">営業情報を更新</button><p aria-live="polite" class="save-message business-message"></p></section>' +
          "</div></article>"
        );
      })
      .join("");
    bindCards(userId);
  }
  function bindCards(userId) {
    const version = sessionVersion;
    for (const card of document.querySelectorAll(".shop-card[data-id]")) {
      // 店舗・更新先ごとに一度に1件だけ実行する。例外後も入力を保持する。
      async function run(selector, message, action) {
        const buttons = Array.from(card.querySelectorAll(selector));
        if (version !== sessionVersion || buttons.some((b) => b.disabled)) return;
        if (navigator.onLine === false) {
          $(message, card).textContent = "オフラインです。接続後に再度お試しください。";
          return;
        }
        buttons.forEach((b) => (b.disabled = true));
        try {
          await action();
        } catch {
          $(message, card).textContent = "更新を確認できません。通信状態と登録内容をご確認ください。";
        } finally {
          buttons.forEach((b) => (b.disabled = false));
        }
      }
      for (const button of card.querySelectorAll(".status-btn")) {
        button.onclick = () =>
          run(".status-btn", ".status-message", () => updateStatus(card, button.dataset.status, userId));
      }
      const profile =
        ".save-profile-btn, .save-business-btn, .profile-grid input, .profile-grid textarea";
      $(".save-profile-btn", card).onclick = () =>
        run(profile, ".profile-message", () => saveProfile(card, userId, "recommendation"));
      $(".save-business-btn", card).onclick = () =>
        run(profile, ".business-message", () => saveProfile(card, userId, "business"));
      const photos = ".photo-input, .remove-photo";
      $(".photo-input", card).onchange = function () {
        const file = this.files[0];
        this.value = "";
        if (file) run(photos, ".photo-message", () => uploadPhoto(card, file, userId));
      };
      $(".remove-photo", card).onclick = () =>
        run(photos, ".photo-message", () => hidePhoto(card, userId));
    }
  }
  async function updateStatus(card, status, userId) {
    var msg = $(".status-message", card);
    msg.textContent = "更新中…";
    var res = await client
      .from("shop_status")
      .upsert(
        {
          facility_id: Number(card.dataset.id),
          facility_name: card.dataset.name,
          status: status,
          updated_at: new Date().toISOString(),
          updated_by: userId,
        },
        { onConflict: "facility_id" },
      );
    if (!card.isConnected) return;
    if (res.error) throw res.error;
    var box = $(".current-status", card);
    box.dataset.status = status;
    $("strong", box).textContent = status;
    $("small", box).textContent = "たった今更新";
    card.querySelectorAll(".status-btn").forEach(function (b) {
      b.classList.toggle("active", b.dataset.status === status);
    });
    msg.textContent = "更新しました";
    toast("空き状況を更新しました");
  }
  async function saveProfile(card, userId, mode) {
    var msg = mode === "recommendation" ? $(".profile-message", card) : $(".business-message", card);
    msg.textContent = "保存中…";
    var payload = {
      facility_id: Number(card.dataset.id),
      facility_name: card.dataset.name,
      updated_at: new Date().toISOString(),
      updated_by: userId,
    };
    if (mode === "recommendation") {
      payload.recommendation = $(".recommendation", card).value.trim();
    } else {
      payload.hours = $(".hours-input", card).value.trim();
      payload.closed = $(".closed-input", card).value.trim();
      payload.notice = $(".notice-input", card).value.trim();
    }
    var res = await client.from("shop_profiles").upsert(payload, { onConflict: "facility_id" });
    if (!card.isConnected) return;
    if (res.error) throw res.error;
    msg.textContent = "更新しました";
    toast("店舗情報を更新しました");
  }
  function resize(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(),
        reader = new FileReader();
      reader.onload = function (e) {
        img.src = e.target.result;
      };
      reader.onerror = function () {
        reject(new Error("読み込み失敗"));
      };
      img.onload = function () {
        try {
          var max = 1600,
            scale = Math.min(1, max / Math.max(img.width, img.height)),
            c = document.createElement("canvas");
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          c.toBlob(
            function (b) {
              b ? resolve(b) : reject(new Error("画像変換失敗"));
            },
            "image/jpeg",
            0.84,
          );
        } catch (error) {
          reject(error);
        }
      };
      img.onerror = function () {
        reject(new Error("画像を読み込めません"));
      };
      reader.readAsDataURL(file);
    });
  }
  async function uploadPhoto(card, file, userId) {
    var msg = $(".photo-message", card);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      msg.textContent = "JPEG、PNG、WebPの画像を選んでください";
      return;
    }
    if (!file.size || file.size > 15 * 1024 * 1024) {
      msg.textContent = "15MB以下にしてください";
      return;
    }
    msg.textContent = "アップロード中…";
    try {
      const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      const prefix = String.fromCharCode(...bytes);
      const valid = {
        "image/jpeg": bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
        "image/png": prefix.startsWith("\x89PNG\r\n\x1a\n"),
        "image/webp": prefix.startsWith("RIFF") && prefix.slice(8) === "WEBP"
      };
      if (!valid[file.type]) {
        msg.textContent = "画像の内容と形式が一致しません。別の写真を選んでください。";
        return;
      }
      var blob = await resize(file);
      if (blob.type !== "image/jpeg" || !blob.size || blob.size > 5 * 1024 * 1024) {
        msg.textContent = "変換できません。小さい写真を選んでください。";
        return;
      }
      if (!card.isConnected) return;
      var id = Number(card.dataset.id),
        path = id + "/" + Date.now() + ".jpg";
      var up = await client.storage
        .from("shop-photos")
        .upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (!card.isConnected) return;
      if (up.error) throw up.error;
      var url = client.storage.from("shop-photos").getPublicUrl(path).data.publicUrl;
      var db = await client
        .from("shop_photos")
        .upsert(
          { facility_id: id, photo_url: url, updated_at: new Date().toISOString(), updated_by: userId },
          { onConflict: "facility_id" },
        );
      if (!card.isConnected) return;
      if (db.error) throw db.error;
      $(".photo-preview", card).innerHTML = '<img src="' + esc(url) + '" alt="店舗写真">';
      $(".shop-avatar", card).innerHTML = '<img src="' + esc(url) + '" alt="">';
      msg.textContent = "写真を更新しました";
      toast("店舗写真を更新しました");
    } catch (e) {
      msg.textContent = "写真を更新できませんでした。画像形式や通信状態をご確認ください。";
    }
  }
  async function hidePhoto(card, userId) {
    if (!confirm("店舗写真を掲載欄から外しますか？ 保存済みの画像ファイルは残ります。")) return;
    const msg = $(".photo-message", card);
    msg.textContent = "更新中…";
    const res = await client
      .from("shop_photos")
      .update({ photo_url: "", updated_at: new Date().toISOString(), updated_by: userId })
      .eq("facility_id", Number(card.dataset.id))
      .select("facility_id")
      .single();
    if (res.error || !res.data) {
      msg.textContent = "変更できませんでした。写真の登録と編集権限を確認してください。";
      return;
    }
    $(".photo-preview", card).innerHTML = "<span>店舗写真は未設定です</span>";
    $(".shop-avatar", card).textContent = "🏪";
    msg.textContent = "掲載欄から写真を外しました。";
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
