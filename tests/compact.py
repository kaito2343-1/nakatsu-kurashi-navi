"""Offline fixtures compare all public fields and check fallback paths."""
from public_site import Handler,Server
from threading import Thread
from playwright.sync_api import sync_playwright,expect
import os
with Server(('127.0.0.1',0),Handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    b=pw.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
    for case in ['compact','unsupported','broken-data','missing-runtime']:
        p=b.new_page(service_workers='block')
        p.route('https://**',lambda r:r.abort())
        if case=='unsupported':p.add_init_script('window.DecompressionStream=undefined')
        if case=='broken-data':p.route('**/listings.bin*',lambda r:r.fulfill(body='bad'))
        if case=='missing-runtime':p.route('**/catalog-runtime.js*',lambda r:r.abort())
        requests=[]
        p.on('request',lambda r:requests.append(r.url))
        p.goto(base+'shops.html')
        expect(p.locator('.card')).to_have_count(24)
        rows=p.evaluate('JSON.stringify(facilities)')
        if case=='compact':original=rows
        assert original==rows,case
        assert any('/catalog.js?' in url for url in requests)==(case!='compact'),case
        p.close()
    p=b.new_page(service_workers="block")
    p.route("https://**",lambda r:r.abort())
    p.route("**/listings.bin*",lambda r:r.abort())
    p.route("**/catalog.js?*",lambda r:r.abort())
    p.goto(base+"shops.html")
    expect(p.get_by_role("alert")).to_contain_text("施設一覧から探す")
    b.close()
    print('All rows identical across optimized and three fallback modes')
