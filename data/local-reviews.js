// 2026-12-23、24 照合。元データのIDと名称が両方一致した場合だけ案内を更新する。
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
  facilities.push(
    { id:6003, name:"珈琲館 ゆめタウン中津店", category:"カフェ・喫茶店", description:"ゆめタウン中津2階でコーヒーや軽食を提供。", tags:["喫茶店","コーヒー","軽食"], closed:"定休日確認中" },
    { id:6001, name:"セントラルシネマ三光", category:"雨の日に行ける場所", description:"イオンモール三光敷地内にある映画館。上映時刻・料金は公式サイトで確認。", tags:["屋内","映画館","観光"], hours:"9:00〜22:00（通常）", closed:"上映スケジュールを確認" },
    { id:6002, name:"道の駅やまくに", category:"観光スポット", description:"山国町中摩にある道の駅。販売所とレストランは営業時間が異なります。", tags:["観光","直売所","駐車場あり"] }
  );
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

  merge(9001, "中津市役所", 1, "中津市役所 本庁舎");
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
  let reviewDate = "2026/12/23";
  function review(id, name, address, phone, hours, closed, url, note = "", rule = "") {
    const f = get(id, name);
    if (!f) return;
    f.address = "大分県中津市" + address;
    f.mapUrl = ""; // 現在の名称と確認した住所を地図検索に使う
    if (phone) f.phone = phone;
    if (hours) f.hours = hours;
    if (closed) f.closed = closed;
    f.officialUrl = url;
    f.updatedAt = reviewDate;
    f.memo = note;
    const source = url.startsWith("https://nakatsuyaba.com/") ? "中津耶馬渓観光協会" :
      url.startsWith("https://www.city-nakatsu.jp/") ? "中津市" : "公式サイト";
    f.sourceMemo = source + "で" + [hours && "通常時間", "住所", phone && "電話番号"].filter(Boolean).join("・") + "を確認。";
    f.reviewed = true;
    if (rule) f.calendar = { rule, hours: f.hours, closed: f.closed };
  }

  reviewDate = "2026/12/24";
  review(6003, "珈琲館 ゆめタウン中津店", youmeAddress+" 2階", "0979-23-7712", "10:00〜19:00", "", youme("food/kohikan"), "ラストオーダーは18:30。営業日は施設・店舗でご確認ください。", "last30");
  review(6001, "セントラルシネマ三光", "三光佐知926-2", "0979-53-9415", "9:00〜22:00（通常）", "上映スケジュールを確認", "https://www.mcc-9.jp/sanko/facilities/", "電話は自動音声案内。上映時刻・販売終了は公式サイトで確認。", "cinema");
  review(6002, "道の駅やまくに", "山国町中摩3485-4", "0979-62-3680", "9:00〜17:00（販売所）", "年中無休", tourism(301), "レストランは11:00〜14:30（L.O.14:00）。", "roadShop");
  review(20, "イオンモール三光", "三光佐知1032", "", "10:00〜21:00", "", "https://sankoh.aeonmall.jp/", "専門店街の通常時間。2026年12月31日は20:00閉店、2027年1月1日は9:00開店。一部店舗を除く。", "aeonSpecial");
  review(21, "ゆめタウン中津", "蛭子町3丁目99", "0979-23-6000", "9:30〜21:00", "", "https://www.izumi.jp/tenpo/nakatsu/access", "食品・薬品売場の通常時間。2階直営・専門店（一部除く）は10:00〜20:00。", "retail");
  reviewDate = "2026/12/23";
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

  reviewDate = "2026/12/24";
  // 休業・特別営業の裏取りができていない年末年始は、通常時間だけで営業中としない。
  const retail = (id, name, address, phone, hours, url, note = "") =>
    review(id, name, address, phone, hours, "", url, note, "retail");
  retail(2031, "スーパーセンタートライアル 中津店", "大字下池永字熊本153-1", "0979-26-1188", "24時間",
    "https://www.trial-net.co.jp/shops/135/", "サービスカウンターは9:00〜24:00、医薬品売場は9:00〜22:00。");
  retail(2034, "サンリブ 中津", "豊田町9-10", "0979-24-2280", "9:30〜20:00", "https://www.sunlive.co.jp/shop/サンリブ中津/");
  retail(2036, "マルショク 東中津店", "大字上如水1314-1", "0979-27-6533", "9:00〜22:00", "https://www.sunlive.co.jp/shop/マルショク東中津店/");
  retail(2037, "ホームプラザナフコ 中津店", "大新田183-1", "0979-85-0800", "8:00〜20:00", "https://www.nafco.life/shop_list/0200/");
  retail(2038, "グッデイ 中津店", "中殿町3丁目3-15", "0979-24-4230", "9:00〜19:00", "https://shop.gooday.co.jp/detail/47/");
  review(2039, "ヤマダデンキ テックランド中津店", "大字大新田字4番通174番地1", "0979-85-0717", "10:00〜20:00", "",
    "https://www.yamada-denki.jp/store/contents/?d=969", "2026年12月31日は19:00閉店、2027年1月1日は休業。", "yamada");
  retail(2045, "しまむら 中津店", "大字蛎瀬847", "0979-26-1084", "10:00〜19:00", "https://www.shimamura.gr.jp/shop/map_detail_2159.html");
  review(2046, "アベイル 中津店", "大字蛎瀬848-1", "0979-33-7323", "10:00〜19:00", "",
    "https://www.shimamura.gr.jp/shop/map_detail_7925.html", "2026年12月31日は10:00〜18:00、2027年1月1日は11:00〜18:00。", "avail");
  review(2058, "オートバックス 中津店", "大字一ツ松字持田552-1", "0979-26-0500", "10:00〜19:30（日・祝は19:00まで）", "",
    "https://shop.autobacs.com/ja/retail/shops/510742", "年末年始の営業日は店舗カレンダーをご確認ください。", "autobacs");
  const cosmos = code => "https://www.cosmospc.co.jp/shop/kyushu/oita/" + code + ".html";
  review(3031, "ディスカウントドラッグコスモス 中津中央店", "中殿町3丁目1-3", "0979-25-2677", "10:00〜21:00", "1/1", cosmos(43441), "", "newYear");
  review(3032, "ディスカウントドラッグコスモス 中津北店", "蛎瀬854-2", "0979-26-1970", "10:00〜21:00", "1/1", cosmos(40914), "", "newYear");
  review(3033, "ディスカウントドラッグコスモス 鶴居店", "永添400-1", "0979-53-7744", "10:00〜21:00", "1/1", cosmos(18449), "", "newYear");
  retail(3035, "ドラッグストアモリ 中津下池永店", "下池永480番地", "0979-23-4578", "9:00〜24:00", "https://www.doramori.co.jp/store/1403.html/");
  retail(3036, "ドラッグストアモリ 中津北店", "大字蛎瀬832-1", "0979-64-8182", "9:00〜24:00", "https://www.doramori.co.jp/store/1647.html/");
  review(3067, "ゲオ 中津店", "大字下池永114番地", "0979-26-0815", "9:00〜24:00", "年中無休",
    "https://geo-online.co.jp/store/02938/", "通常の買取受付は23:30まで。2026年12月31日は23:00閉店。", "geo");
  review(3070, "オフハウス 大分中津店", "下池永73-4", "0979-85-0812", "10:00〜20:00", "年中無休",
    "https://www.hardoff.co.jp/shop/detail/?p=203208", "", "retail");
  retail(4022, "シャトレーゼ 中津店", "大字牛神84番2", "0979-22-9911", "9:00〜20:00", "https://www.chateraise.co.jp/ec/shop/o670400");
  review(5022, "もち吉 中津店", "中央町1-39-1", "0979-23-7311", "9:30〜18:30", "",
    "https://www.mochikichi.co.jp/shop/detail/65", "年末年始は12月31日と1月3日が17:00閉店、1月1日・2日は休業。", "mochikichi");
  retail(5047, "コメリハード＆グリーン 耶馬溪店", "本耶馬渓町樋田357", "0979-26-9701", "9:00〜19:00",
    "https://www.komeri.com/shop/storeSearch/storeDetail.aspx?id=1776", "祝日は時間が変わる場合があります。");

  review(2083, "中津文化会館", "豊田町14-38", "0979-24-1155", "9:00〜22:00", "第2水曜日、12/29〜1/3",
    "https://nakatsu-bunkakaikan.net/ご利用ガイド/", "", "culture");
  review(2084, "道の駅なかつ", "大字加来814番地", "0979-64-8365", "直売所 9:00〜19:00（11月〜2月は18:00まで）", "",
    "https://michinoeki-nakatsu.com/", "掲載電話は直売所です。情報休憩室は0979-64-8830。", "roadside");
  review(2085, "八面山金色温泉", "三光田口金色584-1", "0979-26-8065", "10:00〜22:00", "火曜日",
    tourism(126), "貸切露天風呂の最終受付は21:00です。");
  review(4076, "耶馬溪サイクリングターミナル", "耶馬溪町大字柿坂353", "0979-54-2700", "8:30〜17:00", "水曜日（祝日は次の平日）、12〜2月は火・水曜、12/29〜1/3",
    tourism(185), "レンタサイクルや宿泊の予約は施設へ直接お電話ください。", "cycle");
  review(4077, "耶馬トピア", "本耶馬渓町曽木2193-1", "0979-52-3030", "土産店 9:00〜17:00", "1/1〜1/3",
    tourism(210), "食事は11:00〜14:00。木曜日は食券での食事の提供がありません。", "souvenir");
  review(4078, "深耶馬溪温泉館 もみじの湯", "耶馬溪町大字深耶馬2941番地", "0979-55-2770", "11:00〜18:30（最終受付18:00）",
    "水曜日（祝日は翌日）、12/31・1/1", city("2020072200014"), "2027年3月31日（水）が最終営業日の予定です。", "momiji");
  review(4079, "やすらぎの郷やまくに", "山国町大字藤野木12-1", "0979-62-2186", "温泉 10:30〜21:00（最終受付20:30）",
    "第1・第3火曜日", tourism(202), "守実温泉（もりざねおんせん）。食事の時間は温泉と異なります。", "yamakuni");

  const joy = code => "https://www.joyfull.co.jp/shop/" + code;
  review(2003,"ジョイフル 中津店","上如水1840-2","0979-32-7775","8:00〜翌1:00","店舗に確認",joy(448),"深夜1時閉店。北中津店・南中津店とは営業時間が異なります。","retail");
  review(2004,"ジョイフル 北中津店","蛭子町2丁目42番地","0979-26-0787","24時間","店舗に確認",joy(263),"","retail");
  review(2005,"ジョイフル 南中津店","大字相原字上人塚2925-7","0979-26-1255","24時間","店舗に確認",joy(144),"","retail");
  review(601,"コメダ珈琲店 大分中津店","金谷森ノ丁2229番地1","0979-77-5431","7:00〜23:00","なし","https://www.komeda.co.jp/shop/detail.html?id=735","2026年12月31日は18時閉店。駐車場・電源・無料Wi-Fiあり。","komeda");
  review(4002,"スシロー 大分中津店","大字下池永119-1","0979-85-0577","平日 11:00〜23:00／土日祝 10:30〜23:00","店舗に確認","https://www.akindo-sushiro.co.jp/shop/detail.php?id=245","ラストオーダーは閉店30分前。","sushiro");

  // 公共窓口は手続きの受付時間と開庁時間を区別する。
  const labour = "https://jsite.mhlw.go.jp/oita-roudoukyoku/";
  const court = "https://www.courts.go.jp/oita/about/syozai/nakatu/index.html";
  for (const id of [4059,4062,4065,4066,4067,4068]) {
    const item = byId.get(id);
    if (item && /候補/.test(item.description)) {
      item.description = "";
      item.hours = "";
      item.closed = "";
    }
  }
  review(4059,"中津警察署","中央町1丁目2番10号","0979-22-2131","","",
    "https://pref.oita.jp/site/keisatu/nakatsusho.html","代表電話です。手続きごとの窓口受付時間は事前にご確認ください。");
  review(4062,"ハローワーク中津","大字中殿550-21","0979-24-8609","8:30〜17:15",cityClosed,
    labour+"hw/22/200868.html","管轄は中津市。中津合同庁舎とは番地が異なります。","municipal");
  review(4068,"中津労働基準監督署","大字中殿550-20 中津合同庁舎2階","0979-22-2720","8:30〜17:15",cityClosed,
    labour+"kantoku/l44/kantoku_nakatu.html","中津市・豊後高田市・宇佐市を管轄。","municipal");
  review(4065,"大分地方法務局 中津支局","大字中殿550番地20","0979-22-0584","窓口 9:00〜17:00（一部を除く）","",
    "https://houmukyoku.moj.go.jp/oita/table/shikyokutou/all/nakatu.html","登記の手続案内は予約制。登記事項証明書などの交付に関する問い合わせは0979-22-0545。");
  for (const [id,name] of [[4066,"中津簡易裁判所"],[4067,"大分地方裁判所 中津支部"]]) {
    review(id,name,"二ノ丁1260","0979-22-2115","","",court,"JR中津駅から北西へ徒歩約15分。電話は代表番号です。問い合わせ時に裁判所名と用件をお伝えください。");
  }
})();
