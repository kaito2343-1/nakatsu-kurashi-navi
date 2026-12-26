"""Check all day-guide entry points and mobile layout."""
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
    for key in ('lunch','kids','night'):
        page.goto(origin)
        page.locator(f'.day-links a[href="day.html#{key}"]').click()
        expect(page.locator('#'+key+' h2')).to_be_in_viewport()
        expect(page.locator('#'+key+' article')).to_have_count(2)
    expect(page.locator('#day a[href^="tel:"]')).to_have_count(4)
    for width in (320,390,768,1280):
        page.set_viewport_size({'width':width,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.locator('#lunch a[href="places/709.html"]').click()
    expect(page.locator('h1')).to_contain_text('チキンハウス')
    b.close()
