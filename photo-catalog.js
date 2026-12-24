// 写真の対象が静的カタログのID・名称の両方と一致した場合に限る。
(() => {
  "use strict";
  const photos = Object.freeze({
  "22": {"src": "castle.webp", "title": "中津城天守", "name": "中津城（奥平家歴史資料館）", "author": "ほっきー", "date": "2022年5月22日", "source": "https://commons.wikimedia.org/wiki/File:中津城天守.jpg", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"},
  "21": {
    "src": "photos/youme.webp",
    "title": "ゆめタウン中津",
    "name": "ゆめタウン中津",
    "author": "Muyo",
    "date": "2014年6月15日",
    "source": "https://commons.wikimedia.org/wiki/File:Youmetown_Nakatsu.jpg",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
  },
  "20": {
    "src": "photos/aeon.webp",
    "title": "イオンモール三光",
    "name": "イオンモール三光",
    "author": "Y-Orishikide",
    "date": "2016年1月3日",
    "source": "https://commons.wikimedia.org/wiki/File:AEON_MALL_SANKOH.jpg",
    "license": "Public domain（撮影者が権利を放棄）",
    "licenseUrl": "https://creativecommons.org/publicdomain/mark/1.0/"
  },
  "6001": {
    "src": "photos/cinema.webp",
    "title": "セントラルシネマ三光",
    "name": "セントラルシネマ三光",
    "author": "おっふ照橋さん",
    "date": "2020年3月3日",
    "source": "https://commons.wikimedia.org/wiki/File:Central_Cinema_Sankou%EF%BC%88%E5%AE%8C%E6%88%90%EF%BC%89.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "6002": {
    "src": "photos/road.webp",
    "title": "道の駅やまくに",
    "name": "道の駅やまくに",
    "author": "Sanjo",
    "date": "2024年6月2日",
    "source": "https://commons.wikimedia.org/wiki/File:Michinoeki_Yamakuni_Oita_2024.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "4069": {
    "src": "photos/station.webp",
    "title": "JR中津駅北口",
    "name": "JR中津駅",
    "author": "そらみみ",
    "date": "2017年4月30日",
    "source": "https://commons.wikimedia.org/wiki/File:Nakatsu_Station_20170430-3.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  }
});
  window.nakatsuPhoto = f => photos[f.id]?.name === f.name ? photos[f.id] : null;
  window.nakatsuPhotoCredit = p => {
    if (!p) return "";
    const esc = window.nakatsuPlace.escape;
    return '<p class="photo-credit">'+esc(p.title)+'・'+esc(p.date)+'撮影｜<a href="'+esc(p.source)+'" target="_blank" rel="noopener noreferrer">写真：'+esc(p.author)+'</a> / <a href="'+esc(p.licenseUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(p.license)+'</a>（縮小・WebP化、表示時にトリミング）</p>';
  };
})();
