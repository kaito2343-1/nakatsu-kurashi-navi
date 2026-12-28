"""Changes page. Fixtures only, no external form submissions."""
import os,sys
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from public_site import Handler,Server
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from update_city import parse_mall
uid="c87e6df0-6836-46e7-8de1-1fc0e5efd81d"
html=f'新店・閉店・リニューアル<a href="/news/renewal/{uid}"><p class="name">新店のお知らせ</p><p class="info">2026/12/03 (木)</p></a>'
assert len(parse_mall((html*2).encode()))==1
for bad in [b'',html.replace('class="info"','').encode(),html.replace('12/03','15/42').encode()]:
    try:parse_mall(bad)
    except ValueError:continue
    raise AssertionError
def item(i,t):return dict(id=i,title=t,date='2026-12-20T00:00:00+09:00')
data=dict(news=[item("1234567890123","移転 <img src=x>"),item("1234567890124","移転　<img src=x>"),item("ABC","開店")],
          mall=[item(uid,"アエナ NEW OPEN"),item("1"+uid[1:],"新店のお知らせ")])
with Server(("127.0.0.1",0),Handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}/"
    b=getattr(pw,os.getenv("ENGINE","chromium")).launch(executable_path=os.getenv("BROWSER_PATH"))
    p=b.new_page(service_workers='block',viewport={'width':390,'height':844})
    p.clock.set_fixed_time("2026-12-25T10:00:00+09:00")
    p.route("**/*",lambda r:r.abort() if r.request.url==origin+"city-news.json" else r.continue_() if r.request.url.startswith(origin) else r.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*'}) if 'raw.githubusercontent.com' in r.request.url else r.abort())
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(origin+'changes.html')
    el=p.locator
    expect(el('#total')).to_have_attribute('data-size','6')
    expect(el('#wire a')).to_have_count(2)
    assert not el('#wire img').count()
    if os.getenv('SHOTS'):p.screenshot(path='/tmp/news23.png')
    for width in [320,375,768,1440]:
        p.set_viewport_size(dict(width=width,height=800))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
    for btn,n in zip(el('#types button').all(),[6,2,0,1,2,1]):
        btn.click()
        expect(el('#entries article:visible')).to_have_count(n)
    el('#word').fill('あいう')
    el('#empty button').click()
    el('#word').fill('ｱｴﾅ')
    expect(el('#total')).to_have_attribute('data-size','1')
    el('#word').fill('')
    el('#sort').select_option('asc')
    expect(el('#entries article').first).to_contain_text("オーリック")
    el('#sort').select_option('post')
    expect(el('#entries article').first).to_contain_text("Secret")
    el('[name=shop]').fill('サンプル')
    el('[name=source]').fill('javascript:bad')
    el('#draft button').first.click()
    expect(el('#ready')).to_be_hidden()
    el('[name=source]').fill('https://example.org/test')
    el('#draft button').first.click()
    expect(el('#ready')).to_be_visible()
    assert 'サンプル' in el('textarea').input_value()
    el('#ready button').click()
    expect(el('#ready span')).to_contain_text('コピー')
    el('[name=shop]').fill("変更")
    expect(el('#ready')).to_be_hidden()
    p.unroute("**/*")
    p.route("**/*",lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
    p.reload()
    expect(el("#wire")).not_to_contain_text("確認中")
    expect(el("#wire")).not_to_contain_text("取得できません")
    assert not errors,errors
    print('News, filters, search, date sorting, draft, duplicate removal, escaping and 4 widths OK')
    b.close()
