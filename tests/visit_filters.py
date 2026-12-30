"""Isolated regression checks for the public Pages build; never call Google or a live account."""
from datetime import datetime
import gzip, json, os, sys, tempfile
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from build_pages import render
from instagram_feed import generate, JST
from import_dot import decision

origin = 'https://nakatsu-navi.pages.dev'
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    out = Path(tmp)/'public'
    render(out, origin, False)
    rows = {r['id']:r for r in json.loads(gzip.decompress((out/'listings.bin').read_bytes()))}
    assert rows[808]['temporaryNotice']['end'] is None
    assert decision(rows[808],dict(field='hours',after='11:00〜22:00'),None,None)=='closure_review'
    assert rows[620]['instagram'].endswith('/hinodegrill/')
    assert 'Instagram @hinodegrill' in (out/'places/620.html').read_text()
    for i in (709,710,2002,2003,2004,2005,2015,2034,2036,6163):
        info=rows[i]['visitInfo']
        html=(out/f'places/{i}.html').read_text()
        assert info['checked']=='2026-12-30' and info['source']==rows[i]['officialUrl']
        assert info['checked'] in html and (info.get('parking') or info['reservation']) in html
    for day in ('2026-12-30','2027-01-01','2027-01-05','2027-01-06'):
        feed=generate(out,origin,datetime.fromisoformat(day).replace(tzinfo=JST))
        assert feed['schema_version']=='1.2' and not any(x['id']=='shop_808' for x in feed['shops'])
        assert any(x['id']=='feature_closures_2026' for x in feed['features']) == (day<='2027-01-05')
        assert any(x['id']=='shop_22' for x in feed['shops']) == (day>'2027-01-01')
    print('Verified fields, unchanged IDs, holiday feed and expiry OK',flush=True)

    b=pw.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
    page=b.new_page(viewport={'width':390,'height':844},service_workers='block',timezone_id='America/New_York',reduced_motion='reduce')
    errors=[]
    def route(r):
        url=urlsplit(r.request.url)
        if url.netloc!='nakatsu-navi.pages.dev':return r.abort()
        f=out/url.path.lstrip('/')
        if f.is_dir():f=f/'index.html'
        elif not f.suffix:f=f.with_suffix('.html')
        return r.fulfill(path=f) if f.is_file() else r.fulfill(status=404,body='')
    page.route('**/*',route)
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.add_init_script("""Object.defineProperty(navigator,'webdriver',{value:false});
        localStorage.setItem('nakatsu:analytics:v1','yes');
        localStorage.setItem('nakatsu_kurashi_navi_favorites','[22,2003,2015,808,6002]');
        window.gpsCalls=0;
        Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(ok){
          window.gpsCalls++;ok({coords:{latitude:33.606679,longitude:131.186427,accuracy:8}});
        }}});
    """)
    page.clock.set_fixed_time('2026-12-30T03:00:00Z')
    el=page.locator
    page.goto(origin+'/shops')
    expect(el('#facility-22')).to_have_count(1)
    assert not page.evaluate('gpsCalls')
    assert page.evaluate("""() => {
      const result=(id,d)=>getOpenStatus(facilities.find(f=>f.id===id),Date.parse(d+':00+09:00'));
      return [[22,'2026-12-31T12:00','open'],[22,'2027-01-01T12:00','closed'],
        [22,'2027-01-02T12:00','open'],[6002,'2026-12-29T12:00','open'],
        [6002,'2026-12-30T12:00','closed'],[6002,'2027-01-03T16:59','closed'],
        [6002,'2027-01-04T09:00','open'],[6002,'2027-01-04T17:00','closed'],
        [6002,'2027-01-05T12:00','open'],[808,'2027-02-04T12:00','closed'],
        [4078,'2026-12-30T11:30','closed']].every(([id,d,s])=>result(id,d).state===s)
        && result(6002,'2027-01-04T11:00').hours.includes('レストラン休業')
        && result(22,'2027-01-01T11:00').hours.includes('庭園');
    }""")
    el('#hasParking').check()
    expect(el('#facility-2034 .access-line')).to_contain_text('265台')
    el('#booking').select_option('seat')
    expect(el('.place-card')).to_have_count(1)
    expect(el('#facility-27002')).to_be_visible()
    el('#hasParking').uncheck()
    el('#booking').select_option('pickup')
    expect(el('#facility-2015')).to_be_visible()
    expect(el('#facility-6163')).to_have_count(0)
    el('#booking').select_option('walkin')
    expect(el('#facility-6163')).to_be_visible()
    el('#resetBtn').click()
    expect(el('#booking')).to_have_value('')
    el('#hasParking').check()
    el('#nearby').click()
    assert page.evaluate("""() => {
      const rows=getFilteredFacilities();
      return rows.length>1 && gpsCalls===1 && rows.every((f,i)=>f.visitInfo?.parking && state.distances.has(f.id)
        && (!i || state.distances.get(rows[i-1].id)<=state.distances.get(f.id)));
    }""")
    el('#resetBtn').click()
    el('#keywordInput').fill('private_12345')
    el('#keywordInput').press('Enter')
    assert page.evaluate(r"""() => dataLayer.some(e=>e[1]==='directory_search' && e[2].result_state==='empty')
        && dataLayer.some(e=>e[1]==='directory_filter')
        && !/private_12345|33\.606679|131\.186427/.test(JSON.stringify(dataLayer))""")
    el('#resetBtn').click()
    el('#keywordInput').fill('伊藤課長')
    expect(el('#facility-808 .place-state')).to_have_text('休業中')
    el('#openNowToggle').check()
    expect(el('#facility-808')).to_have_count(0)
    print('JST boundaries, filters, distance order and analytics privacy OK',flush=True)
    page.goto(origin+'/favorites')
    expect(el('.card-title').first).to_contain_text('道の駅やまくに')
    el('#savedOrder').select_option('open')
    expect(el('.place-state').first).to_have_class('place-state is-open')
    el('#hasParking').check()
    expect(el('#facility-2015')).to_have_count(0)
    for width in (320,390,768,1280):
        page.set_viewport_size({'width':width,'height':820})
        assert page.evaluate('innerWidth>=document.documentElement.scrollWidth')
    page.goto(origin+'/#events')
    el('#tomorrowLink').click()
    expect(el('#eventDay')).to_have_value('2026-12-31')
    page.clock.set_fixed_time('2027-01-01T01:00:00Z')
    page.goto(origin+'/places/22')
    expect(el('.visit-alert')).to_contain_text('庭園')
    page.clock.set_fixed_time('2027-01-01T15:00:00Z')
    page.evaluate('window.dispatchEvent(new Event("pageshow"))')
    expect(el('.visit-alert')).to_be_hidden()
    assert not errors,errors
    print('Saved order, tomorrow shortcut, responsive layout and return to normal time OK')
    b.close()
