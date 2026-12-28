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
    preview=Path(tmp)/'preview'
    render(preview,origin,True)
    assert not (preview/'analytics.js').read_bytes() and 'noindex' in (preview/'_headers').read_text()
    assert origin+'/sitemap.xml' in (out/'robots.txt').read_text()
    b=getattr(pw,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    p=b.new_page(service_workers='block',viewport={'width':390,'height':844})
    # Simulate a consenting manual visitor only in this network-isolated fixture.
    p.add_init_script("Object.defineProperty(navigator, 'webdriver', {value:false})")
    def handle(r):
        if not r.request.url.startswith(origin+'/'):return r.abort()
        path=urlsplit(r.request.url).path
        file=out/path.lstrip('/')
        if file.is_dir():file=file/'index.html'
        elif not file.suffix:file=file.with_suffix('.html')
        if file.is_file():return r.fulfill(path=file)
        return r.fulfill(status=404,body='404')
    p.route('**/*',handle)
    p.goto(origin+'/')
    expect(p.locator('#homeCategoryRail a[data-size]').first).to_have_attribute('data-size','647',timeout=14000)
    p.evaluate("localStorage.setItem('nakatsu:analytics:v1','yes')")
    p.goto(origin+'/ig?utm_source=instagram&utm_medium=profile&utm_campaign=launch30')
    assert p.evaluate("dataLayer.some(x=>x[2]?.campaign_source==='instagram')")
    p.locator('[data-topic="market"]').click()
    expect(p).to_have_url(origin+'/market')
    p.locator('a[href="places/2031"]').click()
    expect(p).to_have_url(origin+'/places/2031')
    p.wait_for_load_state('load')
    assert p.evaluate("dataLayer.some(x=>x[2]?.listing_id==='n2031' && x[2].from_guide==='market')")
    p.locator('a.primary').click()
    expect(p.locator('#placeSheet')).to_be_visible(timeout=15000)
    assert 'google-site-verification' in (out/'index.html').read_text()
    import json
    posts=json.loads((Path(__file__).resolve().parents[1]/'data/ig-posts.json').read_text())
    assert len(posts)==32
    for item in posts:
        topic=item['topic']
        p.goto(origin+'/ig?utm_source=instagram&utm_medium='+item['medium']+'&utm_campaign=launch30&utm_content='+topic)
        assert p.evaluate("topic=>dataLayer.some(x=>x[2]?.campaign_content===topic)",topic),topic
        expect(p.locator(f'a[data-topic="{topic}"]').first).to_have_attribute('href',item['href'])
    p.goto(origin+'/ig?utm_source=instagram&utm_medium=story&utm_campaign=launch30&utm_content=not_a_post')
    assert not p.evaluate("dataLayer.some(x=>x[2]?.campaign_content)")
    legacy='https://kaito2343-1.github.io/nakatsu-kurashi-navi/'
    old=b.new_page(service_workers='block')
    def serve(r):
        if r.request.url.startswith(legacy):
            return r.fulfill(content_type='text/html',body='<body><script>'+Path('analytics.js').read_text()+'</script></body>')
        return r.fulfill(content_type='text/html',body='ok')
    old.route('**/*',serve)
    for before,after in [('',''),('index.html#events','#events'),('places/2031.html','places/2031'),('ig.html?utm_source=instagram','ig?utm_source=instagram'),('shops.html?place=2031','shops?place=2031')]:
        old.goto(legacy+before,wait_until='commit')
        expect(old).to_have_url(origin+'/'+after)
    old.goto(legacy+'shops.html?code=test')
    expect(old).to_have_url(legacy+'shops.html?code=test')
    old.evaluate("localStorage.setItem('nakatsu_kurashi_navi_favorites','[2031]')")
    old.goto(legacy+'favorites.html')
    expect(old.locator('aside a')).to_have_attribute('href',origin+'/favorites')
    assert old.evaluate("localStorage.getItem('nakatsu_kurashi_navi_favorites')")=='[2031]'
    old.close()
    b.close()
    print('Pages simulation OK')
