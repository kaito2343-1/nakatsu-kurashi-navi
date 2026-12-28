"""Simulate a production page with local files. Block all external traffic."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base="https://nakatsu-navi.pages.dev/"
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    b=getattr(pw,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    p=b.new_page(service_workers="block")
    p.set_default_timeout(12000)
    # Simulate a consenting manual visitor only in this network-isolated fixture.
    p.add_init_script("Object.defineProperty(navigator, 'webdriver', {value:false})")
    def route(r):
        url=r.request.url
        if url.startswith(base):
            file=root/urlsplit(url[len(base):]).path
            if file.name=='analytics.js':
                return r.fulfill(content_type='text/javascript',body=file.read_text().replace('https://kaito2343-1.github.io',base.rstrip('/')).replace('/nakatsu-kurashi-navi/','/'))
            if file.is_file():return r.fulfill(path=file)
        r.abort()
    p.route("**/*",route)
    p.goto(base+"shops.html?place=16&q=private")
    sheet=p.locator('#placeSheet')
    expect(sheet).to_be_visible()
    assert not p.evaluate('window.dataLayer')
    p.evaluate("localStorage.setItem('nakatsu:analytics:v1','yes')")
    p.reload()
    expect(sheet).to_be_visible()
    def events():
        return p.evaluate("dataLayer.filter(e=>e[0]==='event' && e[2]?.listing_id).map(e=>[e[1],e[2].listing_id])")
    expected=[['listing_view','n16']]
    assert events()==expected,events()
    sheet.locator('[data-act=favorite]').click()
    assert events()==expected
    p.evaluate("document.addEventListener('click',e=>e.preventDefault())")
    for action in ('map','phone'):
        sheet.locator('.sheet-actions a'+('[href^="tel:"]' if action=='phone' else '[href^="https:"]')).first.click()
        expected.append([action+'_click','n16'])
        assert events()==expected,events()
    assert 'private' not in p.evaluate('JSON.stringify(dataLayer)')
    p.evaluate("window.dispatchEvent(new StorageEvent('storage',{key:'nakatsu:analytics:v1',newValue:'no'}));document.dispatchEvent(new CustomEvent('nakatsu:listing-open'))")
    assert events()==expected
    p.goto(base+'shops.html?place=1')
    expect(sheet).to_be_visible()
    assert not events()
    p.evaluate("localStorage.removeItem('nakatsu:analytics:v1')")
    p.goto(base+'places/16.html')
    assert not p.evaluate('window.dataLayer')
    p.evaluate("localStorage.setItem('nakatsu:analytics:v1','yes')")
    p.goto(base+'cafe.html?q=private')
    p.locator('a[href="places/601.html"]').first.click()
    expect(p.locator('main[data-listing="n601"]')).to_be_visible()
    assert events()==[['listing_view','n601']],events()
    p.evaluate("document.addEventListener('click',e=>e.preventDefault())")
    p.locator('main a[href^="https://www.google.com/maps"]').first.click()
    p.locator('main a[href^="tel:"]').first.click()
    assert events()==[[k,'n601'] for k in ('listing_view','map_click','phone_click')]
    payloads=p.evaluate("dataLayer.filter(e=>e[2]?.listing_id).map(e=>e[2])")
    assert payloads==[dict(listing_id='n601',listing_surface='page',from_guide='cafe')]*3,payloads
    assert 'private' not in p.evaluate('JSON.stringify(dataLayer)')
    p.goto(base+'places/16.html?place=601#private',referer='https://example.org/cafe.html')
    assert events()==[['listing_view','n16']]
    assert 'from_guide' not in p.evaluate('JSON.stringify(dataLayer)')
    p.goto(base+'places/1.html?place=601')
    assert not events()
    p.goto(base+'shops.html?place=16')
    expect(sheet).to_be_visible()
    assert events()==[['listing_view','n16']]
    assert p.evaluate("dataLayer.some(e=>e[2]?.listing_surface==='sheet')")
    p.goto(base+'ig.html?query=private')
    for width in (320,390,768,1280):
        p.set_viewport_size(dict(width=width,height=844))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert p.locator('[data-topic]').count()==10
    p.evaluate("document.addEventListener('click',e=>e.preventDefault())")
    for a in p.locator('[data-topic]').all():
        a.click()
    assert p.evaluate("dataLayer.filter(e=>e[1]==='ig_link_click').map(e=>e[2].topic)") == ['ig_top','ig_search','ig_life','ig_event','season','market','nakadono','cafe','day','business']
    assert 'private' not in p.evaluate('JSON.stringify(dataLayer)')
    for medium,content,allowed in [('story','s01_story01',True),('profile','f01_post01',False),('social','private',False)]:
        p.goto(base+'ig.html?utm_source=instagram&utm_campaign=launch30&utm_medium='+medium+'&utm_content='+content)
        view=p.evaluate("dataLayer.find(e=>e[1]==='page_view')[2]")
        assert view['campaign_source']=='instagram' and view['campaign_medium']==medium
        assert ('campaign_content' in view)==allowed and '?' not in view['page_location']
        assert 'private' not in p.evaluate('JSON.stringify(dataLayer)')
    p.goto(base+'market.html')
    p.locator('a[href="places/2031.html"]').click()
    p.wait_for_url(base+"places/2031.html", wait_until="load")
    assert events()==[['listing_view','n2031']]
    assert p.evaluate("dataLayer.some(e=>e[2]?.from_guide==='market')")
    print('Consent, detail, repaint, map, telephone, withdrawal and excluded category OK')
    b.close()
