"""Keyword filters, holiday expiry and saved listings without live writes."""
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
    page.clock.set_fixed_time('2026-12-27T02:00:00Z')
    page.add_init_script("localStorage.setItem('nakatsu_kurashi_navi_favorites','[1,22]')")
    page.goto(origin)
    el=page.locator
    expect(el('#winterWaste')).to_be_visible()
    expect(el('#winterTown')).to_be_visible()
    el('#eventWord').fill('鉄道　おもちゃ')
    expect(el('#dates a')).to_have_count(0)
    el('#dates>button').click()
    expect(el('#dates a')).to_have_count(1)
    el('#eventWord').fill('ﾊﾟｰｸ 鉄道')
    expect(el('#dates a')).to_have_count(1)
    el('#eventDay').fill('2027-01-01')
    expect(el('#dates')).to_contain_text('鉄道')
    el('#eventDay').fill('')
    expect(el('#allDates')).to_have_attribute('aria-pressed','true')
    el('#eventWord').fill('<img src=x>')
    expect(el('#dates img')).to_have_count(0)
    el('#clearEvent').click()
    expect(el('#eventWord')).to_have_value('')
    for width in (320,390,768,1280):
        page.set_viewport_size(dict(width=width,height=840))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.clock.set_fixed_time('2027-01-03T15:00:00Z')
    page.reload()
    expect(el('#winterWaste')).to_be_hidden()
    expect(el('#winterTown')).to_be_hidden()
    page.goto(origin+'favorites.html')
    expect(el('#cardList .place-card')).to_have_count(2)
    el('#reviewOnly').check()
    el('#openNowToggle').check()
    expect(el('#facility-1')).to_have_count(0)
    el('#resetBtn').click()
    expect(el('#openNowToggle')).not_to_be_checked()
    expect(el('#reviewOnly')).not_to_be_checked()
    expect(el('#cardList .place-card')).to_have_count(2)
    b.close()
