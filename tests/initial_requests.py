"""Verify deferred home images actually load when reached, with isolated networking."""
import os
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from public_site import Handler, Server

with Server(('127.0.0.1',0), Handler) as server, sync_playwright() as w:
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    browser=w.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
    page=browser.new_page(viewport={'width':390,'height':844},service_workers='block')
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    requests=[]
    page.on('request',lambda request:requests.append(request.url))
    page.goto(base)
    expect(page.locator('#homeCategoryRail a[data-size]').first).to_have_attribute('data-size','647')
    for asset in ('catalog-runtime.js','listings.bin','core-upgrade.js'):
        assert sum(url.startswith(base+asset+'?') for url in requests)==1,asset
    assert not any(url.endswith(("postcards.webp","shops-art.webp")) for url in requests)
    pictures=page.locator('.editorial img')
    expect(pictures).to_have_count(3)
    for img in pictures.all():
        assert base+img.get_attribute('data-preview') not in requests
    for img in pictures.all():
        img.scroll_into_view_if_needed()
        page.wait_for_function('el=>el.naturalWidth>0',arg=img.element_handle())
        assert requests.count(base+img.get_attribute('data-preview'))==1
    browser.close()
    print('Single catalog requests and three deferred feature images OK')
