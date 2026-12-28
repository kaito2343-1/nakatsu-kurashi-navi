"""Sprint 24. Check the public directory without external calls."""
import os,json,gzip
from pathlib import Path
from threading import Thread
from collections import Counter
from playwright.sync_api import sync_playwright,expect
from public_site import Handler,Server

root=Path(__file__).resolve().parents[1]
rows=json.load(gzip.open(root/'listings.bin'))
new=[f for f in rows if f.get('civic')]
assert Counter(f['civic']['kind'] for f in new)==dict(hospital=56,educational_institution=56,park=25,car_park=2)
assert all(f['fieldReview']['sources']['point']==f['point']['source'] for f in new)
for f in new:
    html=(root/'places'/f"{f['id']}.html").read_text()
    assert f['point']['source'] in html
    if f['civic']['kind']!='park':assert "creativecommons.org/licenses/by/4.0/" in html
assert not any(f['name'].endswith(('南部幼稚園','和田幼稚園','津民小学校')) for f in new)
with Server(('127.0.0.1',0),Handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=getattr(pw,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    p=b.new_page(service_workers='block',viewport={'width':390,'height':844})
    base=f'http://127.0.0.1:{server.server_port}/shops.html'
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:') else r.abort())
    el=p.locator
    p.goto(base+'?category=教育')
    expect(el('#resultCount')).to_have_attribute('data-size','56')
    assert p.evaluate('facilities.filter(f=>f.civic?.kind==="hospital").every(f=>getOpenStatus(f).state==="unknown")')
    for query,name in [('とよだしょうがっこう','豊田小学校'),('中津南高校','中津南高等学校'),('髙椋','高椋クリニック'),('中津北公園','二ノ丸公園')]:
        el('#resetBtn').click()
        el('#keywordInput').fill(query)
        expect(el('#cardList')).to_contain_text(name)
    for i,word in [(5074,'0979-22-5470'),(5073,'0979-26-8020'),(24302,'20分以内無料'),(24404,'市の写真'),(24123,'教育機関一覧')]:
        p.goto(base+f'?place={i}')
        expect(el('#placeSheet')).to_contain_text(word)
        assert el('.sheet-body').evaluate('e=>e.scrollWidth<=e.clientWidth')
        if i==5074:expect(el('.sheet-actions a[href^="tel:"]')).to_have_attribute('href','tel:0979225470')
    assert not errors,errors
    print('139 source checks, education, kana, parks, medical hours and phone links OK')
    b.close()
