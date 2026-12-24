(() => {
  // 中津市観光課の月別案内。開催期間と施設の営業日は区別する。
  const dec = "2026110500030", jan = "2026121400015";
  const events = [
    ["2026-12-30", "2026-12-30", "漁師さんの朝市", "小祝漁港・朝7時から", "https://www.visit-oita.jp/events/detail/14591"],
    ["2027-01-01", "2027-01-03", "新春・鉄道おもちゃパーク", "コアやまくに・元日13〜18時、2日11〜18時、3日11〜17時", "https://ayumukunchi.com/coreyamakuni/%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88/"],
    ["2027-01-01", "2027-01-04", "新春初売り", "イオンモール三光", "https://sankoh.aeonmall.jp/event/b4ede749-81f0-4a6b-a92c-fc34f06cd69a"],
    ["2027-01-23", "2027-01-23", "長谷八十八箇所めぐり歴史探訪トレッキング", "三光支所駐車場・8時半受付、1月15日申込締切", "https://www.city-nakatsu.jp/doc/2026120100060/"],
    ["2027-02-05", "2027-02-07", "第16回なかつ総合美術展", "中津文化会館・9〜17時、最終日は16時まで", "https://nakatsu-bunkakaikan.net/2026/11/25/%E7%AC%AC16%E5%9B%9E%E3%81%AA%E3%81%8B%E3%81%A4%E7%B7%8F%E5%90%88%E7%BE%8E%E8%A1%93%E5%B1%95/"],
    ["2027-02-21", "2027-02-21", "国際交流ボードゲーム", "15時半・市内在住または在勤の39歳以下対象。会場・申込は詳細へ", "https://www.city-nakatsu.jp/doc/2026120800014/"],
    ["2027-02-28", "2027-02-28", "やまひこリバーラインマラソン", "コアやまくに・1月22日申込締切", "https://www.city-nakatsu.jp/doc/2026121700023/"],
    ["2026-12-12", "2027-01-03", "クリスマスイルミネーション", "八面山四季の丘公園・18〜21時", "2026111600098"],
    ["", "2026-12-25", "周防灘に潜む謎を追え！", "周防灘周辺の７市町", dec],
    ["2026-11-21", "2027-01-11", "渡邊雲僲展", "中津市歴史博物館", dec, true],
    ["2027-01-10", "2027-01-10", "新春山国", "コアやまくにタウンホール", jan],
    ["", "2027-01-31", "Loveファンタジア中津2026", "中津駅前洞門広場・北口", jan],
    ["2026-11-29", "2027-02-21", "イルミネーション in コアやまくに", "コアやまくに", dec],
    ["2026-11-29", "2027-02-21", "アイススケートリンク", "コアやまくに", dec],
    ["2027-01-23", "2027-03-14", "八面山まるごとミュージアム", "中津市歴史博物館", jan, true]
  ].sort((a,b)=>a[1].localeCompare(b[1]));
  const field = document.querySelector("#eventDay");
  const list = document.querySelector("#dates");
  const today = () => new Date(Date.now()+32400000).toISOString().slice(0,10);
  const picks = document.querySelectorAll(".day-picks button");
  let mode = "0";
  const shifted = (iso,n) => new Date(Date.parse(iso+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);
  const short = iso => iso.slice(5).replace("-","/");
  function days() {
    const now = today();
    if (mode === "weekend") {
      const dow = new Date(now+"T00:00:00Z").getUTCDay();
      return dow === 0 ? [now] : [shifted(now,6-dow),shifted(now,7-dow)];
    }
    if (mode === "all") return [];
    if (mode === "date") return [field.value];
    return [shifted(now,Number(mode))];
  }
  function matches(day,start,end,museum) {
    if(day<start||day>end)return false;
    const rule={id:2072,hours:"",closed:"",calendar:{hours:"",closed:"",rule:"museumMonday"}};
    return !museum || window.nakatsuHours?.evaluate(rule,new Date(day+"T12:00:00Z"))?.state !== "closed";
  }
  document.addEventListener('town:date',draw);
  function draw() {
    const now = today();
    const count = events.filter(([s,e,,, ,museum])=>matches(now,s,e,museum)).length;
    document.querySelector('#tEvents').textContent='今日の催し '+count+'件';
    field.min = now;
    if (mode === "date" && (!field.value || field.value < now)) mode="0";
    const selected = days();
    if (mode !== "date") field.value = selected.length === 1 ? selected[0] : "";
    const local = document.querySelector("#localDay");
    local.dateTime = selected[0] || now;
    local.textContent = selected.length ? selected.map(day => short(day)+"（"+"日月火水木金土"[new Date(day).getUTCDay()]+"）").join("・") : "本日以降";
    picks.forEach(b => b.setAttribute("aria-pressed",String(mode === (b.dataset.offset || "all"))));
    list.replaceChildren();
    const rows = [];
    for (const [start,end,title,venue,source,museum] of events) {
      if (now > end) continue;
      const matching = selected.filter(day=>matches(day,start,end,museum));
      if (selected.length && !matching.length) continue;
      const link = document.createElement("a");
      link.href = source.startsWith("https://") ? source : "https://www.city-nakatsu.jp/doc/" + source + "/";
      const time = document.createElement("time");
      time.dateTime = end;
      time.textContent = selected.length > 1 ? matching.map(short).join("・") :
        (start === end ? short(end) : (start > now ? short(start) : "") + "〜" + short(end));
      const name=document.createElement("span"), place=document.createElement("small");
      name.textContent=title;
      place.textContent=venue;
      name.append(place);
      link.append(time,name);
      rows.push(link);
    }
    if (rows.length > 3 && mode !== "all") {
      const more=document.createElement("details"), summary=document.createElement("summary");
      summary.textContent = "ほか"+(rows.length-3)+"件を見る";
      more.append(summary,...rows.splice(3));
      rows.push(more);
    }
    list.append(...rows);
    if (!rows.length) list.textContent = "この日程の掲載はありません。市の案内もご覧ください。";
  }
  field.addEventListener("change", () => { mode="date"; draw(); });
  picks.forEach(button => button.onclick=()=>{ mode=button.dataset.offset || "all"; draw(); });
  document.addEventListener("nakatsu:app-ready",draw);
  window.addEventListener("pageshow",draw);
  document.addEventListener("visibilitychange",draw);
  draw();
})();

(() => {
  const root = document.querySelector('#cityFeed');
  if (!root) return;
  // Actions commits may not trigger a GitHub Pages build. Use the public snapshot directly.
  const remote = 'https://raw.githubusercontent.com/kaito2343-1/nakatsu-kurashi-navi/main/city-news.json';
  const day = () => new Date(Date.now()+32400000).toISOString().slice(0,10);
  const valid = r => r && /^[0-9]{13}$/.test(r.id) && typeof r.title==='string' &&
    r.title.length <= 180 && Number.isFinite(Date.parse(r.date)) && r.date.slice(0,10)<=day();
  // Scan only for topics. The publisher's title always stays plain text.
  const topics = [
    [/門松|正月|新春/,'newyear','季節'],
    [/求人|就職|雇用|採用|インターン/,'work','仕事'],
    [/証明書|交付|手続|申請|届出|税金/,'paper','手続き'],
    [/学校|小学生|教育|児童|高校|学習|生徒/,'school','教育'],
    [/部活動|マラソン|スポーツ|大会|競技|スケート|駅伝/,'sport','スポーツ'],
    [/花火|祭り|まつり|イルミネーション/,'night','催し'],
    [/漁業|周防灘|海岸|港湾/,'sea','海とまち'],
    [/病院|医療|健診|健康|予防接種/,'health','健康'],
    [/観光|自然|トレッキング|紅葉|山国|耶馬/,'valley','地域'],
    [/文化|歴史|放映|博物館|展示|展覧/,'castle','文化'],
    [/カフェ|喫茶/,'coffee','グルメ'],
    [/広報|意見|計画|議会|市政/,'hall','市政']
  ];
  function render(data) {
    const used = new Set();
    const sections = document.createDocumentFragment();
    for (const [label,keys] of [['イベント・観光',['events','tourism']],['地域ニュース',['news','city']]]) {
      const section=document.createElement('section');
      const h=document.createElement('h3');
      h.textContent=label;
      section.append(h);
      const rows=keys.flatMap(k=>data[k]).filter(valid).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
      for (const row of rows) {
        if (used.has(row.id) || Date.now()-Date.parse(row.date)>45*86400000) continue;
        used.add(row.id);
        const link=document.createElement('a'), time=document.createElement('time'), title=document.createElement('span');
        link.href='https://www.city-nakatsu.jp/doc/'+row.id+'/';
        time.dateTime=row.date;
        time.textContent=row.date.slice(5,10).replace('-','/');
        title.textContent=row.title;
        const [,tile,topic]=topics.find(([re])=>re.test(row.title)) || [null,'notice','お知らせ'];
        const thumb=document.createElement('i'), meta=document.createElement('small');
        thumb.className='postcard art-'+tile;
        thumb.setAttribute('aria-hidden','true');
        meta.append(time,document.createTextNode(topic));
        link.append(thumb,meta,title);
        section.append(link);
        if (section.children.length===6) break;
      }
      if (section.children.length>1) sections.append(section);
    }
    const wire=document.getElementById("storeWire");
    wire.replaceChildren();
    const seen=new Set();
    for(const row of Object.values(data).flat().filter(valid).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))){
      if(!/開店|閉店|新規オープン|リニューアルオープン|期間限定ショップ/.test(row.title) ||
         seen.has(row.id)||Date.now()-Date.parse(row.date)>2592000000)continue;
      seen.add(row.id);
      const a=document.createElement('a');
      a.textContent='市の発表 '+row.date.slice(0,10)+'　'+row.title;
      a.href='https://www.city-nakatsu.jp/doc/'+row.id+'/';
      wire.append(a);
      if(seen.size===3)break;
    }
    if (used.size) {
      // 重複はイベント枠を優先したまま、地域ニュースを先頭に置く。
      if (sections.children.length === 2) sections.prepend(sections.lastElementChild);
      root.replaceChildren(sections);
    }
  }
  // Embedded fallback for immediate display, including offline visits.
  const initial = {"news":[{"id":"2020032700011","title":"【就職関連】中津市求人情報について","date":"2026-12-24T08:35:00+09:00"},{"id":"2026122300024","title":"山国中学校へ卒業生からの贈り物","date":"2026-12-23T15:45:00+09:00"},{"id":"2026122300017","title":"本耶馬渓支所に門松が設置されました！","date":"2026-12-23T15:21:59+09:00"},{"id":"2026122300086","title":"「歴史探偵 福沢諭吉 破天荒のすすめ」が放映されます！","date":"2026-12-23T13:20:58+09:00"},{"id":"2026122300031","title":"豊田小学校で選挙出前授業を実施しました","date":"2026-12-23T09:11:00+09:00"},{"id":"2025102300023","title":"YouTube動画「ワンポイント手話」を公開しました！","date":"2026-12-23T09:00:00+09:00"},{"id":"2026121500029","title":"【ネモフィラ】種まきが行われました！","date":"2026-12-22T10:17:00+09:00"},{"id":"2026122100037","title":"【募集】耶馬溪フットサル交流大会を開催します！","date":"2026-12-22T09:54:00+09:00"},{"id":"2026122100068","title":"【募集】B&G3世代交流耶馬溪軽スポーツ大会を開催します！","date":"2026-12-22T09:54:00+09:00"},{"id":"2026121700078","title":"「ごみ収集（路上収集）」の収集状況報告（2026年11月分追加）","date":"2026-12-21T13:29:55+09:00"}],"city":[{"id":"2026121400046","title":"中津市部活動地域展開推進計画（案）に対する意見の募集について","date":"2026-12-24T08:30:00+09:00"},{"id":"2026080600105","title":"【令和8年12月21日〜令和9年1月7日】コンビニ交付サービス停止のお知らせ(全証明書)","date":"2026-12-23T17:10:28+09:00"},{"id":"2026120300057","title":"【募集中】中津市総合計画の改訂案に対する意見の募集について","date":"2026-12-23T10:00:00+09:00"},{"id":"2026121600040","title":"【募集中】第三次中津市空家等対策計画（案）に対する意見の募集について","date":"2026-12-23T09:07:00+09:00"},{"id":"2026122200065","title":"中津市火災情報（12月22日）","date":"2026-12-22T19:10:00+09:00"},{"id":"2026122300079","title":"市報～令和9年1月号（財政事情の公表）～","date":"2026-12-22T12:00:00+09:00"},{"id":"2026121600019","title":"市報～令和9年1月号","date":"2026-12-22T12:00:00+09:00"},{"id":"2026122200027","title":"【注意！！】イノシシ出没に伴う注意喚起","date":"2026-12-22T09:29:00+09:00"},{"id":"2026122100051","title":"令和8年度 第3回空き家に関する無料相談会【要予約】","date":"2026-12-22T08:35:00+09:00"},{"id":"2026121700016","title":"【年末年始】コミュニティバス・デマンド交通の運行日程について","date":"2026-12-21T17:06:00+09:00"}],"events":[{"id":"2026122300086","title":"「歴史探偵 福沢諭吉 破天荒のすすめ」が放映されます！","date":"2026-12-23T13:20:58+09:00"},{"id":"2026122300031","title":"豊田小学校で選挙出前授業を実施しました","date":"2026-12-23T09:11:00+09:00"},{"id":"2025102300023","title":"YouTube動画「ワンポイント手話」を公開しました！","date":"2026-12-23T09:00:00+09:00"},{"id":"2026122100037","title":"【募集】耶馬溪フットサル交流大会を開催します！","date":"2026-12-22T09:54:00+09:00"},{"id":"2026122100068","title":"【募集】B&G3世代交流耶馬溪軽スポーツ大会を開催します！","date":"2026-12-22T09:54:00+09:00"},{"id":"2026120800014","title":"【国際交流イベント】中津グローバル・ゲーム＆チルイブニングを開催します！","date":"2026-12-21T12:00:00+09:00"},{"id":"2026121400015","title":"【2027年1月】イベント情報について","date":"2026-12-21T11:40:18+09:00"},{"id":"2025120300012","title":"令和9年「はたちの献血」キャンペーン","date":"2026-12-21T10:17:00+09:00"},{"id":"2026121800037","title":"東九州龍谷高校バレーボール部「春の高校バレー2027」出場！パブリックビューイング開催のお知らせ","date":"2026-12-18T12:00:00+09:00"},{"id":"2021062100017","title":"2027年1月行事予定表","date":"2026-12-15T12:00:00+09:00"}],"tourism":[{"id":"2026121400015","title":"【2027年1月】イベント情報について","date":"2026-12-21T11:40:18+09:00"},{"id":"2026121700023","title":"第39回やまひこリバーラインマラソン大会 参加者募集！","date":"2026-12-17T11:07:00+09:00"},{"id":"2026120100060","title":"長谷八十八箇所めぐり歴史探訪トレッキングが開催されます！","date":"2026-12-14T17:33:00+09:00"},{"id":"2026121100038","title":"コアやまくにスケートリンク再開について","date":"2026-12-11T13:56:00+09:00"},{"id":"2026120100015","title":"【入場無料】熊本震災復興チャリティー絵画展が開催中です！","date":"2026-12-02T11:05:00+09:00"},{"id":"2026110400118","title":"【申込は終了しました】ランタンイベント「まちなかランタン」を開催します！！","date":"2026-12-01T00:00:00+09:00"},{"id":"2026113000032","title":"12月20日 なかはくワークショップ みんなでつくろう！ 八面山 ～みんなの手でつくる、立体地形模型～","date":"2026-11-30T10:15:00+09:00"},{"id":"2026110500030","title":"【2026年12月】イベント情報について","date":"2026-11-20T17:37:22+09:00"},{"id":"2026111600098","title":"四季の丘公園で「紅葉ライトアップ＆クリスマスイルミネーション」が行われます！","date":"2026-11-18T08:39:00+09:00"},{"id":"2026110600051","title":"道の駅なかつレストランで「カフェ」しませんか？","date":"2026-11-06T15:49:00+09:00"}]};
  const key = 'nakatsu:city-feed:1';
  const usable = data => ['news','city','events','tourism'].every(k=>Array.isArray(data?.[k]) && data[k].some(valid));
  let saved;
  try { saved=JSON.parse(localStorage.getItem(key)); } catch {}
  const current=usable(saved?.data) ? saved.data : initial;
  render(current);
  const age=Date.now()-saved?.time;
  if(current!==initial && age>=0 && age<1800000) return;
  async function update(){
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),30000);
    try {
      const response=await fetch(remote,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',priority:'low'});
      if(!response.ok) return;
      const data=await response.json();
      if(!usable(data)) return;
      if(JSON.stringify(data)!==JSON.stringify(current)) render(data);
      localStorage.setItem(key,JSON.stringify({time:Date.now(),data}));
    } catch { /* Keep previous headlines. */ }
    finally { clearTimeout(timer); }
  }
  if(!('IntersectionObserver' in window)) return void update();
  const observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){
      observer.disconnect();
      update();
    }
  },{rootMargin:'180px'});
  observer.observe(root);
})();

(() => {
  const images=document.querySelectorAll('img[data-preview]');
  const show=img=>{ img.src=img.dataset.preview; };
  if(!('IntersectionObserver' in window)) return images.forEach(show);
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting){
      observer.unobserve(entry.target);
      show(entry.target);
    }
  },{rootMargin:'100px'});
  images.forEach(img=>observer.observe(img));
})();

(() => {
  const grid = document.querySelector('#homeFeaturedGrid');
  function fill() {
    if (typeof facilities === 'undefined' || !window.nakatsuCategoryCounts) return;
    const rail = document.querySelector('#homeCategoryRail');
    rail.replaceChildren(...window.nakatsuCategoryCounts(facilities).map(c => {
      const a=document.createElement('a'), count=document.createElement('small');
      a.href=c.key==='all'?'shops.html':'shops.html?category='+encodeURIComponent(c.key);
      a.textContent=c.label;
      count.textContent=c.count+'件';
      a.append(count);
      return a;
    }));
    grid.replaceChildren(...[22,16,605,2084].map(id=>{
      const f=facilities.find(f=>f.id===id);
      if (!f) return '';
      const a=document.createElement('a'), button=document.createElement('button'), cell=document.createElement('div');
      a.textContent=f.name;
      a.href='shops.html?place='+id;
      a.dataset.place=id;
      a.className='nk-place-link';
      button.dataset.favoriteId=id;
      button.setAttribute('aria-label', f.name+'をお気に入りに追加・解除');
      function paint(){
        const on=state.favorites.includes(id);
        button.setAttribute('aria-pressed', String(on));
        button.textContent=on?'★':'☆';
      }
      button.onclick=()=>{ toggleFavorite(id); paint(); };
      paint();
      cell.append(a,button);
      return cell;
    }));
  }
  for (const event of ['nakatsu:app-ready','nakatsu:facilities-updated']) document.addEventListener(event,fill);
  window.addEventListener('storage',()=>{ if(typeof loadFavorites==='function') loadFavorites(); fill(); });
  window.addEventListener('pageshow',e=>{if(e.persisted) fill();});
})();
