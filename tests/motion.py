"""Motion opt-in and reduced-motion checks. No third-party traffic."""
from threading import Thread
import os
from playwright.sync_api import sync_playwright, expect
from public_site import Handler, Server
with Server(('127.0.0.1',0), Handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    b=getattr(pw,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    for reduced in ('no-preference','reduce'):
        p=b.new_page(viewport=dict(width=390,height=844),reduced_motion=reduced,service_workers='block')
        p.route('https://**',lambda r:r.abort())
        p.add_init_script("""window.effects=[];
        document.addEventListener('animationstart', e=>effects.push(e.animationName));
        const start=Element.prototype.animate;
        Element.prototype.animate=function(...args){
          effects.push(this.matches('.j-title')?'heading':this.closest('#dates')?'event':this.closest('.fav-btn')?'star':'other');
          return start.apply(this,args)
        };""")
        p.clock.set_fixed_time('2026-12-24T03:00:00Z')
        p.goto(base)
        expect(p.locator('#dynamicFacilitiesStatus')).to_be_attached(timeout=15000)
        p.locator('[data-offset=weekend]').click()
        expect(p.locator('#localDay')).to_contain_text('12/26')
        p.evaluate('()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))')
        home=p.evaluate('effects')
        p.goto(base+'shops.html')
        expect(p.locator('#dynamicFacilitiesStatus')).to_be_attached(timeout=15000)
        p.locator('.fav-btn').first.click()
        expect(p.locator('.fav-btn').first).to_have_attribute('aria-pressed','true')
        p.evaluate('()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))')
        if reduced == "no-preference":
            p.wait_for_function("effects.includes('saveRipple')",timeout=3000)
        checks=home+p.evaluate('effects')
        print(b.browser_type.name,reduced,checks[:15],flush=True)
        for item in ['nakatsuRule','nakatsuCastle','nakatsuSun','nakatsuTitle','heading','event','star','saveRipple']:
            assert (item in checks)==(reduced=='no-preference'),item
        p.close()
    b.close()
