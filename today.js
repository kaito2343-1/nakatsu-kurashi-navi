// Weather data from JMA. All calendar boundaries use JST. No user location is sent.
(() => {
  const el=id=>document.getElementById(id);
  const jst=ms=>new Date(ms+32400000).toISOString();
  const date=()=>jst(Date.now()).slice(0,10);
  const base='https://www.jma.go.jp/bosai/';
  const dayNames='日月火水木金土';
  let lastDay='',refreshAt=0,cycle=0;
  function counts(){

    const strong=document.createElement('strong');
    strong.textContent='→';
    el('tOpen').replaceChildren('営業中の目安 ',strong);
  }
  function calendar(){
    const d=date(), t=el('tDate');
    t.dateTime=d;
    t.textContent=Number(d.slice(5,7))+'月'+Number(d.slice(8))+'日（'+dayNames[new Date(d).getUTCDay()]+'）';
    for(const id of ['winterWaste','winterTown','winterLocal']) el(id).hidden=d<'2026-12-27'||d>'2027-01-03';
    for(const id of ['winterShops','holidayGuide','holidayBus']) el(id).hidden=d<'2026-12-27'||d>'2027-01-05';
    el('winterInfo').hidden=d<'2026-12-25'||d>'2027-01-05';
    el('tPay').hidden=d<'2026-10-01'||d>'2027-01-03';
    const alert=el('tAlert');
    alert.hidden=d<'2026-12-21'||d>'2027-01-07';
    alert.href='https://www.city-nakatsu.jp/doc/2026080600105/';
    alert.textContent='市からのお知らせ　1月7日まで証明書のコンビニ交付停止について ↗';
    if(lastDay!==d){
      lastDay=d;
      document.dispatchEvent(new Event('town:date'));
    }
    counts();
  }
  async function read(path){
    const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),16000);
    try{
      const r=await fetch(base+path,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(!r.ok)throw Error('JMA');
      return path.endsWith('.txt')?(await r.text()).trim():await r.json();
    }finally{clearTimeout(timer)}
  }
  function plan(rain){
    const a=el('tPlan');
    const hour=+jst(Date.now()).slice(11,13);
    el('today').classList.toggle('night',hour>=18||hour<6);
    const [path,title]=hour>=18||hour<6?['station','駅周辺で次の食事を探す']:rain?['family','雨の日に、子どもと室内で遊ぶ']:['yabakei','耶馬溪の道の駅と温泉を巡る'];
    a.href=path+'.html';a.textContent='お出かけ候補　'+title+' →';
  }
  async function forecast(id){
    const [data]=await read('forecast/data/forecast/440000.json');
    const age=Date.now()-Date.parse(data.reportDatetime);
    if(!(age>=0&&age<86400000))throw Error('forecast age');
    const [w,p]=data.timeSeries;
    const area=s=>s.areas.find(a=>a.area.code==='440020');
    const index=w.timeDefines.findIndex(x=>x.slice(0,10)===date());
    const sky=area(w).weathers[index];
    if(!sky||id!==cycle)throw Error('forecast date');
    const pi=p.timeDefines.findIndex(x=>Date.parse(x)<=Date.now()&&Date.now()<Date.parse(x)+21600000);
    const pop=area(p).pops[pi], from=+p.timeDefines[pi]?.slice(11,13);
    el('tForecast').textContent='大分県北部　'+sky.replace(/　+/g,' ');
    el('tPop').textContent=/^([0-9]{1,2}|100)$/.test(pop)?'降水確率 '+pop+'%（'+from+'〜'+(from+6)+'時）':'この時間帯の降水確率は未発表';
    plan(+pop>=50 || /雨|雪/.test(sky));
  }
  async function observation(id){
    const stamp=await read('amedas/data/latest_time.txt');
    if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+09:00$/.test(stamp))throw Error('time');
    const key=stamp.slice(0,10).replaceAll('-','');
    const hour=String(Math.floor(+stamp.slice(11,13)/3)*3).padStart(2,'0');
    const records=await read('amedas/data/point/83051/'+key+'_'+hour+'.json');
    for(const k of Object.keys(records).sort().reverse()){
      if(!/^\d{14}$/.test(k))continue;
      const time=k.slice(8,10)+':'+k.slice(10,12);
      const age=Date.now()-Date.parse(k.slice(0,4)+'-'+k.slice(4,6)+'-'+k.slice(6,8)+'T'+time+':00+09:00');
      const [temp,q]=records[k].temp||[];
      if(age>=0&&age<3600000&&q===0&&Number.isFinite(temp)&&id===cycle){
        el('tTemp').textContent=temp.toFixed(1)+'℃';
        el('tObs').textContent='中津 '+time+'観測';
        return;
      }
    }
    throw Error('temperature');
  }
  function refresh(){
    if(document.hidden)return;
    const change=date()!==lastDay;
    calendar();
    if(!change && Date.now()<refreshAt)return;
    const id=++cycle;
    refreshAt=Date.now()+600000;
    el('tTemp').textContent='中津の天気';el('tObs').textContent='';
    el('tForecast').textContent='大分県北部の予報';
    el('tPop').textContent='降水確率を確認中';
    plan(false);
    forecast(id).catch(()=>{if(id===cycle)el('tPop').textContent='予報は気象庁で確認 ↗'});
    observation(id).catch(()=>{if(id===cycle)el('tObs').textContent='観測値未取得'});
  }
  document.addEventListener('nakatsu:app-ready',counts);
  document.addEventListener('nakatsu:facilities-updated',counts);
  document.addEventListener('visibilitychange',refresh);
  const weather=document.querySelector('.weather');
  document.addEventListener('click',e=>{if(!weather.contains(e.target))weather.open=false});
  weather.addEventListener('keydown',e=>{
    if(e.key==='Escape'){weather.open=false;weather.querySelector('summary').focus()}
  });
  const openHours=()=>{if(location.hash==='#winterShops')el('winterShops').open=true};
  addEventListener('hashchange',openHours);
  el('holidayGuide').addEventListener('click',()=>{el('winterShops').open=true});
  openHours();
  el('tEvents').onclick=()=>document.querySelector('.day-picks [data-offset="0"]').click();
  window.addEventListener('online',()=>{refreshAt=0;refresh()});
  setInterval(refresh,60000);
  refresh();
})();
