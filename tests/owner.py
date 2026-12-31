"""Use built Pages assets, never contact GA or the production site."""
import sys,tempfile,os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from build_pages import render
from urllib.parse import urlsplit
origin='https://nakatsu-navi.pages.dev'
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    out=Path(tmp)/'production'
    render(out,origin,False)
    assert '/owner' not in (out/'sitemap.txt').read_text()
    for file in out.rglob('*.html'):
        if 'analytics.js' in file.read_text():
            assert 'analytics.js?v=14' in file.read_text(),file
    b=getattr(pw,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    ctx=b.new_context(service_workers='block',viewport={'width':320,'height':700})
    calls=[]
    def handle(r):
        url=r.request.url
        if not url.startswith(origin+'/'):
            if 'googletagmanager' in url or 'google-analytics' in url:
                calls.append(url)
            return r.abort()
        path=urlsplit(url).path
        file=out/path.lstrip('/')
        if file.is_dir():file=file/'index.html'
        elif not file.suffix:file=file.with_suffix('.html')
        if file.is_file():return r.fulfill(path=file)
        return r.fulfill(status=404,body='404')
    ctx.route('**/*',handle)
    p=ctx.new_page()
    p.goto(origin+'/owner')
    assert p.evaluate('innerWidth>=document.documentElement.scrollWidth')
    p.evaluate("localStorage.setItem('nakatsu:analytics:v1','yes')")
    p.goto(origin+'/changes')
    assert p.evaluate('navigator.webdriver && !window.dataLayer') and not calls
    ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{value:false})")
    p.reload()
    assert p.evaluate('!!window.dataLayer') and len(calls)==1
    q=ctx.new_page()
    q.goto(origin+'/owner')
    q.locator('#toggle').click()
    q.reload()
    expect(q.locator('#status')).to_contain_text('計測対象外')
    p.wait_for_function("window['ga-disable-G-15CY42G819'] === true",timeout=5000)
    p.reload()
    assert not p.evaluate('window.dataLayer')
    p.evaluate("localStorage.setItem('nakatsu:analytics:v1','yes')")
    p.goto(origin+'/places/2031')
    assert not p.evaluate('window.dataLayer') and len(calls)==1
    q.locator('#toggle').click()
    expect(q.locator('#status')).to_contain_text('無効')
    p.reload()
    assert not p.evaluate('window.dataLayer') and len(calls)==1
    p.evaluate("localStorage.setItem('nakatsu:analytics:v1','yes')")
    p.reload()
    assert p.evaluate('!!window.dataLayer') and len(calls)==2
    b.close()
    print('Owner, automation, storage sync, opt-in, reconsent OK')
