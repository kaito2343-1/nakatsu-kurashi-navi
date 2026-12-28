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
    expect(el('#dynamicFacilitiesStatus')).to_be_attached()
    def height():
        return el('.place-card').first.evaluate('e=>Math.round(e.getBoundingClientRect().height)')
    full=height()
    el('#compactView').click()
    expect(el('#compactView')).to_have_attribute('aria-pressed','true')
    small=height()
    assert small<full*.7,(full,small)
    print('390px first card height',full,small,flush=True)
    for width in [320,390,768,1280]:
        p.set_viewport_size(dict(width=width,height=844))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        el('#facility-1 summary').click()
        expect(el('#facility-1 figcaption')).to_contain_text('CC BY-SA')
        el('#facility-1 summary').click()
    p.set_viewport_size(dict(width=390,height=844))
    star=el('#facility-1 .fav-btn')
    star.click()
    expect(star).to_have_attribute('aria-pressed','true')
    el('#facility-1 .card-title a').click()
    expect(el('#placeSheet')).to_be_visible()
    el('#placeSheet [data-act=close]').click()
    el('#moreResults').click()
    expect(el('.place-card')).to_have_count(48)
    p.reload()
    expect(el('#compactView')).to_have_attribute('aria-pressed','true')
    expect(star).to_have_attribute('aria-pressed','true')
    el('#keywordInput').fill('セイムス')
    el('#searchBtn').click()
    expect(el('#resultCount')).to_have_attribute('data-size','2')
    p.emulate_media(reduced_motion='reduce')
    el('#cardView').click()
    expect(el('#cardView')).to_have_attribute('aria-pressed','true')
    expect(el('#resultCount')).to_have_attribute('data-size','2')
    expect(el('.card-actions').first).to_be_visible()
    p.wait_for_timeout(350)
    assert not p.evaluate("document.querySelector('#cardList').getAnimations({subtree:true}).length")
    assert not errors,errors
    browser.close()
