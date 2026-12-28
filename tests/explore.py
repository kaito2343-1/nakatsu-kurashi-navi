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
    p.add_init_script("""Object.defineProperty(navigator,"geolocation",{value:{
      getCurrentPosition:(ok,fail)=>window.blockGeo?fail({code:1}):ok({coords:{latitude:33.606679,longitude:131.186427,accuracy:12}})}});""")
    el=p.locator
    requests=[]
    p.on('request',lambda r:requests.append(r.url))
    p.goto(base+'shops.html')
    expect(el('#showMap')).to_have_text('地図')
    assert not any('leaflet' in r or 'gsi.go.jp' in r for r in requests)
    el('#pictures').click()
    expect(el('#resultCount')).to_have_attribute('data-size','103')
    el('#directPhoto').check()
    expect(el('#resultCount')).to_have_attribute('data-size','10')
    expect(el('.mall-photo')).to_have_count(0)
    for i in (1,2087,2089,24404):
        figure=el(f'#facility-{i} .listing-photo')
        figure.scroll_into_view_if_needed()
        expect(figure.locator('img')).to_have_js_property('complete',True)
        assert figure.locator('img').evaluate('e=>e.naturalWidth>0')
        figure.locator('summary').click()
        expect(figure.locator('figcaption a')).to_have_count(2)
        expect(figure.locator('figcaption')).to_contain_text('CC BY-SA')
    p.emulate_media(reduced_motion='reduce')
    assert el('.place-card').first.evaluate('e=>getComputedStyle(e).animationName')=='none'
    el('#directPhoto').uncheck()
    el('#keywordInput').fill('アエナ')
    expect(el('.mall-photo')).to_contain_text('入居施設　イオンモール三光')
    expect(el('.listing-photo img')).to_have_attribute('src','photos/aeon.webp')
    el('#showMap').click()
    expect(el('#townMap')).to_be_hidden()
    expect(el('#mapTotal')).to_contain_text('ありません')
    el('#resetBtn').click()
    expect(el('#resultCount')).to_have_attribute('data-size','647')
    expect(el('#photoScope')).to_be_hidden()
    expect(el('.art-stamp small').first).to_have_text('イラスト')
    expect(el('#mapSelect option')).to_have_count(238)
    expect(el('.spot.grouped').first).to_be_visible()
    expect(el('#tileNote')).to_contain_text('取得できません')
    el('.spot.grouped').first.click(force=True)
    el('#mapSelect').select_option('22')
    expect(el('#mapDetail')).to_have_attribute('data-place','22')
    el('#mapDetail').click()
    expect(el('#placeTitle')).to_contain_text('中津城')
    el('#placeSheet [data-act=close]').click()
    expect(el('#placeSheet')).to_be_hidden()
    el('#fitAll').click()
    for width in [320,390,768,1280]:
        p.set_viewport_size({'width':width,'height':815})
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
    el('#nearby').click()
    expect(el('#nearNote')).to_contain_text('推定誤差は約12m')
    assert p.evaluate('[10,27,31,810,4050,4052].every(id=>Number.isFinite(state.distances.get(id)))')
    el('#rangeKm').select_option('0.5')
    expect(el('.card-title').first).to_contain_text('中津城')
    assert p.evaluate('getFilteredFacilities().every(f=>state.distances.get(f.id)<=0.5)')
    assert 0 < el('#mapSelect option').count() < 238
    el('#nearby').click()
    expect(el('#rangeKm')).to_be_hidden()
    expect(el('#mapSelect option')).to_have_count(238)
    el('#showMap').click()
    expect(el('#mapPanel')).to_be_hidden()
    p.goto(base+'shops.html?map=1')
    expect(el('.spot.grouped').first).to_be_visible()
    el('#mapSelect').select_option('22')
    el('.spot[title^="中津城（"]').click()
    expect(el('#mapDetail')).to_be_focused()
    assert not errors, errors
    print('Photo source, empty map, 238 places, selection, detail, radius, reset, offline tiles, 4 widths OK')
    browser.close()
