// 2026-12-23 照合。元データのIDと名称が両方一致した場合だけ案内を更新する。
// 店舗の承認や店舗アカウントの紐付けは変更しない。
(function () {
  "use strict";
  const city = id => "https://www.city-nakatsu.jp/doc/" + id + "/";
  const tourism = id => "https://nakatsuyaba.com/pages/" + id + "/";
  const youme = id => "https://www.izumi.jp/tenpo/nakatsu/shop/" + id;
  const aeon = "https://sankoh.aeonmall.jp/";
  const youmeAddress = "蛭子町3丁目99";
  const aeonAddress = "三光佐知1032";
  const museumHours = "9:00〜17:00（最終入館16:30）";
  const cityClosed = "土・日・祝日、12/29〜1/3";
  const mondayClosed = "月曜日（祝日の場合は翌日）、12/29〜1/3";
  const byId = new Map(facilities.map(f => [f.id, f]));
  const aliases = new Map();
  const retired = new Map();

  function get(id, name) {
    const f = byId.get(id);
    if (f && f.name === name) return f;
    console.warn("掲載データを再照合してください", id, name);
    return null;
  }

  function merge(oldId, oldName, id, currentName) {
    const previous = get(oldId, oldName);
    const current = get(id, currentName);
    if (!previous || !current || previous === current) return;
    current.aliases = [oldName];
    current.tags = [...new Set([...current.tags, ...previous.tags])];
    aliases.set(oldId, id);
    facilities.splice(facilities.indexOf(previous), 1);
  }

  merge(708, "中津からあげ もり山 万田・本店", 15, "中津からあげ もり山 万田本店");
  merge(707, "豊国畜産 ぶんごや", 16, "中津からあげ ぶんごや 本店");
  merge(4089, "大貞八幡薦神社", 4087, "薦神社");
  const closedShop = get(3012, "カットコムズ イオンモール三光店");
  if (closedShop) {
    retired.set(closedShop.id, {
      id: closedShop.id, name: closedShop.name, date: "2024年8月31日",
      url: "https://www.cutcomz.jp/news/5814/"
    });
    facilities.splice(facilities.indexOf(closedShop), 1);
  }

  window.nakatsuListings = {
    id: old => aliases.get(Number(old)) ?? Number(old),
    favorites: ids => [...new Set(ids.map(old => aliases.get(Number(old)) ?? Number(old)).filter(Number.isSafeInteger))],
    retired
  };

  // ID、照合名、所在地、電話、通常時間、定休日、参照先、補足、個別の営業日ルール
  function review(id, name, address, phone, hours, closed, url, note = "", rule = "") {
    const f = get(id, name);
    if (!f) return;
    f.address = "大分県中津市" + address;
    f.mapUrl = ""; // 現在の名称と確認した住所を地図検索に使う
    if (phone) f.phone = phone;
    if (hours) f.hours = hours;
    if (closed) f.closed = closed;
    f.officialUrl = url;
    f.updatedAt = "2026/12/23";
    f.memo = note;
    const source = url.startsWith("https://nakatsuyaba.com/") ? "中津耶馬渓観光協会" :
      url.startsWith("https://www.city-nakatsu.jp/") ? "中津市" : "公式サイト";
    f.sourceMemo = source + "で" + [hours && "通常時間", "住所", phone && "電話番号"].filter(Boolean).join("・") + "を確認。";
    f.reviewed = true;
    if (rule) f.calendar = { rule, hours: f.hours, closed: f.closed };
  }

  review(15, "中津からあげ もり山 万田本店", "大字万田566-5", "0979-24-2222",
    "11:00〜20:00", "不定休", "https://morikara.net/shop/mada/");
  review(16, "中津からあげ ぶんごや 本店", "豊後町853", "0979-22-8104",
    "8:30〜18:30", "日曜日", tourism(316), "豊国畜産ぶんごや。揚げ物は9:00から。");
  review(17, "からあげの鳥しん", "宮夫218-1", "0979-23-5232",
    "11:00〜19:00", "月曜日（祝日の場合は翌日）", "https://nakatsu-karaage.com/?mode=f4",
    "祝日や臨時休業は店舗の営業日カレンダーをご確認ください。", "shiftMonday");
  review(701, "中津からあげテイクアウト専門店 中津 彩鶏々", "大字中殿485-1", "0979-24-0073",
    "11:00〜19:30", "月曜日", "https://www.nakatsu-irotoridori.com/guide", "中津本店。読み方は「いろとりどり」。");
  review(709, "チキンハウス 中津本店", "中央町2-7-61", "0979-22-6266",
    "店内 11:00〜14:00／持ち帰り 10:00〜19:30", "水曜日", "https://www.chickenhouse1989.com/?mode=f3",
    "店内と持ち帰りで受付時間が異なります。", "takeout");
  review(710, "からあげ屋 からいち 中津総本店", "古魚町1645", "0979-24-3663",
    "11:00〜19:30（日・祝は19:00まで）", "不定休", "https://www.karaichi.net/user_data/about", "", "karaichi");
  review(4018, "からあげ大吉 中津店", "沖代町2-3-3", "0979-24-1348",
    "11:00〜19:30", "不定休", "https://karaagedaikichi.com/shopinfo/", "沖代町の本店。19:30は最終注文時刻です。");
  review(203, "地魚屋台 ぜんちゃん", "島田352-9", "0979-31-6002",
    "17:00〜23:00", "店舗のInstagramで案内", tourism(336), "ラストオーダーは22:30。", "last30");
  review(204, "二十八萬石", "日ノ出町1-216", "0979-22-1177",
    "16:00〜22:00", "水曜日", tourism(323));
  review(301, "辛麺屋 桝元 中津店", "牛神1丁目1-9", "0979-24-6777",
    "11:00〜24:00", "不定休", "https://www.karamenya-masumoto.com/area/oita/", "ラストオーダーは23:30。", "last30");
  review(605, "スターバックスコーヒー 中津店", "東本町5-6", "0979-33-7500",
    "8:00〜22:00", "不定休", "https://store.starbucks.co.jp/detail-4403/");
  review(612, "武蔵屋菓寮", "牛神424-4", "0979-22-1191",
    "11:00〜18:00", "元日", tourism(271), "併設の菓子店は9:00〜18:30。", "newYear");
  review(620, "ひのでグリル", "日ノ出町1-350-13", "0979-53-9929",
    "12:00〜15:00／18:00〜22:00（金・土・祝前日・祝日は23:00まで）", "日曜日", "https://www.hinodegrill.com/",
    "年末年始、ゴールデンウィーク、お盆の営業は店舗にご確認ください。", "hinode");
  const grill = byId.get(620);
  if (grill?.reviewed) {
    grill.category = "肉料理・ランチ";
    grill.tags = [...new Set([...grill.tags.filter(t => !["カフェ","喫茶店"].includes(t)), "肉料理", "夜ご飯"])];
    grill.description = "日ノ出町のグリル料理店。昼と夜に営業しています。";
  }
  review(706, "和風味処 鬼太郎", "豊田町2-16", "0979-22-0304",
    "11:00〜14:00／17:00〜21:30（日曜は21:00まで）", "月曜日", tourism(143),
    "ラストオーダーは昼・夜ともに閉店30分前。", "kitaro");
  review(2011, "丸亀製麺 中津店", "沖代町1-1-1", "0979-23-3360",
    "月〜木 10:30〜21:00／金〜日 11:00〜21:00", "", "https://stores.marugame.com/110426",
    "釜揚げうどんの日は10:00開店。最終注文は閉店30分前。", "marugame");
  review(2014, "どんどん亭 中津店", "豊田町15-5", "0979-85-0325",
    "平日 11:30〜15:00／17:00〜23:00、土日祝 11:30〜23:00", "元日", "https://www.dondontei.com/shop/nakatsu-oita/",
    "最終注文は平日昼14:15、夜と土日祝は22:00。", "dondon");
  review(2015, "ほっともっと 中津中央町店", "中央町2丁目7-50", "0979-85-0100",
    "9:00〜22:00", "", "https://store.hottomotto.com/b/hottomotto/info/64108/");
  review(4001, "くら寿司 大分中津店", "沖代町1-1-3", "0979-85-0610",
    "11:00〜23:00", "", "https://shop.kurasushi.co.jp/detail/213", "入店は閉店30分前まで。", "last30");
  review(4003, "はま寿司 中津店", "沖代町1-2-30", "0570-060-140",
    "10:00〜24:00", "", "https://maps.hama-sushi.co.jp/jp/detail/6151.html",
    "最終入店23:30、ラストオーダー23:45。", "last30");
  review(2028, "ケンタッキーフライドチキン ゆめタウン中津店", youmeAddress, "0979-85-0305",
    "10:00〜20:00", "", youme("food/kfc"));
  review(2029, "ミスタードーナツ ゆめタウン中津ショップ", youmeAddress, "0979-23-7760",
    "9:30〜20:00", "", youme("food/misterdonuts"));
  review(2030, "サーティワンアイスクリーム ゆめタウン中津店", youmeAddress, "050-1720-9016",
    "10:00〜20:00", "", youme("food/31ice"));
  review(2042, "ダイソー ゆめタウン中津店", youmeAddress, "082-420-0100",
    "10:00〜20:00", "", youme("life/daiso"), "ゆめタウン掲載の問い合わせ番号です。");
  review(3001, "QBハウス ゆめタウン中津店", youmeAddress + " ゆめタウン中津1階", "",
    "9:30〜19:30", "", "https://www.qbhouse.co.jp/search/212", "混雑時は受付が早く終了することがあります。", "qb");
  review(5081, "ラフィネ ゆめタウン中津店", youmeAddress, "0979-24-8651",
    "10:00〜20:00", "", youme("service/raffine"), "最終受付は19:30。", "last30");
  review(2043, "ダイソー イオンモール三光店", aeonAddress, "080-4089-9528",
    "10:00〜21:00", "", aeon + "shop/854736f8-01a7-4475-b1c1-a0514b3dacd7");
  review(4004, "寿司めいじん イオンモール三光店", aeonAddress, "0979-27-7780",
    "11:00〜21:00", "", aeon + "gourmet/82a8a358-13c4-49d7-9437-56ba758e65d0");
  review(4024, "サーティワンアイスクリーム イオンモール三光店", aeonAddress, "0979-26-8281",
    "10:00〜21:00", "", aeon + "shop/61e65592-e8c0-4e50-abf4-614541bd2866", "クレープは11:00〜20:00。");

  review(1, "中津市役所 本庁舎", "豊田町14-3", "0979-22-1111", "8:30〜17:15", cityClosed,
    city("2015042300054"), "手続きにより窓口の受付時間が異なります。", "municipal");
  review(2, "中津市役所 三光支所", "三光原口644-7", "0979-43-2050", "8:30〜17:15", cityClosed,
    city("2015042300061"), "", "municipal");
  review(19, "中津市立小幡記念図書館", "片端町1366-1", "0979-22-0679", "9:00〜19:00",
    "火曜、毎月最終金曜、4/1、12/29〜1/4、資料点検期間", "https://libwebsv.city-nakatsu.jp/2000.html",
    "12月の資料点検期間は図書館のカレンダーをご確認ください。", "library");
  review(22, "中津城（奥平家歴史資料館）", "二ノ丁1273-2", "0979-22-3651",
    museumHours, "年中無休", tourism(129), "", "castle");
  review(23, "福澤諭吉旧居・福澤記念館", "留守居町586", "0979-25-0063",
    museumHours, "12/31", tourism(141), "", "fukuzawa");
  review(2072, "中津市歴史博物館", "1290番地（三ノ丁）", "0979-23-8615",
    museumHours, mondayClosed, city("2019103000075"), "", "museumMonday");
  review(2073, "中津市木村記念美術館", "片端町1366-3", "0979-22-7767",
    museumHours, "火曜日（祝日の場合は翌日）、12/29〜1/3", city("2015051200154"), "", "museumTuesday");
  review(2074, "村上医家史料館", "諸町1780", "0979-23-5120",
    museumHours, mondayClosed, tourism(146), "", "museumMonday");
  review(2075, "大江医家史料館", "鷹匠町906", "0979-22-0049",
    museumHours, mondayClosed, city("2011100115882"), "", "museumMonday");
  review(4087, "薦神社", "大字大貞209", "0979-32-2440", "", "", tourism(201),
    "大貞八幡宮（こもじんじゃ）。参拝や授与所の時間は直接ご確認ください。");
})();
