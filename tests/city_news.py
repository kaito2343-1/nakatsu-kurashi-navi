from public_site import Handler,Server
from threading import Thread
from playwright.sync_api import sync_playwright,expect
import json,os,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from update_city import parse,TARGET
data=json.loads(TARGET.read_text())
for xml in [b'<feed/>',b'<!DOCTYPE x><x/>']:
    try:parse(xml)
    except ValueError:pass
    else:raise AssertionError
with Server(('127.0.0.1',0),Handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=getattr(pw,os.getenv("ENGINE","chromium")).launch(executable_path=os.getenv('BROWSER_PATH'))
    p=b.new_page(service_workers='block')
    base=f'http://127.0.0.1:{server.server_port}/'
    p.clock.set_fixed_time(max(row['date'] for rows in data.values() for row in rows))
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    p.set_viewport_size({'width':390,'height':844})
    requests=[]
    p.on('request',lambda r:requests.append(r.url) if 'city-news' in r.url else None)
    p.goto(base)
    expect(p.locator('#cityFeed h3')).to_have_count(2)
    expect(p.locator("#cityFeed h3").first).to_have_text("地域ニュース")
    assert not requests,requests
    for img in p.locator(".j-feature img").all():
        img.scroll_into_view_if_needed()
        expect(img).to_have_js_property("complete",True)
        p.wait_for_function("document.querySelectorAll('.j-feature img[src]').length>0")
    p.wait_for_function("Array.from(document.querySelectorAll('.j-feature img')).every(i=>i.naturalWidth>0)")
    links=p.locator('#cityFeed a').evaluate_all('a=>a.map(x=>x.href)')
    assert len(set(links))==len(links)<=10
    expect(p.locator("#cityFeed .postcard[aria-hidden=true]")).to_have_count(len(links))
    p.locator("#cityFeed").scroll_into_view_if_needed()
    expect(p.locator("#cityFeed.await-art")).to_have_count(0)
    assert p.locator("#cityFeed a").evaluate_all("rows=>rows.every(a=>a.querySelector('time') && a.querySelector('span') && getComputedStyle(a.querySelector('.postcard'),'::before').backgroundImage.includes(a.querySelector('.art-car')?'shops-art.webp':'postcards.webp'))")
    for w in (320,390,768,1280):
        p.set_viewport_size({'width':w,'height':800})
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    data['events'][0]['title']='<img src=x>テスト'
    for button in p.locator('#newsTopics button').all():
        button.click()
        expect(button).to_have_attribute('aria-pressed','true')
        assert p.locator('#cityFeed a').count()>0
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    expect(p.locator('#localPress a')).to_have_count(6)
    p.locator('#newsTopics button').first.click()
    p.locator('#moreNews').click()
    links=p.locator('#cityFeed a').evaluate_all('a=>a.map(x=>x.href)')
    assert len(set(links))==len(links)>10
    p.evaluate("localStorage.removeItem('nakatsu:city-feed:3')")
    p.route('**/city-news.json',lambda r:r.fulfill(json=data))
    p.route('https://raw.githubusercontent.com/**',lambda r:r.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*'}))
    p.set_viewport_size({'width':390,'height':844})
    p.reload()
    p.locator('#cityFeed').scroll_into_view_if_needed()
    expect(p.locator('#cityFeed')).to_contain_text('<img src=x>')
    assert not p.locator('#cityFeed img').count()
    expect(p.locator("#cityFeed a").filter(has_text="<img src=x>").locator(".postcard")).to_have_count(1)
    before=len(requests)
    p.reload()
    p.locator('#cityFeed').scroll_into_view_if_needed()
    expect(p.locator('#cityFeed')).to_contain_text('<img src=x>')
    assert len(requests)==before
    b.close()
    print('Feed fallback, live update, deduplication, text escaping and four widths OK')
