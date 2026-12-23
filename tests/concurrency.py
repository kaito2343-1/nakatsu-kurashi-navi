"""Local-only concurrency regression. Run with BROWSER_PATH set to a Chromium binary."""
import asyncio
import json
import os
from collections import Counter
from http.server import ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlsplit

from playwright.async_api import async_playwright

from public_site import Handler

CLIENTS = 12
N = 1000
ITERATIONS = 20
DATA = json.dumps([{"id": i, "name": f"動作検証店{i:04d}", "category": "定食", "is_published": True,
                    "hours": "10:00〜22:00", "address": f"架空町{i:04d}番地"} for i in range(N)],
                  ensure_ascii=False)


class Server(ThreadingHTTPServer):
    request_queue_size = 128


async def exercise(origin):
    errors = []
    api = Counter()

    async def network(route):
        req = route.request
        if req.method == "GET" and req.url.startswith(origin):
            return await route.continue_()
        url = urlsplit(req.url)
        if req.method == "GET" and url.hostname.endswith(".supabase.co") and url.path.startswith("/rest/v1/"):
            table = url.path.rsplit("/", 1)[1]
            api[table] += 1
            # Test a late response that must not overwrite current input.
            await asyncio.sleep(0.25 if table == "facilities" else 0.05)
            return await route.fulfill(content_type="application/json",
                headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"},
                body=DATA if table == "facilities" else "[]")
        return await route.abort()

    async with async_playwright() as engine:
        browser = await engine.chromium.launch(executable_path=os.getenv("BROWSER_PATH"))
        clients = []
        for _ in range(CLIENTS):
            page = await browser.new_page(viewport={"width": 390, "height": 844}, service_workers="block")
            page.on("pageerror",lambda e:errors.append(str(e)))
            await page.route("**/*",network)
            clients.append(page)

        async def session(page, num):
            page.set_default_timeout(45000)
            await page.goto(origin + f"shops.html?q=動作検証店{num:04d}",wait_until="domcontentloaded")
            await page.wait_for_function("document.getElementById('dynamicFacilitiesStatus')?.hidden")
            count = await page.evaluate("facilities.length")
            assert await page.evaluate("window.NAKATSU_DYNAMIC_FACILITIES?.length") == N
            assert await page.locator("#cardList .card-title").inner_text() == f"動作検証店{num:04d}"
            field = page.locator("#keywordInput")
            for run in range(ITERATIONS):
                idx = (num * 71 + run * 47) % N
                await field.fill(f"架空町{idx:04d}")
                title = await page.locator("#cardList .card-title").inner_text()
                assert title == f"動作検証店{idx:04d}", (num,run,title)
            await field.fill("動作検証店")
            await page.wait_for_function("document.querySelectorAll('.card').length===24")
            await page.locator("#moreResults").click()
            assert await page.locator(".card").count()==48
            return count

        counts = await asyncio.gather(*(session(p,i) for i,p in enumerate(clients)))
        assert not errors,errors
        assert len(set(counts))==1
        assert api=={k:CLIENTS for k in ("facilities","shop_status","shop_profiles","shop_photos")},api
        print(f"{CLIENTS} clients x {counts[0]} listings, {sum(api.values())} simulated reads, "
              f"{CLIENTS*ITERATIONS} queries and {CLIENTS} pagination checks OK")
        await browser.close()


if __name__ == "__main__":
    with Server(("127.0.0.1",0),Handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            asyncio.run(exercise(f"http://127.0.0.1:{server.server_port}/"))
        finally:
            server.shutdown()
