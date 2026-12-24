// 公開サイトの案内先を照合。リンクの疎通と個店の営業時間の確認は区別する。
(() => {
  const byId = new Map(facilities.map(f => [f.id, f]));
  for (const [id, name, old, url] of [
    [8, "大分銀行 中津支店", "https://www.oitabank.co.jp/branch/", "https://store.oitabank.co.jp/oitabank/"],
    [29, "警察相談専用電話", "https://www.npa.go.jp/bureau/safetylife/soudan.html", "https://www.pref.oita.jp/site/keisatu/soudanmadoguti.html"],
    [2006, "ガスト 中津店", "https://store-info.skylark.co.jp/gusto/map/011686/", "https://www.skylark.co.jp/gusto/"],
    [2010, "資さんうどん 中津店", "https://www.sukesanudon.com/shop/", "https://www.sukesanudon.com/"],
    [2013, "CoCo壱番屋 大分中津店", "https://tenpo.ichibanya.co.jp/", "https://www.ichibanya.co.jp/"],
    [2047, "ユニクロ フレスポ中津北店", "https://www.uniqlo.com/jp/ja/shop", "https://map.uniqlo.com/jp/ja/"],
    [2060, "タイヤ館 中津", "https://www.taiyakan.co.jp/shop/", "https://www.taiyakan.co.jp/"],
    [3037, "ドラッグイレブン 中津店", "https://www.drugeleven.com/shops/", "https://www.drugeleven.com/"],
    [3038, "サンドラッグ 中津店", "https://www.sundrug.co.jp/store", "https://www.sundrug.co.jp/"],
    [4040, "ファミリーマート 中津宮夫店", "https://as.chizumaru.com/famima/", "https://www.family.co.jp/store.html"],
    [4041, "ファミリーマート 中津牛神店", "https://as.chizumaru.com/famima/", "https://www.family.co.jp/store.html"],
    [4042, "ファミリーマート 中津沖代町店", "https://as.chizumaru.com/famima/", "https://www.family.co.jp/store.html"],
    [4043, "ファミリーマート 中津永添店", "https://as.chizumaru.com/famima/", "https://www.family.co.jp/store.html"],
    [4052, "西日本シティ銀行 中津支店", "https://www.ncbank.co.jp/atm/", "https://map.ncbank.co.jp/b/ncb/"],
    [4054, "北九州銀行 中津支店", "https://www.kitakyushubank.co.jp/outline/tenpo/", "https://www.kitakyushubank.co.jp/outline/store/"],
    [4062, "ハローワーク中津", "https://jsite.mhlw.go.jp/oita-roudoukyoku/hw/22/200868.html", "https://jsite.mhlw.go.jp/oita-roudoukyoku/hw/h44/hw_nakatsu.html"],
    [5082, "りらくる 中津店", "https://relxle.com/usr/shop/", "https://relxle.com/"]
  ]) {
    const f = byId.get(id);
    if (f?.name !== name || f.officialUrl !== old) continue;
    f.officialUrl = url;
    f.linkChecked = "2026-12-24";
    if (id !== 4062) f.directoryLink = true;
    if (id === 2006) f.sourceMemo = "店舗別ページが開かないため、ガスト公式トップから再確認してください。";
  }
  const cafe = byId.get(605);
  if (cafe?.officialUrl === "https://store.starbucks.co.jp/detail-4403/") {
    cafe.tags.push("中津駅");
    cafe.memo = "中津駅南口から徒歩8分。ドライブスルーあり。";
    cafe.updatedAt = "2026/12/24";
  }
  // 施設公式・自治体・観光協会の個別案内にあるマーカー。地図中心や複数の異なる候補は使わない。
  for (const [id, name, lat, lng, source] of [
    [1, "中津市役所 本庁舎", 33.598424, 131.188345, "https://www.city-nakatsu.jp/doc/2015042300054/"],
    [2, "中津市役所 三光支所", 33.555749, 131.200888, "https://www.city-nakatsu.jp/doc/2015042300061/"],
    [15, "中津からあげ もり山 万田本店", 33.582142, 131.183995, "https://morikara.net/shop/mada/"],
    [16, "中津からあげ ぶんごや 本店", 33.604988, 131.193032, "https://nakatsuyaba.com/pages/316/"],
    [21, "ゆめタウン中津", 33.602098, 131.193677, "https://www.izumi.jp/tenpo/nakatsu/access"],
    [22, "中津城（奥平家歴史資料館）", 33.606679, 131.186427, "https://nakatsuyaba.com/pages/129/"],
    [23, "福澤諭吉旧居・福澤記念館", 33.607301, 131.191116, "https://nakatsuyaba.com/pages/141/"],
    [203, "地魚屋台 ぜんちゃん", 33.600059, 131.189345, "https://nakatsuyaba.com/pages/336/"],
    [204, "二十八萬石", 33.599959, 131.189972, "https://nakatsuyaba.com/pages/323/"],
    [612, "武蔵屋菓寮", 33.597164, 131.199579, "https://nakatsuyaba.com/pages/271/"],
    [620, "ひのでグリル", 33.599935, 131.188822, "https://www.hinodegrill.com/"],
    [706, "和風味処 鬼太郎", 33.595806, 131.189432, "https://nakatsuyaba.com/pages/143/"],
    [2003, "ジョイフル 中津店", 33.577111, 131.238737, "https://www.joyfull.co.jp/shop/448"],
    [2004, "ジョイフル 北中津店", 33.601164, 131.195548, "https://www.joyfull.co.jp/shop/263"],
    [2005, "ジョイフル 南中津店", 33.560742, 131.195158, "https://www.joyfull.co.jp/shop/144"],
    [2007, "すき家 213号中津店", 33.594082, 131.195281, "https://maps.sukiya.jp/jp/detail/5399.html"],
    [2011, "丸亀製麺 中津店", 33.593194, 131.197134, "https://stores.marugame.com/110426"],
    [2031, "スーパーセンタートライアル 中津店", 33.587334, 131.213837, "https://www.trial-net.co.jp/shops/135/"],
    [2034, "サンリブ 中津", 33.598839, 131.18975, "https://www.sunlive.co.jp/shop/サンリブ中津/"],
    [2036, "マルショク 東中津店", 33.580533, 131.233449, "https://www.sunlive.co.jp/shop/マルショク東中津店/"],
    [2037, "ホームプラザナフコ 中津店", 33.596514, 131.227385, "https://www.nafco.life/shop_list/0200/"],
    [2038, "グッデイ 中津店", 33.597308, 131.194361, "https://shop.gooday.co.jp/detail/47/"],
    [2072, "中津市歴史博物館", 33.605298, 131.184606, "https://www.city-nakatsu.jp/doc/2019103000075/"],
    [2073, "中津市木村記念美術館", 33.604168, 131.184008, "https://www.city-nakatsu.jp/doc/2015051200154/"],
    [2074, "村上医家史料館", 33.601806, 131.184796, "https://nakatsuyaba.com/pages/146/"],
    [2075, "大江医家史料館", 33.604272, 131.192007, "https://www.city-nakatsu.jp/doc/2011100115882/"],
    [2084, "道の駅なかつ", 33.551532, 131.213721, "https://michinoeki-nakatsu.com/"],
    [2085, "八面山金色温泉", 33.515675, 131.201948, "https://nakatsuyaba.com/pages/126/"],
    [3070, "オフハウス 大分中津店", 33.589187, 131.212182, "https://www.hardoff.co.jp/shop/detail/?p=203208"],
    [4001, "くら寿司 大分中津店", 33.593067, 131.197235, "https://shop.kurasushi.co.jp/detail/213"],
    [4002, "スシロー 大分中津店", 33.588733, 131.212692, "https://www.akindo-sushiro.co.jp/shop/detail.php?id=245"],
    [4003, "はま寿司 中津店", 33.591333, 131.203026, "https://maps.hama-sushi.co.jp/jp/detail/6151.html"],
    [4018, "からあげ大吉 中津店", 33.586598, 131.198846, "https://karaagedaikichi.com/shopinfo/"],
    [4076, "耶馬溪サイクリングターミナル", 33.448528, 131.116298, "https://nakatsuyaba.com/pages/185/"],
    [4077, "耶馬トピア", 33.489198, 131.174974, "https://nakatsuyaba.com/pages/210/"],
    [4078, "深耶馬溪温泉館 もみじの湯", 33.386623, 131.166893, "https://www.city-nakatsu.jp/doc/2020072200014/"],
    [4079, "やすらぎの郷やまくに", 33.399557, 131.046673, "https://nakatsuyaba.com/pages/202/"],
    [4087, "薦神社", 33.566947, 131.218007, "https://nakatsuyaba.com/pages/201/"],
    [6002, "道の駅やまくに", 33.406232, 131.061618, "https://nakatsuyaba.com/pages/301/"]
  ]) {
    const f = byId.get(id);
    if (f?.name === name && f.officialUrl === source) {
      f.point = { lat, lng, source, checked: "2026-12-24" };
    }
  }
})();
