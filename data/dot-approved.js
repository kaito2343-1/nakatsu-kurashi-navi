// Only generated field changes. A newer catalog correction takes precedence.
function applyDot([id,key,before,value,source,checked]) {
  const row=facilities.find(r=>r.id===id);
  if(row && (row[key]??null)===before && row.officialUrl===source) row[key]=value;
}
applyDot([620, "instagram", "", "https://www.instagram.com/hinodegrill/", "https://www.hinodegrill.com/", "2026-12-30"]);
