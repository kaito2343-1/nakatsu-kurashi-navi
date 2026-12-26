"""Check category grid, keyboard controls, selected state and reset."""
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
    page.goto(origin+'shops.html')
    toggle=page.locator('#expandCategories')
    nav=page.locator('#categoryScroll')
    expect(nav.locator('button').first).to_be_visible()
    card=page.locator(".place-card").first
    expect(card).to_have_css("border-radius","20px")
    assert "linear-gradient" in card.evaluate("e=>getComputedStyle(e).backgroundImage")
    toggle.click()
    expect(toggle).to_have_attribute('aria-expanded','true')
    for width in [320,390,768,1280]:
        page.set_viewport_size({'width':width,'height':844})
        assert nav.evaluate('n=>n.scrollWidth<=n.clientWidth+1 && n.scrollHeight<=n.clientHeight+1')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.set_viewport_size({'width':390,'height':844})
    button=nav.locator('[data-category="病院"]')
    button.click()
    expect(button).to_have_attribute('aria-pressed','true')
    button.press('Escape')
    expect(toggle).to_be_focused()
    expect(toggle).to_have_attribute('aria-expanded','false')
    expect(button).to_be_in_viewport()
    page.locator('#resetBtn').click()
    expect(nav.locator('[data-category="all"]')).to_have_attribute('aria-pressed','true')
    b.close()
