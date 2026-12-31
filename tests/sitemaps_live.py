"""Check the current Cloudflare release instead of the legacy GitHub Pages host."""
from urllib.request import urlopen
from xml.etree import ElementTree
from urllib.robotparser import RobotFileParser

base = 'https://nakatsu-navi.pages.dev/'


def get(name, types):
    with urlopen(base+name,timeout=30) as response:
        assert response.status == 200 and response.url == base+name, response.url
        assert response.headers.get_content_type() in types, response.headers
        data = response.read()
        print(name, response.status, len(data), 'bytes')
        return data


def urls_in(sitemap):
    xml = get(sitemap, ('application/xml', 'text/xml'))
    return [node.text for node in ElementTree.fromstring(xml).findall(
        './/{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]


rules = RobotFileParser()
rules.parse(get('robots.txt', ('text/plain',)).decode().splitlines())
assert base+'sitemap.xml' in rules.site_maps()
urls = urls_in('sitemap.xml')
assert get('sitemap.txt', ('text/plain',)).decode().splitlines() == urls
assert urls and len(urls) == len(set(urls))
assert all(u.startswith(base) and not u.endswith('.html') and '?' not in u and '#' not in u for u in urls)
for agent in ('OAI-SearchBot', 'Googlebot', 'bingbot', 'PerplexityBot'):
    assert all(rules.can_fetch(agent, url) for url in urls + rules.site_maps())
events = [url for url in urls if url.startswith(base+'event-')]
if events:
    assert events == urls_in('sitemap-events.xml')
print(len(urls), 'matching URLs including', len(events), 'active events. Public crawl policy OK')
