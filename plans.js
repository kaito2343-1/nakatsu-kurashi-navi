// 予定は行く日ごとに保存。既存の施設ID一覧とは別に管理し、外部へ送らない。
(() => {
  'use strict';
  const key = 'nakatsu_plans_v1';
  const id = name => document.getElementById(name);
  const today = () => new Date(Date.now()+32400000).toISOString().slice(0,10);
  const label = day => day.slice(5).replace('-', '/')+'（'+'日月火水木金土'[new Date(day).getUTCDay()]+'）';
  const hosts = new Set(['www.city-nakatsu.jp','www.visit-oita.jp','ayumukunchi.com',
    'sankoh.aeonmall.jp','nakatsu-bunkakaikan.net']);
  function valid(p) {
    if (!p || typeof p.day!=='string' || !/^20\d\d-\d\d-\d\d$/.test(p.day) ||
        !Number.isFinite(Date.parse(p.day)) || new Date(p.day).toISOString().slice(0,10)!==p.day ||
        ![p.title,p.venue,p.url].every(s=>typeof s==='string' && s.length && s.length<1000 && !/[\x00-\x1f]/.test(s))) return false;
    try {
      const u=new URL(p.url);
      return u.protocol==='https:' && !u.username && !u.password && !u.port && hosts.has(u.hostname);
    } catch {return false;}
  }
  function read() {
    try {
      const rows=JSON.parse(localStorage.getItem(key) ?? '[]');
      if (Array.isArray(rows) && rows.every(valid)) return rows.sort((a,b)=>a.day.localeCompare(b.day));
    } catch {}
    return null; // 破損時は上書きしない
  }
  const same = (a,b) => a.day===b.day && a.title===b.title && a.url===b.url;
  const node = (tag,text) => {
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    return el;
  };
  let timer;
  function notice(message){
    if (typeof window.showToast==='function') return showToast(message);
    id('toast').textContent=message;
    id('toast').classList.add('show');
    clearTimeout(timer);
    timer=setTimeout(()=>id('toast').classList.remove('show'),3000);
  }
  function change(item,add){
    try {
      const rows=read();
      if (!rows || !valid(item)) throw Error();
      const next=rows.filter(p=>!same(p,item));
      if(add)next.push(item);
      localStorage.setItem(key,JSON.stringify(next));
    } catch {
      notice('予定を保存できません。ブラウザの保存設定をご確認ください。');
      return false;
    }
    refresh();
    notice(label(item.day)+(add?'を保存しました':'の予定を外しました'));
    return true;
  }

  // RFC 5545。時刻が未確定の催しもあるため、選んだ1日だけを終日で書き出す。
  function download(p){
    const text=s=>s.replace(/[\\;,]/g,m=>'\\'+m);
    const date=s=>s.replaceAll('-','');
    const stamp=new Date().toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
    const next=new Date(Date.parse(p.day)+86400000).toISOString().slice(0,10);
    const encoder=new TextEncoder();
    function fold(line) {
      let result='',size=0;
      for(const c of line){
        const n=encoder.encode(c).length;
        if(size+n>75){result+='\r\n ';size=1;}
        result+=c;
        size+=n;
      }
      return result;
    }
    const data=[
      'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Nakatsu Kurashi Navi//Plans//JA',
      'BEGIN:VEVENT','UID:'+date(p.day)+'-'+encodeURIComponent(p.title)+'@kaito2343-1.github.io',
      'DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+date(p.day),'DTEND;VALUE=DATE:'+date(next),
      'SUMMARY:'+text(p.title),'DESCRIPTION:'+text(p.venue)+'\\n開催・申込状況は主催者の案内へ\\n'+text(p.url),
      'URL:'+p.url,'TRANSP:TRANSPARENT','END:VEVENT','END:VCALENDAR',''
    ].map(fold).join('\r\n');
    const a=node('a');
    a.href=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}));
    a.download='nakatsu-'+p.day+'.ics';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }

  function ticket(p,past){
    const card=node('article'), date=node('time'), body=node('div');
    card.className='ticket';
    date.dateTime=p.day;
    date.append(node('span',p.day.slice(0,4)),node('strong',p.day.slice(5).replace('-','/')),
      node('span',p.day===today()?'今日':'日月火水木金土'[new Date(p.day).getUTCDay()]+'曜日'));
    const source=node('a',p.title+' ↗');
    source.href=p.url;
    const title=node('h3');
    title.append(source);
    body.append(title,node('p',p.venue));
    const actions=node('div');
    if(!past){
      const save=node('button','カレンダーに追加');
      save.onclick=()=>download(p);
      save.setAttribute('aria-label',p.title+'をカレンダーに追加（終日・ics）');
      actions.append(save);
    }
    const remove=node('button','保存を解除');
    remove.setAttribute('aria-label',label(p.day)+p.title+'の保存を解除');
    remove.onclick=()=>{
      const i=[...id('agenda').querySelectorAll('article')].indexOf(card);
      if(change(p,false)){
        const cards=id('agenda').querySelectorAll('article:not(details article) a');
        (cards[Math.min(i,cards.length-1)] || id('agendaTitle')).focus({preventScroll:true});
      }
    };
    actions.append(remove);
    body.append(actions);
    card.append(date,body);
    return card;
  }
  function renderAgenda(coming,past,ok) {
    const box=id('agenda');
    id('planTotal').textContent=coming.length+'件';
    id('planNote').hidden=!coming.length&&!past.length;
    const expanded=box.querySelector('details')?.open;
    box.replaceChildren(...coming.map(p=>ticket(p,false)));
    if(!coming.length){
      const empty=node('p',ok?'イベントの星を押すと、行きたい日をここに保存できます。':'予定を読み込めません。ブラウザの保存設定をご確認ください。');
      empty.className='plan-empty';
      box.append(empty);
    }
    if(past.length){
      const history=node('details');
      history.open=!!expanded;
      history.append(node('summary','過去の予定 '+past.length+'件'),...past.reverse().map(p=>ticket(p,true)));
      box.append(history);
    }
  }
  let rows=read()||[],lastDay=today();
  const buttons=new WeakMap();
  function mark(btn){
    const {title,days,url}=buttons.get(btn);
    const has=rows.some(p=>p.title===title&&p.url===url&&days.includes(p.day));
    btn.setAttribute('aria-pressed',String(has));
    btn.setAttribute('aria-label',title+(days.length>1?'の予定日を選ぶ':has?'の保存を解除':'を予定に保存'));
  }
  function refresh(){
    const saved=read();
    rows=saved||[];
    lastDay=today();
    const coming=rows.filter(p=>p.day>=lastDay);
    document.querySelectorAll('.plan-star').forEach(mark);
    if (id('agenda')) renderAgenda(coming,rows.filter(p=>p.day<lastDay),!!saved);
    if (id('planCount')) id('planCount').textContent=coming.length?'保存した予定 '+coming.length+'件 →':'保存した予定を見る →';
    const link=id('nextPlan');
    if(link){
      const p=coming[0];
      link.hidden=!p;
      if(p)link.replaceChildren(node('span',p.day===lastDay?'今日の予定':label(p.day)),node('strong',p.title));
    }
  }
  function choose({title,venue,url,days}){
    const entry=day=>({title,venue,url,day});
    const exists=p=>rows.some(x=>same(x,p));
    if(days[0]<today())return notice('日付が変わりました。日程を再確認してください。');
    if(days.length===1) {
      const plan=entry(days[0]);
      change(plan,!exists(plan));
      return;
    }
    const box=node('dialog'),name=node('h2',title),label=node('label','行きたい日を選ぶ');
    name.id='chooseTitle';
    box.className='plan-picker';
    box.setAttribute('aria-labelledby',name.id);
    const select=node('select');
    const submit=node('button'),close=node('button','キャンセル');
    function choices(){
      const current=select.value;
      select.replaceChildren(...days.map(day=>{
        const option=node('option',day.replaceAll('-','/')+'（'+'日月火水木金土'[new Date(day).getUTCDay()]+'）'+(exists(entry(day))?' 保存済み':''));
        option.value=day;
        return option;
      }));
      select.value=current||days.find(day=>exists(entry(day)))||days[0];
      submit.textContent=exists(entry(select.value))?'この日の保存を解除':'この日を保存';
    }
    choices();
    select.onchange=choices;
    label.append(select);
    close.onclick=()=>box.close();
    submit.onclick=()=>{
      const p=entry(select.value);
      box.close();
      if(p.day<today()) return notice('日付が変わりました。日程を再確認してください。');
      change(p,!exists(p));
    };
    box.append(name,node('p',venue),label,submit,close);
    box.onclose=()=>box.remove();
    document.body.append(box);
    box.showModal();
  }
  window.nakatsuPlanButton=(title,venue,url,days)=>{
    const btn=node('button');
    btn.className='plan-star';
    btn.type='button';
    const plan={title,venue,url,days};
    buttons.set(btn,plan);
    btn.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 2 3 6.6 7 .9-5.2 5 1.4 7-6.2-3.4-6.2 3.4 1.4-7-5.2-5 7-.9Z"/></svg>';
    mark(btn);
    btn.onclick=()=>choose(plan);
    return btn;
  };
  function placeCount(){
    if(!id('placeTotal')||typeof state==='undefined')return;
    const n=state.favorites.length;
    id('placeTotal').textContent=n+'件';
    const empty=!n && !state.keyword && !state.openNowOnly && !id('reviewOnly').checked && !id('hasParking').checked && !id('booking').value;
    id('savedDirectory').classList.toggle('no-saved',empty);
    document.querySelector('.starters').hidden=!empty;

  }
  if(id('placeTotal')){
    const links=[...document.querySelectorAll('.collection nav a')];
    function show(view){
      const plans=view==='#myPlans';
      id('myPlans').hidden=!plans;
      id('savedDirectory').hidden=plans;
      for(const a of links){
        if((a.hash==='#myPlans')===plans)a.setAttribute('aria-current','true');
        else a.removeAttribute('aria-current');
      }
    }
    function sync(){
      show(location.hash==='#myPlans'||(!location.hash&&rows.some(p=>p.day>=today()))?'#myPlans':'#myPlaces');
    }
    for(const a of links)a.onclick=e=>{
      if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
      e.preventDefault();
      history.replaceState(history.state,'',a.hash);
      show(a.hash);
    };
    sync();
    addEventListener('hashchange',sync);
    document.addEventListener('nakatsu:app-ready',placeCount);
    document.addEventListener('nakatsu:rendered',placeCount);

  }
  addEventListener('storage',e=>{if(e.key===key||e.key===null)refresh();});
  addEventListener('pageshow',e=>{if(e.persisted)refresh();placeCount()});
  const nextDay=()=>{if(lastDay!==today())refresh();};
  document.addEventListener('visibilitychange',nextDay);
  setInterval(nextDay,30000);
  refresh();
})();
