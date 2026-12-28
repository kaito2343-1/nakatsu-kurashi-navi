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
    el=p.locator
    p.goto(base+'shops.html')
    expect(el('#facility-1')).to_be_visible()
    el('#keywordInput').fill('ミスド')
    expect(el('#nameMatches a').first).to_contain_text('ミスター')
    el('#nameMatches a').first.click()
    expect(el('#placeSheet')).to_be_visible()
    el('#placeSheet [data-act=close]').click()
    el('#keywordInput').fill('なかつえき')
    expect(el('#nameMatches a').first).to_contain_text('中津駅')
    el('#keywordInput').press('ArrowDown')
    expect(el('#nameMatches a').first).to_be_focused()
    el('#resetBtn').click()
    expect(el('#facility-1')).to_be_visible()
    el('#galleryView').click()
    expect(el('.is-gallery .listing-photo')).to_have_count(10)
    expect(el('.is-gallery .mall-photo')).to_have_count(0)
    for width in (320,390,768,1280):
        p.set_viewport_size(dict(width=width,height=800))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
    el('.listing-photo img').first.click()
    expect(el('#placeSheet')).to_be_visible()
    el('#placeSheet [data-act=close]').click()
    el('#cardView').click()
    expect(el('#pictures')).to_have_attribute('aria-pressed','false')
    expect(el('.place-card')).to_have_count(24)
    assert not errors,errors
    browser.close()
