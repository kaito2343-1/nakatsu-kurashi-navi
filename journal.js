(() => {
  // 中津市観光課の月別案内。開催期間と施設の営業日は区別する。
  const dec = "2026110500030", jan = "2026121400015";
  const manual = [
    ["2027-02-11","2027-02-17","中津市障がい者アート作品展","小幡記念図書館 研修室・10〜17時、2/16休館","2026122500028","library"],
    ["2027-01-17","2027-01-17","漁師さんの朝市","小祝漁港荷さばき所・朝7時販売開始予定。当日の販売状況は漁協にご確認ください","2020090300055",false,[],"2026-12-28"],
    ["2027-01-01", "2027-01-03", "新春・鉄道おもちゃパーク", "コアやまくに プレイルーム・見学無料、走行体験は有料。元日13〜18時、2日11〜18時、3日11〜17時", "https://ayumukunchi.com/coreyamakuni/%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88/"],
    ["2027-01-01", "2027-01-04", "新春初売り", "イオンモール三光", "https://sankoh.aeonmall.jp/event/b4ede749-81f0-4a6b-a92c-fc34f06cd69a"],
    ["2027-01-23", "2027-01-23", "長谷八十八箇所めぐり歴史探訪トレッキング", "三光支所駐車場・8時半受付、1月15日申込締切", "https://www.city-nakatsu.jp/doc/2026120100060/"],
    ["2027-02-05", "2027-02-07", "第16回なかつ総合美術展", "中津文化会館・9〜17時、最終日は16時まで", "https://nakatsu-bunkakaikan.net/2026/11/25/%E7%AC%AC16%E5%9B%9E%E3%81%AA%E3%81%8B%E3%81%A4%E7%B7%8F%E5%90%88%E7%BE%8E%E8%A1%93%E5%B1%95/"],
    ["2027-02-21", "2027-02-21", "国際交流ボードゲーム", "15時半・市内在住または在勤の39歳以下対象。会場・申込は詳細へ", "https://www.city-nakatsu.jp/doc/2026120800014/"],
    ["2027-02-28", "2027-02-28", "やまひこリバーラインマラソン", "コアやまくに・1月22日申込締切", "https://www.city-nakatsu.jp/doc/2026121700023/"],
    ["2026-12-12", "2027-01-03", "クリスマスイルミネーション", "八面山四季の丘公園・18〜21時", "2026111600098"],
    ["", "2026-12-25", "周防灘に潜む謎を追え！", "周防灘周辺の７市町", dec],
    ["2026-11-21", "2027-01-11", "渡邊雲僲展", "中津市歴史博物館", dec, true],
    ["2027-01-10", "2027-01-10", "新春山国", "コアやまくにタウンホール", "https://ayumukunchi.com/coreyamakuni/%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88/"],
    ["", "2027-01-31", "Loveファンタジア中津2026", "中津駅前洞門広場・北口", jan],
    ["2026-11-29", "2027-02-21", "イルミネーション in コアやまくに", "コアやまくに", dec],
    ["2026-11-29", "2027-02-21", "アイススケートリンク", "コアやまくに", dec],
    ["2027-01-23", "2027-03-14", "八面山まるごとミュージアム", "中津市歴史博物館", jan, true]
  ].sort((a,b)=>a[1].localeCompare(b[1]));
  let events=manual;
  const filters=[...document.querySelectorAll('#eventFilters [aria-pressed]')];
  const clear=document.getElementById('clearEvent');
  const types=new Map([
    ['park','なかつプレーパーク 外あそびの日'],['play','なかつプレーパーク おっちょるデー'],
    ['futsal','耶馬溪フットサル交流大会'],['sports','3世代交流耶馬溪軽スポーツ大会']
  ]);
  function updateEvents(rows, notices){
    if(!Array.isArray(rows))return;
    const extra=new Map();
    for(const r of rows){
      if(!types.has(r?.kind)||!/^\d{13}$/.test(r.doc)||![r.start,r.date].every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))))continue;
      const park=['park','play'].includes(r.kind);
      const venue=park?'中津市教育福祉センター横・10〜12時。雨天時は要確認':'やばすぽ・チーム申込制。締切・空き状況は市の案内へ';
      extra.set(r.kind+r.start,[r.start,r.start,types.get(r.kind),venue,r.doc,false,['子ども向け',...(park&&r.free===true?['無料']:[])],r.date]);
    }
    // A single city article can cover several dates. A dated cancellation of
    // one occurrence must not suppress the next occurrence of the same event.
    const warnings = (Array.isArray(notices) ? notices : [])
      .filter(n => /中止|延期|取りやめ/.test(n?.title) && /^\d{13}$/.test(n.id));
    events=manual.concat([...extra.values()]).filter(([start,end,,,source]) => {
      const doc = String(source).replace(/^https:\/\/www\.city-nakatsu\.jp\/doc\/(\d+)\/$/,"$1");
      return !warnings.some(n => {
        if (String(n.id)!==doc) return false;
        const dates = [...n.title.normalize("NFKC").matchAll(/(\d{1,2})月(\d{1,2})日/g)];
        return !dates.length || start !== end || dates.some(([,m,d]) =>
          Number(m)===Number(start.slice(5,7)) && Number(d)===Number(start.slice(8)));
      });
    }).sort((a,b)=>a[1].localeCompare(b[1]));
    draw();
  }
  document.addEventListener('town:calendar',e=>updateEvents(e.detail?.rows,e.detail?.notices));
  const guides = document.getElementById("eventGuides");
  const guideLinks = [...(guides?.querySelectorAll("a[data-source]") || [])];
  const sourceUrl = source => source.startsWith("https://") ? source : "https://www.city-nakatsu.jp/doc/" + source + "/";
  const field = document.querySelector("#eventDay");
  const list = document.querySelector("#dates");
  const today = () => new Date(Date.now()+32400000).toISOString().slice(0,10);
  const picks = document.querySelectorAll(".day-picks button");
  const word=document.getElementById('eventWord');
  const normalize=value=>value.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
  word.addEventListener('input',()=>draw());
  const preset = new URLSearchParams(location.search).get("when");
  let mode = ({tomorrow:"1",weekend:"weekend",today:"0"})[preset] || "0";
  if (!["0","1","weekend"].includes(mode)) mode = "0";
  if (location.hash === "#events" && ["0","1","weekend","next","all"].includes(history.state?.eventDayMode))
    mode = history.state.eventDayMode;
  function selectMode(value) {
    mode=value;
    try { history.replaceState({...history.state,eventDayMode:value},""); } catch {}
    draw();
  }
  const shifted = (iso,n) => new Date(Date.parse(iso+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);
  const short = iso => iso.slice(5).replace("-","/");
  function days(period=mode) {
    const now = today();
    if (period === "weekend" || period === "next") {
      const dow = new Date(now+"T00:00:00Z").getUTCDay();
      if(period==="next"){const sat=dow===0?6:13-dow;return [shifted(now,sat),shifted(now,sat+1)];}
      return dow === 0 ? [now] : [shifted(now,6-dow),shifted(now,7-dow)];
    }
    if (period === "all") return [];
    if (period === "date") return [field.value];
    return [shifted(now,Number(period))];
  }
  function matches(day,start,end,museum) {
    if(museum==="library")return day>=start && day<=end && day!=="2027-02-16";
    if(day<start||day>end)return false;
    const rule={id:2072,hours:"",closed:"",calendar:{hours:"",closed:"",rule:"museumMonday"}};
    return !museum || window.nakatsuHours?.evaluate(rule,new Date(day+"T12:00:00Z"))?.state !== "closed";
  }
  document.addEventListener('town:date',draw);
  function eventLink(id,title){
    const el=document.getElementById(id);
    const n=document.createElement('strong');
    n.textContent='→';
    el.replaceChildren(title+' ',n);
  }
  function draw() {
    const now = today();
    for (const a of guideLinks) {
      const {day, until, source} = a.dataset;
      a.parentElement.hidden = until < now || !events.some(event =>
        event[0] === day && event[1] === until && sourceUrl(event[4]) === source);
    }
    if (guides) guides.hidden = guideLinks.every(a => a.parentElement.hidden);
    const notice = document.getElementById("marketNotice");
    if (notice) {
      notice.hidden = now > "2026-12-30";
      notice.style.display = notice.hidden ? "none" : "block";
    }
    eventLink("tEvents","今日の催し");
    eventLink("tomorrowLink","明日の催し");
    eventLink("weekLink","今週末の催し");
    field.min = now;
    if (mode === "date" && (!field.value || field.value < now)) mode="0";
    const selected = days();
    if (mode !== "date") field.value = selected.length === 1 ? selected[0] : "";
    const local = document.querySelector("#localDay");
    local.dateTime = selected[0] || now;
    local.textContent = selected.length ? selected.map(day => short(day)+"（"+"日月火水木金土"[new Date(day).getUTCDay()]+"）").join("・") : "本日以降";
    picks.forEach(b => b.setAttribute("aria-pressed",String(mode === (b.dataset.offset || "all"))));
    const expanded=list.querySelector('details')?.open && mode===list.dataset.mode;
    const focused=list.contains(document.activeElement) && document.activeElement.getAttribute('aria-label');
    list.dataset.mode=mode;
    list.replaceChildren();
    const rows = [];
    const active=filters.filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.textContent);
    const terms=normalize(word.value).trim().split(/\s+/).filter(Boolean);
    clear.hidden=!active.length && !terms.length;
    for (const [start,end,title,venue,source,museum,autoTags,checked] of events) {
      const haystack=normalize(title+' '+venue);
      if(!terms.every(term=>haystack.includes(term)))continue;
      const tags=autoTags ? [...autoTags] : [];
      if(!autoTags && (museum||venue.includes('タウンホール')||venue.includes('中津文化会館')||title==='国際交流ボードゲーム'))tags.push('屋内');
      if(title==='新春・鉄道おもちゃパーク')tags.push('子ども向け','屋内');
      if(!active.every(t=>tags.includes(t)))continue;
      if (now > end) continue;
      const matching = selected.filter(day=>matches(day,start,end,museum));
      if (selected.length && !matching.length) continue;
      const link = document.createElement("a");
      const official = sourceUrl(source);
      const detail = guideLinks.find(a => a.dataset.day === start && a.dataset.until === end && a.dataset.source === official);
      link.href = detail?.href || official;
      const time = document.createElement("time");
      const period=selected.length>1?matching:start===end||start<=now?[end]:[start,end];
      time.dateTime=period[0];
      time.textContent=short(period[0]);
      if(period.length>1 || (start!==end&&start<=now&&selected.length<=1)){
        time.dataset.range='';
        const suffix=document.createElement('span');
        suffix.textContent=period.length>1?'〜'+short(period[1]):'まで';
        time.append(suffix);
      }
      const name=document.createElement("span"), place=document.createElement("small");
      name.textContent=title;
      place.textContent=venue;
      if(title==="アイススケートリンク" && now>="2026-12-27" && now<="2027-01-03"){
        place.textContent+=" ｜ 12/31・1/1は13〜18時、1/2・3は11〜19時";
      }
      name.append(place);
      if(tags.length){
        const note=document.createElement('small');
        note.className='eventTags';
        note.textContent=tags.join(' ・ ')+(checked?'　市の案内取得 '+checked.replaceAll('-','/'):'');
        if(checked && now>shifted(checked,2))note.textContent+='（更新要確認）';
        name.append(note);
      }
      link.append(time,name);
      const row=document.createElement('div');
      row.className='event-row';
      row.append(link);
      if(window.nakatsuPlanButton && (museum!==true||window.nakatsuHours)){
        // 選択日のみ。全日程でも、休館日や過去の日付を予定に入れない。
        if(!selected.length){
          for(let d=start>now?start:now;d<=end;d=shifted(d,1)){
            if(matches(d,start,end,museum))matching.push(d);
          }
        }
        if(matching.length)row.append(nakatsuPlanButton(title,venue,official,matching));
      }
      rows.push(row);
    }
    document.getElementById('eventCount').textContent=(active.length?active.join('・')+'　':'')+(rows.length?'':'該当なし');
    if (rows.length > 3 && mode !== "all") {
      const more=document.createElement("details"), summary=document.createElement("summary");
      summary.textContent = "ほかの催しを見る";
      more.open=!!expanded;
      more.append(summary,...rows.splice(3));
      rows.push(more);
    }
    list.append(...rows);
    if(focused)[...list.querySelectorAll('.plan-star')].find(b=>b.getAttribute('aria-label')===focused)?.focus({preventScroll:true});
    if (!rows.length) {
      list.textContent='該当する掲載はありません。';
      if(mode!=='all'){
        const retry=document.createElement('button');
        retry.textContent='条件を保って全日程で探す';
        retry.onclick=()=>{mode='all';draw();document.getElementById('allDates').focus();};
        list.append(retry);
      }
    }
  }
  filters.forEach(b=>b.onclick=()=>{b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));draw();});
  clear.onclick=()=>{word.value="";filters.forEach(b=>b.setAttribute('aria-pressed','false'));filters[0].focus();draw();};
  for(const id of ['weekLink','tEvents','tomorrowLink'])document.getElementById(id).addEventListener('click',()=>{word.value='';filters.forEach(b=>b.setAttribute('aria-pressed','false'));},true);
  let last=today();
  setInterval(()=>{if(last!==today()){last=today();draw();}},30000);
  field.addEventListener("change", () => { mode=field.value?"date":"all"; draw(); });
  picks.forEach(button => button.onclick=()=>selectMode(button.dataset.offset || "all"));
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
    r.title.length <= 180 && typeof r.date==='string' && Number.isFinite(Date.parse(r.date)) && r.date.slice(0,10)<=day();
  // Scan only for topics. The publisher's title always stays plain text.
  const topics = [
    [/交通安全|道路|通行止|バス運行|駐車場/,'car','交通'],
    [/子育て|保育|幼稚園|放課後/,'school','子育て'],
    [/防災|避難|災害|火災/,'notice','防災'],
    [/ごみ|ゴミ|資源回収|リサイクル/,'branch','暮らし'],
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
  const events=['イベント・観光',['events','tourism']];
  const groups=[events,['求人',['work']],['子育て・教育',['family','kids']],
    ['健康',['health']],['スポーツ・人権',['sport']],['市報',['paper']],['市政・話題',['news','city']]];
  const overview=[events,['地域ニュース',groups.slice(1).flatMap(g=>g[1])]];
  const bar=document.getElementById('newsTopics'), more=document.getElementById('moreNews');
  let selected=0, limit=2;
  const finder=document.getElementById('newsSearch');
  const word=finder.querySelector('input'), clear=finder.querySelector('button');
  const normalize=s=>s.normalize('NFKC').toLowerCase().trim();
  function filterNews(){
    limit=selected || word.value.trim()?5:2;
    clear.hidden=!word.value;
    render(current);
  }
  finder.hidden=false;
  word.addEventListener('input',e=>{if(!e.isComposing)filterNews()});
  word.addEventListener('compositionend',filterNews);
  clear.onclick=()=>{word.value='';filterNews();word.focus()};
  ['新着',...groups.map(g=>g[0])].forEach((label,index)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.setAttribute('aria-controls','cityFeed');
    button.addEventListener('click',()=>{
      selected=index;
      limit=index?5:2;
      render(current);
    });
    bar.append(button);
  });
  more.addEventListener('click',()=>{
    const before=new Set([...root.querySelectorAll('a')].map(a=>a.href));
    limit+=5;
    render(current);
    [...root.querySelectorAll('a')].find(a=>!before.has(a.href))?.focus();
  });
  function render(data) {

    [...bar.children].forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===selected)));
    more.hidden=true;
    const used = new Set();
    const terms=normalize(word.value).split(/\s+/).filter(Boolean);
    const sections = document.createDocumentFragment();
    for (const [label,keys] of selected ? [groups[selected-1]] : overview) {
      const section=document.createElement('section');
      const h=document.createElement('h3');
      h.textContent=label;
      section.append(h);
      const rows=keys.flatMap(k=>Array.isArray(data[k])?data[k]:[]).filter(valid).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
      for (const row of rows) {
        if (terms.length && !terms.every(term=>normalize(row.title).includes(term))) continue;
        if (used.has(row.id) || Date.now()-Date.parse(row.date)>(selected?180:45)*86400000) continue;
        used.add(row.id);
        if (section.children.length>limit) {more.hidden=false; continue;}
        const link=document.createElement('a'), time=document.createElement('time'), title=document.createElement('span');
        link.href='https://www.city-nakatsu.jp/doc/'+row.id+'/';
        time.dateTime=row.date;
        time.textContent=row.date.slice(5,10).replace('-','/');
        title.textContent=row.title;
        const [,tile,topic]=topics.find(([re])=>re.test(row.title)) || [null,'notice','お知らせ'];
        const thumb=document.createElement('i'), meta=document.createElement('small');
        thumb.className='postcard '+(tile==='car'?'local ':'')+'art-'+tile;
        thumb.setAttribute('aria-hidden','true');
        meta.append(time,document.createTextNode(topic));
        link.append(thumb,meta,title);
        section.append(link);

      }
      if (section.children.length>1) sections.append(section);
    }
    if (!selected && !terms.length) {
      const headline=document.getElementById('topHeadline');
      const first=[...sections.children].find(node=>node.querySelector('h3').textContent==='地域ニュース')?.querySelector('a');
      const title=first?.querySelector('span')?.textContent;
      headline.textContent=title ? first.querySelector('time').textContent+'　'+title : '中津市からのお知らせを見る';
      headline.parentElement.href='#cityUpdates';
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
    const opening=document.querySelector('#changes .t-stores time')?.parentElement;
    const notice=document.getElementById('shopHeadline');
    if (wire.firstElementChild) notice.textContent=wire.firstElementChild.textContent;
    else if (opening) notice.textContent=opening.querySelector('time').dateTime.slice(5).replace('-', '/')+'　'+opening.querySelector('strong').textContent+'　'+opening.querySelector('b').textContent;
    if (used.size) {
      // 重複はイベント枠を優先したまま、地域ニュースを先頭に置く。
      if (sections.children.length === 2) sections.prepend(sections.lastElementChild);
      root.replaceChildren(sections);
    } else {
      root.textContent=terms.length?'該当する見出しはありません。別の言葉や分類をお試しください。':'直近'+(selected?180:45)+'日間の掲載はありません。最新情報は市公式サイトでご確認ください。';
    }
  }
  // Embedded fallback for immediate display, including offline visits.
  const initial = {"news":[{"id":"2026122500035","title":"交通安全啓発活動に対する感謝状が授与されました（道の駅なかつ）","date":"2026-12-25T14:31:39+09:00"},{"id":"2026121000079","title":"三光コスモス祭り2026フォトコンテストの受賞作品が決定しました！","date":"2026-12-25T12:04:00+09:00"},{"id":"2026121700061","title":"令和8年度指導救命士の辞令交付式を行いました！","date":"2026-12-25T11:07:00+09:00"},{"id":"2026122500011","title":"本庁舎西口玄関に門松を設置（中津市シルバー人材センター）","date":"2026-12-25T10:17:00+09:00"},{"id":"2026122100075","title":"中津市生涯学習大学 第7回「中津学」","date":"2026-12-25T09:00:00+09:00"},{"id":"2026122400045","title":"中津市清掃センター放流水の水質検査結果（令和8年12月検査分）","date":"2026-12-24T11:33:00+09:00"},{"id":"2020032700011","title":"【就職関連】中津市求人情報について","date":"2026-12-24T08:35:00+09:00"},{"id":"2026122300024","title":"山国中学校へ卒業生からの贈り物","date":"2026-12-23T15:45:00+09:00"},{"id":"2026122300017","title":"本耶馬渓支所に門松が設置されました！","date":"2026-12-23T15:21:00+09:00"},{"id":"2026122300086","title":"「歴史探偵 福沢諭吉 破天荒のすすめ」が放映されます！","date":"2026-12-23T13:20:00+09:00"}],"city":[{"id":"2026071500070","title":"あなたの一票で決まる！ご当地マンホール制作のため、市民投票を行います！","date":"2026-12-25T16:39:00+09:00"},{"id":"2026122500042","title":"マイナポータルからのオンライン申請を現在ご利用いただけません（緊急メンテナンス）","date":"2026-12-25T16:02:00+09:00"},{"id":"2026121600033","title":"なかつプレーパーク情報！（1月）","date":"2026-12-25T12:00:00+09:00"},{"id":"2026122500028","title":"第8回中津市障がい者アート作品展の作品を募集します","date":"2026-12-25T11:19:00+09:00"},{"id":"2026122200065","title":"中津市火災情報（12月25日）","date":"2026-12-25T02:10:00+09:00"},{"id":"2026122400076","title":"中津文化会館一部休館のお知らせ","date":"2026-12-24T17:20:00+09:00"},{"id":"2026121400046","title":"中津市部活動地域展開推進計画（案）に対する意見の募集について","date":"2026-12-24T08:30:00+09:00"},{"id":"2026080600105","title":"【令和8年12月21日〜令和9年1月7日】コンビニ交付サービス停止のお知らせ（全証明書）","date":"2026-12-23T17:10:00+09:00"},{"id":"2026120300057","title":"【募集中】中津市総合計画の改訂案に対する意見の募集について","date":"2026-12-23T10:00:00+09:00"},{"id":"2026121600040","title":"【募集中】第三次中津市空家等対策計画（案）に対する意見の募集について","date":"2026-12-23T09:07:00+09:00"}],"events":[{"id":"2026121600033","title":"なかつプレーパーク情報！（1月）","date":"2026-12-25T12:00:00+09:00"},{"id":"2026122500028","title":"第8回中津市障がい者アート作品展の作品を募集します","date":"2026-12-25T11:19:00+09:00"},{"id":"2026122100075","title":"中津市生涯学習大学 第7回「中津学」","date":"2026-12-25T09:00:00+09:00"},{"id":"2026122300086","title":"「歴史探偵 福沢諭吉 破天荒のすすめ」が放映されます！","date":"2026-12-23T13:20:00+09:00"},{"id":"2026122300031","title":"豊田小学校で選挙出前授業を実施しました","date":"2026-12-23T09:11:00+09:00"},{"id":"2025102300023","title":"YouTube動画「ワンポイント手話」を公開しました！","date":"2026-12-23T09:00:00+09:00"},{"id":"2026122100037","title":"【募集】耶馬溪フットサル交流大会を開催します！","date":"2026-12-22T09:54:00+09:00"},{"id":"2026122100068","title":"【募集】B&G3世代交流耶馬溪軽スポーツ大会を開催します！","date":"2026-12-22T09:54:00+09:00"},{"id":"2026120800014","title":"【国際交流イベント】中津グローバル・ゲーム＆チルイブニングを開催します！","date":"2026-12-21T12:00:00+09:00"},{"id":"2026121400015","title":"【2027年1月】イベント情報について","date":"2026-12-21T11:40:18+09:00"}],"tourism":[{"id":"2026121400015","title":"【2027年1月】イベント情報について","date":"2026-12-21T11:40:18+09:00"},{"id":"2026121700023","title":"第39回やまひこリバーラインマラソン大会 参加者募集！","date":"2026-12-17T11:07:00+09:00"},{"id":"2026120100060","title":"長谷八十八箇所めぐり歴史探訪トレッキングが開催されます！","date":"2026-12-14T17:33:00+09:00"},{"id":"2026121100038","title":"コアやまくにスケートリンク再開について","date":"2026-12-11T13:56:00+09:00"},{"id":"2026120100015","title":"【入場無料】熊本震災復興チャリティー絵画展が開催中です！","date":"2026-12-02T11:05:00+09:00"},{"id":"2026110400118","title":"【申込は終了しました】ランタンイベント「まちなかランタン」を開催します！！","date":"2026-12-01T00:00:00+09:00"},{"id":"2026113000032","title":"12月20日 なかはくワークショップ みんなでつくろう！ 八面山 ～みんなの手でつくる、立体地形模型～","date":"2026-11-30T10:15:00+09:00"},{"id":"2026110500030","title":"【2026年12月】イベント情報について","date":"2026-11-20T17:37:22+09:00"},{"id":"2026111600098","title":"四季の丘公園で「紅葉ライトアップ＆クリスマスイルミネーション」が行われます！","date":"2026-11-18T08:39:00+09:00"},{"id":"2026110600051","title":"道の駅なかつレストランで「カフェ」しませんか？","date":"2026-11-06T15:49:00+09:00"}],"mall":[{"id":"c87e6df0-6836-46e7-8de1-1fc0e5efd81d","title":"12/3(木) アエナ NEW OPEN","date":"2026-12-03T00:00:00+09:00"}],"work":[{"id":"2020032700011","title":"【就職関連】中津市求人情報について","date":"2026-12-24T08:35:00+09:00"},{"id":"2026070800058","title":"【最終合格発表】令和8年度中津市職員採用試験について（秋試験）","date":"2026-12-04T13:00:00+09:00"},{"id":"2026060400039","title":"【合格発表】令和8年度中津市職員採用試験について（春試験）","date":"2026-07-31T08:35:35+09:00"},{"id":"2026070700099","title":"【最終試験結果】令和8年度中津市職員採用試験（中津市民病院勤務職種・令和9年1月1日採用または令和9年4月1日採用）について","date":"2026-07-13T09:49:00+09:00"},{"id":"2026062200125","title":"【最終試験結果】令和8年度中津市職員採用試験（中津市民病院勤務職種）について","date":"2026-06-23T13:00:00+09:00"},{"id":"2024072200067","title":"令和8年度中津市職員採用試験について（春試験）","date":"2026-05-01T17:00:00+09:00"},{"id":"2022041400104","title":"令和8年度中津市職員採用試験（中津市民病院勤務職種）について","date":"2026-03-18T10:00:00+09:00"}],"family":[{"id":"2026091600057","title":"【令和8年11月〜】保活ワンポータルを開始します！","date":"2026-11-02T08:30:00+09:00"},{"id":"2020101600037","title":"認可保育施設の令和9年度4月入所申込受付を開始します！","date":"2026-11-02T08:30:00+09:00"},{"id":"2026070200032","title":"令和9年度 中津市立幼稚園（公立幼稚園）入園案内","date":"2026-09-28T12:00:00+09:00"},{"id":"2024021300121","title":"2026年度(令和8年度)乳幼児健康診査スケジュール","date":"2026-04-02T00:00:00+09:00"},{"id":"2026060400053","title":"父母の離婚後の子の養育に関するルールが改正されました","date":"2026-04-01T12:00:00+09:00"},{"id":"2024021300107","title":"令和8年度（2026年度）妊婦・赤ちゃん健康相談","date":"2026-03-27T00:00:00+09:00"}],"health":[{"id":"2025120300012","title":"令和9年「はたちの献血」キャンペーン","date":"2026-12-21T10:17:00+09:00"},{"id":"2026022500043","title":"減塩調味料活用レシピ 12月","date":"2026-12-19T09:00:00+09:00"},{"id":"2026121500036","title":"中津南高校耶馬溪校で「高校生向け食育出前講座」を開催しました！","date":"2026-12-16T15:59:00+09:00"},{"id":"2026112600011","title":"第45回中津市健康づくり推進大会を開催しました","date":"2026-11-26T13:01:00+09:00"},{"id":"2026020600189","title":"減塩調味料活用レシピ 11月","date":"2026-11-19T09:00:00+09:00"},{"id":"2026061500073","title":"学校給食レシピを紹介します","date":"2026-11-19T09:00:00+09:00"},{"id":"2026111100086","title":"中津市健幸セミナーを開催しました","date":"2026-11-12T09:08:00+09:00"},{"id":"2026110600075","title":"中津東高校で「高校生向け食育出前講座」を開催しました！〜中津特産の鱧（はも）を使った調理実習と食育講話〜","date":"2026-11-10T15:01:00+09:00"},{"id":"2026101900108","title":"【食育出前講座】中津北高等学校でハモを使った調理実習と食育講座を開催しました！","date":"2026-10-29T13:47:00+09:00"},{"id":"2026020600172","title":"減塩調味料活用レシピ 10月","date":"2026-10-19T09:00:00+09:00"}],"sport":[{"id":"2026122100075","title":"中津市生涯学習大学 第7回「中津学」","date":"2026-12-25T09:00:00+09:00"},{"id":"2026122400076","title":"中津文化会館一部休館のお知らせ","date":"2026-12-24T17:20:00+09:00"},{"id":"2026122300086","title":"「歴史探偵 福沢諭吉 破天荒のすすめ」が放映されます！","date":"2026-12-23T13:20:00+09:00"},{"id":"2026122100037","title":"【募集】耶馬溪フットサル交流大会を開催します！","date":"2026-12-22T09:54:00+09:00"},{"id":"2026122100068","title":"【募集】B&G3世代交流耶馬溪軽スポーツ大会を開催します！","date":"2026-12-22T09:54:00+09:00"},{"id":"2026110600013","title":"「ファミリー向け」料理教室の参加者大募集！","date":"2026-12-21T09:53:00+09:00"},{"id":"2026010600021","title":"新春・デンマークに学ぶワークショップ〜学びの里なかつ〜","date":"2026-12-14T17:00:00+09:00"},{"id":"2026121000086","title":"耶馬溪支部長杯冬季ゲートボール大会が開催されました。","date":"2026-12-11T13:35:00+09:00"},{"id":"2023120100076","title":"〜学びの里なかつ推進プロジェクト〜「なかつ学びんぴっく（子ども中津検定、ジュニア諭吉検定）」成績上位者表彰式を行いました","date":"2026-12-09T15:37:00+09:00"},{"id":"2026120900028","title":"【結果報告】福澤諭吉記念第65回全国高等学校弁論大会","date":"2026-12-09T14:47:00+09:00"}],"kids":[{"id":"2026092400045","title":"和田薫幸会修学生の募集","date":"2026-09-25T09:24:34+09:00"},{"id":"2023081000026","title":"令和8年度中津市放課後児童クラブ保護者負担金助成金の受付について","date":"2026-07-16T00:00:00+09:00"},{"id":"2026040100058","title":"ママパパクラス","date":"2026-04-03T16:24:00+09:00"},{"id":"2026060400053","title":"父母の離婚後の子の養育に関するルールが改正されました","date":"2026-04-01T12:00:00+09:00"},{"id":"2025120400064","title":"妊婦さんへのRSウイルスワクチン接種について","date":"2026-03-19T12:33:00+09:00"},{"id":"2024021300114","title":"中津市産後ケア事業","date":"2025-12-26T00:00:00+09:00"}],"paper":[{"id":"2026122300079","title":"市報～令和9年1月号（財政事情の公表）～","date":"2026-12-22T12:00:00+09:00"},{"id":"2026121600019","title":"市報～令和9年1月号","date":"2026-12-22T12:00:00+09:00"},{"id":"2026111100017","title":"市報～令和8年12月号","date":"2026-11-18T12:00:00+09:00"},{"id":"2026111800078","title":"配布物－令和8年11月分","date":"2026-11-18T11:50:00+09:00"},{"id":"2026101500032","title":"市報～令和8年11月号","date":"2026-10-21T12:00:00+09:00"},{"id":"2026111800054","title":"配布物－令和8年10月分","date":"2026-10-21T11:50:00+09:00"},{"id":"2026091600064","title":"配布物－令和8年9月分","date":"2026-09-16T16:05:00+09:00"},{"id":"2026091000024","title":"市報～令和8年10月号","date":"2026-09-16T12:00:00+09:00"},{"id":"2026081800023","title":"配布物－令和8年8月分","date":"2026-08-19T13:09:59+09:00"},{"id":"2026080600044","title":"市報～令和8年9月号","date":"2026-08-19T12:00:00+09:00"}],"calendar":[{"doc":"2026121600033","start":"2027-01-16","kind":"park","free":true,"date":"2026-12-26"},{"doc":"2026121600033","start":"2027-01-17","kind":"play","free":true,"date":"2026-12-26"},{"doc":"2026122100037","start":"2027-02-06","kind":"futsal","free":false,"date":"2026-12-26"},{"doc":"2026122100068","start":"2027-02-13","kind":"sports","free":false,"date":"2026-12-26"}]};
  const key = 'nakatsu:city-feed:3';
  const usable = data => ['news','city','events','tourism'].every(k=>Array.isArray(data?.[k]) && data[k].some(valid));
  let saved;
  try { saved=JSON.parse(localStorage.getItem(key)); } catch {}
  let current=usable(saved?.data) ? saved.data : initial;
  const sendCalendar=()=>document.dispatchEvent(new CustomEvent('town:calendar',{
    detail:{rows:current.calendar || [],notices:current.events}
  }));
  sendCalendar();
  render(current);
  const age=Date.now()-saved?.time;
  if(current!==initial && age>=0 && age<1800000) return;
  async function update(){
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),30000);
    try {
      // Scheduled commits can reach the raw file before Pages has rebuilt.
      const rawCtrl=new AbortController();
      const cutoff=setTimeout(()=>rawCtrl.abort(),5000);
      let response=await fetch(remote,{signal:rawCtrl.signal,credentials:'omit',referrerPolicy:'no-referrer',priority:'low'}).catch(()=>null);
      clearTimeout(cutoff);
      if(!response?.ok) response=await fetch('city-news.json',{cache:'no-cache',signal:ctrl.signal});
      if(!response.ok) return;
      const data=await response.json();
      if(!usable(data)) return;
      if(JSON.stringify(data)!==JSON.stringify(current)) { current=data; sendCalendar(); render(current); }
      localStorage.setItem(key,JSON.stringify({time:Date.now(),data}));
    } catch { /* Keep previous headlines. */ }
    finally { clearTimeout(timer); }
  }
  if(!('IntersectionObserver' in window)) return void update();
  root.classList.add("await-art");
  const artObserver=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){
      root.classList.remove("await-art");
      artObserver.disconnect();
    }
  },{rootMargin:"650px 0px"});
  artObserver.observe(root);
  const observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){
      observer.disconnect();
      update();
    }
  },{rootMargin:'0px'});
  observer.observe(root);
  observer.observe(document.getElementById('dates'));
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
      count.textContent='›';a.dataset.size=c.count;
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

(() => {
  const guides=document.getElementById('localGuides');
  function openGuide() {
    if (!['#walk','#chicken','#news'].includes(location.hash)) return;
    guides.open=true;
    document.getElementById(location.hash.slice(1)).scrollIntoView();
  }
  addEventListener('hashchange',openGuide);
  openGuide();
  const box=document.querySelector('.stories'), bar=box.querySelector('.story-switch');
  const cover=box.querySelector('.cover'), credit=box.querySelector('.rights');
  const month=new Date(Date.now()+32400000).getUTCMonth()+1;
  const season=['冬','春','夏','秋'][Math.floor(month%12/3)];
  box.dataset.season=season;
  function caption(){
    const tag=cover.querySelector('span');
    tag.textContent=season+'の中津　/　'+tag.textContent;
  }
  const original=cover.innerHTML, attribution=credit.innerHTML;
  const stories=[
    null,
    ['tunnel','青の洞門 北側入口','耶馬溪さんぽ','青の洞門から、','山あいの温泉へ。','耶馬溪の特集へ','yabakei.html','そらみみ','2017年4月30日','North_entrance_of_Aonodomon_Tunnel.jpg','4.0'],
    ['bridge','耶馬溪橋','本耶馬渓','川に架かる、','八連の石のアーチ。','耶馬溪橋を見る','shops.html?place=2089','STA3816','2014年6月13日','Yabakei_Bridge.jpg','3.0']
  ];
  let index=0;
  function show(step){
    index=(index+step+stories.length)%stories.length;
    credit.open=false;
    if(!index){
      cover.href='#walk';
      cover.innerHTML=original;
      credit.innerHTML=attribution;
    }else{
      const [file,alt,tag,line,end,cta,url,author,date,source,license]=stories[index];
      cover.href=url;
      cover.innerHTML=`<picture><img src="photos/landmarks/${file}.webp" alt="${alt}"></picture><div><span>${tag}</span><h3>${line}<br>${end}</h3><b>${cta}　→</b></div>`;
      credit.innerHTML=`<summary>写真の出典</summary><a href="https://commons.wikimedia.org/wiki/File:${source}">${alt}</a>　${author}、${date}撮影。<a href="https://creativecommons.org/licenses/by-sa/${license}/">CC BY-SA ${license}</a>。縮小・WebP化・トリミング。`;
    }
    caption();
    loadScenes();
    bar.querySelector('output').textContent=(index+1)+' / '+stories.length;
    bar.querySelector('output').setAttribute('aria-label',cover.querySelector('h3').textContent);
  }
  caption();
  function loadScenes(){
    document.querySelectorAll('[data-scene]').forEach(img=>{img.src=img.dataset.scene;img.removeAttribute('data-scene')});
  }
  if ('IntersectionObserver' in window){
    const watcher=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){loadScenes();watcher.disconnect()}
    },{rootMargin:'60px'});
    watcher.observe(box);
  }else loadScenes();
  let start;
  cover.addEventListener('touchstart',e=>{
    start=e.touches.length===1?e.touches[0]:null;
  },{passive:true});
  cover.addEventListener('touchcancel',()=>{start=null});
  cover.addEventListener('touchend',e=>{
    if(!start)return;
    const dx=e.changedTouches[0].clientX-start.clientX;
    const dy=e.changedTouches[0].clientY-start.clientY;
    start=null;
    if(Math.abs(dx)<50 || Math.abs(dx)<Math.abs(dy)*1.6)return;
    if(e.cancelable)e.preventDefault();
    show(dx<0?1:-1);
  },{passive:false});
  bar.hidden=false;
  bar.firstElementChild.onclick=()=>show(-1);
  bar.lastElementChild.onclick=()=>show(1);
  document.getElementById('tomorrowLink').onclick=()=>document.querySelector('.day-picks [data-offset="1"]').click();
  document.getElementById('weekLink').onclick=()=>document.querySelector('[data-offset="weekend"]').click();
  const rail=document.querySelector('.editorial');
  rail.addEventListener('keydown',e=>{
    if(e.target!==rail || !['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    rail.scrollBy({left:(e.key==='ArrowRight'?1:-1)*(rail.firstElementChild.offsetWidth+14)});
  });
})();

// Native swiping keeps vertical scrolling and the browser's zoom gestures intact.
(() => {
  const rail=document.getElementById('spotRail');
  const controls=document.getElementById('spotControls');
  const [prev,next]=controls.querySelectorAll('button');
  const motion=matchMedia('(prefers-reduced-motion:no-preference)');
  function sync(){
    controls.hidden=rail.scrollWidth<=rail.clientWidth+2;
    prev.disabled=rail.scrollLeft<2;
    next.disabled=rail.scrollWidth-rail.clientWidth-rail.scrollLeft<2;
  }
  function move(step){
    rail.scrollBy({left:step*(rail.children[1].offsetLeft-rail.children[0].offsetLeft),
      behavior:motion.matches?'smooth':'instant'});
  }
  prev.onclick=()=>move(-1);
  next.onclick=()=>move(1);
  rail.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key)||e.target!==rail)return;
    e.preventDefault();
    move(e.key==='ArrowRight'?1:-1);
  };
  rail.addEventListener('scroll',sync,{passive:true});
  window.addEventListener('resize',sync);
  sync();
  if(!window.IntersectionObserver)return;
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      observer.unobserve(entry.target);
      if(motion.matches)entry.target.querySelector('span').animate?.(
        [{opacity:.5,transform:'translateY(12px)'},{opacity:1,transform:'none'}],
        {duration:340,easing:'ease-out'});
    }
  },{threshold:.35});
  for(const a of rail.children)observer.observe(a);
})();
