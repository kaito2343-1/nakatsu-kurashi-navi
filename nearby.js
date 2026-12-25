// 緯度経度はこのタブ内で距離へ変換し、URL・保存領域・解析には渡さない。
(() => {
  const button = document.querySelector('#nearby');
  const memo = document.querySelector('#nearNote');
  if (!button || !memo) return;
  const radius = document.getElementById('rangeKm');
  const panel = document.getElementById('rangeWrap');
  radius?.addEventListener('change', () => { state.radius = Number(radius.value); window.render(); });
  let sequence = 0;
  const radians = angle => angle * Math.PI / 180;
  function distance(a, b) {
    const x = Math.sin(radians(a.latitude - b.lat)/2) ** 2 +
      Math.cos(radians(a.latitude)) * Math.cos(radians(b.lat)) *
      Math.sin(radians(a.longitude - b.lng)/2) ** 2;
    return 12742 * Math.asin(Math.sqrt(Math.min(1, x)));
  }
  const label = '現在地から近い順';
  function reset(message = '') {
    ++sequence;
    delete state.distances;
    delete state.radius;
    if (panel) { panel.hidden = true; radius.value = ''; }
    button.disabled = false;
    button.setAttribute('aria-pressed','false');
    button.textContent = label;
    memo.textContent = message;
  }
  button.addEventListener('click', () => {
    if (state.distances) {
      reset();
      window.render();
      return;
    }
    if (!navigator.geolocation) return reset('現在地を使えません。地域名で検索できます。');
    const id = ++sequence;
    button.disabled = true;
    memo.textContent = '現在地を確認中です…';
    const fail = () => {
      if (id === sequence) reset('現在地を取得できませんでした。位置情報の許可を確認するか、地域名で検索してください。');
    };
    try {
      navigator.geolocation.getCurrentPosition(({coords}) => {
        if (id !== sequence) return;
        const located = facilities.filter(({point:p}) => p && Number.isFinite(p.lat) &&
          Number.isFinite(p.lng) && Math.abs(p.lat)<=90 && Math.abs(p.lng)<=180);
        if (!located.length || !Number.isFinite(coords.latitude) || Math.abs(coords.latitude)>90 || Math.abs(coords.longitude)>180 || !Number.isFinite(coords.longitude)) return fail();
        if (panel) panel.hidden = false;
        state.distances = new Map(located.map(f => [f.id, distance(coords,f.point)]));
        button.disabled = false;
        button.setAttribute('aria-pressed','true');
        button.textContent = '近い順を解除';
        memo.textContent = '位置を確認した全' + located.length + '件のうち、条件に合う施設を直線距離順で表示します。' +
          (Number.isFinite(coords.accuracy) && coords.accuracy>0 ?
            ' 現在地の推定誤差は約'+Math.ceil(coords.accuracy)+'mです。' +
            (coords.accuracy>100 ? ' 近い施設の順番は前後する場合があります。' : '') : '');
        window.render();
      }, fail, { enableHighAccuracy:true, maximumAge:15000, timeout:10000 });
    } catch { fail(); }
  });
  document.querySelector('#resetBtn')?.addEventListener('click', () => reset(), true);
  button.disabled = false;
})();
