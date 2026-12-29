"""Public journeys with simulated positions, isolated analytics and no account writes."""
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from public_site import Handler, Server
with Server(('127.0.0.1',0),Handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    browser=getattr(pw,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    ctx=browser.new_context(service_workers='block',viewport={'width':390,'height':844},locale='ja-JP')
    p=ctx.new_page()
    errors=[]
    p.set_default_timeout(9000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append(r.url) if r.url.startswith(base) and r.status>=400 else None)
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    import json
    for slug in ('cafe','nakadono','market'):
        p.goto(base)
        p.locator("#timeGuides summary").click()
        p.locator(f'a[href="{slug}.html"]').first.click()
        expect(p.locator('#guide h1')).to_be_visible()
        rows=p.locator('#guide .guide-list a')
        shops=p.locator('#guide .guide-panel a.guide-link')
        expect(rows).to_have_count(4)
        expect(shops).to_have_count(4)
        data=json.loads(p.locator('script[type="application/ld+json"]').first.text_content())
        assert len(data['itemListElement'])==4
        for i,width in enumerate((320,390,768,1280)):
            p.set_viewport_size(dict(width=width,height=844))
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
            anchor=rows.nth(i).get_attribute('href')
            rows.nth(i).click()
            expect(p).to_have_url(base+slug+'.html'+anchor)
            href=shops.nth(i).get_attribute('href')
            assert data['itemListElement'][i]['url'].endswith('/'+href)
            shops.nth(i).click()
            expect(p).to_have_url(base+href)
            p.goto(base+slug+'.html')
    assert not errors,errors
    browser.close()
