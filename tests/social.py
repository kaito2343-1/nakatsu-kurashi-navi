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
    for path in ('ig.html','season.html','market.html'):
        p.goto(base+path)
        print(path,p.evaluate("Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)"),'ms local DOM')
        for field in ('title','image'):
            assert p.locator(f'meta[property="og:{field}"]').get_attribute('content')
        for width in (320,390,768,1280):
            p.set_viewport_size(dict(width=width,height=844))
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(path,width)
        if path=='ig.html':
            expect(p.locator('.quick a')).to_have_count(4)
            expect(p.locator('main')).not_to_contain_text('647件')
        if path=='season.html':
            for img in p.locator('img').all():
                img.scroll_into_view_if_needed()
                p.wait_for_function('el=>el.naturalWidth===960',arg=img.element_handle())
    assert not errors,errors
    browser.close()
