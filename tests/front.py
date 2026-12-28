"""Public journeys with simulated positions, isolated analytics and no account writes."""
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from public_site import Handler, Server
with Server(('127.0.0.1',0),Handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    browser=getattr(pw,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    ctx=browser.new_context(service_workers='block',viewport={'width':390,'height':844},locale='ja-JP')
    p=ctx.new_page()
    errors=[]
    p.set_default_timeout(9000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append(r.url) if r.url.startswith(base) and r.status>=400 else None)
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    el=p.locator
    p.clock.set_fixed_time('2026-12-27T03:00:00Z')
    requests=[]
    p.on('request',lambda r:requests.append(r.url))
    p.goto(base)
    expect(el('.cover span')).to_contain_text('冬の中津')
    expect(el('#homeCategoryRail a[data-size]').first).to_have_attribute('data-size','647')
    assert not any('/landmarks/' in u for u in requests)
    for dx,dy,target in [(10,90,'#walk'),(-90,2,'yabakei.html'),(100,0,'#walk')]:
        el('.cover').evaluate("""(node,[x,y])=>{
          for(const name of ['touchstart','touchend']){
            const event=new Event(name,{bubbles:true,cancelable:true});
            event.touches=[{clientX:120,clientY:90}];
            event.changedTouches=[{clientX:120+x,clientY:90+y}];
            node.dispatchEvent(event);
          }
        }""",[dx,dy])
        expect(el('.cover')).to_have_attribute('href',target)
    for width in [320,390,768,1280]:
        p.set_viewport_size(dict(width=width,height=844))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if width<700:
            assert el('.sections').bounding_box()['y']+el('.sections').bounding_box()['height']<=el('#bottomNav').bounding_box()['y']+1
    p.set_viewport_size(dict(width=390,height=844))
    p.emulate_media(reduced_motion='reduce')
    el('#spotControls button').last.click()
    p.wait_for_function("document.getElementById('spotRail').scrollLeft>50")
    el('#spotRail').press('ArrowLeft')
    p.wait_for_function("document.getElementById('spotRail').scrollLeft<2")
    for img in el('#spotRail img').all():
        img.scroll_into_view_if_needed()
        p.wait_for_function('i=>i.naturalWidth>0',arg=img.element_handle())
    word=el('#newsWord')
    word.fill('交通　安全')
    expect(el('#cityFeed a').first).to_contain_text('交通安全')
    word.fill('<img src=x>')
    expect(el('#cityFeed')).to_contain_text('該当する見出しはありません')
    assert not el('#cityFeed img').count()
    el('#newsSearch button').click()
    expect(el('#cityFeed h3')).to_have_count(2)
    assert not errors,errors
    print('Swipe handlers, 4 widths, deferred photos, news filtering and recovery OK')
    browser.close()
