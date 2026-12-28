from public_site import Handler,Server
from threading import Thread
from playwright.sync_api import sync_playwright
import os
with Server(('127.0.0.1',0),Handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
    p=b.new_page(service_workers='block')
    base=f'http://127.0.0.1:{server.server_port}/'
    calls=[]
    # Simulate a consenting manual visitor only in this network-isolated fixture.
    p.add_init_script("Object.defineProperty(navigator, 'webdriver', {value:false})")
    def route(r):
        if r.request.url.startswith(base): return r.continue_()
        calls.append(r.request.url)
        r.abort()
    p.route('**/*',route)
    p.goto(base+'articles.html?q=private')
    assert not calls and not p.locator('details:not(.town-menu)').count()
    p.route('**/analytics.js*',lambda r:r.fulfill(content_type='application/javascript',body=open('analytics.js').read().replace('https://kaito2343-1.github.io','https://example.org')))
    # Simulate production origin with local HTML. No external requests leave the test.
    live='https://example.org/nakatsu-kurashi-navi/'
    p.route(live+'changes.html*',lambda r:r.fulfill(content_type='text/html',body='<script defer src="analytics.js?v=1"></script><main>Test</main>'))
    p.goto(live+'changes.html?q=private')
    assert not calls
    p.locator('details button').last.click()
    p.wait_for_load_state()
    assert not calls
    p.locator('details summary').click()
    p.locator('details button').first.click()
    p.wait_for_function('window.dataLayer?.length>=3')
    assert 'private' not in p.evaluate('JSON.stringify(window.dataLayer)')
    assert len(calls)==1 and 'googletagmanager.com' in calls[0]
    p.locator('details summary').click()
    p.locator('details button').last.click()
    p.wait_for_load_state()
    assert len(calls)==1
    p.route(live+'business.html*',lambda r:r.fulfill(content_type='text/html',body='<script defer src="analytics.js?v=5"></script><a href="#test" data-interest="article">test</a>'))
    p.goto(live+'business.html?q=private')
    p.locator('a[data-interest]').click()
    assert not p.evaluate("window.dataLayer")
    p.locator('details summary').click()
    p.locator('details button').first.click()
    p.wait_for_function('window.dataLayer?.length>=3')
    p.locator('a[data-interest]').click()
    assert p.evaluate("dataLayer.filter(x=>x[1]==='listing_interest_click' && x[2].plan==='article').length") == 1
    assert 'private' not in p.evaluate('JSON.stringify(window.dataLayer)')
    print('Disabled, consent, decline, query omission, withdrawal OK')
    b.close()
