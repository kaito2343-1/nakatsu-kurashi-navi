// 中津市の各館案内を2026-12-23に確認。祝日の振替があるため自動営業判定は行わない。
(function () {
  const guides = new Map([
    ["中津市歴史博物館", ["2019103000075", "月"]],
    ["中津市木村記念美術館", ["2015051200154", "火"]],
    ["村上医家史料館", ["2011100100215", "月"]],
    ["大江医家史料館", ["2011100115882", "月"]]
  ]);
  for (const f of facilities) {
    const guide = guides.get(f.name);
    if (!guide) continue;
    f.sourceMemo = "開館時間と休館日は中津市の案内で確認（2026年12月23日）。臨時休館は公式サイトをご確認ください。";
    f.hours = "9:00〜17:00（最終入館16:30）";
    f.closed = guide[1] + "曜日（祝日の場合は翌日）、12/29〜1/3";
    f.officialUrl = "https://www.city-nakatsu.jp/doc/" + guide[0] + "/";
  }
})();
