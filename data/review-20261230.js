// Field-level verification. Do not renew general opening hours or a shop's feed expiry.
(() => {
  const checked = "2026-12-30";
  const rows = new Map(facilities.map(row => [row.id, row]));
  function listing(id, name) {
    const row = rows.get(id);
    if (!row?.reviewed || row.name !== name) throw Error("Review listing mismatch " + id);
    return row;
  }
  function visit(id, name, source, facts, date = checked) {
    const row = listing(id, name);
    if (row.officialUrl !== source) throw Error("Review source mismatch " + id);
    row.visitInfo = {...facts, source, checked: date};
  }
  visit(709, "チキンハウス 中津本店", "https://www.chickenhouse1989.com/?mode=f3",
    {parking:"あり", services:["店内34席","配達は1,000円以上から"]});
  visit(710, "からあげ屋 からいち 中津総本店", "https://www.karaichi.net/user_data/about",
    {parking:"店舗横にあり"});
  visit(2002, "リンガーハット 大分中津店", "https://shop.ringerhut.jp/detail/r0073/", {parking:"17台"});
  for (const [id, branch, page] of [[2003,"中津",448],[2004,"北中津",263],[2005,"南中津",144]]) {
    visit(id, "ジョイフル "+branch+"店", "https://www.joyfull.co.jp/shop/"+page,
      {parking:"あり", services:["テイクアウト","Uber Eats","無料Wi-Fi","キャッシュレス決済","テーブル決済","QRオーダー"]});
  }
  visit(2015, "ほっともっと 中津中央町店", "https://store.hottomotto.com/b/hottomotto/info/64108/",
    {booking:"pickup", reservation:"ネット注文で受取予約可", services:["Uber Eats"]});
  visit(2034, "サンリブ 中津", "https://www.sunlive.co.jp/shop/サンリブ中津/",
    {parking:"265台", services:["水の自販機","保冷用氷","コインロッカー","資源回収ボックス","多目的トイレ","エレベーター"]});
  visit(2036, "マルショク 東中津店", "https://www.sunlive.co.jp/shop/マルショク東中津店/",
    {parking:"52台", services:["大分銀行","水の自販機","資源回収ボックス","バリアフリー対応","車椅子貸出","介助犬同伴可"]});
  visit(6163, "美容 ピュア ゆめタウン中津", "https://www.izumi.jp/tenpo/nakatsu/shop/service/biyopure",
    {booking:"walkin", reservation:"予約なしで来店可"});
  visit(620, "ひのでグリル", "https://www.hinodegrill.com/", {booking:"seat", reservation:"予約可"});
  if (rows.get(620).instagram === "https://www.instagram.com/hinodegrill/") rows.get(620).instagramChecked = checked;
  visit(809, "や台ずし 中津駅南口町（寿司）", "https://yossix-shop.com/detail/4086/", {booking:"seat", reservation:"公式サイトで予約可"});
  visit(27002, "ＭＫレストラン 中津店", "https://store.mkrestaurants.co.jp/b/mkrestaurants/info/70034/",
    {parking:"あり", booking:"seat", reservation:"ウェブ予約可", services:["テイクアウト","キッズチェア","おむつ替え台"]});

  // Preserve the original dates of facts previously surfaced only by the detail sheet.
  const prior = "2026-12-25";
  visit(22, "中津城（奥平家歴史資料館）", "https://nakatsuyaba.com/pages/129/", {parking:"無料300台・大型車可"}, prior);
  visit(21, "ゆめタウン中津", "https://www.izumi.jp/tenpo/nakatsu/access", {parking:"1,261台"}, prior);
  visit(6002, "道の駅やまくに", "https://nakatsuyaba.com/pages/301/", {parking:"50台（大型車7台）"}, prior);
  visit(6003, "珈琲館 ゆめタウン中津店", "https://www.izumi.jp/tenpo/nakatsu/shop/food/kohikan",
    {parking:"ゆめタウン中津の共用駐車場", menu:"珈琲、サンドイッチ、スパゲッティ、カレーなど"}, prior);
  visit(4002, "スシロー 大分中津店", "https://www.akindo-sushiro.co.jp/shop/detail.php?id=245",
    {parking:"あり・身障者用区画あり", menu:"一皿120円（税込）から", menuUrl:"https://www.akindo-sushiro.co.jp/menu/menu_detail/?s_id=285"}, prior);

  const shop = listing(808, "伊藤課長 中津店");
  const source = "https://itokacho.com/shop/nakatsu/";
  if (shop.officialUrl !== source) throw Error("Check closure source");
  shop.temporaryNotice = {source, checked, start:"2025-09-01", end:null,
    summary:"2025年9月1日から当面休業。再開日は公式案内をご確認ください。"};

  const city = "https://www.city-nakatsu.jp/doc/2026122800081/";
  function winter(id, name, summary, start, end, slot = []) {
    const f = listing(id, name);
    if (f.special) throw Error("Check overlapping dates " + id);
    const days = {};
    for (let t=Date.parse(start); t<=Date.parse(end); t+=86400000)
      days[new Date(t).toISOString().slice(0,10)] = slot;
    f.special = {source:city, checked, summary, days};
  }
  winter(22, "中津城（奥平家歴史資料館）", "1月1日は館内休館。庭園は無料開放されます。", "2027-01-01", "2027-01-01", "garden");
  winter(6002, "道の駅やまくに", "レストランは12月28日〜1月4日、物産館は12月30日〜1月3日がお休みです。",
    "2026-12-28", "2027-01-04", "shopOnly");
  const days = rows.get(6002).special.days;
  for (const date of Object.keys(days))
    if (date >= "2026-12-30" && date <= "2027-01-03") days[date] = "bothClosed";
  winter(23,"福澤諭吉旧居・福澤記念館","12月31日は休館。","2026-12-31","2026-12-31");
  winter(2072,"中津市歴史博物館","12月28日〜1月4日は休館。","2026-12-28","2027-01-04");
  winter(4076,"耶馬溪サイクリングターミナル","12月29日〜1月3日は休館。","2026-12-29","2027-01-03");
  winter(4077,"耶馬トピア","1月1日〜3日は休業。","2027-01-01","2027-01-03");
  winter(4078,"深耶馬溪温泉館 もみじの湯","12月30日〜1月1日は休館。","2026-12-30","2027-01-01");
})();
