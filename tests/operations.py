"""Check public hours, legacy bookmarks, and owner failure paths without live accounts."""
import json
import os
import re
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from public_site import Handler, Server

ROOT = Path(__file__).resolve().parents[1]
# Tests run in a non-Japanese browser timezone to ensure times use Japan's calendar.
CASES = [
    (3081,"2027-01-05T11:00","closed"), (3081,"2027-01-06T10:00","open"),
    (4002,"2026-12-31T19:45","closed"), (4002,"2027-01-01T12:00","open"),
    (2058,"2027-01-02T12:00","closed"), (2061,"2026-12-31T17:00","closed"),
    (2072,"2027-01-04T11:00","closed"), (6218,"2027-01-01T09:00","open"),
    (4062,"2026-12-28T08:30","open"), (4062,"2026-12-29T10:00","closed"),
    (4068,"2027-01-11T11:00","closed"), (4068,"2027-01-12T17:15","closed"),
    (4065,"2026-12-25T10:00","unknown"), (4066,"2026-12-25T10:00","unknown"),
    (601,"2026-12-31T17:59","open"), (601,"2026-12-31T18:00","closed"),
    (4002,"2026-12-26T10:30","open"), (4002,"2026-12-25T10:30","closed"),
    (4002,"2026-12-25T22:30","closed"), (2003,"2026-12-25T01:00","closed"),
    (2004,"2026-12-25T01:00","open"), (2005,"2026-12-25T01:00","open"),
    (1, "2026-12-28T08:29", "closed"), (1, "2026-12-28T08:30", "open"),
    (1, "2026-12-28T17:15", "closed"), (1, "2026-12-29T10:00", "closed"),
    (2, "2027-01-04T10:00", "open"), (2, "2027-01-11T10:00", "closed"),
    (1, "2027-03-22T09:00", "closed"), (1, "2028-01-06T10:00", "unknown"),
    (19, "2026-12-25T10:00", "closed"), (19, "2027-01-04T12:00", "closed"),
    (19, "2027-01-05T12:00", "closed"), (19, "2027-01-06T12:00", "open"),
    (19, "2027-04-01T12:00", "closed"), (19, "2027-12-10T12:00", "unknown"),
    (22, "2026-12-31T16:29", "open"), (22, "2026-12-31T16:30", "closed"),
    (23, "2026-12-31T10:00", "closed"), (23, "2027-01-06T10:00", "open"),
    (2072, "2027-01-11T10:00", "open"), (2072, "2027-01-12T10:00", "closed"),
    (2073, "2027-02-23T10:00", "open"), (2073, "2027-02-24T10:00", "closed"),
    (2074, "2026-12-29T10:00", "closed"), (2075, "2027-01-03T11:00", "closed"),
    (17, "2027-01-11T11:30", "open"), (17, "2027-01-12T11:30", "closed"),
    (16, "2027-01-17T14:00", "closed"), (204, "2026-12-23T19:00", "closed"),
    (301, "2026-12-23T23:29", "open"), (301, "2026-12-23T23:30", "closed"),
    (612, "2027-01-01T13:00", "closed"), (620, "2027-01-08T22:30", "open"),
    (620, "2027-01-07T22:30", "closed"), (620, "2027-01-07T16:30", "closed"),
    (706, "2026-12-23T13:29", "open"), (706, "2026-12-23T13:30", "closed"),
    (706, "2026-12-23T16:00", "closed"), (706, "2026-12-23T17:00", "open"),
    (706, "2026-12-27T20:30", "closed"), (706, "2026-12-28T18:00", "closed"),
    (709, "2026-12-23T12:00", "closed"), (709, "2026-12-24T10:00", "open"),
    (709, "2026-12-24T19:30", "closed"), (710, "2026-12-27T19:10", "closed"),
    (710, "2027-02-11T19:10", "closed"), (710, "2027-02-12T19:10", "open"),
    (2011, "2026-12-24T14:59", "open"), (2011, "2026-12-24T15:00", "closed"),
    (2011, "2026-12-31T13:00", "unknown"), (2014, "2026-12-26T16:30", "open"),
    (2014, "2026-12-23T16:30", "closed"), (2014, "2027-01-11T16:30", "open"),
    (2014, "2027-01-01T12:30", "closed"), (3001, "2026-12-31T18:00", "closed"),
    (3001, "2027-01-03T11:00", "closed"), (3001, "2027-01-04T10:00", "open"),
    (4001, "2026-12-23T22:30", "closed"), (4003, "2026-12-23T23:29", "open"),
    (2007, "2026-12-24T02:59", "open"), (2007, "2026-12-24T03:00", "closed"),
    (2031, "2026-12-24T03:00", "open"), (2031, "2027-01-01T12:00", "unknown"),
    (2034, "2026-12-24T09:29", "closed"), (2034, "2026-12-24T09:30", "open"),
    (2039, "2026-12-31T18:59", "open"), (2039, "2026-12-31T19:00", "closed"),
    (2039, "2027-01-01T11:00", "closed"), (2039, "2027-01-02T11:00", "open"),
    (2046, "2026-12-31T18:00", "closed"), (2046, "2027-01-01T10:59", "closed"),
    (2046, "2027-01-01T11:00", "open"), (2046, "2027-01-01T18:00", "closed"),
    (2058, "2027-01-09T19:15", "open"), (2058, "2027-01-10T19:15", "closed"),
    (2058, "2027-01-11T19:15", "closed"), (2058, "2028-01-10T19:15", "unknown"),
    (2083, "2027-01-13T11:00", "closed"), (2083, "2027-01-20T11:00", "open"),
    (2084, "2027-02-28T17:59", "open"), (2084, "2027-02-28T18:00", "closed"),
    (2084, "2027-03-01T18:59", "open"), (2084, "2027-03-01T19:00", "closed"),
    (2084, "2027-10-31T18:30", "open"), (2084, "2027-11-01T18:30", "closed"),
    (2085, "2027-01-05T11:00", "closed"), (2085, "2027-01-06T11:00", "open"),
    (3031, "2027-01-01T11:00", "closed"), (3035, "2027-01-04T23:59", "open"),
    (3035, "2027-01-05T00:00", "closed"), (3067, "2026-12-31T23:00", "closed"),
    (3067, "2027-01-01T23:30", "open"), (3067, "2027-12-31T23:30", "unknown"),
    (4076, "2026-12-29T14:00", "closed"), (4076, "2027-02-02T12:00", "closed"),
    (4076, "2027-03-02T12:00", "open"), (4076, "2027-03-03T12:00", "closed"),
    (4076, "2027-05-05T12:00", "open"), (4076, "2027-05-06T12:00", "closed"),
    (4077, "2027-01-03T10:00", "closed"), (4077, "2027-01-04T10:00", "open"),
    (4078, "2027-03-24T13:00", "closed"), (4078, "2027-03-31T17:59", "open"),
    (4078, "2027-03-31T18:00", "closed"), (4078, "2027-04-01T11:00", "closed"),
    (4079, "2027-01-05T11:30", "closed"), (4079, "2027-01-12T11:30", "open"),
    (4079, "2027-01-19T11:30", "closed"), (4079, "2027-01-26T20:29", "open"),
    (4079, "2027-01-26T20:30", "closed"), (5022, "2027-01-02T12:30", "closed"),
    (5022, "2027-01-03T16:59", "open"), (5022, "2027-01-03T17:00", "closed"),
]


def check_catalog(page, base):
    page.goto(base + "shops.html")
    expect(page.locator("#resultCount")).to_have_attribute("data-size","647")
    actual = page.evaluate("Object.fromEntries(facilities.map(f=>[String(f.id), f.name]))")
    assert actual == json.loads((ROOT / "catalog-names.json").read_text())
    assert page.evaluate("""() => facilities.filter(f => f.reviewed).every(f =>
      f.address.startsWith("大分県中津市") && new URL(f.officialUrl).protocol === 'https:' &&
      (!f.phone || /^0[0-9-]+$/.test(f.phone)))""")
    results = page.evaluate("""cases => cases.map(([id,time]) =>
      getOpenStatus(facilities.find(f=>f.id===id),Date.parse(time + ':00+09:00')).state)""", CASES)
    for case, result in zip(CASES, results):
        assert case[2] == result, (case, result)
    assert page.evaluate("""() => {
      const place = facilities.find(f=>f.id===709);
      const at = Date.parse("2026-12-24T15:00:00+09:00");
      return getOpenStatus(place,at).label.includes("持ち帰り") &&
        getOpenStatus({...place, hours:"10:00〜12:00"},at).state === 'closed';
    }""")
    print(len(CASES), "Japan time, lunch, admission, holiday and special hours checks OK")
    page.evaluate("""localStorage.setItem("nakatsu_kurashi_navi_favorites","[15,708,707,4089,3012]")""")
    page.goto(base + "favorites.html")
    expect(page.locator(".card")).to_have_count(3)
    expect(page.locator("#retiredPlaces")).to_contain_text("閉店")
    page.locator("#retiredPlaces button").click()
    expect(page.locator("#retiredPlaces")).to_have_count(0)
    page.reload()
    expect(page.locator(".card")).to_have_count(3)
    for legacy, title, new in [(708, "中津からあげ もり山 万田・本店",15),
                               (707, "豊国畜産 ぶんごや",16),(4089, "大貞八幡薦神社",4087)]:
        page.goto(base + f"shops.html?q={title}#facility-{legacy}")
        expect(page.locator("#cardList article")).to_have_count(1)
        expect(page.locator(f"#facility-{new} .fav-btn")).to_have_attribute("aria-pressed","true")
    page.goto(base + "shops.html?q=カットコムズ#facility-3012")
    expect(page.locator("#retiredPlaces a")).to_have_attribute("href","https://www.cutcomz.jp/news/5814/")
    expect(page.locator(".card")).to_have_count(0)
    page.locator("#keywordInput").fill("からあげ")
    expect(page.locator("#retiredPlaces")).to_have_count(0)
    print("Catalog consistency, old IDs, favorites and closure notices OK")


# Isolate every operation, including sign-in, photo storage and sign-out.
SDK = """
window.fixture = {signedIn:false, failLogin:true, readError:true, failSave:true, failLogout:true,
                  writes:[], uploads:[], photoURL:"https://example.invalid/test.jpg"};
const fixture = window.fixture;
const user = {id:"mock",email:"owner@example.invalid"};
const owner = {facility_id:15,facility_name:"中津からあげ もり山 万田本店",approved:true};
const mock = {
  shop_owners:[owner,{...owner,facility_id:4,facility_name:"ID照合用"},
    {...owner,facility_id:5,approved:false},{...owner,facility_id:16,facility_name:"中津からあげ ぶんごや 本店"}],
  shop_profiles:[{...owner,hours:"11:00〜20:00"},{facility_id:16,facility_name:"別の店舗"}],
  shop_status:[],shop_photos:[]
};
window.supabase={createClient:()=>({
  auth:{
    getSession:async()=>({data:{session:fixture.signedIn?{user}:null}}),
    signInWithPassword:async()=>{if(fixture.failLogin)throw Error("network");
      fixture.signedIn=true;return {data:{session:{user}}}},
    signOut:async()=>{if(fixture.failLogout)return {error:{message:"failed"}};
      fixture.signedIn=false;return {}}
  },
  from:table=>({
    select:()=>({
      eq:async()=>({data:mock[table]}),
      in:async()=>{if(table==='shop_photos' && fixture.readError)throw Error("network");
        return {data:mock[table]}}
    }),
    upsert:async value=>{
      fixture.writes.push([table,value]);
      await new Promise(r=>setTimeout(r,150));
      if(fixture.failSave) throw Error("network");
      return {}
    }
  }),
  storage:{from:()=>({
    upload:async(path,blob)=>{fixture.uploads.push([path,blob.type]);return {}},
    getPublicUrl:()=>({data:{publicUrl:fixture.photoURL}})
  })}
})};
"""


def check_portal(page, base):
    page.add_init_script(SDK)
    page.goto(base+"shop-dashboard.html")
    find = page.locator
    find("#loginEmail").fill("owner@example.invalid")
    find("#loginPassword").fill("test-only")
    find("#loginSubmit").click()
    expect(find("#loginMessage")).to_contain_text("接続できません")
    expect(find("#loginSubmit")).to_be_enabled()
    expect(find("#loginPassword")).to_have_value("")
    find("#loginPassword").fill("test-only")
    page.evaluate("fixture.failLogin=false")
    find("#loginSubmit").click()
    expect(find("#loadError")).to_be_visible()
    expect(find(".shop-card")).to_have_count(0)
    page.evaluate("fixture.readError=false")
    find("#reloadShops").click()
    expect(find(".shop-card[data-id]")).to_have_count(1)
    expect(find(".conflict-card")).to_have_count(2)
    expect(find(".pending-card button,.conflict-card button")).to_have_count(0)
    for width in [320,390,768,1280]:
        page.set_viewport_size({"width":width,"height":850})
        assert page.evaluate("document.body.scrollWidth<=innerWidth"),width
    find(".hours-input").fill("12:00〜18:00")
    page.evaluate("""() => {const b=document.querySelector('.save-business-btn'); b.click(); b.click()}""")
    expect(find(".business-message")).to_contain_text("更新を確認できません")
    assert page.evaluate("fixture.writes.length")==1
    expect(find(".hours-input")).to_have_value("12:00〜18:00")
    expect(find(".save-business-btn")).to_be_enabled()
    page.evaluate("fixture.failSave=false")
    find(".save-business-btn").click()
    expect(find(".business-message")).to_have_text("更新しました")
    find(".status-btn").first.click()
    expect(find(".status-message")).to_have_text("更新しました")
    find(".photo-input").set_input_files({"name":"test.jpg","mimeType":"image/jpeg","buffer":b"broken"})
    expect(find(".photo-message")).to_contain_text("画像の内容と形式が一致しません")
    assert page.evaluate("fixture.uploads.length")==0
    find(".photo-input").set_input_files(ROOT/"icons/icon-192.png")
    expect(find(".photo-message")).to_have_text("写真を更新しました")
    assert page.evaluate("fixture.uploads.length===1 && fixture.uploads[0][1]==='image/jpeg'")
    assert page.evaluate("fixture.writes.length===4 && fixture.writes.every(([,r])=>r.facility_id===15)")
    find("#logoutBtn").click()
    expect(find("#portalMessage")).to_contain_text("ログアウトを確認できません")
    page.evaluate("fixture.failLogout=false")
    find("#logoutBtn").click()
    expect(find("#loginView")).to_be_visible()
    expect(find("#shopList")).to_be_empty()
    expect(find("#loginPassword")).to_have_value("")
    print("Mock owner login, error recovery, ID conflicts, double submission, photos, logout OK")


if __name__ == "__main__":
    with Server(("127.0.0.1",0), Handler) as server, sync_playwright() as engine:
        Thread(target=server.serve_forever, daemon=True).start()
        origin = f"http://127.0.0.1:{server.server_port}/"
        name = os.getenv("ENGINE","chromium")
        browser = getattr(engine,name).launch(executable_path=os.getenv("BROWSER_PATH"))
        ctx = browser.new_context(service_workers="block",timezone_id="America/New_York",
                                  viewport={"width":390,"height":844})
        ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
        ctx.route("https://*.supabase.co/rest/v1/**",lambda r:r.fulfill(content_type="application/json",
                  headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*"},body="[]"))
        errors = []
        page = ctx.new_page()
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.set_default_timeout(10000)
        check_catalog(page,origin)
        check_portal(page,origin)
        assert not errors, errors
        browser.close()
