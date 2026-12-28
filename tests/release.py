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
    p.clock.set_fixed_time('2026-12-24T03:00:00Z')
    p.goto(base)
    el('.town-menu summary').click()
    expect(el('.town-menu nav')).to_be_visible()
    p.keyboard.press("Escape")
    expect(el('.town-menu nav')).to_be_hidden()
    el('[data-offset=weekend]').click()
    expect(el('#localDay')).to_contain_text('12/26')
    expect(el('#localDay')).to_contain_text('12/27')
    expect(el('#dates')).not_to_contain_text('周防灘')
    el('[data-offset="1"]').click()
    expect(el('#localDay')).to_contain_text('12/25')
    el('[data-offset="0"]').click()
    expect(el('#localDay')).to_contain_text('12/24')
    el('#homeKeyword').fill('から揚げ')
    el('.j-search button').click()
    expect(el('#cardList')).to_contain_text('ぶんごや')
    for query,name in [('中津城','中津城（奥平'),('らーめん','ラーメン'),('中津駅 カフェ','スターバックス'),('から揚げ','ぶんごや'),('市役所 三光','三光支所')]:
        el('#keywordInput').fill(query)
        expect(el('#cardList')).to_contain_text(name)
    el('#keywordInput').fill('"<img src=x onerror=alert(1)> *[(')
    expect(el('#noResult')).to_be_visible()
    assert not el('#activeFilterSummary img').count()
    el('#resetBtn').click()
    el('#reviewOnly').check()
    expect(el('#resultCount')).to_have_attribute('data-size','371')
    el('#nearby').click()
    expect(el('#resultCount')).to_have_attribute('data-size','207')
    expect(el('.card-title').first).to_contain_text('中津城')
    assert p.evaluate("""() => {
      const d=getFilteredFacilities().map(f=>state.distances.get(f.id));
      return d.every((x,i)=>Number.isFinite(x) && (!i||x>=d[i-1])) &&
        ![location.href,JSON.stringify(localStorage),JSON.stringify(history.state)].some(x=>x.includes('33.606679'))
    }""")
    el('#moreResults').click()
    expect(el('.card')).to_have_count(48)
    el('#resetBtn').click()
    expect(el('#resultCount')).to_have_attribute('data-size','647')
    p.evaluate("window.blockGeo=true")
    el('#nearby').click()
    expect(el('#nearNote')).to_contain_text('取得できません')
    expect(el('#nearby')).to_be_enabled()
    p.goto(base+'shops.html?place=9001')
    expect(el('#placeTitle')).to_contain_text('本庁舎')
    el('#placeSheet a[href*="category="]').click()
    expect(el('#resultCount')).to_contain_text('生活')
    p.goto(base+'shops.html?place=603')
    expect(el('#placeSheet')).to_contain_text('掲載内容は未確認')
    expect(el('#placeSheet')).not_to_contain_text('掲載情報を確認済み')
    p.goto(base+'shops.html?place=6003')
    expect(el('#placeTitle')).to_contain_text('珈琲館')
    assert p.evaluate("""() => {
      const f=facilities.find(f=>f.id===6003);
      const status=hhmm=>getOpenStatus(f,Date.parse('2026-12-24T'+hhmm+':00+09:00')).state;
      return status('18:29')==='open' && status('18:30')==='closed'
    }""")
    root=Path(__file__).resolve().parents[1]
    files=[x for x in root.rglob('*.html') if 'ui-v' not in x.name and not x.name.startswith('google')]
    if os.getenv('FAST'):files=[x for x in files if x.parent==root or x.name in ('22.html','index.html')]
    for f in files:
        path=f.relative_to(root).as_posix()
        assert p.goto(base+path).ok
        if path in ('index.html','favorites.html','shops.html','rankings.html'):
            p.wait_for_function("document.querySelector('#dynamicFacilitiesStatus')")
        for width in (320,390,768,1440):
            p.set_viewport_size({'width':width,'height':820})
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(path,width)
    assert not errors,errors
    print(browser.browser_type.name,len(files),'pages x 4 widths, search, weekend, favorites alias, location permission/denial, input safety, last orders OK')
    browser.close()
