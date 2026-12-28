"""Test the Pages policy locally. Supply the pinned SDK via SDK_FILE for offline runs."""
import tempfile,sys,os,re,base64,hashlib
from urllib.parse import urlsplit
from urllib.request import urlopen
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from build_pages import render
origin='https://nakatsu-navi.pages.dev'
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as w:
    out=Path(tmp)/'prod'
    render(out,origin,False)
    headers=(out/'_headers').read_text()
    csp=re.search(r'Content-Security-Policy: (.*)',headers)[1]
    assert "frame-ancestors 'none'" in csp and "unsafe-inline" not in csp
    assert '/shop-dashboard\n  Cache-Control: private, no-store' in headers
    login=(out/'shop-dashboard.html').read_text()
    url=re.search(r'<script src="(https://cdn.jsdelivr.net/[^"]+)"',login)[1]
    sdk=Path(os.environ['SDK_FILE']).read_bytes() if 'SDK_FILE' in os.environ else urlopen(url,timeout=20).read()
    assert 'sha384-'+base64.b64encode(hashlib.sha384(sdk).digest()).decode() in login
    b=getattr(w,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    p=b.new_page(service_workers='block')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("window.blocks=[];document.addEventListener('securitypolicyviolation',e=>blocks.push([e.effectiveDirective,e.blockedURI]))")
    def route(r):
        u=r.request.url
        if u==url:
            return r.fulfill(body=sdk,content_type='application/javascript',headers={'access-control-allow-origin':'*'})
        if u.startswith('https://hhzqdnaaeseiaakhhttm.supabase.co/rest/v1/'):
            return r.fulfill(body='[]',content_type='application/json',headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,OPTIONS'})
        if not u.startswith(origin+'/'):return r.abort()
        file=out/urlsplit(u).path.lstrip('/')
        if file.is_dir():file=file/'index.html'
        elif not file.suffix:file=file.with_suffix('.html')
        if file.is_file():return r.fulfill(path=file,headers={'content-security-policy':csp})
        return r.fulfill(status=404)
    p.route('**/*',route)
    for path in ['shop-dashboard','owner','ig','report','','shops','places/2031']:
        p.goto(origin+'/'+path)
        if path=='shop-dashboard':
            expect(p.locator('#loginSubmit')).to_be_enabled()
            p.locator('#loginEmail').fill('fixture@example.org')
            p.locator('#loginPassword').fill('offline-fixture')
            p.locator('#loginSubmit').click()
            expect(p.locator('#loginPassword')).to_have_value('',timeout=12000)
            expect(p.locator('#loginMessage')).not_to_be_empty()
        if path=='shops':expect(p.locator('#facility-1')).to_be_visible(timeout=12000)
        if path=='owner':expect(p.locator('#toggle')).to_be_enabled()
        assert not p.evaluate('blocks'),(path,p.evaluate('blocks'))
        assert not errors,(path,errors)
    b.close()
    print('7 routes: CSP, SDK integrity, offline login error and password clearing OK')
