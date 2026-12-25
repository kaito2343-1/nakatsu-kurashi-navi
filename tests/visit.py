"""Photo identity, directional controls, visit facts and nearby links, without external traffic."""
import os
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from public_site import Handler, Server

with Server(("127.0.0.1",0), Handler) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/"
    b=getattr(pw,os.getenv("ENGINE","chromium")).launch(executable_path=os.getenv("BROWSER_PATH"))
    page=b.new_page(service_workers="block",viewport=dict(width=390,height=844))
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    el=page.locator
    def visit(id):
        page.goto(base+'shops.html?place='+str(id))
        expect(el("#placeTitle")).to_be_visible()
        if os.getenv("SHOTS"):
            page.wait_for_timeout(450)
            page.screenshot(path=f"/tmp/visit{id}.png")
    visit(20)
    expect(el(".shot-caption")).to_contain_text("1 / 2")
    el("[data-step='1']").click()
    expect(el(".sheet-hero img")).to_have_attribute("src","photos/cinema.webp")
    expect(el("#placeSheet .photo-credit")).to_contain_text("セントラルシネマ")
    el("[data-step='-1']").click()
    expect(el(".sheet-hero img")).to_have_attribute("src","photos/aeon.webp")
    # Emulate a horizontal gesture independently of browser touch support.
    page.evaluate("""() => {
      const hero=document.querySelector('.sheet-hero');
      hero.dispatchEvent(Object.assign(new Event('touchstart'),{touches:[{clientX:200,clientY:60}]}));
      hero.dispatchEvent(Object.assign(new Event('touchend'),{changedTouches:[{clientX:80,clientY:63}]}));
    }""")
    expect(el(".shot-caption")).to_contain_text("2 / 2")
    assert page.evaluate("""() => {
      const place={id:4002,name:'店舗A'};
      const success=value=>({status:'fulfilled',value});
      window.nakatsuShopUpdates.apply([place],[success([{facility_id:4002,facility_name:'店舗A'}]),
        success(['https://example.invalid/1','javascript:bad','https://example.invalid/2'].map(photo_url=>({facility_id:4002,photo_url}))),success([])]);
      return place.publicPhotos.length===2 && place.imageUrl.endsWith('/2');
    }""")
    visit(6003)
    expect(el(".shot-caption")).to_contain_text("入居施設")
    expect(el(".visit")).to_contain_text("サンドイッチ")
    visit(4002)
    expect(el(".visit")).to_contain_text("120円")
    expect(el(".hours-bar")).to_have_count(0)
    visit(22)
    expect(el(".hours-bar")).to_be_visible()
    expect(el(".visit")).to_contain_text("無料300台")
    for width in [320,390,768,1280]:
        page.set_viewport_size(dict(width=width,height=844))
        assert el(".sheet-body").evaluate("e=>e.scrollWidth<=e.clientWidth"),width
    links=el(".around a")
    assert 1<=links.count()<=3
    target=links.first.locator("span").inner_text()
    links.first.click()
    expect(el("#placeTitle")).to_have_text(target)
    page.go_back()
    expect(el("#placeTitle")).to_contain_text("中津城")
    visit(12)
    expect(el(".around,.visit,.hours-bar")).to_have_count(0)
    assert not errors,errors
    print("Gallery, attribution, tenant label, menu, parking, hours, nearby, back and four widths OK")
    b.close()
