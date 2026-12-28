(() => {
  "use strict";
  const one = s => document.querySelector(s);
  const rows = [...document.querySelectorAll("#entries article")];
  const norm = s => s.normalize("NFKC").toLowerCase().replace(/[\s・、。!！]/gu,"");
  const day = () => new Date(Date.now()+32400000).toISOString().slice(0,10);
  let type="すべて";
  function draw() {
    const word=norm(one("#word").value);
    const sort=one("#sort").value;
    const field=sort==="post" ? "post" : "day";
    let total=0;
    for (const btn of one("#types").children) btn.setAttribute("aria-pressed",btn.textContent===type);
    const seen=new Set();
    for (const row of [...rows].sort(compare)) {
      const {day:date,kind}=row.dataset;
      const planned=date>day();
      const key=norm(row.querySelector("h2").textContent)+date+kind;
      const match=type==="すべて" || (type==="開店予定" ? kind==="開店" && planned : type===kind && !(kind==="開店" && planned));
      row.querySelector(".stamp span").textContent=(kind==="閉店・閉館" ? "最終営業日" : kind)+(planned?"（予定）":"");
      row.hidden=seen.has(key) || !match || !norm(row.textContent).includes(word);
      if (!row.hidden) {total++;seen.add(key);}
      one("#entries").append(row);
    }
    function compare(a,b){return (sort==="asc"?1:-1)*a.dataset[field].localeCompare(b.dataset[field]);}
    one("#total").dataset.size=total; one("#total").textContent=total?"":"該当なし";
    one("#empty").hidden=total>0;
  }
  one(".tools").hidden=false;
  one("#word").oninput=one("#sort").onchange=draw;
  one("#types").onclick=e=>{if(e.target.matches("button")){type=e.target.textContent;draw();}};
  one("#empty button").onclick=()=>{one("#word").value="";type="すべて";one("#sort").value="desc";draw();one("#word").focus();};
  draw();
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)draw();});

  const draft=one("#draft"),ready=one("#ready"),message=one("#ready textarea");
  draft.hidden=false;
  draft.oninput=()=>{ready.hidden=true;message.value="";};
  draft.onsubmit=e=>{
    e.preventDefault();
    const v=Object.fromEntries(new FormData(draft));
    if (!v.shop.trim()) {draft.elements.shop.focus();return;}
    message.value=["【"+v.kind+"】"+v.shop.trim(),"所在地　"+(v.area.trim()||"未確認"),"営業日　"+(v.date||"未確認"),"出典　"+(v.source||"未確認")].join("\n");
    one("#ready span").textContent="";
    ready.hidden=false;
    message.focus();
  };
  one("#ready button").onclick=async()=>{
    try { await navigator.clipboard.writeText(message.value);one("#ready span").textContent="コピーしました。次のフォームに貼り付けてください。"; }
    catch {message.focus();message.select();one("#ready span").textContent="選択した文章をコピーしてください。";}
  };

  // Feed dates describe announcements only. Never infer opening or closing dates.
  function render(data) {
    const out=document.createDocumentFragment(),seen=new Set();
    const list=["news","city","events","tourism","mall"].flatMap(k=>Array.isArray(data?.[k])?data[k]:[]);
    for (const row of list.filter(r=>r && typeof r.title==="string" && typeof r.date==="string").sort((a,b)=>b.date.localeCompare(a.date))) {
      const mall=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(row.id);
      const age=Date.now()-Date.parse(row.date);
      if (!/^\d{4}-\d\d-\d\dT/.test(row.date) || typeof row.id!=="string" || (!mall&&!/^\d{13}$/.test(row.id)) || !(age>=0 && age<90*86400000) || row.title.length>160) continue;
      if (!mall && !/開店|閉店|新店|移転|閉館|新規オープン|リニューアル|グランドオープン/.test(row.title)) continue;
      const key=norm(row.title);
      const covered=rows.some(a=>Math.abs(Date.parse(a.dataset.day)-Date.parse(row.date))<45*86400000 &&
        a.dataset.alias.split("|").some(t=>key.includes(norm(t))));
      if (!key || seen.has(key) || seen.has(row.id) || covered) continue;
      seen.add(key);seen.add(row.id);
      const link=document.createElement("a"),meta=document.createElement("small");
      link.href=mall?"https://sankoh.aeonmall.jp/news/renewal/"+row.id:"https://www.city-nakatsu.jp/doc/"+row.id+"/";
      meta.textContent=(mall?"イオンモール三光・掲載開始 ":"中津市・更新 ")+row.date.slice(0,10);
      link.append(meta,document.createTextNode(row.title));out.append(link);
      if (out.childElementCount===6) break;
    }
    one("#wire").replaceChildren(out.childElementCount ? out : "追加の見出しはありません。");
  }
  async function load(){
    for (const path of ["city-news.json","https://raw.githubusercontent.com/kaito2343-1/nakatsu-kurashi-navi/main/city-news.json"]){
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
      try {
        const res=await fetch(path,{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"});
        if(!res.ok)continue;
        const data=await res.json();
        if(!Array.isArray(data?.news)) continue;
        render(data);return;
      } catch { /* ローカルの控えを試す */ } finally {clearTimeout(timer);}
    }
    one("#wire").textContent="見出しを取得できません。下の公式サイトをご確認ください。";
  }
  one("#wire").textContent="公式の見出しを確認中…";
  load();
})();
