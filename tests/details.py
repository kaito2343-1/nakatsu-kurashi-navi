"""Local-only detail journeys. Share, clipboard, photos and public API responses are simulated."""
import json
import os
from threading import Thread
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from public_site import Handler, Server


def test_details(browser, origin):
    ctx = browser.new_context(locale="ja-JP", timezone_id="Asia/Tokyo", service_workers="block",
                              viewport={"width": 390, "height": 844}, has_touch=True,
                              is_mobile=browser.browser_type.name != "firefox")
    api, errors = [], []
    rows = []
    def network(route):
        req = route.request
        u = urlsplit(req.url)
        if req.url.startswith(origin):
            return route.continue_()
        if u.hostname and u.hostname.endswith(".supabase.co") and u.path.startswith("/rest/v1/"):
            api.append(req.method)
            data = rows if u.path.endswith("/facilities") else []
            if rows and u.path.endswith("/shop_profiles"):
                data = [dict(facility_id=900089,facility_name=rows[0]["name"],notice="更新後のお知らせ")]
            return route.fulfill(content_type="application/json", headers={
                "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"},
                body=json.dumps(data))
        return route.abort()

    ctx.route("**/*", network)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(10000)
    page.add_init_script("""Object.defineProperty(navigator, "clipboard", {value:{
          writeText: async text => window.copied = text }});
        Object.defineProperty(navigator, "share", {configurable:true, value:async data=>window.shared=data.url});
        document.addEventListener('nakatsu:app-ready',()=>window.ready=true)""")
    el = page.locator
    sheet = el("#placeSheet")
    title = el("#placeTitle")
    def go(path):
        page.goto(origin + path)
        page.wait_for_function("window.ready")
        page.wait_for_function("document.querySelector('#dynamicFacilitiesStatus')?.hidden")
    def close():
        el('[data-act="close"]').click()
        expect(sheet).to_be_hidden()
        assert "place=" not in page.url
        assert not page.evaluate("document.documentElement.classList.contains('place-modal')")
    go("shops.html")
    el("#moreResults").click()
    expect(el(".card")).to_have_count(48)
    card = el("#cardList > article").nth(10)
    trigger = card.locator(".place-open")
    trigger.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
    before = page.evaluate("scrollY")
    name = card.locator(".card-title").inner_text()
    reads = len(api)
    trigger.tap()
    expect(title).to_have_text(name)
    expect(el('[data-act="close"]')).to_be_focused()
    page.go_back()
    expect(sheet).to_be_hidden()
    expect(trigger).to_be_focused()
    expect(el(".card")).to_have_count(48)
    page.wait_for_timeout(180)
    assert abs(page.evaluate("scrollY") - before) <= 2, (before, page.evaluate("scrollY"))
    page.go_forward()
    expect(title).to_have_text(name)
    page.keyboard.press("Escape")
    expect(sheet).to_be_hidden()
    assert len(api) == reads
    print("Touch, Back/Forward, focus, scroll, paging and no extra API reads OK")

    el("#keywordInput").fill("道の駅なかつ")
    el("#facility-2084 .card-title a").click()
    expect(title).to_have_text("道の駅なかつ")
    expect(sheet).to_contain_text("直売所")
    expect(sheet).to_contain_text("2026/12/24")
    expect(el('.sheet-actions [href^="tel:"]')).to_have_attribute("href", "tel:0979648365")
    map_url = urlsplit(el('.sheet-actions a').first.get_attribute('href'))
    assert map_url.hostname == "www.google.com" and "大字加来814" in parse_qs(map_url.query)["query"][0]
    el('[data-act="copy"]').click()
    assert page.evaluate("window.copied") == "大分県中津市大字加来814番地"
    el('[data-act="share"]').click()
    shared = page.evaluate("window.shared")
    assert parse_qs(urlsplit(shared).query) == {"q":["道の駅なかつ"],"place":["2084"]}
    page.evaluate("Object.defineProperty(navigator,'share',{value:undefined})")
    el('[data-act="share"]').click()
    assert page.evaluate("window.copied") == shared
    star = el('[data-act="favorite"]')
    star.click()
    expect(star).to_have_attribute("aria-pressed", "true")
    close()
    expect(el("#keywordInput")).to_have_value("道の駅なかつ")
    expect(el("#facility-2084 .fav-btn")).to_have_attribute("aria-pressed", "true")
    go("favorites.html")
    el(".place-open").click()
    expect(title).to_have_text("道の駅なかつ")
    star.click()
    close()
    expect(el("#noResult")).to_be_visible()
    go(shared.removeprefix(origin))
    expect(title).to_have_text("道の駅なかつ")
    close()
    assert "shops.html?q=" in page.url
    print("Direct links, address, map, telephone, copy fallback and favorite sync OK")

    go("index.html")
    home = el(".nk-place-link").first
    home_id = home.get_attribute("data-place")
    home.click()
    expect(sheet).to_be_visible()
    star.click()
    close()
    expect(el(f'[data-favorite-id="{home_id}"]')).to_have_attribute("aria-pressed","true")
    go("shops.html?place=708")
    expect(title).to_have_text("中津からあげ もり山 万田本店")
    expect(sheet.locator('a[href^="https://www.instagram.com/"]')).to_have_count(1)
    for w,h in [(320,568),(390,844),(844,390),(1280,820)]:
        page.set_viewport_size(dict(width=w,height=h))
        # Measure after the opening animation and viewport change have actually completed.
        page.wait_for_function("""([w,h]) => innerWidth===w && innerHeight===h &&
            !document.getElementById('placeSheet').getAnimations().some(a=>a.playState==='running')""",
            arg=[w,h])
        assert page.evaluate("""() => {
          const sheet = document.querySelector('#placeSheet');
          const area = sheet.querySelector('.sheet-body');
          const bar = sheet.querySelector('.sheet-bar').getBoundingClientRect();
          const actions = sheet.querySelector('.sheet-actions').getBoundingClientRect();
          return area.scrollWidth <= area.clientWidth && sheet.scrollWidth <= sheet.clientWidth &&
            bar.top >= -1 && bar.bottom < actions.top && actions.bottom <= innerHeight + 1;
        }"""),(w,h)
        el(".sheet-body").evaluate("e => e.scrollTop=e.scrollHeight")
        expect(el('[data-act="close"]')).to_be_in_viewport()
        expect(el(".sheet-actions a").first).to_be_in_viewport()
    page.mouse.click(10,10)
    expect(sheet).to_be_hidden()
    page.set_viewport_size(dict(width=320, height=568))
    go("shops.html?q=スーパー")
    expect(el(".place-open").first).to_be_visible()
    assert el(".card-actions").first.evaluate("""bar => {
        const actions = [...bar.children].map(n=>n.getBoundingClientRect());
        return actions.length === 3 && actions.every(r=>r.width>=43 && r.height>=43 &&
          Math.abs(r.y-actions[0].y)<2 && r.right<=innerWidth);
    }""")
    go("shops.html?place=22")
    page.wait_for_function("document.querySelector('.sheet-hero img')?.naturalWidth > 0")
    close()
    go("shops.html?place=12")
    expect(el(".sheet-actions a")).to_have_count(1)
    expect(el('[data-act="copy"]')).to_have_count(0)
    expect(sheet).to_contain_text("要確認")
    close()
    el("#keywordInput").fill("警察相談専用電話")
    el(".place-open").click()
    expect(el(".sheet-actions a")).to_have_count(1)
    expect(el(".sheet-actions a")).to_have_attribute("href","tel:%239110")
    close()
    print("Home, old ID, phone-only, unknown address, castle, portrait and landscape OK")

    rows.append(dict(id=89, name='試験店 <b>未加工</b>', is_published=True,
          official_url="javascript:void(0)", map_url="javascript:void(0)", phone="連絡先未定",
          description="テスト", hours="10:00〜18:00", address="住所確認中",
          instagram="https://example.invalid/", image_url="https://example.invalid/missing.jpg"))
    # Hold photos until the new listing opens. Test its public profile arriving later.
    page.add_init_script("""{
      const original = window.fetch;
      window.fetch = async (url, options) => {
        const result = await original(url, options);
        if (url.pathname?.endsWith('/shop_photos')) {
          await new Promise(done => window.releasePhotos = done);
        }
        return result;
      };
    }""")
    page.goto(origin+"shops.html?q=試験店&place=900089")
    page.wait_for_function("!!window.releasePhotos")
    expect(title).to_have_text("試験店 <b>未加工</b>")
    expect(el("#dynamicFacilitiesStatus")).to_have_attribute("data-loading","")
    expect(sheet).not_to_contain_text("更新後のお知らせ")
    page.evaluate("() => window.releasePhotos()")
    page.wait_for_function("document.querySelector('#dynamicFacilitiesStatus')?.hidden")
    expect(sheet).to_contain_text("更新後のお知らせ")
    expect(title).to_have_text("試験店 <b>未加工</b>")
    expect(title.locator("b")).to_have_count(0)
    expect(el('.sheet-actions a[href^="tel:"],.sheet-links a,.sheet-hero img')).to_have_count(0)
    assert "確認中" not in parse_qs(urlsplit(el(".sheet-actions a").get_attribute("href")).query)["query"][0]
    page.evaluate("() => {Storage.prototype.setItem=()=>{throw Error('disabled')}}")
    star.click()
    expect(el(".sheet-feedback")).to_contain_text("保存できません")
    expect(star).to_have_attribute("aria-pressed","false")
    close()
    assert not errors,errors
    assert api and set(api) == {"GET"},api
    print("Late data, missing photo, plain text, blocked storage and safe links OK")
    ctx.close()


if __name__ == "__main__":
    with Server(("127.0.0.1",0), Handler) as server, sync_playwright() as p:
        Thread(target=server.serve_forever,daemon=True).start()
        browser = getattr(p,os.getenv("ENGINE","chromium")).launch(executable_path=os.getenv("BROWSER_PATH"))
        test_details(browser,f"http://127.0.0.1:{server.server_port}/")
        browser.close()
