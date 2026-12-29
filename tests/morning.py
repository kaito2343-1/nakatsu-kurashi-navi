"""Main search, attribution, small screens and the no-network fallback."""
import os
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from public_site import Handler, Server

with Server(('127.0.0.1',0),Handler) as s,sync_playwright() as w:
    Thread(target=s.serve_forever,daemon=True).start()
    b=w.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
    page=b.new_page(viewport={'width':390,'height':844},service_workers='block',locale='ja-JP',timezone_id='Asia/Tokyo')
    base=f'http://127.0.0.1:{s.server_port}/'
    el=page.locator
    page.set_default_timeout(7000)
    requests=[]
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page.clock.set_fixed_time('2026-12-29T01:00:00Z')
    page.goto(base)
    expect(el('#today time')).to_contain_text('12月29日')
    expect(el('#homeCategoryRail a[data-size]').first).to_be_attached()
    for width in [320,360,375,390,430,530,700,701,760,850,880,960,961,1024,1280,1440]:
        page.set_viewport_size(dict(width=width,height=800))
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
        expect(el('#homeKeyword')).to_be_in_viewport()
        expect(el('.daily a').first).to_be_in_viewport()
    page.set_viewport_size(dict(width=390,height=844))
    el('.weather summary').click()
    expect(el('#tObs')).to_be_visible()
    el('.weather summary').press('Escape')
    expect(el('#tObs')).to_be_hidden()
    search=el('#homeKeyword')
    search.fill('中津城')
    # A candidate must receive taps even where the category links sit underneath.
    expect(el('#homeMatches a').nth(1)).to_be_visible()
    assert el('#homeMatches a').evaluate_all('''rows=>rows.every(a=>{
        const r=a.getBoundingClientRect();
        return [.2,.5,.8].every(x=>a.contains(document.elementFromPoint(r.x+r.width*x,r.y+r.height/2)))
    })''')
    search.fill('ミスド')
    item=el('#homeMatches a').first
    expect(item).to_contain_text('ミスタードーナツ')
    expect(item.locator('small')).not_to_be_empty()
    search.press('ArrowDown')
    expect(item).to_be_focused()
    item.press('Escape')
    expect(el('#homeMatches')).to_be_hidden()
    expect(search).to_be_focused()
    search.fill('<img src=x>')
    expect(el('#homeMatches')).to_be_hidden()
    assert not el('#homeMatches img').count()
    search.fill('ラフィネ')
    expect(item).to_contain_text('ラフィネ')
    assert not any('ラフィネ' in url or '%E3%83%A9%E3%83%95' in url for url in requests)
    item.click()
    sheet=el('#placeSheet')
    expect(sheet).to_be_visible()
    expect(sheet).to_contain_text('受付終了19:00')
    expect(sheet).not_to_contain_text('最終受付は19:30。')
    expect(sheet.locator('.sheet-bar')).to_contain_text('リラクゼーション')
    sheet.locator('[data-act=close]').click()
    expect(sheet).to_be_hidden()
    el('#holidayGuide').click()
    expect(el('#winterShops a').first).to_be_visible()
    el('#bottomNav a[data-nav=home]').click()
    el('#bottomNav a[data-nav=life]').click()
    expect(el('#localDesk h2')).to_be_in_viewport()
    page.goto(base+'#walk')
    expect(el('#walk a').first).to_be_visible()
    page.goto(base+'ig.html')
    expect(el('.quick a')).to_have_count(4)
    assert not any(s in url for s in ('hinode','twilight') for url in requests)
    assert not errors,errors
    b.close()
    print('16 widths, autocomplete, detail, keyboard, weather, holidays, anchors and image removal OK')
