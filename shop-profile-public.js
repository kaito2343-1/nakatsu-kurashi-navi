// 店舗ポータルからの公開情報。施設名が同じ別店舗へ転記しないよう ID だけで照合。
(function () {
  "use strict";

  const text = value => typeof value === "string" ? value.trim() : "";
  const japanDay = time => new Date(time + 9 * 3600000).toISOString().slice(0, 10);

  function read(get) {
    return Promise.allSettled([
      get("shop_profiles", "facility_id,hours,closed,recommendation,notice,updated_at"),
      get("shop_photos", "facility_id,photo_url"),
      get("shop_status", "facility_id,status,updated_at")
    ]);
  }

  function apply(places, results) {
    const byId = new Map(places.map(place => [String(place.id), place]));
    let changed = false;
    const now = Date.now();
    const today = japanDay(now);
    const [profiles, photos, statuses] = results.map(r => r.status === "fulfilled" ? r.value : []);
    for (const row of profiles) {
      const place = byId.get(String(row?.facility_id));
      if (!place) continue;
      if (text(row.hours)) place.hours = text(row.hours);
      if (text(row.closed)) place.closed = text(row.closed);
      place.shopNotice = text(row.notice);
      const updated = Date.parse(row.updated_at);
      place.recommendation = updated <= now && japanDay(updated) === today ? text(row.recommendation) : "";
      changed = true;
    }
    for (const row of photos) {
      const place = byId.get(String(row?.facility_id));
      if (!place || !/^https:\/\//i.test(text(row.photo_url))) continue;
      place.imageUrl = text(row.photo_url);
      changed = true;
    }
    for (const row of statuses) {
      const place = byId.get(String(row?.facility_id));
      if (!place) continue;
      const updated = Date.parse(row.updated_at);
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
