// Leaflet 1.9.4 is loaded on request. Only public listing points reach this map.
(() => {
  const el = id => document.getElementById(id);
  const panel = el('mapPanel'), toggle = el('showMap'), photos = el('pictures');
  const canvas = el('townMap'), picker = el('mapSelect'), detail = el('mapDetail');
  const note = el('tileNote'), fit = el('fitAll');
  let rows = [], map, pins, library, active, previous, timer;
  const motion = !matchMedia('(prefers-reduced-motion:reduce)').matches;
  function load(file) {
    return new Promise((resolve,reject) => {
      const css = file.endsWith('css');
      const tag = document.createElement(css ? 'link' : 'script');
      if (css) {tag.rel='stylesheet';tag.href=file;} else tag.src=file;
      tag.onload = resolve;
      tag.onerror = () => { tag.remove(); reject(); };
      document.head.append(tag);
    });
  }
  function choose(row, focus) {
    active = row;
    picker.value = String(row.id);
    detail.href = nakatsuPlace.url(row);
    detail.dataset.place = row.id;
    detail.setAttribute('aria-label',row.name+'の詳細を見る');
    if (focus && map && !canvas.hidden) map.setView(row.point,17,{animate:false});
    draw();
  }
  function draw() {
    if (!map || panel.hidden || canvas.hidden || !map.getZoom()) return;
    pins.clearLayers();
    const groups = [];
    for (const row of rows) {
      const xy = map.latLngToLayerPoint(row.point);
      const group = groups.find(g=>g.xy.distanceTo(xy)<43);
      if (group) group.members.push(row);
      else groups.push({xy,members:[row]});
    }
    for (const {members} of groups) {
      const many=members.length>1, row=members[0], selected=members.includes(active);
      const label=many ? members.length+'件を拡大' : row.name;
      const icon=L.divIcon({className:'spot'+(many?' grouped':'')+(selected?' picked':''),
        html:many?String(members.length):'●',iconSize:[40,40],iconAnchor:[20,20]});
      const marker=L.marker(row.point,{icon,title:label,keyboard:true,zIndexOffset:selected?500:0}).addTo(pins);
      marker.getElement().setAttribute('aria-label',label);
      if (!many) {
        const text=document.createElement('span');
        text.textContent=row.name;
        marker.bindTooltip(text,{direction:'top',offset:[0,-15]});
      }
      marker.on('click',()=>{
        if(many && map.getZoom()<18) {
          map.setView(row.point,Math.min(18,map.getZoom()+2),{animate:false});
        } else {
          choose(row,false);
          detail.focus({preventScroll:true});
        }
      });
    }
  }
  function fitResults() {
    if (!map || !rows.length || panel.hidden || canvas.hidden) return;
    map.invalidateSize({pan:false});
    map.fitBounds(rows.map(f=>[f.point.lat,f.point.lng]),{maxZoom:16,padding:[35,35],animate:false});
    draw();
  }
  async function display(){
    if (!rows.length || panel.hidden) return;
    note.textContent='地図を読み込み中…';
    if(!library) library=Promise.all(['css','js'].map(ext=>load('vendor/leaflet/leaflet.'+ext)));
    try { await library; }
    catch {
      library=null;
      canvas.hidden=fit.hidden=true;
      note.textContent='地図を読み込めません。下の一覧から施設を選べます。';
      return;
    }
    if (panel.hidden || !rows.length) return;
    note.textContent='';
    if (!map) {
      map=L.map(canvas,{scrollWheelZoom:false,attributionControl:false,zoomAnimation:motion,
        fadeAnimation:motion,markerZoomAnimation:motion,minZoom:9,maxZoom:18,
        maxBounds:[[33.25,130.85],[33.75,131.5]]});
      pins=L.layerGroup().addTo(map);
      const tiles=L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',
        {maxZoom:18,referrerPolicy:'no-referrer',updateWhenIdle:true,keepBuffer:1});
      tiles.on('loading',()=>{note.textContent='背景地図を読み込み中…';});
      tiles.on('load',()=>{if(note.textContent.endsWith('中…'))note.textContent='';});
      tiles.on('tileerror',()=>{note.textContent='背景地図を一部取得できません。施設名からも選べます。';});
      tiles.addTo(map);
      map.whenReady(()=>map.on('zoomend',draw));
      new ResizeObserver(()=>{if(!panel.hidden)map.invalidateSize();}).observe(canvas);
    }
    fitResults();
  }
  function refresh(force=false) {
    const next=getFilteredFacilities().filter(f=>f.point && Number.isFinite(f.point.lat) && Number.isFinite(f.point.lng));
    toggle.querySelector('span').textContent=(panel.hidden?'地図':'閉じる')+' '+next.length+'件';
    if(panel.hidden)return;
    const key=next.map(f=>f.id).join(',');
    if(!force && key===previous)return;
    previous=key;
    rows=next;
    clearTimeout(timer);
    canvas.hidden=fit.hidden=el('mapChoice').hidden=!rows.length;
    note.textContent='';
    el('mapTotal').textContent=rows.length?'地図に表示できる施設 '+rows.length+'件':'この条件で位置を確認できる施設はありません。';
    picker.replaceChildren(...rows.map(row=>new Option(row.name,row.id)));
    if (!rows.length) return;
    choose(rows[0],false);
    timer=setTimeout(display,force?0:220);
  }
  picker.onchange=()=>choose(rows[picker.selectedIndex],true);
  fit.onclick=fitResults;
  toggle.onclick=()=>{
    panel.hidden=!panel.hidden;
    try {
      const u=new URL(location.href);
      if(panel.hidden) u.searchParams.delete('map');
      else u.searchParams.set('map','1');
      history.replaceState(history.state,'',u);
    } catch { /* Map is usable even if history is blocked. */ }
    toggle.setAttribute('aria-expanded',String(!panel.hidden));
    refresh(true);
    if(!panel.hidden)toggle.scrollIntoView({block:'start',behavior:motion?'smooth':'instant'});
  };
  const direct=el('directPhoto');
  function setPhotos(active){
    photos.setAttribute('aria-pressed',String(active));
    el('photoScope').hidden=!active;
    if(!active) direct.checked=false;
  }
  direct.onchange=()=>window.render();
  photos.onclick=()=>{
    setPhotos(photos.getAttribute('aria-pressed')!=='true');
    window.render();
  };
  el('resetBtn').addEventListener('click',()=>setPhotos(false),true);
  document.addEventListener('nakatsu:rendered',()=>refresh());
  document.addEventListener('nakatsu:app-ready',()=>{
    photos.disabled=toggle.disabled=el('galleryView').disabled=false;
    refresh();
    const params = new URLSearchParams(location.search);
    if (params.get('map')==='1' && !params.has('place')) toggle.click();
  },{once:true});
})();

(() => {
  const nav = document.getElementById('categoryScroll');
  if (!nav) return;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.id = 'expandCategories';
  toggle.setAttribute('aria-controls', nav.id);
  function expand(open) {
    nav.classList.toggle('expanded', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '閉じる' : '一覧';
    toggle.setAttribute('aria-label',open ? 'カテゴリを閉じる' : 'カテゴリをすべて見る');
    const selected = nav.querySelector('.active');
    if (!open && selected) {
      const delta = selected.getBoundingClientRect().left - nav.getBoundingClientRect().left;
      nav.scrollTo({left:nav.scrollLeft + delta - (nav.clientWidth - selected.offsetWidth) / 2,behavior:"instant"});
    }
  }
  toggle.onclick = () => expand(!nav.classList.contains('expanded'));
  nav.before(toggle);
  expand(false);
  nav.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('expanded')) {
      expand(false);
      toggle.focus({preventScroll:true});
      toggle.scrollIntoView({block:"center",behavior:"instant"});
    }
  });
})();

// Switch the same results in place, including later batches and chain groups.
(() => {
  const bar = document.getElementById('resultViews');
  const list = document.getElementById('cardList');
  if (!bar || !list) return;
  const key = 'nakatsu:results:v1';
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  let last, frame;
  function reveal(changed = false) {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const cards = [...list.querySelectorAll('.place-card')].slice(0,4);
      const signature = cards.map(card => card.id).join(',');
      if (motion.matches && (changed || signature !== last)) {
        cards.forEach((card,i) => card.animate?.(
          [{opacity:.63,translate:'0 6px'},{opacity:1,translate:'0 0'}],
          {duration:190,delay:i*28,easing:'ease-out',fill:'backwards'}));
      }
      last = signature;
    });
  }
  const gallery = bar.querySelector('#galleryView');
  const photos = document.getElementById('pictures');
  const direct = document.getElementById('directPhoto');
  let savedFilters;
  function apply(compact,grid=false) {
    list.classList.toggle('is-gallery',grid);
    gallery.setAttribute('aria-pressed',String(grid));
    list.classList.toggle('is-compact',compact);
    bar.querySelector('#compactView').setAttribute('aria-pressed',String(compact));
    bar.querySelector('#cardView').setAttribute('aria-pressed',String(!compact && !grid));
  }
  let compact = false;
  try { compact = localStorage.getItem(key) === 'compact'; } catch {}
  apply(compact);
  bar.hidden = false;
  bar.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    if (button === gallery) {
      savedFilters = [photos.getAttribute('aria-pressed')==='true',direct.checked];
      apply(false,true);
      direct.checked = true;
      if (!savedFilters[0]) photos.click(); else window.render();
      reveal(true);
      return;
    }
    const next = button.id === 'compactView';
    if (savedFilters) {
      const [active,only] = savedFilters;
      savedFilters = null;
      direct.checked = only;
      if (!active) photos.click(); else window.render();
    }
    apply(next);
    try { localStorage.setItem(key,next ? 'compact' : 'card'); } catch {}
    reveal(true);
  });
  document.addEventListener('nakatsu:rendered',()=>{
    if (savedFilters && (photos.getAttribute('aria-pressed')!=='true' || !direct.checked)) {
      savedFilters=null;
      apply(false);
    }
  });
  const hints = document.getElementById('nameMatches');
  const input = document.getElementById('keywordInput');
  const dismiss = () => { hints.hidden = true; };
  document.addEventListener('click',e=>{if (!hints.contains(e.target) && e.target!==input) dismiss();});
  hints.addEventListener('click',dismiss);
  document.getElementById('searchForm').addEventListener('submit',dismiss);
  document.addEventListener('keydown',e=>{
    if (hints.hidden || (e.target!==input && !hints.contains(e.target))) return;
    if (e.key==='Escape') {e.preventDefault();dismiss();input.focus();return;}
    if (!['ArrowDown','ArrowUp'].includes(e.key) || e.isComposing) return;
    e.preventDefault();
    const items=[input,...hints.children];
    items[(items.indexOf(e.target)+(e.key==='ArrowDown'?1:items.length-1))%items.length].focus();
  });
  document.addEventListener('keyup',e=>{if(e.key==='Tab' && e.target!==input && !hints.contains(e.target))dismiss()});
  new MutationObserver(() => reveal()).observe(list,{childList:true});
  reveal();
})();
