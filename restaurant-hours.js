// 2026-12-23 各社の店舗ページから転記。未公表の項目は補完しない。
(function () {
  const joy = "https://www.joyfull.co.jp/shop/";
  const mac = "https://map.mcdonalds.co.jp/map/";
  const shops = new Map([
    ["ジョイフル 中津店", ["上如水1840-2", "8:00〜翌1:00", "0979-32-7775", joy + "448"]],
    ["ジョイフル 北中津店", ["蛭子町2丁目42番地", "24時間", "0979-26-0787", joy + "263"]],
    ["ジョイフル 南中津店", ["大字相原字上人塚2925-7", "24時間", "0979-26-1255", joy + "144"]],
    ["ガスト 中津店", ["大字下池永46-4", "10:00〜23:30", "0570-001-440", "https://store-info.skylark.co.jp/gusto/map/011686/"]],
    ["マクドナルド 中津店", ["中殿町3-31-23", "5:00〜23:00", "0979-23-5040", mac + "44518", "店内の営業時間です。ドライブスルーは別時間です。"]],
    ["マクドナルド イオンモール三光店", ["三光佐知1032", "10:00〜21:00", "0979-26-8055", mac + "44506"]],
    ["すき家 213号中津店", ["中殿町3-31-14", "4:00〜翌3:00", "", "https://maps.sukiya.jp/jp/detail/5399.html"]]
  ]);
  for (const f of facilities) {
    if (!shops.has(f.name)) continue;
    const [address, hours, phone, officialUrl, note = ""] = shops.get(f.name);
    f.reviewed = true;
    f.updatedAt = "2026/12/23";
    f.address = "大分県中津市" + address;
    f.hours = hours;
    if (phone) f.phone = phone;
    f.officialUrl = officialUrl;
    f.sourceMemo = note + "2026年12月23日に公式サイトで通常営業時間と住所を確認。年末年始の変更は公式サイトをご確認ください。";
  }
})();
