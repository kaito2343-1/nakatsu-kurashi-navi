(() => {
  const root = document.querySelector('#cityFeed');
  if (!root) return;
  // Actions commits may not trigger a GitHub Pages build. Use the public snapshot directly.
  const remote = 'https://raw.githubusercontent.com/kaito2343-1/nakatsu-kurashi-navi/main/city-news.json';
  const day = () => new Date(Date.now()+32400000).toISOString().slice(0,10);
  const valid = r => r && /^[0-9]{13}$/.test(r.id) && typeof r.title==='string' &&
    r.title.length <= 180 && Number.isFinite(Date.parse(r.date)) && r.date.slice(0,10)<=day();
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
        link.append(time,title);
        section.append(link);
        if (section.children.length===6) break;
      }
      if (section.children.length>1) sections.append(section);
    }
    if (used.size) root.replaceChildren(sections);
  }
  async function update(){
    let latest=false;
    await Promise.all([remote,'city-news.json'].map(async url=>{
      const ctrl=new AbortController();
      const timer=setTimeout(()=>ctrl.abort(),30000);
      try {
        const result=await fetch(url,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache'});
        if(!result.ok) return;
        const data=await result.json();
        if(!['news','city','events','tourism'].every(k=>Array.isArray(data[k]) && data[k].some(valid)) || latest) return;
        render(data);
        if(url===remote) latest=true;
      } catch { /* Retain the official source link on failure. */ }
      finally { clearTimeout(timer); }
    }));
  }
  update();
})();
