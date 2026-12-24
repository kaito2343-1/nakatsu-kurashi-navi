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
    import json,re
    def mock(r):
        if not r.request.url.startswith('https://www.jma.go.jp/bosai/'):return r.abort()
        stamp="2026-12-24T12:00:00+09:00"
        def series(**kw):
            return dict(timeDefines=[stamp],areas=[dict(area=dict(code="440020"),**kw)])
        body=stamp if '.txt' in r.request.url else json.dumps(
            [dict(reportDatetime=stamp,timeSeries=[series(weathers=['雨']),series(pops=['70'])])]
            if 'forecast' in r.request.url else {'20261224120000':{'temp':[0,0]}})
        r.fulfill(body=body,headers={'Access-Control-Allow-Origin':'*'})
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else mock(r))
    p.clock.set_fixed_time('2026-12-24T03:02:00Z')
    p.goto(base)
    el=p.locator
    expect(el('#tTemp')).to_have_text('0.0℃')
    expect(el('#tPop')).to_have_text('降水確率 70%（12〜18時）')
    expect(el('#tPlan')).to_have_attribute('href','family.html')
    expect(el('#tOpen')).to_have_text(re.compile('営業中の目安 [1-9][0-9]*件'))
    expect(el('#tAlert')).to_be_visible()
    if os.getenv('SHOTS'):p.screenshot(path='/tmp/today.png')
    el('[data-offset="1"]').click()
    el('#tEvents').click()
    expect(el('#eventDay')).to_have_value('2026-12-24')
    n=p.evaluate('facilities.filter(f=>getOpenStatus(f).state==="open").length')
    el('#tOpen').click()
    expect(el('#resultCount')).to_contain_text(str(n)+'件')
    expect(el('#cardList')).to_be_visible()
    p.goto(base)
    el('#tPay').click()
    expect(el('#resultCount')).to_contain_text('25件')
    assert p.evaluate('getFilteredFacilities().every(f=>!f.reviewed && getOpenStatus(f).state==="unknown")')
    p.clock.set_fixed_time('2027-01-08T03:00:00Z')
    p.goto(base)
    expect(el('#tObs')).to_have_text('観測値未取得')
    expect(el('#tPop')).to_contain_text('気象庁')
    expect(el('#tAlert')).to_be_hidden()
    expect(el('#tPay')).to_be_hidden()
    assert not errors,errors
    browser.close()
