"""Test production output, data quality, expiry and AI attribution without network traffic."""
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree
import json, os, re, sys

from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build_pages import render
from event_pages import EVENTS, JST, build_events, status

origin = 'https://nakatsu-navi.pages.dev'


def schemas(file):
    return [json.loads(v) for v in re.findall(r'<script type="application/ld\+json">(.*?)</script>', file.read_text(), re.S)]


def verify_site(out):
    urls = [node.text for node in ElementTree.parse(out/'sitemap.xml').findall('.//{*}loc')]
    assert len(urls) == len(set(urls)) and urls == (out/'sitemap.txt').read_text().splitlines()
    rules = RobotFileParser()
    rules.parse((out/'robots.txt').read_text().splitlines())
    assert rules.site_maps() == [origin + '/sitemap.xml']
    for ua in ('OAI-SearchBot', 'PerplexityBot', 'Googlebot', 'bingbot'):
        assert all(rules.can_fetch(ua, url) for url in urls + rules.site_maps())
    places = [schemas(p)[0] for p in (out/'places').glob('[0-9]*.html')]
    for item in places:
        assert item['url'] in urls and item['mainEntityOfPage']['@id'] == item['url']
        assert item['address']['addressLocality'] == '中津市'
    assert schemas(out/'places/620.html')[0]['@type'] == 'Restaurant'
    assert schemas(out/'places/808.html')[0]['@type'] == 'Place'
    for i in (620, 709, 808, 2031):
        assert 'openingHoursSpecification' not in schemas(out/f'places/{i}.html')[0]
    hours = schemas(out/'places/204.html')[0]['openingHoursSpecification']
    assert len(hours['dayOfWeek']) == 6 and 'https://schema.org/Wednesday' not in hours['dayOfWeek']
    assert hours['opens'] == '16:00' and hours['closes'] == '22:00'
    for slug in ('station', 'family', 'karaage', 'yabakei'):
        page = (out/f'{slug}.html').read_text()
        assert 'class="compare"' in page and '2026年12月31日編集' in page
        assert set(re.findall('href="#(choice-\\d+)"', page)) == set(re.findall('id="(choice-\\d+)"', page))
    print(len(urls), 'URLs,', len(places), 'places,', sum(x['@type']!='Place' for x in places),
          'businesses,', sum('openingHoursSpecification' in x for x in places), 'complete schedules')


def calendar_fixture(root, day):
    root.mkdir()
    (root/'index.html').write_text('<div id="dates" aria-live="polite"></div>')
    (root/'sitemap.xml').write_text('<urlset></urlset>')
    (root/'sitemap.txt').write_text('')
    news = {'calendar':[dict(doc=e.source,kind=e.calendar,start=e.start[:10],free=e.free) for e in EVENTS if e.calendar]}
    (root/'city-news.json').write_text(json.dumps(news))
    build_events(root, origin, datetime.fromisoformat(day).replace(tzinfo=JST))
    return root


def verify_calendar(base):
    live = calendar_fixture(base/'live', '2026-12-31')
    archive = calendar_fixture(base/'archive', '2027-03-01')
    assert not (archive/'sitemap.txt').read_text()
    entries = (live/'sitemap.txt').read_text().splitlines()
    assert len(set(entries)) == len(EVENTS)
    assert [n.text for n in ElementTree.parse(live/'sitemap-events.xml').findall('.//{*}loc')] == entries
    for e in EVENTS:
        file = live / (e.path+'.html')
        data, = schemas(file)
        assert data['@type'] == 'Event' and data['url'] == origin + '/' + e.path
        assert data['name'] == e.title and data['location']['name'] == e.venue
        assert data['startDate'][:10] == e.start[:10] and e.source_url in file.read_text()
        assert data['url'] in (live/'sitemap.xml').read_text()
        assert 'noindex' in (archive/file.name).read_text() and not schemas(archive/file.name)
    changes = json.loads((live/'city-news.json').read_text())
    changes['events'] = [dict(id='2026121600033',title='１月１６日 外あそび中止')]
    affected = {e.slug: status(e, changes, '2026-12-31') for e in EVENTS}
    assert affected['park'] == '中止' and not affected['play']
    assert status(next(e for e in EVENTS if e.slug=='park'), {}, '2027-01-01') == '日程を再確認中'
    print('Scheduled, expired, cancelled and withdrawn events OK')


def check_browser(out, browser):
    p = browser.new_page(service_workers='block', locale='ja-JP', viewport={'width':390, 'height':844})
    p.set_default_timeout(7000)
    errors, ga = [], []
    p.on('pageerror',lambda e:errors.append(str(e)))
    def handle(r):
        if not r.request.url.startswith(origin+'/'):
            if 'googletagmanager.com' in r.request.url:
                ga.append(r.request.url)
            return r.abort()
        f = out/urlsplit(r.request.url).path.lstrip('/')
        if f.is_dir():
            f = f/'index.html'
        elif not f.suffix:
            f = f.with_suffix('.html')
        if not f.is_file():
            return r.fulfill(status=404)
        return r.fulfill(path=f)
    p.route('**/*',handle)
    # Simulate a manual, consenting user only inside the isolated fixture.
    p.add_init_script("Object.defineProperty(navigator, 'webdriver', {value:false})")
    p.goto(origin+'/station?query=private', referer='https://chatgpt.com/c/private')
    assert not ga and not p.evaluate('window.dataLayer')
    p.get_by_role('button',name='同意する',exact=True).click()
    def ai():
        assert 'private' not in p.evaluate('JSON.stringify(dataLayer)')
        return p.evaluate('dataLayer.filter(e=>e[0]==="event" && e[1].startsWith("ai_")).map(e=>e[1])')
    assert ai() == ['ai_referral_chatgpt']
    p.reload()
    assert not ai()
    for ref, tag, result in [
        ('https://www.perplexity.ai/search/private', '', 'ai_referral_perplexity'),
        ('https://copilot.microsoft.com/chat', '', 'ai_referral_copilot'),
        ('https://gemini.google.com/app', '', 'ai_referral_gemini'),
        ('https://claude.ai/chat', '', 'ai_referral_claude'),
        ('https://www.google.com/', '', ''),
        ('https://chatgpt.com.example.org/', '', ''),
        (origin + '/day', '?utm_source=chatgpt.com', ''),
        ('', '?utm_source=chatgpt.com&utm_source=private', ''),
        ('', '?utm_source=chatgpt.com', 'ai_tagged_chatgpt')
    ]:
        p.goto(origin+'/family'+tag, referer=ref or None)
        assert ai() == ([result] if result else []), ref
    for slug in ['station','family','karaage','yabakei']+[e.path for e in EVENTS]:
        p.goto(origin+'/'+slug)
        expect(p.locator('h1')).to_be_visible()
        for width in (320,390,768,1280):
            p.set_viewport_size(dict(width=width,height=844))
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'), (slug,width)
        if os.getenv("SHOTS") and slug in ('station','event-20270116-park','family'):
            p.set_viewport_size(dict(width=390,height=880))
            p.screenshot(path=os.path.join(os.environ['SHOTS'],slug+'.png'))
    p.goto(origin+'/')
    expect(p.locator('#homeCategoryRail a[data-size]').first).to_be_visible()
    if p.locator('#eventGuides').count():
        p.locator('#allDates').click()
        link = p.locator('#dates a[href*="event-"]').first
        expect(link).to_be_visible()
        link.click()
        expect(p.locator('main.event-page')).to_be_visible()
    assert not errors,errors
    print('First consent, AI referrals, spoofed domains, reload, privacy, navigation, four widths OK')


with TemporaryDirectory() as tmp:
    base = Path(tmp)
    render(base/'prod',origin,False)
    verify_site(base/'prod')
    verify_calendar(base)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
        check_browser(base/'prod',browser)
        browser.close()
