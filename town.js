(() => {
  const menu = document.querySelector('.town-menu');
  if (!menu) return;
  document.addEventListener('click', e => {
    if (!menu.contains(e.target) || e.target.closest('a')) menu.open = false;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  document.addEventListener('focusin', e => {
    if (!menu.contains(e.target)) menu.open = false;
  });
})();

// 再描画で勝手に演出を繰り返さず、ユーザーが選択したときだけ動かす。
(() => {
  if (!Element.prototype.animate || !window.matchMedia) return;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const running = new Set();
  motion.addEventListener?.('change', () => {
    if (!motion.matches) for (const effect of running) effect.cancel();
  });
  function play(node, frames, duration, delay=0) {
    if (!node || !motion.matches) return;
    const effect = node.animate(frames, {duration, delay, easing:'cubic-bezier(.22,.74,.27,1)', fill:'backwards'});
    running.add(effect);
    effect.onfinish = effect.oncancel = () => running.delete(effect);
  }
  function dates() {
    document.querySelectorAll('#dates > .event-row:nth-child(-n+4)').forEach((a,i) =>
      play(a,[{opacity:.55,transform:'translateY(7px)'},{opacity:1,transform:'none'}],240,i*36));
  }
  document.querySelector('.day-picks')?.addEventListener('click', e => {
    if (e.target.closest('button')) requestAnimationFrame(dates);
  });
  document.querySelector('#eventDay')?.addEventListener('change', () => requestAnimationFrame(dates));
  document.addEventListener('click', event => {
    const button = event.target.closest('.fav-btn,[data-act="favorite"]');
    if (!button || !motion.matches || button.getAttribute('aria-pressed') === 'true') return;
    const id = button.dataset.id;
    requestAnimationFrame(() => {
      const current = button.isConnected ? button : document.getElementById('facility-'+id)?.querySelector('.fav-btn');
      if (current?.classList.contains('pop') || current?.getAttribute('aria-pressed') === 'true')
        play(current.querySelector('svg'),[{transform:'scale(.82) rotate(-14deg)'},{transform:'scale(1.22) rotate(6deg)'},{transform:'none'}],id ? 155 : 340);
    });
  }, true);
})();

// スクロールで初めて見える見出しと挿絵だけを動かす。表示自体は JS に依存しない。
(() => {
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  if (!motion.matches) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (motion.matches) entry.target.animate(
        [{transform:'translateY(7px)',opacity:.78},{transform:'none',opacity:1}],
        {duration:270,easing:'ease-out'});
    }
  });
  document.querySelectorAll('.journal .j-title, .t-stores a, #cityFeed h3').forEach(el => observer.observe(el));
  motion.addEventListener?.('change',()=>observer.disconnect(),{once:true});
})();

// 同じページにあるイベント・暮らしも表示位置に合わせて案内する。
(() => {
  const tabs=document.getElementById('bottomNav');
  if(!tabs || !document.getElementById('homeMain'))return;
  const destinations={events:'events',localDesk:'life',life:'life'};
  const targets=Object.keys(destinations).map(id=>document.getElementById(id)).filter(Boolean);
  let queued=false;
  function update(){
    queued=false;
    const active=targets.find(el=>{
      const {top,bottom}=el.getBoundingClientRect();
      return top < innerHeight*.36 && bottom > innerHeight*.36;
    });
    const name=active?destinations[active.id]:'home';
    for(const a of tabs.querySelectorAll('a')){
      if(a.dataset.nav===name)a.setAttribute('aria-current',active?'location':'page');
      else a.removeAttribute('aria-current');
    }
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(update)}}
  addEventListener('resize',schedule);
  addEventListener('scroll',schedule,{passive:true});
  update();
})();
