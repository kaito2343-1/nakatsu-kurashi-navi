from public_site import Handler,Server
from threading import Thread
from playwright.sync_api import sync_playwright
import os,statistics
with Server(('127.0.0.1',0),Handler) as server,sync_playwright() as w:
 Thread(target=server.serve_forever,daemon=True).start()
 b=w.chromium.launch(executable_path=os.environ['BROWSER_PATH'])
 base=f'http://127.0.0.1:{server.server_port}/'
 for route,sel in [('', '#homeCategoryRail a[data-size]'),('shops.html','.card-title')]:
  times=[];sizes=[]
  for i in range(5):
   p=b.new_page(service_workers='block',viewport=dict(width=390,height=844),is_mobile=True)
   p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
   c=p.context.new_cdp_session(p)
   c.send("Network.enable")
   c.send('Network.emulateNetworkConditions',dict(offline=False,latency=100,downloadThroughput=500000,uploadThroughput=200000))
   p.goto(base+route,wait_until='commit')
   p.locator(sel).first.wait_for(state='attached')
   times.append(round(p.evaluate('performance.now()')))
   p.wait_for_timeout(750)
   rows=p.evaluate("performance.getEntries().filter(e=>['resource','navigation'].includes(e.entryType)&&e.name.startsWith(location.origin)).map(e=>[e.name.split('/').pop(),e.transferSize])")
   sizes.append(sum(x[1] for x in rows))
   if i==0:print(rows,flush=True)
   p.close()
  print(route or 'home',times,sizes,'median',statistics.median(times),statistics.median(sizes),flush=True)
