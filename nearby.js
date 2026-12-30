// 端末の現在地は距離計算だけに使用。URLへ残すのは利用者が選んだ公開施設IDだけ。
(() => {
  const el=id=>document.getElementById(id);
  const button=el('nearby'), memo=el('nearNote'), origin=el('landmark');
  const radius=el('rangeKm'), panel=el('rangeWrap');
  const picker=el('origins'), choices=el('originOptions');
  if(!button || !memo || !origin)return;
  let sequence=0;
  radius.onchange=()=>{state.radius=Number(radius.value);window.render();};
  const valid=(lat,lng)=>Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180;
  const located=f=>f?.point&&valid(f.point.lat,f.point.lng);
  const lookup=id=>facilities.find(f=>f.id===id&&!f.dynamicSource&&located(f));
  const rad=Math.PI/180;
  function distance(lat,lng,b) {
    const x = Math.sin((lat-b.lat)*rad/2)**2 + Math.cos(lat*rad)*Math.cos(b.lat*rad)*Math.sin((lng-b.lng)*rad/2)**2;
    return 12742*Math.asin(Math.sqrt(Math.min(1,x)));
  }
  function sort(lat,lng,skip){
    state.distances=new Map(facilities.filter(f=>f.id!==skip&&located(f)).map(f=>[f.id,distance(lat,lng,f.point)]));
    panel.hidden=false;
  }
  function setUrl(id){
    const url=new URL(location.href);
    if(url.hash==='#nearby')url.hash='';
    if(id)url.searchParams.set('around',id);
    else url.searchParams.delete('around');
    if(url.href!==location.href){
      try{history.replaceState(history.state,'',url);}catch{}
    }
  }
  function reset(message='',updateURL=true) {
    ++sequence;
    delete state.distances;
    delete state.radius;
    delete state.originId;
    if(updateURL)setUrl();
    panel.hidden=true;
    radius.value='';
    button.disabled=false;
    button.setAttribute('aria-pressed','false');
    origin.setAttribute('aria-pressed','false');
    button.querySelector('span').textContent='近い順';
    button.setAttribute('aria-label','現在地から近い順');
    memo.textContent=message;
  }
  function showDistances(){
    if(innerWidth<980 && el('cardList').getBoundingClientRect().top>innerHeight*.56){
      el('landmark').parentElement.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
  }
  function sortFrom(f) {
    reset('',false);
    state.originId=f.id;
    sort(f.point.lat,f.point.lng,f.id);
    origin.setAttribute('aria-pressed','true');
    const clear=document.createElement('button');
    clear.id='clearOrigin';
    clear.textContent='解除';
    clear.onclick=()=>{reset();window.render();origin.focus({preventScroll:true});};
    memo.append(f.name+'から近い順（直線距離） ',clear);
    setUrl(f.id);
    window.render();
  }
  function group(title,ids){
    const options=ids.map(lookup).filter(Boolean);
    if(!options.length)return;
    const h=document.createElement('h3');
    h.textContent=title;
    choices.append(h);
    for(const f of options){
      const option=document.createElement('button');
      option.type='button';
      option.textContent=f.name;
      option.dataset.origin=String(f.id);
      option.setAttribute('aria-pressed',String(state.originId===f.id));
      option.onclick=()=>{picker.close();sortFrom(f);showDistances();};
      choices.append(option);
    }
  }
  origin.onclick=()=>{
    choices.replaceChildren();
    const saved=state.favorites.filter(lookup);
    group('お気に入りから',saved);
    group('中津市内の目印',[22,1,2,2084,2086,2089,6002].filter(id=>!saved.includes(id)));
    picker.showModal();
  };
  button.onclick=()=>{
    if(state.distances&&!state.originId){
      reset();
      window.render();
      return;
    }
    if(!navigator.geolocation){
      memo.textContent='現在地を使えません。「出発地を選ぶ」から探せます。';
      return;
    }
    if(state.originId){reset();window.render();}
    const id=++sequence;
    button.disabled=true;
    memo.textContent='現在地を確認中です…';
    const fail=()=>{
      if(id===sequence)reset('現在地を取得できませんでした。「出発地を選ぶ」からも距離順に探せます。');
    };
    try {
      navigator.geolocation.getCurrentPosition(({coords})=>{
        if(id!==sequence)return;
        if(!valid(coords.latitude,coords.longitude))return fail();
        setUrl();
        sort(coords.latitude,coords.longitude);
        if(!state.distances.size)return fail();
        button.disabled=false;
        button.setAttribute('aria-pressed','true');
        button.setAttribute('aria-label','現在地から近い順を解除');
        button.querySelector('span').textContent='現在地解除';
        memo.textContent='現在地から近い順（直線距離）。'+
          (Number.isFinite(coords.accuracy)&&coords.accuracy>0 ?
            '推定誤差は約'+Math.ceil(coords.accuracy)+'mです。'+
            (coords.accuracy>100?' 近い施設の順番は前後する場合があります。':'') : '');
        window.render();
        if(document.activeElement===button || document.activeElement===document.body)showDistances();
      },fail,{enableHighAccuracy:true,maximumAge:15000,timeout:10000});
    } catch {fail();}
  };
  el('resetBtn').addEventListener('click',()=>reset(),true);
  document.addEventListener('nakatsu:app-ready',()=>{
    reset('',false);
    origin.disabled=false;
    const param=new URL(location.href).searchParams.get('around');
    if(param!==null){
      const f=/^[1-9]\d*$/.test(param)&&lookup(Number(param));
      if(f)sortFrom(f);
      else reset('出発地の位置を確認できません。別の出発地を選んでください。');
    }
    document.addEventListener('nakatsu:rendered',()=>{
      if (!state.distances) return;
      const hasMatches = getFilteredFacilities().length > 0;
      if (!hasMatches && !el("locationHint")) {
        const hint=document.createElement("span");
        hint.id="locationHint";
        hint.textContent=" 座標が未確認の施設も含めて探すには、距離順を解除してください。";
        memo.append(hint);
      }
      if (hasMatches) el("locationHint")?.remove();
    });
    if(location.hash==='#nearby'){
      button.focus({preventScroll:true});
      button.scrollIntoView({block:'center'});
    }
  },{once:true});
})();
