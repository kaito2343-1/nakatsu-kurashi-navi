"""Sprint 8 photo provenance, real content, deep links and layout. No live writes."""
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from public_site import Handler, Server
import os
from pathlib import Path

with Server(("127.0.0.1",0),Handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}/"
    b=getattr(p,os.getenv("ENGINE","chromium")).launch(executable_path=os.getenv("BROWSER_PATH"))
    page=b.new_page(viewport={"width":390,"height":844},service_workers="block",locale="ja-JP")
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(origin)
    page.locator(".j-features").scroll_into_view_if_needed()
    expect(page.locator(".j-feature")).to_have_count(4)
    page.locator(".j-feature a[href='articles.html#shopping']").click()
    expect(page.locator("#shopping h2")).to_be_visible()
    expect(page.locator("article.feature")).to_have_count(7)
    for img in page.locator(".feature img").all():
        img.scroll_into_view_if_needed()
        expect(img).to_have_js_property("complete",True)
        assert img.evaluate("i=>i.naturalWidth>0")
    assert page.locator(".feature figure .photo-credit").count()==8
    assert page.locator(".feature figure .photo-credit a").count()==16
    # Measure the article assets, not unrelated sprites / other pages in photos/.
    base=Path(__file__).resolve().parents[1]
    photos={base/img.get_attribute("src") for img in page.locator(".feature img").all()}
    assert len(photos)==8
    assert sum(p.stat().st_size for p in photos if p.parent.name=="photos") < 350000
    assert sum(p.stat().st_size for p in photos if p.parent.name=="landmarks") < 200000
    for w in [320,390,768,1280]:
        page.set_viewport_size({"width":w,"height":844})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),w
        if os.getenv("SHOTS"):
            page.evaluate("scrollTo(0,0)")
            page.screenshot(path=f"/tmp/articles{w}.png")
    for id,name,file in [(21,"ゆめタウン中津","youme"),(20,"イオンモール三光","aeon"),(6001,"セントラルシネマ三光","cinema"),(6002,"道の駅やまくに","road"),(4069,"JR中津駅","station")]:
        page.goto(origin+"articles.html")
        page.locator(f'.feature a[href="shops.html?place={id}"]').click()
        expect(page.locator("#placeTitle")).to_have_text(name)
        expect(page.locator("#placeSheet img")).to_have_attribute("src",f"photos/{file}.webp")
        expect(page.locator("#placeSheet .photo-credit")).to_contain_text("撮影")
        expect(page.locator("#placeSheet .photo-credit a")).to_have_count(2)
        assert page.evaluate(f"window.nakatsuPhoto({{id:{id},name:'別の店'}})===null")
    assert page.evaluate("""() => {
      const f = id => facilities.find(x => x.id === id);
      const s=(id,iso)=>getOpenStatus(f(id),Date.parse(iso)).state;
      return s(20,'2026-12-31T11:15:00Z')==='closed'
        && s(20,'2027-01-01T00:30:00Z')==='open'
        && s(6001,'2027-01-07T13:10:00Z')==='open'
        && s(6002,'2026-12-24T06:00:00Z')==='open'
        && s(6002,'2027-01-01T06:00:00Z')==='closed' && s(6002,'2027-01-04T06:00:00Z')==='open';
    }""")
    assert not errors,errors
    print("7 original articles, 8 images/credits, 5 detail links, 4 widths, dates and photo size OK")
    b.close()
