import json, os, re
from pathlib import Path
from threading import Thread
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright, expect
from public_site import Handler, Server
root = Path(__file__).resolve().parents[1]
urls = [n.text for n in ElementTree.parse(root/'sitemap.xml').findall('.//{*}loc')]
assert len(urls)==len(set(urls))==387
assert any(u.endswith("/day.html") for u in urls)
names = json.loads((root/'catalog-names.json').read_text())
assert len(list((root/'places').glob('[0-9]*.html'))) == 371
for i in [4059,4062,4065,4066,4067,4068]:
    html=(root/f'places/{i}.html').read_text()
    assert '候補' not in html and 'tel:0979-' in html
for file in (root/'places').glob('[0-9]*.html'):
    html=file.read_text()
    obj=json.loads(re.search(r'application/ld\+json">(.*?)</script>',html)[1])
    assert obj['name']==names[file.stem] and obj['url'] in urls
    assert f'rel="canonical" href="{obj["url"]}"' in html
    assert f'place={file.stem}"' in html
with Server(('127.0.0.1',0),Handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    b=p.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
    plain=b.new_page(java_script_enabled=False,service_workers='block')
    plain.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    plain.goto(base)
    plain.locator('#localGuides > summary').click()
    plain.locator('#walk a[data-place="22"]').click()
    expect(plain.locator('h1')).to_contain_text('中津城')
    plain.goto(base+'places/')
    expect(plain.locator('#categories a')).to_have_count(9)
    expect(plain.locator('#directory li a')).to_have_count(647)
    for w in [320,390,768,1280]:
        plain.set_viewport_size({'width':w,'height':800})
        assert plain.evaluate('document.documentElement.scrollWidth<=innerWidth')
    plain.locator('#categories a[href="#health"]').click()
    expect(plain.locator('#health h2')).to_be_in_viewport()
    plain.close()
    page=b.new_page(service_workers='block')
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page.goto(base)
    page.locator('main a[href="places/"]').click()
    expect(page.locator('li a')).to_have_count(len(names))
    page.locator('a[href="6002.html"]').click()
    for w in (320,390,768,1280):
        page.set_viewport_size({'width':w,'height':800})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    expect(page.locator('figure img')).to_have_attribute('src','../photos/road.webp')
    page.wait_for_function("document.querySelector('figure img').naturalWidth>0")
    page.locator('.primary').click()
    expect(page.locator('#placeTitle')).to_have_text(names['6002'])
    print('Directory, sitemap, structured data, 4 widths and detail OK')
    b.close()
