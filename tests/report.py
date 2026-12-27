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
    calls=[]
    p.on('request',lambda r:calls.append(r.url))
    p.goto(base+'report.html')
    fields=p.locator('input')
    for i,value in enumerate(['<b>店舗</b>','n601','2026-12-20','2026-12-01','1200','0']):
        fields.nth(i).fill(value)
    submit=p.locator('form button').first
    submit.click()
    expect(p.locator('article')).to_be_hidden()
    fields.nth(3).fill('2026-12-21')
    submit.click()
    expect(p.locator('article')).to_be_visible()
    expect(p.locator('article h2')).to_have_text('<b>店舗</b> 様')
    assert p.locator('td').all_text_contents()==['1,200 回','0 回','未確認']
    for w in [320,390,768,1280]:
        p.set_viewport_size(dict(width=w,height=844))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.emulate_media(media='print')
    expect(p.locator('form')).to_be_hidden()
    expect(p.locator('article')).to_be_visible()
    p.emulate_media(media='screen')
    p.locator('#clear').click()
    expect(p.locator('article')).to_be_hidden()
    assert calls==[base+'report.html'] and not errors,(calls,errors)
    browser.close()
