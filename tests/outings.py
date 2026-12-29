"""Public journeys for plans, calendar export and landmark sorting. No external writes."""
import os
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from public_site import Server, Handler

with Server(('127.0.0.1',0),Handler) as server, sync_playwright() as w:
    Thread(target=server.serve_forever, daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    b=getattr(w,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    ctx=b.new_context(service_workers='block', viewport={'width':390,'height':844},locale='ja-JP',
                      reduced_motion='reduce',timezone_id='Asia/Tokyo')
    ctx.set_default_timeout(9000)
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    ctx.add_init_script("""window.gpsCalls=0;
        Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:ok=>{
          window.gpsCalls++;
          window.reply=()=>ok({coords:{latitude:33.606679,longitude:131.186427,accuracy:9}});
        }}})""")
    errors=[]
    def page():
        tab=ctx.new_page()
        tab.clock.set_fixed_time('2026-12-27T03:00:00Z')
        tab.on('pageerror',lambda e:errors.append(str(e)))
        return tab
    p=page()
    el=p.locator
    def fits():
        for width in (320,390,768,1024,1366):
            p.set_viewport_size(dict(width=width,height=844))
            assert p.evaluate("""()=>document.documentElement.scrollWidth<=innerWidth &&
              [...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth+1)"""),(width,p.url)
        p.set_viewport_size(dict(width=390,height=844))

    p.goto(base)
    expect(el('#homeCategoryRail a[data-size]').first).to_have_attribute('data-size','647')
    for link in el('.daily a').all():
        expect(link).to_be_in_viewport()
    el('#weekLink').click()
    expect(el('.day-picks [data-offset="weekend"]')).to_have_attribute('aria-pressed','true')
    star=el('.plan-star').first
    star.click()
    expect(star).to_have_attribute('aria-pressed','true')
    expect(el('#nextPlan')).to_contain_text('今日の予定')
    el('#allDates').click()
    el('#eventWord').fill('障がい者')
    star.click()
    expect(el('.plan-picker option')).to_have_count(6)
    expect(el('.plan-picker [value="2027-02-16"]')).to_have_count(0)
    fits()
    p.keyboard.press('Escape')
    expect(el('.plan-picker')).to_have_count(0)
    el('#eventWord').fill('鉄道')
    star.click()
    el('.plan-picker select').select_option('2027-01-02')
    el('.plan-picker button').first.click()
    expect(el('#planCount')).to_contain_text('2件')
    el('#planCount').click()
    expect(el('#agenda .ticket')).to_have_count(2)
    expect(el('.ticket time').last).to_have_attribute('datetime','2027-01-02')
    fits()
    with p.expect_download() as result:
        el('.ticket').last.locator('button').first.click()
    raw=result.value.path().read_bytes()
    assert all(len(line)<=75 for line in raw.split(b'\r\n'))
    event=raw.replace(b'\r\n ',b'').decode('utf-8')
    assert 'DTSTART;VALUE=DATE:20270102\r\nDTEND;VALUE=DATE:20270103' in event
    assert 'SUMMARY:新春・鉄道おもちゃパーク' in event and 'URL:https://ayumukunchi.com/' in event
    print('Day-specific stars, closures, saved view and folded UTF-8 calendar OK',flush=True)

    other=page()
    other.goto(base)
    expect(other.locator('#nextPlan')).to_contain_text('今日の予定')
    el('.ticket').first.locator('button').last.click()
    expect(other.locator('#nextPlan')).to_contain_text('鉄道')
    expect(other.locator('.plan-star').first).to_have_attribute('aria-pressed','false')
    other.close()
    el('.collection a').first.click()
    expect(el('#noResult')).to_be_visible()
    el('.starters a').first.click()
    expect(el('#resultCount')).to_contain_text('飲食店')
    p.goto(base+'shops.html?place=22')
    el('[data-act="favorite"]').click()
    el('.search-near').click()
    expect(el('#landmark')).to_have_attribute('aria-pressed','true')
    expect(el('#cardList .place-preview').first).to_contain_text('出発地')
    assert p.evaluate("""()=>{
      const r=getFilteredFacilities(), d=r.map(f=>state.distances.get(f.id));
      return gpsCalls===0 && state.originId===22 && r.length===facilities.filter(f=>f.point && f.id!==22).length && !r.some(f=>f.id===22) &&
        d.every((v,i)=>Number.isFinite(v) && (!i||v>=d[i-1]));
    }""")
    el('#rangeKm').select_option('0.5')
    assert p.evaluate("getFilteredFacilities().length>0 && getFilteredFacilities().every(f=>state.distances.get(f.id)<=0.5)")
    el('#showMap').click()
    expect(el('#mapSelect option')).to_have_count(p.evaluate('getFilteredFacilities().length'))
    el('#showMap').click()
    el('#clearOrigin').click()
    expect(el('#rangeWrap')).to_be_hidden()
    expect(el('#resultCount')).to_have_attribute('data-size','647')
    assert 'around=' not in p.url
    p.goto(base)
    el('.j-nav a').first.click()
    el('#nearby').click()
    el('#landmark').click()
    expect(el('#originOptions [data-origin="22"]')).to_have_count(1)
    expect(el('#originOptions h3').first).to_have_text('お気に入りから')
    fits()
    el('[data-origin="2089"]').click()
    p.evaluate('reply()')
    expect(el('#nearNote')).to_contain_text('耶馬溪橋')
    assert p.evaluate("gpsCalls===1 && state.originId===2089 && !JSON.stringify(localStorage).includes('33.606679')")
    fits()
    p.reload()
    expect(el('#nearNote')).to_contain_text('耶馬溪橋')
    assert p.evaluate("gpsCalls===0")
    el('#resetBtn').click()
    expect(el('#landmark')).to_have_attribute('aria-pressed','false')
    p.goto(base+'shops.html?around=invalid')
    expect(el('#nearNote')).to_contain_text('確認できません')
    expect(el('#resultCount')).to_have_attribute('data-size','647')
    print('Source, favorites, radius, map, GPS race, bad input and 5 widths OK',flush=True)

    p.goto(base+'favorites.html')
    expect(el('#agenda')).to_be_visible()
    expect(el('#placeTotal')).to_have_text('1件')
    el('.collection a').first.click()
    expect(el('#cardList .card-title')).to_contain_text('中津城')
    el('.collection a').last.click()
    p.clock.set_fixed_time('2027-01-02T15:00:00Z')
    p.reload()
    expect(el('#planTotal')).to_have_text('0件')
    expect(el('#agenda summary')).to_contain_text('過去の予定 1件')
    el('#agenda summary').click()
    el('.ticket button').click()
    expect(el('#agenda .ticket')).to_have_count(0)
    assert p.evaluate("localStorage.nakatsu_kurashi_navi_favorites")== '[22]'
    p.evaluate("""localStorage.nakatsu_plans_v1=JSON.stringify([{title:'<img src=x>',venue:'a',day:'2027-01-03',url:'javascript:alert(1)'}])""")
    p.reload()
    expect(el('#agenda .ticket,#agenda img')).to_have_count(0)
    expect(el('#agenda')).to_contain_text('読み込めません')
    p.goto(base)
    el('.plan-star').first.click()
    expect(el('#toast')).to_contain_text('保存できません')
    assert p.evaluate("localStorage.nakatsu_plans_v1.includes('javascript:')")
    p.evaluate("()=>{localStorage.removeItem('nakatsu_plans_v1');Storage.prototype.setItem=()=>{throw Error('denied')}}")
    el('.plan-star').first.click()
    expect(el('.plan-star').first).to_have_attribute('aria-pressed','false')
    assert not errors,errors
    print('Cross-tab, date rollover, independent store, malformed and blocked storage OK',flush=True)
    b.close()
