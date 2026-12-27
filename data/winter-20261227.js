// 照合日 2026-12-27。調剤受付は対象外。
(() => {
  facilities.push(...[
  {
    "id": 25001,
    "name": "ドラッグセイムス 中津新博多店",
    "category": "薬局",
    "description": "ドラッグストアの売場案内。調剤受付の有無・時間は店舗にご確認ください。",
    "address": "大分県中津市新博多町1710-5",
    "phone": "0979-85-1201",
    "hours": "9:00〜23:00",
    "officialUrl": "https://store.seims.co.jp/map/24018/",
    "closed": "定休日確認中",
    "mapUrl": "",
    "tags": [
      "ドラッグストア",
      "日用品",
      "買い物",
      "実店舗"
    ],
    "verified": false,
    "reviewed": true,
    "updatedAt": "2026/12/27",
    "sourceMemo": "公式店舗案内で住所・電話・通常営業時間を確認。",
    "memo": "",
    "calendar": {
      "hours": "9:00〜23:00",
      "closed": "定休日確認中",
      "rule": "retail"
    }
  },
  {
    "id": 25002,
    "name": "ドラッグセイムス 中津沖代店",
    "category": "薬局",
    "description": "ドラッグストアの売場案内。調剤受付の有無・時間は店舗にご確認ください。",
    "address": "大分県中津市上池永1245-1",
    "phone": "0979-26-0007",
    "hours": "9:00〜23:00",
    "officialUrl": "https://store.seims.co.jp/map/24012/",
    "closed": "定休日確認中",
    "mapUrl": "",
    "tags": [
      "ドラッグストア",
      "日用品",
      "買い物",
      "実店舗"
    ],
    "verified": false,
    "reviewed": true,
    "updatedAt": "2026/12/27",
    "sourceMemo": "公式店舗案内で住所・電話・通常営業時間を確認。",
    "memo": "",
    "calendar": {
      "hours": "9:00〜23:00",
      "closed": "定休日確認中",
      "rule": "retail"
    }
  },
  {
    "id": 25003,
    "name": "ココカラファイン サンリブ中津店",
    "category": "薬局",
    "description": "ドラッグストアの売場案内。調剤受付の有無・時間は店舗にご確認ください。",
    "address": "大分県中津市豊田町9-10 サンリブ中津店1F",
    "phone": "0979-64-9965",
    "hours": "9:30〜20:00",
    "officialUrl": "https://www.matsukiyococokara-online.com/map?kid=20002727",
    "closed": "定休日確認中",
    "mapUrl": "",
    "tags": [
      "ドラッグストア",
      "日用品",
      "買い物",
      "実店舗"
    ],
    "verified": false,
    "reviewed": true,
    "updatedAt": "2026/12/27",
    "sourceMemo": "公式店舗案内で住所・電話・通常営業時間を確認。",
    "memo": "",
    "calendar": {
      "hours": "9:30〜20:00",
      "closed": "定休日確認中",
      "rule": "retail"
    }
  }
]);
  // 日本時間の開始日から連続する日別の分数。空配列は休み、第3要素は最終受付。
  const sources = [
  "https://www.sunlive.co.jp/assets/pdf/hour2027/hour2026_ooita_01.pdf#page=1",
  "https://www.ds-direx.co.jp/list/detail/7105",
  "https://www.doramori.co.jp/news/16446.html/",
  "https://coreyamakuni.com/archives/topics/1785",
  "https://www.shimamura.gr.jp/shop/map_detail_3619.html",
  "https://store.seims.co.jp/map/24018/",
  "https://store.seims.co.jp/map/24012/",
  "https://www.matsukiyococokara-online.com/map?kid=20002727"
];
  function add(id, source, summary, start, ...slots) {
    const row = facilities.find(f => f.id === id);
    const days = {};
    slots.forEach((slot, offset) => {
      const iso = new Date(Date.UTC(2026,11,start + offset)).toISOString().slice(0,10);
      days[iso] = slot;
    });
    row.special = {source:sources[source], checked:"2026-12-27", summary, days};
  }
  const normal = [570,1200], early = [540,1200], late = [540,1320];
  const midnight = [540,1440], bath = [630,1260,1230];
  add(2034, 0, "12/29 9:30〜20:00、12/30〜31 9:00〜20:00、1/1休業、1/2〜3 9:30〜20:00", 29, normal,early,early,[],normal,normal);
  add(2036, 0, "12/29〜30 9:00〜22:00、12/31 9:00〜20:00、1/1休業、1/2 9:00〜20:00、1/3 9:00〜22:00", 29, late,late,early,[],early,late);
  add(2032, 1, "12/31 9:00〜21:00、1/1〜2 9:00〜20:00", 31, [540,1260],early,early);
  add(3035, 2, "12/27〜30 9:00〜24:00、12/31 9:00〜21:00、1/1 10:00〜21:00、1/2通常営業(9:00〜24:00)", 27, midnight,midnight,midnight,midnight,[540,1260],[600,1260],midnight);
  add(3036, 2, "12/27〜30 9:00〜24:00、12/31 9:00〜21:00、1/1 10:00〜21:00、1/2通常営業(9:00〜24:00)", 27, midnight,midnight,midnight,midnight,[540,1260],[600,1260],midnight);
  add(4079, 3, "温浴施設 12/31〜1/4 10:30〜21:00（受付20:30まで）、1/5休館。レストラン 12/31〜1/4 昼11:30〜15:00（LO14:30）、夜17:00〜20:00（LO19:30、予約優先）", 31, bath,bath,bath,bath,bath,[]);
  add(6109, 4, "12/31 10:00〜18:00、1/1 11:00〜18:00", 31, [600,1080],[660,1080]);
  add(25003, 7, "12/25〜29 9:30〜20:00、12/30〜31 9:00〜20:00、1/1休業、1/2〜5 9:30〜20:00", 25, normal,normal,normal,normal,normal,early,early,[],normal,normal,normal,normal);
})();
