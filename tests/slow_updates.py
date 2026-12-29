"""A slow CORS round trip must not block the local catalog or lose the user's search."""
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from public_site import Handler,Server
import os
with Server(('127.0.0.1',0),Handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    b=getattr(pw,os.getenv('ENGINE','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
    p=b.new_page(service_workers="block")
    p.route('https://**',lambda r:r.abort())
    p.clock.install()
    p.add_init_script("""
    const get=window.fetch.bind(window);
    window.fetch=(url,opt)=>{
      if (!String(url).includes('.supabase.co/')) return get(url,opt);
      return new Promise((resolve,reject)=>{
        const t=setTimeout(()=>resolve(new Response('[]',{status:200})),12000);
        opt.signal.addEventListener('abort',()=>{clearTimeout(t);reject(new Error('timeout'))});
      });
    };
    """)
    p.goto(base+'shops.html')
    expect(p.locator('#dynamicFacilitiesStatus')).to_have_attribute("data-loading","")
    p.locator('#keywordInput').fill('から揚げ')
    expect(p.locator('#cardList')).to_contain_text('ぶんごや')
    result_ids=p.locator('.place-card').evaluate_all("cards=>cards.map(c=>c.dataset.id)")
    assert len(result_ids)==12
    p.clock.fast_forward(7500)
    expect(p.locator('#dynamicFacilitiesStatus')).to_have_attribute("data-loading","")
    p.clock.fast_forward(5000)
    expect(p.locator('#dynamicFacilitiesStatus')).to_be_hidden()
    expect(p.locator('#resultCount')).to_have_attribute('data-size',str(len(result_ids)))
    assert p.locator('.place-card').evaluate_all("cards=>cards.map(c=>c.dataset.id)")==result_ids
    expect(p.locator('#keywordInput')).to_have_value('から揚げ')
    print('12 second delayed responses, immediate search and query retention OK')
    b.close()
