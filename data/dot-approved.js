// Only generated field changes. A newer catalog correction takes precedence.
function applyDot([id,key,before,value,source,checked]) {
  const row=facilities.find(r=>r.id===id);
  if(row && (row[key]??null)===before && row.officialUrl===source) row[key]=value;
}
