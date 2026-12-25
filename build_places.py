"""Build public pages from reviewed static listings only."""
from html import escape as e
import json
from urllib.parse import quote

BASE = 'https://kaito2343-1.github.io/nakatsu-kurashi-navi/'

def generate(root, rows):
    folder = root / 'places'
    folder.mkdir(exist_ok=True)
    urls = ['', 'shops.html','articles.html','changes.html','tourism.html','business.html','places/']
    from build_guides import generate_guides
    urls.extend(generate_guides(root,rows))
    photos = json.loads((root/'photo-catalog.js').read_text().split('Object.freeze(',1)[1].split(');',1)[0])
    links = []
    def page(path, title, description, body, schema):
        url = BASE + path
        title = e(title) + '｜中津くらしナビ'
        data = json.dumps(schema, ensure_ascii=False).replace('<', r'\u003c')
        dest = root / (path if path.endswith('.html') else path+'index.html')
        dest.write_text(f"""<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="description" content="{e(description)}">
<link rel="canonical" href="{url}"><meta property="og:url" content="{url}">
<meta property="og:title" content="{title}"><meta property="og:description" content="{e(description)}">
<link rel="stylesheet" href="../directory.css?v=3"><link rel="icon" href="../icons/favicon-32.png">
<script type="application/ld+json">{data}</script><meta property="og:type" content="website"><meta property="og:image" content="{BASE}icons/icon-512.png"><meta name="twitter:card" content="summary"><script defer src="../analytics.js?v=2"></script></head>
<body><header><a href="../">中津くらしナビ</a><a href="../shops.html">施設検索</a></header>
<main>{body}</main><footer><a href="../articles.html">特集・地域情報</a><a href="../business.html">掲載情報の修正</a></footer></body></html>
""",encoding='utf8')
    for f in sorted(rows,key=lambda x:x['name']):
        i = f['id']
        name = e(f['name'])
        detail = f'../shops.html?place={i}'
        link = f'{i}.html' if f.get('reviewed') else detail
        links.append(f'<li><a href="{link}">{name}</a></li>')
        if not f.get('reviewed'):
            continue
        path = 'places/'+link
        urls.append(path)
        addr = f['address']
        schema = dict(name=f['name'],url=BASE+path,address=addr)
        schema.update({'@context':'https://schema.org','@type':'Place'})
        if f.get('point'):
            point=f['point']
            schema['geo']={'@type':'GeoCoordinates','latitude':point['lat'],'longitude':point['lng']}
        schema['address']={'@type':'PostalAddress','addressCountry':'JP','addressRegion':'大分県','addressLocality':'中津市','streetAddress':addr.removeprefix('大分県中津市')}
        desc = f'{f["name"]}（{addr}）'
        facts = ''
        for key,label in [('address','住所'),('hours','通常時間'),('closed','休み'),('phone','電話')]:
            value = f.get(key,'')
            if not value or '確認中' in value or '要確認' in value: continue
            if key=='hours' and f.get('civic',{}).get('kind')=='hospital': label='外来受付時間'
            display = e(value)
            if key=='phone' and value.replace('-','').isdigit():
                display = f'<a href="tel:{value}">{display}</a>'
                schema['telephone']=value
            if key=='hours': desc += 'の通常時間は'+value+'。'
            facts += f'<dt>{label}</dt><dd>{display}</dd>'
        info = '公式サイト・店舗検索' if f.get('directoryLink') else '公式情報を見る'
        official = f['officialUrl']
        assert official.startswith(('https://','http://'))
        maps = 'https://www.google.com/maps/search/?api=1&amp;query='+quote(f['name']+' '+addr)
        photo = photos.get(str(i))
        figure = ''
        if photo and photo['name']==f['name']:
            schema['image']=BASE+photo['src']
            figure = f"""<figure><img src="../{e(photo['src'])}" alt="{name}の外観"><figcaption>{e(photo['date'])}撮影・<a href="{e(photo['source'])}">{e(photo['author'])}</a> / <a href="{e(photo['licenseUrl'])}">{e(photo['license'])}</a>（縮小・WebP変換）<br>現在の外観と異なる場合があります。</figcaption></figure>"""
        note = e(f.get('memo',''))
        credit = '<p>一部の座標は<a href="https://data.bodik.jp/dataset/442038_public">中津市公共施設一覧（中津市）</a>を加工して作成（2024年9月18日時点・<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>）</p>' if f.get('point',{}).get('asOf') else ''
        if f.get("civic",{}).get("kind")=="park":
            credit='<p>所在地の出典　<a href="https://www.city-nakatsu.jp/doc/2011100109140/">中津市都市公園一覧</a></p>'
            info='市の写真・公園案内'
        elif f.get("civic"):
            c=f["civic"]
            credit=f'<p>出典　<a href="{e(point["source"])}">{e(c["title"])}</a>（中津市、{e(c["asOf"])}更新）を加工。<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p>'
            if official==point['source']: info='市の公開資料を見る'
        elif f.get('fieldReview') and f.get('point'):
            credit += '<p><a href="'+e(f['point']['source'])+'">位置情報の出典</a></p>'
        # Broad rain-day fallback labels combine unrelated places. Never recommend across those categories.
        related = [other for other in rows if other.get('reviewed') and other['id'] != i and
                   other['category'] == f['category'] and f['category'] != '雨の日に行ける場所']
        more = ''
        if related:
            anchors = ''.join(f'<li><a href="{r["id"]}.html">{e(r["name"])}</a></li>' for r in related[:3])
            more = f'<h2>ほかの{e(f["category"])}</h2><ul>{anchors}</ul>'
        confirmation = e(f["sourceMemo"]) if f.get("civic") else '確認。臨時休業や特別営業時間は公式情報をご確認ください。'
        body = f"""<a href="./">お店・施設一覧へ</a>
<h1>{name}</h1>{figure}<dl>{facts}</dl>
<p>{note}</p>{credit}<nav><a href="{maps}">地図を見る</a><a href="{e(official)}">{info}</a></nav>
<p class="note">{e(f['updatedAt'])} {confirmation}</p>
<a class="primary" href="{detail}">ナビで詳細を見る・お気に入りに追加 →</a>{more}"""
        page(path,f'{f["name"]}の所在地・利用案内',desc+'地図と公式情報を掲載。',body,schema)
    for old in folder.glob('*.html'):
        if old.stem.isdigit() and 'places/'+old.name not in urls:
            raise ValueError(f'Plan the redirect for {old} before retiring its page')
    page('places/','中津市のお店・施設一覧','中津市のお店・施設を名前から探す。',f'<h1>中津のお店・施設</h1><p>掲載一覧 {len(links)}件</p><a class="primary" href="../shops.html">キーワード・営業中で探す →</a><ul>'+'\n'.join(links)+'</ul>',{'@context':'https://schema.org','@type':'CollectionPage','name':'中津のお店・施設','url':BASE+'places/'})
    (root/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'<url><loc>{BASE}{path}</loc></url>\n' for path in urls)+'</urlset>\n')
