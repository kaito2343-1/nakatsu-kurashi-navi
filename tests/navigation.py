"""Offline and history regression tests. No production API calls or account changes."""
import os
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from public_site import Handler, Server


def offline(browser, origin, server):
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    ctx.route("https://**", lambda r: r.abort())
    page = ctx.new_page()
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(origin)
    page.wait_for_function("navigator.serviceWorker.controller?.state === 'activated'")
    keys = page.evaluate("""async () => {
        const cache = await caches.open((await caches.keys()).find(k=>k.startsWith("nakatsu-")));
        return (await cache.keys()).map(r=>r.url)
    }""")
    assert all(k.startswith(origin) and "admin" not in k and "dashboard" not in k for k in keys)
    # Some Chromium versions still allow requests initiated within a worker
    # when only the page context is offline. Remove the server as well.
    server.shutdown()
    server.server_close()
    ctx.set_offline(True)
    for path, selector in [
        ("shops.html?q=まくどなるど", "#resultCount"),
        ("shops.html?q=道の駅なかつ&place=2084#facility-2084", "#placeTitle"),
        ("changes.html", "#entries"), ("articles.html", ".feature"), ("tourism.html", "main"), ("business.html", "main"),
        ("rankings.html", "#categoryRanking strong"), ("favorites.html", "#noResult"),
        ("index.html", "#homeCategoryRail a")
    ]:
        response = page.goto(origin + path)
        assert response.ok and response.from_service_worker, path
        expect(page.locator(selector).first).to_be_visible()
        if "place=" in path:
            expect(page.locator("#placeTitle")).to_have_text("道の駅なかつ")
            expect(page.locator("#placeSheet")).to_contain_text("0979-64-8365")
        elif path.startswith("shops"):
            expect(page.locator("#resultCount")).to_have_attribute('data-size','2')
            expect(page.locator("#dynamicFacilitiesStatus button")).to_be_visible()
            page.locator("#keywordInput").fill("村上医家")
            expect(page.locator("#cardList")).to_contain_text("最終入館16:30")
    for path in ("market.html", "ig.html", "cafe.html", "nakadono.html", "family.html", "station.html", "karaage.html", "yabakei.html"):
        response = page.goto(origin + path)
        assert response.ok and response.from_service_worker
        expect(page.locator("h1")).to_be_visible()
    page.goto(origin + "places/6003.html")
    expect(page.locator("#placeTitle")).to_contain_text("珈琲館")
    assert not errors, errors
    print("Offline public pages, query, search and cache allowlist OK",len(keys))
    ctx.close()


def journeys(browser, origin):
    ctx = browser.new_context(viewport={"width":390, "height":844}, service_workers="block")
    ctx.route("https://**", lambda r: r.abort())
    ctx.route("https://*.supabase.co/rest/v1/**", lambda r: r.fulfill(
        content_type="application/json", body="[]",
        headers={"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"*"}))
    page = ctx.new_page()
    loc = page.locator
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(10000)
    page.goto(origin + "shops.html")
    expect(loc(".card")).to_have_count(24)
    audit = page.evaluate("""() => {
        const ids = new Set(facilities.map(f => f.id));
        const missing = facilities.filter(f => {
            state.keyword = f.name;
            return !getFilteredFacilities().slice(0,24).includes(f);
        });
        state.keyword = "";
        return [ids.size, facilities.length, missing.map(f=>f.id)];
    }""")
    assert audit[0] == audit[1] and not audit[2], audit
    print("Distinct IDs and searchable by name", audit[0])
    loc("#moreResults").click()
    expect(loc(".card")).to_have_count(48)
    loc("#bottomNav [data-nav=home]").click()
    expect(loc("#homeKeyword")).to_be_visible()
    page.go_back()
    expect(loc(".card")).to_have_count(48)
    loc("#keywordInput").fill("中津")
    expect(loc(".card")).to_have_count(24)
    loc("#keywordInput").fill("からあげ")
    loc("#keywordInput").fill("じょいふる")
    page.wait_for_timeout(200)
    expect(loc(".card")).to_have_count(4)
    before = loc("#resultCount").inner_text()
    loc("#bottomNav [data-nav=home]").click()
    expect(loc("#homeKeyword")).to_be_visible()
    page.go_back()
    expect(loc("#keywordInput")).to_have_value("じょいふる")
    expect(loc("#resultCount")).to_have_text(before)
    loc("#keywordInput").fill("中津市歴史博物館")
    page.evaluate("Object.defineProperty(navigator,'share',{value:async data=>{window.share=data.url}})")
    loc(".share-btn").first.click()
    shared = page.evaluate("window.share")
    assert shared.startswith(origin+"shops.html?") and "#facility-" in shared
    page.goto(shared)
    expect(loc("#"+shared.split("#")[1])).to_be_visible()
    expect(loc("#placeTitle")).to_have_text("中津市歴史博物館")
    loc('#placeSheet [data-act="close"]').click()
    expect(loc("#placeSheet")).to_be_hidden()
    tab = ctx.new_page()
    tab.goto(origin+"favorites.html")
    expect(tab.locator("#noResult")).to_be_visible()
    loc(".fav-btn").first.click()
    expect(tab.locator(".card")).to_have_count(1)
    tab.locator(".fav-btn").click()
    expect(loc(".fav-btn").first).to_have_attribute("aria-pressed", "false")
    page.evaluate("() => { Storage.prototype.setItem=()=>{throw Error('storage disabled')} }")
    loc(".fav-btn").first.click()
    expect(loc("#toast")).to_contain_text("保存できません")
    assert page.evaluate("state.favorites.length") == 0
    assert not errors, errors
    print("Back, pagination, share, tab sync and blocked storage OK")
    ctx.close()


if __name__ == "__main__":
    with Server(("127.0.0.1", 0), Handler) as server, sync_playwright() as p:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/"
        browser = getattr(p, os.getenv("ENGINE", "chromium")).launch(executable_path=os.getenv("BROWSER_PATH"))
        journeys(browser, base)
        if browser.browser_type.name == "chromium":
            offline(browser, base, server)
        browser.close()
