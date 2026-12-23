"""Run with Python + Playwright Chromium. All external requests are isolated."""
import json
import os
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit, parse_qs

from playwright.sync_api import sync_playwright, expect


class Server(ThreadingHTTPServer):
    # Browser preloads and concurrent tabs can exceed Python's default listen backlog.
    request_queue_size = 128


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(Path(__file__).resolve().parents[1]), **kwargs)

    def log_message(self, *args):
        pass


def verify(browser, origin):
    mode = "offline"
    errors = []
    requests = []
    today = datetime.now(timezone.utc).isoformat()
    example = dict(id=67, name="試験用食堂", category="居酒屋", tags=["中津駅"],
                   is_published=True, address="試験用", hours="18:00〜22:00")
    datasets = {
        "facilities": [example, example, dict(example, id=80, name="掲載前", is_published=False),
                       dict(example, id=81, name="情報不足", address="")],
        "shop_profiles": [dict(facility_id=900067, facility_name="試験用食堂", hours="24時間", notice="試験中",
                               recommendation="期間限定", updated_at=today),
                          dict(facility_id=4, facility_name="名称が異なる施設", hours="誤った営業時間")],
        "shop_photos": [dict(facility_id=4, photo_url="https://example.invalid/test.jpg")],
        "shop_status": [dict(facility_id=900067, facility_name="試験用食堂", status="空きあり", updated_at=today)]
    }

    def network(route):
        req = route.request
        if req.url.startswith(origin):
            return route.continue_()
        remote = urlsplit(req.url)
        if not remote.hostname.endswith(".supabase.co") or not remote.path.startswith("/rest/v1/"):
            return route.abort()
        table = remote.path.split("/")[-1]
        requests.append((table, req.method, parse_qs(remote.query)))
        failed = mode == "offline" or (mode == "partial" and table == "shop_photos")
        return route.fulfill(status=503 if failed else 200, content_type="application/json",
                             headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"},
                             body=json.dumps([] if mode == "empty" else datasets.get(table, [])))

    ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="ja-JP",
                              timezone_id="Asia/Tokyo", is_mobile=browser.browser_type.name != "firefox", has_touch=True, service_workers="block")
    ctx.route("**/*", network)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda res: errors.append(res.url) if res.url.startswith(origin) and res.status >= 400 else None)
    page.add_init_script('document.addEventListener("nakatsu:app-ready",()=>window.ready=true)')
    page.set_default_timeout(7000)
    find = page.locator

    def go(path):
        page.goto(origin + path)
        page.wait_for_function("window.ready")
        if find("#resultCount, #homeCategoryRail").count():
            page.wait_for_function("""() => {
              const el = document.getElementById("dynamicFacilitiesStatus");
              return el && (el.hidden || el.querySelector("button"));
            }""")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), path

    go("index.html")
    cats = find("#homeCategoryRail a").evaluate_all(
        'els=>els.map(e=>[e.getAttribute("href"),parseInt(e.querySelector("small").textContent)])')
    assert len(cats) >= 11 and cats[0][1] > 0
    total = cats[0][1]
    print("Static listings", total)
    for path, n in cats:
        go(path)
        assert find("#resultCount").inner_text().startswith(str(n) + "件"), path
        expect(find(".card")).to_have_count(min(24, n))
        if n > 24:
            find("#moreResults").click()
            expect(find(".card")).to_have_count(min(48, n))
    print("Home/list counts and pagination", len(cats))
    go("shops.html?q=中津駅%20居酒屋")
    assert 0 < find(".card").count() < total
    name = find(".card-title").first.inner_text()
    find(".fav-btn").first.click()
    find("#bottomNav [data-nav=fav]").click()
    expect(find(".card-title")).to_have_text([name])
    find(".fav-btn").click()
    expect(find("#noResult")).to_contain_text("お気に入り")
    find("#bottomNav [data-nav=home]").click()
    expect(find("#homeKeyword")).to_be_visible()
    go("shops.html?open=1")
    expect(find("#openNowToggle")).to_be_checked()
    find("#resetBtn").click()
    expect(find("#openNowToggle")).not_to_be_checked()
    for term in ["まくどなるど", "ﾏｸﾄﾞﾅﾙﾄﾞ", "マクドナルド"]:
        find("#keywordInput").fill(term)
        expect(find("#cardList")).to_contain_text("中殿町3-31-23")
        expect(find("#cardList")).to_contain_text("三光佐知1032")
    find("#keywordInput").fill("じょいふる 北中津")
    expect(find("#cardList")).to_contain_text("0979-26-0787")
    find("#keywordInput").fill("存在しないテスト文字列")
    expect(find("#noResult")).to_be_visible()
    find(".no-result-reset").click()
    expect(find("#noResult")).to_be_hidden()
    assert page.evaluate("""() => {
      const at = Date.parse("2026-12-19T16:00:00Z"); // 日曜午前1時、前日営業分
      const test = (hours, closed) => getOpenStatus({hours, closed}, at).state;
      return test("18:00〜02:00","日曜") === "open" && test("18:00〜02:00","土曜") === "closed"
          && test("4:00〜翌3:00","") === "open" && test("8:00〜翌1:00","") === "closed"
          && test("営業時間確認中","") === "unknown" && test("24時間","祝日") === "open";
    }""")
    print("Favorites, navigation, reset, opening hours")
    go("shops.html?q=試験用")
    expect(find("#noResult")).to_be_visible()
    mode = "partial"
    retry = find("#dynamicFacilitiesStatus button")
    retry.click()
    expect(find(".card-title")).to_have_text(["試験用食堂"])
    expect(find(".card")).to_contain_text("試験中")
    expect(find(".card")).to_contain_text("空きあり")
    expect(find(".card")).to_contain_text("24時間")
    expect(retry).to_be_visible()
    mode = "online"
    retry.click()
    expect(find("#dynamicFacilitiesStatus")).to_be_hidden()
    expect(find(".card-title")).to_have_text(["試験用食堂"])
    expect(find("#keywordInput")).to_have_value("試験用")
    find("#keywordInput").fill("掲載前")
    expect(find("#noResult")).to_be_visible()
    go("index.html")
    expect(find("#homeCategoryRail small").first).to_have_text(str(total + 1) + "件")
    assert page.evaluate("""() => {
      const place = facilities.find(f => f.id === 4);
      return place && place.hours !== "誤った営業時間" && !String(place.imageUrl).includes("example.invalid");
    }""")
    mode = "empty"
    go("shops.html")
    expect(find("#dynamicFacilitiesStatus")).to_be_hidden()
    assert find("#resultCount").inner_text().startswith(str(total) + "件")
    assert requests and all(method == "GET" and table in datasets for table, method, query in requests)
    assert all(query.get("is_published") == ["eq.true"] for table, method, query in requests if table == "facilities")
    print("Offline, partial failure, retry, unpublished and duplicate records, empty responses")
    go("rankings.html")
    ranks = find("#categoryRanking strong").evaluate_all("els=>els.map(el=>parseInt(el.innerText))")
    assert len(ranks) == len(cats) - 1 and ranks == sorted(ranks, reverse=True)
    go("tourism.html")
    links = find('main a[href^="shops.html"]').evaluate_all('els=>els.map(e=>e.getAttribute("href"))')
    assert len(links) >= 6
    for link in links:
        go(link)
        assert find("#cardList .card").count(), link
    go("business.html")
    assert find(".guide-action").get_attribute("href").startswith("https://forms.gle/")
    print("Name mismatch, ranking, tourism links, listing form")
    for width in [320, 390, 768, 1280]:
        page.set_viewport_size({"width": width, "height": 850})
        for path in ["index.html", "shops.html", "business.html", "favorites.html", "rankings.html", "tourism.html"]:
            go(path)
            assert page.evaluate("document.body.scrollWidth <= innerWidth"), (path, width)
            assert find("#bottomNav a").count() == 4
    print("Widths 320, 390, 768, 1280 OK")
    go("shops.html?category=病院")
    find('[data-quick-search="中津駅 居酒屋"]').click()
    assert find(".card").count() > 0
    expect(find('#categoryScroll [data-category="all"]')).to_have_attribute("aria-pressed", "true")
    expect(find(".card").first.locator(".share-btn")).to_be_visible()
    page.goto(origin + "admin.html")
    assert not find("input,form,script").count()
    expect(find('a[href="shop-dashboard.html"]')).to_be_visible()
    # Keep portal writes in memory and never connect a real account.
    page.route("https://cdn.jsdelivr.net/npm/@supabase/**", lambda route: route.fulfill(
        content_type="application/javascript", body="""
        window.calls = [];
        const rows = {
          shop_owners: [{facility_id: 15, approved: true, facility_name: "中津からあげ もり山 万田本店"},
                        {facility_id: 101, approved: false, facility_name: "申請中"}],
          shop_profiles: [{facility_id:15, facility_name:"中津からあげ もり山 万田本店", hours:"17:00〜22:00"}],
          shop_photos: [], shop_status: []
        };
        window.supabase = {createClient: () => ({
          auth: {getSession: async () => ({data:{session:{user:{id:"test",email:"sample@example.invalid"}}}})},
          from: table => ({
            select: () => ({
              eq: async () => ({data:rows[table]}),
              in: async () => ({data:rows[table]})
            }),
            upsert: async data => {calls.push([table, data]);return {}},
            update: data => ({eq: (key, id) => ({select: () => ({single: async () => {
              calls.push([table, data, id]);return {data:{facility_id:id}};
            }})})})
          })
        })};
        """))
    page.goto(origin + "shop-dashboard.html")
    expect(find(".shop-card")).to_have_count(2)
    expect(find(".pending-card button")).to_have_count(0)
    find(".recommendation").fill("試験")
    find(".save-profile-btn").click()
    find(".save-business-btn").click()
    page.once("dialog", lambda dialog: dialog.accept())
    find(".remove-photo").click()
    calls = page.evaluate("window.calls")
    assert calls[0][1]["recommendation"] == "試験" and "hours" not in calls[0][1]
    assert calls[1][1]["hours"] == "17:00〜22:00" and "recommendation" not in calls[1][1]
    assert calls[2][1]["photo_url"] == "" and calls[2][2] == 15
    print("Quick search, management links and simulated owner edits OK")
    assert not errors, errors
    ctx.close()


if __name__ == "__main__":
    with Server(("127.0.0.1", 0), Handler) as server, sync_playwright() as engine:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            name = os.getenv("ENGINE", "chromium")
            path = os.getenv("CHROMIUM_PATH") if name == "chromium" else None
            with getattr(engine, name).launch(executable_path=path) as browser:
                verify(browser, f"http://127.0.0.1:{server.server_port}/")
        finally:
            server.shutdown()
