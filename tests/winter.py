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
    p.clock.set_fixed_time("2027-01-01T03:00:00Z")
    p.goto(base)
    p.locator('#winterShops summary').click()
    import json,gzip
    from pathlib import Path
    rows=json.load(gzip.open(Path(__file__).resolve().parents[1]/'listings.bin'))
    ids={str(f['id']) for f in rows if f.get('special') and '2026-12-31' in f['special']['days']}
    links=p.locator('#winterShops a').evaluate_all("links=>links.map(a=>new URL(a.href).searchParams.get('place'))")
    assert len(links)==len(set(links)) and ids<=set(links)
    p.locator('#winterLocal summary').click()
    expect(p.locator('#winterLocal dt')).to_have_count(5)
    p.locator('#winterShops a[href$="2034"]').click()
    sheet=p.locator('#placeSheet')
    expect(sheet).to_contain_text('年末年始休業')
    expect(sheet).to_contain_text('本日休み')
    expect(sheet).to_contain_text('公式案内')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    results=p.evaluate("""() => {
      const check=(id,date)=>getOpenStatus(facilities.find(f=>f.id===id),Date.parse(date+'+09:00')).state;
      const cases=[
        [7174,'2026-12-31T15:00','unknown'],[7175,'2027-01-01T12:00','closed'],
        [4001,'2026-12-31T20:29','open'],[4001,'2026-12-31T20:30','closed'],
        [4003,'2027-01-01T21:30','closed'],[90003,'2026-12-31T12:00','closed'],
        [2008,'2027-01-02T16:59','closed'],[2008,'2027-01-02T17:00','open'],
        [2008,'2027-01-03T11:00','open'],[2008,'2027-01-05T23:59','open'],[2008,'2027-01-06T00:00','unknown'],[15,'2027-01-01T14:30','closed'],
        [26001,'2027-01-04T11:00','open'],[26002,'2027-01-06T10:30','closed'],
        [26001,'2027-01-11T11:00','open'],[26001,'2027-01-12T11:00','closed'],
        [2034,'2026-12-30T08:59','closed'],[2034,'2026-12-30T09:00','open'],
        [2036,'2026-12-31T20:00','closed'],[2036,'2027-01-03T21:59','open'],
        [2032,'2027-01-01T19:59','open'],[2032,'2027-01-02T20:00','closed'],
        [3035,'2026-12-30T23:59','open'],[3036,'2027-01-01T09:59','closed'],
        [3036,'2027-01-01T10:00','open'],[4079,'2027-01-04T20:29','open'],
        [4079,'2027-01-04T20:30','closed'],[4079,'2027-01-05T11:00','closed'],
        [6109,'2027-01-01T10:59','closed'],[6109,'2027-01-01T11:00','open'],
        [2029,'2026-12-31T19:00','closed'],[2029,'2027-01-01T10:00','open'],
        [6003,'2027-01-04T19:59','open'],[6003,'2027-01-04T20:00','closed'],
        [2011,'2027-01-07T14:30','closed'],[2011,'2027-01-07T15:00','closed'],
        [2011,'2027-01-07T16:59','closed'],[2011,'2027-01-07T17:00','open'],
        [809,'2027-01-03T15:00','open'],[809,'2027-01-04T00:59','open'],
        [809,'2027-01-01T01:00','closed'],[27002,'2027-01-01T12:00','closed'],
        [25001,'2027-01-01T12:00','open'],[25002,'2027-01-04T22:59','open'],
        [25003,'2027-01-01T12:00','closed'],[25003,'2027-01-04T09:30','open'],
        [2034,'2027-12-30T09:00','closed']
      ];
      return cases.filter(([i,d,s])=>check(i,d)!==s);
    }""")
    assert not results,results
    p.clock.set_fixed_time("2027-01-06T01:00:00Z")
    p.goto(base)
    for key in ('#winterLocal','#winterShops'): expect(p.locator(key)).to_be_hidden()
    p.goto(base+"shops.html?place=2034")
    expect(sheet).to_be_visible()
    expect(sheet).not_to_contain_text('年末年始のご案内')
    assert not errors,errors
    print('45 time checks and holiday UI passed')
    browser.close()
