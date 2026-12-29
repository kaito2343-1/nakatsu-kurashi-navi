"""Read-only static release checks. --csv writes the listing review queue to stdout."""
from pathlib import Path
from urllib.parse import urlsplit,unquote
from html.parser import HTMLParser
from collections import Counter
from xml.etree import ElementTree
import gzip,json,re,csv,sys,unicodedata
root=Path(__file__).resolve().parents[1]
base="https://kaito2343-1.github.io/nakatsu-kurashi-navi/"
rows=json.load(gzip.open(root/'listings.bin'))
names=json.loads((root/'catalog-names.json').read_text())
assert len({x['id'] for x in rows})==len(rows)
assert names=={str(x['id']):x['name'] for x in rows}
norm=lambda s: re.sub(r'[\s・]+','',unicodedata.normalize('NFKC',s)).lower()
pairs=Counter((norm(f['name']),norm(f['address'])) for f in rows)
assert max(pairs.values())==1
writer=csv.writer(sys.stdout) if '--csv' in sys.argv else None
keys=['id','name','category','address','phone','hours','closed','officialUrl','sourceMemo','updatedAt']
photos=json.loads((root/'photo-catalog.js').read_text().split('Object.freeze(',1)[1].split(');',1)[0])
if writer:writer.writerow(keys+['照合','位置出典','位置確認日','写真出典','閉業確認'])
stats=Counter()
pending=Counter()
for f in rows:
    assert f.get('category') and f.get('name')
    for k in ['address','phone','hours','closed','officialUrl']:
        v=f.get(k,'')
        if not v or re.search(r'要確認|確認中|不明|未確認|^大分県中津市(周辺|内)?$',v):
            stats[k]+=1
            if not f.get("reviewed"):pending[k]+=1
    for k in ['mapUrl','officialUrl']:
        if f.get(k):assert urlsplit(f[k]).scheme in ('https','http') and urlsplit(f[k]).hostname
    if f.get('phone'):assert re.fullmatch(r'#?[0-9ー() －-]+',f['phone']),f['id']
    if f.get('reviewed'):
        assert f.get('sourceMemo') and f['officialUrl'].startswith('https://') and re.fullmatch(r'20\d\d/\d\d/\d\d',f['updatedAt'])
    point=f.get('point',{})
    if point:
        review=f.get('fieldReview')
        other=review.get('sources',{}).get('point') if isinstance(review,dict) else None
        if review is True and f.get('special'):
            other=f['special'].get('source')
        assert point['source'] in [f['officialUrl'],other] and point['source'].startswith('https://') and 33.35<point['lat']<33.66 and 130.98<point['lng']<131.28
    pic=photos.get(str(f['id']),{})
    if pic:assert pic['name']==f['name'] and (root/pic['src']).is_file() and pic['source'] and pic['license']
    if writer:
        writer.writerow([f.get(k,'') for k in keys]+['日付あり' if f.get('reviewed') else '未確認',point.get('source','未確認'),point.get('checked',''),pic.get('source','なし'),'未確認'])
class Scan(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids=set()
        self.refs=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if a.get('id'):
            assert a['id'] not in self.ids,(file,a['id'])
            self.ids.add(a['id'])
        for k in ('href','src','data-preview'):
            if a.get(k):self.refs.append(a[k])
pages={}
for file in root.rglob('*.html'):
    if 'disabled' in file.parts or 'dist' in file.parts:continue
    scan=Scan()
    scan.feed(file.read_text())
    pages[file]=scan
count=0
for file,scan in pages.items():
    for link in scan.refs:
        r=urlsplit(link)
        if r.netloc or r.scheme:continue
        dest=(file.parent/unquote(r.path)).resolve() if r.path else file
        if dest.is_dir():dest=dest/'index.html'
        assert dest.is_file(),(file,link)
        if r.fragment and dest in pages:
            assert unquote(r.fragment) in pages[dest].ids or r.fragment=='top',(file,link)
        count+=1
urls=[node.text for node in ElementTree.parse(root/'sitemap.xml').findall('.//{*}loc')]
assert len(set(urls))==len(urls)
assert (root/'sitemap.txt').read_text().splitlines()==urls
directory=pages[root/'places/index.html']
# The generated pages and interactive sheets must use identical consent scope.
detail=(root/'place-detail.js').read_text()
allowed=set(re.search(r'const shops = new Set\("([^"]+)"',detail)[1].split())
exceptions=json.loads(re.search(r'(\[[0-9,]+\])\.includes\(f.id\)',detail)[1])
for f in rows:
    if not f.get('reviewed'):
        continue
    html=(root/'places'/f"{f['id']}.html").read_text()
    ids=re.findall(r'data-listing="([^"]+)"',html)
    eligible=f['category'] in allowed or f['id'] in exceptions
    assert ids==(['n'+str(f['id'])] if eligible else []), f['id']
assert all(str(f['id'])+'.html' in directory.refs for f in rows if f.get('reviewed'))
home_places=re.findall(r'data-place="(\d+)" href="places/(\d+)\.html"',(root/'index.html').read_text())
assert len(home_places)==9 and all(a==b and (root/f'places/{b}.html').is_file() for a,b in home_places)
titles=set()
for url in urls:
    assert url.startswith(base)
    path=root/url.removeprefix(base)
    s=(path/'index.html' if path.is_dir() else path).read_text()
    assert f'rel="canonical" href="{url}"' in s and 'noindex' not in s
    title=re.search(r'<title>([^<]+)</title>',s)
    assert title and title[1] not in titles,url
    titles.add(title[1])
    assert re.search(r'name="description" content="[^"]+"',s),url
    image=re.search(r'property="og:image" content="([^"]+)"',s)
    assert image and image[1].startswith(base) and (root/image[1].removeprefix(base)).is_file(),url
    for schema in re.findall(r'type="application/ld\+json">(.*?)</script>',s,re.S):json.loads(schema)
if not writer:print(len(rows),'places',sum(bool(f.get('reviewed')) for f in rows),'dated',sum(bool(f.get('point')) for f in rows),'coordinates',dict(stats),'missing/unclear',len(pages),'HTML',count,'local references',len(urls),'sitemap URLs')
if not writer:print("Without individual page",sum(not f.get("reviewed") for f in rows),"missing/unclear",dict(pending))
