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
    b=pw.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
    p=b.new_page(service_workers='block')
    base=f'http://127.0.0.1:{server.server_port}/'
    p.clock.set_fixed_time(max(row['date'] for rows in data.values() for row in rows))
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    p.goto(base)
    expect(p.locator('#cityFeed h3')).to_have_count(2)
    links=p.locator('#cityFeed a').evaluate_all('a=>a.map(x=>x.href)')
    assert len(set(links))==len(links)<=10
    for w in (320,390,768,1280):
        p.set_viewport_size({'width':w,'height':800})
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    data['events'][0]['title']='<img src=x>テスト'
    p.route('https://raw.githubusercontent.com/**',lambda r:r.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*'}))
    p.reload()
    expect(p.locator('#cityFeed')).to_contain_text('<img src=x>')
    assert not p.locator('#cityFeed img').count()
    b.close()
    print('Feed fallback, live update, deduplication, text escaping and four widths OK')
