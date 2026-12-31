// Verified fields only. Keep the date for all unrelated information unchanged.
(() => {
  const checked = "2026-12-31";
  const byId = new Map(facilities.map(row => [row.id,row]));
  function add(id, name, source, facts) {
    const row = byId.get(id);
    if (!row?.reviewed || row.name !== name || row.officialUrl !== source || row.visitInfo)
      throw Error("Visit review conflict " + id);
    row.visitInfo = {...facts,source,checked};
  }
  add(605, "スターバックスコーヒー 中津店", "https://store.starbucks.co.jp/detail-4403/", {"services": ["ドライブスルー"]});
  add(2007, "すき家 213号中津店", "https://maps.sukiya.jp/jp/detail/5399.html", {"parking": "あり", "services": ["ドライブスルー", "毎日3:00〜4:00は休業"]});
  add(2010, "資さんうどん 中津店", "https://www.sukesanudon.com/map/view/45", {"parking": "あり", "services": ["朝定食の提供なし"]});
  add(2025, "マクドナルド 中津店", "https://map.mcdonalds.co.jp/map/44518", {"parking": "46台", "services": ["店内114席", "ドライブスルーは通常24時間（日曜23時〜翌5時はメンテナンス休業）"]});
  add(2029, "ミスタードーナツ ゆめタウン中津ショップ", "https://www.izumi.jp/tenpo/nakatsu/shop/food/misterdonuts", {"parking": "ゆめタウン中津の共用駐車場"});
  add(3035, "ドラッグストアモリ 中津下池永店", "https://www.doramori.co.jp/store/1403.html/", {"parking": "67台"});
  add(3036, "ドラッグストアモリ 中津北店", "https://www.doramori.co.jp/store/1647.html/", {"parking": "113台"});
  add(4001, "くら寿司 大分中津店", "https://shop.kurasushi.co.jp/detail/213", {"booking": "seat", "reservation": "ウェブで席を予約可", "services": ["持ち帰り予約可", "最終入店は閉店30分前"]});
  add(26001, "ふじやからあげ 植野本店", "https://www.fujiya-karaage.com/access/index.html", {"parking": "4台"});
  add(26002, "ふじやからあげ 牛神店", "https://www.fujiya-karaage.com/access/index.html", {"parking": "7台", "services": ["ドライブスルーは事前の電話注文が必要"]});
  const shop = byId.get(2008);
  const holiday = shop.special;
  if (shop.name !== "吉野家 213号線中津店" || holiday.source !== "https://stores.yoshinoya.com/yoshinoya/spot/detail?code=ysn_044824" || holiday.checked !== "2026-12-28")
    throw Error("Check Yoshinoya holiday hours");
  for (const day of ["2027-01-03","2027-01-04","2027-01-05"]) {
    if (holiday.days[day] !== "check") throw Error("Holiday hours conflict");
    holiday.days[day] = [0,1440];
  }
  holiday.summary = "12/27〜30は24時間、12/31は0:00〜21:00、1/1休業、1/2は17:00〜24:00（12/28確認）。1/3〜5は24時間（12/31確認）。1/6は要確認。";
  holiday.checked = checked;
})();
