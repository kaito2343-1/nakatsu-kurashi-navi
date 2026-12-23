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
    def route(r):
        if r.request.url.startswith(base): return r.continue_()
        calls.append(r.request.url)
        r.abort()
    p.route('**/*',route)
    p.goto(base+'articles.html?q=private')
    assert not calls and not p.locator('details').count()
    p.route('**/analytics.js*',lambda r:r.fulfill(content_type='application/javascript',body=open('analytics.js').read().replace('const id = ""','const id = "G-TEST123456"')))
    p.reload()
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
    print('Disabled, consent, decline, query omission, withdrawal OK')
    b.close()
