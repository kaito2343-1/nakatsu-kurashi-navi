"""Public journeys with simulated positions, isolated analytics and no account writes."""
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from public_site import Handler, Server
with Server(('127.0.0.1',0),Handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    browser=getattr(pw,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    ctx=browser.new_context(service_workers='block',viewport={'width':390,'height':844},locale='ja-JP')
    p=ctx.new_page()
    errors=[]
    p.set_default_timeout(9000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append(r.url) if r.url.startswith(base) and r.status>=400 else None)
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    from urllib.parse import urlparse,parse_qs
    el=p.locator
    p.goto(base)
    el('a[href="business.html#ideas"]').click()
    expect(el('#ideasTitle')).to_be_visible()
    assert el('#basic .guide-action').get_attribute('href')=='https://forms.gle/d6akodKsBw2TDmw68'
    expect(el('[data-interest]')).to_have_count(3)
    for card in el('.ideas-grid article').all():
        a=card.locator('a')
        url=urlparse(a.get_attribute('href'))
        assert url.scheme=='https' and url.hostname=='docs.google.com' and url.path.endswith('/viewform')
        params=parse_qs(url.query)
        assert params['entry.205828675']==['その他']
        assert card.locator('h3').inner_text() in params['entry.1414510825'][0]
        assert '予算に合わない' in params['entry.1414510825'][0] and '検討したい' in params['entry.1414510825'][0]
        assert a.get_attribute('rel')=='noopener noreferrer'
    for width in [320,390,768,1280]:
        p.set_viewport_size(dict(width=width,height=844))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        assert el('[data-interest]').evaluate_all('as=>as.every(a=>a.offsetHeight>=44)')
    for detail in el('#ideas details').all():
        detail.locator('summary').click()
        expect(detail.locator('p')).to_be_visible()
    for key in ['basic','ideas','owners']:
        el('.owner-nav a[href="#'+key+'"]').click()
        expect(p).to_have_url(base+'business.html#'+key)
    assert not el('main input,main form').count()
    assert not errors,errors
    print('Business navigation, mobile layout, three prefilled links, free form and FAQ OK')
    browser.close()
