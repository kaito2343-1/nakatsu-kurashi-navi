(() => {
  const updates = {
  "205": {
    "hours": "日〜木17:30〜23:00、金・土・祝前日17:30〜24:00",
    "hoursSource": "https://yumeten-nakatsu.com/access.html",
    "hoursChecked": "2026-12-29"
  },
  "207": {
    "hours": "月〜木・祝日18:00〜23:00（LO22:30）、金・土・祝前日18:00〜24:00（LO23:30）",
    "hoursSource": "https://www.rakusyou.jp/shop/",
    "hoursChecked": "2026-12-29"
  },
  "208": {
    "hours": "18:00〜23:00（オーダーストップ22:30、売切次第閉店）",
    "hoursSource": "https://001maruichi.com/",
    "hoursChecked": "2026-12-29"
  },
  "7145": {
    "instagram": "https://www.instagram.com/nandoiyeah_nakatsu/"
  },
  "7262": {
    "instagram": "https://www.instagram.com/unagi_naruse_nakatsu/"
  },
  "4006": {
    "hours": "11:00〜22:00（15:00〜17:00準備中、LO21:30）",
    "calendar": {
      "rule": "manual20",
      "hours": "11:00〜22:00（15:00〜17:00準備中、LO21:30）",
      "closed": "定休日確認中"
    },
    "hoursSource": "https://kankokuen-nakatsu.com/store_info/%E9%9F%93%E5%9B%BD%E8%8B%91%E4%B8%AD%E6%B4%A5%E5%BA%97/",
    "hoursChecked": "2026-12-29"
  },
  "3001": {
    "hours": "9:30〜19:30（受付終了19:30、混雑により変更あり）",
    "calendar": {
      "rule": "qb",
      "hours": "9:30〜19:30（受付終了19:30、混雑により変更あり）",
      "closed": "定休日確認中"
    },
    "hoursSource": "https://www.qbhouse.co.jp/search/212",
    "hoursChecked": "2026-12-29",
    "special": {
      "source": "https://www.qbhouse.co.jp/search/212",
      "checked": "2026-12-29",
      "summary": "12/30・1/4 9:30〜19:30、12/31 9:30〜18:00、1/1〜3休業。受付終了はそれぞれ閉店時刻。",
      "days": {
        "2026-12-30": [
          570,
          1170
        ],
        "2026-12-31": [
          570,
          1080
        ],
        "2027-01-01": [],
        "2027-01-02": [],
        "2027-01-03": [],
        "2027-01-04": [
          570,
          1170
        ]
      }
    }
  },
  "2038": {
    "special": {
      "source": "https://shop.gooday.co.jp/detail/47/",
      "checked": "2026-12-29",
      "summary": "12/31 9〜19時、1/1・2休業、1/3 9〜19時。",
      "days": {
        "2026-12-31": [
          540,
          1140
        ],
        "2027-01-01": [],
        "2027-01-02": [],
        "2027-01-03": [
          540,
          1140
        ]
      }
    }
  },
  "3068": {
    "special": {
      "source": "https://www.bookoff.co.jp/shop/shop10784.html",
      "checked": "2026-12-29",
      "summary": "12/31 10〜17時、1/1休業。1/2以降の特別時間未確認。",
      "days": {
        "2026-12-31": [
          600,
          1020
        ],
        "2027-01-01": []
      }
    }
  },
  "5022": {
    "special": {
      "source": "https://www.mochikichi.co.jp/shop/detail/65",
      "checked": "2026-12-29",
      "summary": "12/31・1/3 9:30〜17:00、1/1・2休業。",
      "days": {
        "2026-12-31": [
          570,
          1020
        ],
        "2027-01-01": [],
        "2027-01-02": [],
        "2027-01-03": [
          570,
          1020
        ]
      }
    }
  },
  "5047": {
    "special": {
      "source": "https://www.komeri.com/shop/storeSearch/storeDetail.aspx?id=1776",
      "checked": "2026-12-29",
      "summary": "12/31 9〜18時、1/1・2休業、1/3 9〜19時。個店の当週表示と全社年末発表一致。",
      "days": {
        "2026-12-31": [
          540,
          1080
        ],
        "2027-01-01": [],
        "2027-01-02": [],
        "2027-01-03": [
          540,
          1140
        ]
      }
    }
  },
  "5081": {
    "instagram": "https://www.instagram.com/raffine_nakatsu/",
    "hours": "平日10:00〜19:30（受付終了19:00）、土日祝10:00〜20:00（受付終了19:30）",
    "calendar": {
      "rule": "raffine",
      "hours": "平日10:00〜19:30（受付終了19:00）、土日祝10:00〜20:00（受付終了19:30）",
      "closed": "定休日確認中"
    },
    "hoursSource": "https://www.bodywork.co.jp/search/detail/600122/",
    "hoursChecked": "2026-12-29",
    "officialUrl": "https://www.bodywork.co.jp/search/detail/600122/",
    "facilitySource": "https://www.izumi.jp/tenpo/nakatsu/shop/service/raffine"
  }
};
  for (const row of facilities) if (updates[row.id]) Object.assign(row, updates[row.id]);
})();
