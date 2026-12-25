// 店舗ポータルからの公開情報。別の施設に情報が出ないよう施設 ID と名称の両方を照合。
(function () {
  "use strict";

  const text = value => typeof value === "string" ? value.trim() : "";
  const name = value => text(value).normalize("NFKC").toLowerCase().replace(/\s+/g, "");
  const japanDay = time => new Date(time + 9 * 3600000).toISOString().slice(0, 10);

  function read(get) {
    return Promise.allSettled([
      get("shop_profiles", "facility_id,facility_name,hours,closed,recommendation,notice,updated_at"),
      get("shop_photos", "facility_id,photo_url"),
      get("shop_status", "facility_id,facility_name,status,updated_at,today_note,custom_hours,custom_closed,photo_url")
    ]);
  }

  function apply(places, results) {
    const byId = new Map(places.map(place => [String(place.id), place]));
    let changed = false;
    const now = Date.now();
    const today = japanDay(now);
    const [profiles, photos, statuses] = results.map(r => r.status === "fulfilled" ? r.value : []);
    const matched = new Set();
    const conflicts = new Set();
    for (const row of [...profiles, ...statuses]) {
      const place = byId.get(String(row?.facility_id));
      if (!place) continue;
      if (name(row.facility_name) === name(place.name)) matched.add(place);
      else conflicts.add(place);
    }
    // 写真テーブルには名称がない。対応を確認できない画像も保留する。
    const confirmed = place => matched.has(place) && !conflicts.has(place);
    for (const row of profiles) {
      const place = byId.get(String(row?.facility_id));
      if (!confirmed(place)) continue;
      if (text(row.hours) || text(row.closed)) place.ownerHours = true;
      if (text(row.hours)) place.hours = text(row.hours);
      if (text(row.closed)) place.closed = text(row.closed);
      place.shopNotice = text(row.notice);
      const updated = Date.parse(row.updated_at);
      place.recommendation = updated <= now && japanDay(updated) === today ? text(row.recommendation) : "";
      changed = true;
    }
    for (const row of photos) {
      const place = byId.get(String(row?.facility_id));
      if (!confirmed(place) || !/^https:\/\//i.test(text(row.photo_url))) continue;
      place.imageUrl = text(row.photo_url);
      (place.publicPhotos ||= []).push(place.imageUrl);
      changed = true;
    }
    for (const row of statuses) {
      const place = byId.get(String(row?.facility_id));
      if (!confirmed(place)) continue;
      const profile = profiles.find(p => String(p?.facility_id) === String(place.id));
      if (!profile) {
        if (text(row.custom_hours) || text(row.custom_closed)) place.ownerHours = true;
        if (text(row.custom_hours)) place.hours = text(row.custom_hours);
        if (text(row.custom_closed)) place.closed = text(row.custom_closed);
        if (/^https:\/\//i.test(text(row.photo_url)) && !place.imageUrl) place.imageUrl = text(row.photo_url);
        if (text(row.custom_hours) || text(row.custom_closed) || place.imageUrl) changed = true;
      }
      const updated = Date.parse(row.updated_at);
      if (!profile && text(row.today_note) && updated <= now && japanDay(updated) === today) {
        place.recommendation = text(row.today_note);
        changed = true;
      }
      if (!(updated <= now) || now - updated > 3 * 3600000) continue;
      if (!["空きあり", "やや混雑", "満席", "臨時休業"].includes(row.status)) continue;
      place.shopStatus = { label: row.status, updated };
      changed = true;
    }
    return changed;
  }

  function status(place) {
    const entry = place.shopStatus;
    if (!entry || Date.now() - entry.updated > 3 * 3600000) return "";
    return entry.label;
  }

  window.nakatsuShopUpdates = { read, apply, status };
})();
