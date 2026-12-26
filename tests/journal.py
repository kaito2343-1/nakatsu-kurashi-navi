"""Home feature links and event dates with network isolated."""
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from public_site import Handler, Server
import os

with Server(("127.0.0.1",0),Handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}/"
    b=getattr(p,os.getenv("ENGINE","chromium")).launch(executable_path=os.getenv("BROWSER_PATH"))
    page=b.new_page(viewport={"width":390,"height":844},service_workers="block",locale="ja-JP")
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.clock.set_fixed_time("2026-12-24T01:00:00Z")
    page.goto(origin)
    el=page.locator
    expect(el("#homeCategoryRail small").first).to_have_text("629件")
    assert el(".stories img").evaluate_all("imgs=>imgs.every(i=>i.naturalWidth>0)")
    for target in ('yabakei.html','shops.html?place=2089','#walk'):
        el('.story-switch button').last.click()
        expect(el('.cover')).to_have_attribute('href',target)
        expect(el('.cover img')).to_have_js_property('complete',True)
        assert el('.cover img').evaluate("x=>x.naturalWidth>0")
    el('#weekLink').click()
    expect(el('[data-offset=weekend]')).to_have_attribute('aria-pressed','true')
    expect(el('#localDay')).to_contain_text('12/26')
    expect(el('#localDay')).to_contain_text('12/27')
    el('#tEvents').click()
    expect(el('#eventDay')).to_have_value('2026-12-24')
    el('.editorial').press('ArrowRight')
    page.wait_for_function("document.querySelector('.editorial').scrollLeft>0")
    page.emulate_media(reduced_motion='reduce')
    assert el('.cover img').evaluate("x=>getComputedStyle(x).animationName")=='none'
    for w in [390,320,768,1280]:
        page.set_viewport_size({"width":w,"height":844})
        if os.getenv("SHOTS"):
            page.screenshot(path=f"/tmp/j{w}.png")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),w
    el("#eventDay").fill("2026-12-29")
    expect(el("#dates")).not_to_contain_text("渡邊")
    el("#eventDay").fill("2027-01-10")
    expect(el("#dates")).to_contain_text("新春山国")
    expect(el("#dates")).to_contain_text("渡邊")
    el("#allDates").click()
    expect(el("#dates a")).to_have_count(20)
    el('#eventFilters button').first.click()
    expect(el('#dates a')).to_have_count(2)
    expect(el('#dates')).to_contain_text('プレーパーク')
    el('#eventFilters button').nth(2).click()
    expect(el('#dates a')).to_have_count(0)
    el('#clearEvent').click()
    el('[data-offset=next]').click()
    expect(el('#localDay')).to_contain_text('01/02')
    expect(el('#localDay')).to_contain_text('01/03')
    el('#eventDay').fill('2027-02-16')
    expect(el('#dates')).not_to_contain_text('障がい者アート')
    el('#eventDay').fill('2027-02-17')
    expect(el('#dates')).to_contain_text('障がい者アート')
    el(".cover").click()
    for link in el(".journal [data-place]").all():
        link.click()
        expect(el("#placeSheet")).to_be_visible()
        el('#placeSheet [data-act="close"]').click()
        expect(el("#placeSheet")).to_be_hidden()
    page.clock.set_fixed_time("2027-03-15T01:00:00Z")
    el("#allDates").click()
    expect(el("#dates a")).to_have_count(0)
    page.clock.set_fixed_time("2026-12-31T01:00:00Z")
    page.goto(origin)
    expect(el("#winterInfo")).to_be_visible()
    el("#eventDay").fill("2027-01-01")
    expect(el("#dates")).to_contain_text("鉄道おもちゃ")
    expect(el("#dates")).not_to_contain_text("渡邊")
    page.goto(origin+"shops.html?place=4002")
    expect(el("#placeSheet")).to_contain_text("LO19:45")
    page.clock.set_fixed_time("2027-01-06T01:00:00Z")
    page.reload()
    expect(el("#placeTitle")).to_contain_text("スシロー")
    expect(el("#placeSheet")).not_to_contain_text("LO19:45")
    page.goto(origin)
    expect(el("#winterInfo")).to_be_hidden()
    assert not errors,errors
    print("Home photos, 4 widths, 20 events, holidays, expiry, 9 detail links OK")
    b.close()
