(() => {
  // 中津市観光課の月別案内。開催期間と施設の営業日は区別する。
  const dec = "2026110500030", jan = "2026121400015";
  const events = [
    ["", "2026-12-25", "周防灘に潜む謎を追え！", "周防灘周辺の７市町", dec],
    ["2026-11-21", "2027-01-11", "渡邊雲僲展", "中津市歴史博物館", dec, true],
    ["2027-01-10", "2027-01-10", "新春山国", "コアやまくにタウンホール", jan],
    ["", "2027-01-31", "Loveファンタジア中津2026", "中津駅前洞門広場・北口", jan],
    ["2026-11-29", "2027-02-21", "イルミネーション in コアやまくに", "コアやまくに", dec],
    ["2026-11-29", "2027-02-21", "アイススケートリンク", "コアやまくに", dec],
    ["2027-01-23", "2027-03-14", "八面山まるごとミュージアム", "中津市歴史博物館", jan, true]
  ];
  const field = document.querySelector("#eventDay");
  const list = document.querySelector("#dates");
  const today = () => new Date(Date.now()+32400000).toISOString().slice(0,10);
  function draw() {
    field.min = today();
    if (field.value && field.value < field.min) field.value = "";
    const day = field.value || field.min;
    list.replaceChildren();
    for (const [start,end,title,venue,source,museum] of events) {
      if (day > end || (field.value && day < start)) continue;
      if (museum && field.value) {
        const date = new Date(day+"T12:00:00Z");
        if (window.nakatsuHours?.evaluate({hours:"",closed:"",calendar:{hours:"",closed:"",rule:"museumMonday"}},date)?.state === "closed") continue;
      }
      const link = document.createElement("a");
      link.href = "https://www.city-nakatsu.jp/doc/" + source + "/";
      const label = d => d.slice(5).replace("-","/");
      const period = start === end ? label(end) : (start > field.min ? label(start) : "") + "〜" + label(end);
      link.innerHTML = '<time>'+period+'</time><span>'+title+'<small>'+venue+'</small></span>';
      list.append(link);
    }
    if (!list.children.length) list.textContent = "該当する掲載イベントはありません。市のイベント情報もご覧ください。";
  }
  field.addEventListener("change",draw);
  document.querySelector("#allDates").onclick = () => { field.value = ""; draw(); };
  document.addEventListener("nakatsu:app-ready",draw);
  window.addEventListener("pageshow",draw);
  document.addEventListener("visibilitychange",draw);
  draw();
})();
