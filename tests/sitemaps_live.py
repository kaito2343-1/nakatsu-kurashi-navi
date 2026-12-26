"""Check the deployed files directly, independently of Search Console."""
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[1]
base = 'https://kaito2343-1.github.io/nakatsu-kurashi-navi/'
for name, types in [('sitemap.xml',('application/xml','text/xml')),('sitemap.txt',('text/plain',))]:
    with urlopen(base+name,timeout=30) as response:
        assert response.status == 200 and response.url == base+name, response.url
        assert response.headers.get_content_type() in types, response.headers
        content = response.read()
        assert content == (root/name).read_bytes(), name+' differs from this checkout'
        print(name, response.status, len(content), 'bytes')
    if name.endswith('.xml'):
        urls = [node.text for node in ElementTree.fromstring(content).findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
    else:
        assert content.decode('utf8').splitlines()==urls
assert urls and len(urls)==len(set(urls)) and all(url.startswith(base) for url in urls)
print(len(urls),'matching unique URLs')
