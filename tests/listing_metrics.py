"""Simulate a production page with local files. Block all external traffic."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base="https://kaito2343-1.github.io/nakatsu-kurashi-navi/"
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    b=getattr(pw,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    p=b.new_page(service_workers="block")
    p.set_default_timeout(12000)
    def route(r):
        url=r.request.url
        if url.startswith(base):
            file=root/urlsplit(url[len(base):]).path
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
    print('Consent, detail, repaint, map, telephone, withdrawal and excluded category OK')
    b.close()
