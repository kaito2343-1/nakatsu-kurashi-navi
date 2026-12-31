"""Build public pages from reviewed static listings only."""
from html import escape as e
import json
from urllib.parse import quote

BASE = 'https://kaito2343-1.github.io/nakatsu-kurashi-navi/'

# Keep in sync with the consent scope in place-detail.js.
SHOP_CATEGORIES = set("スーパー・コンビニ カフェ・喫茶店 ファッション 定食・ランチ ラーメン 飲食店 雑貨・買い物 居酒屋・夜ご飯 焼肉・寿司 弁当・惣菜 居酒屋 安いご飯 パン屋 カフェ スーパー 肉料理・ランチ ペット用品 からあげ 洋菓子".split())

def generate(root, rows):
    from build_social import render
    render(root,rows)
    folder = root / 'places'
    folder.mkdir(exist_ok=True)
    urls = ['', 'season.html', 'shops.html','articles.html','changes.html','tourism.html','business.html','places/']
    from build_guides import generate_guides, TIME_GUIDES
    urls.extend(generate_guides(root,rows))
    photos = json.loads((root/'photo-catalog.js').read_text().split('Object.freeze(',1)[1].split(');',1)[0])
    links = []
    def page(path, title, description, body, schema, listing=None):
        marker = f' data-listing="n{listing}"' if listing else ''
        version = 9 if listing in (2031,2033,2036,3063) else 8 if listing else 2
        url = BASE + path
        title = e(title) + '｜中津暮らしナビ'
        data = json.dumps(schema, ensure_ascii=False).replace('<', r'\u003c')
        dest = root / (path if path.endswith('.html') else path+'index.html')
        extra_css='<link rel="stylesheet" href="../directory-groups.css?v=1">' if path=='places/' else ''
        if 'class="visit-alert"' in body:
            extra_css += '<link rel="stylesheet" href="../hours-alert.css?v=1">'
            if 'data-through=' in body: extra_css += '<script src="../hours-alert.js?v=1" defer></script>'
        dest.write_text(f"""<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="description" content="{e(description)}">
<link rel="canonical" href="{url}"><meta property="og:url" content="{url}">
<meta property="og:title" content="{title}"><meta property="og:description" content="{e(description)}">
<link rel="stylesheet" href="../directory.css?v=3">{extra_css}<link rel="icon" href="../icons/favicon-32.png">
<script type="application/ld+json">{data}</script><meta property="og:type" content="website"><meta property="og:image" content="{BASE}icons/icon-512.png"><meta name="twitter:card" content="summary"><script defer src="../analytics.js?v={version}"></script></head>
<body><header><a href="../">中津暮らしナビ</a><a href="../shops.html">施設検索</a></header>
<main{marker}>{body}</main><footer><a href="../articles.html">特集・地域情報</a><a href="../business.html">掲載情報の修正</a></footer></body></html>
""",encoding='utf8')
    def category_label(row):
        return next((tag for tag in ['100円ショップ','リラクゼーション'] if tag in row.get('tags',[])), row['category'])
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
        notice = f.get('temporaryNotice')
        special = f.get('special')
        visit = f.get('visitInfo')
        alert = ''
        if notice:
            desc += 'は休業中です。'
            alert = (f'<aside class="visit-alert"><strong>休業中</strong><br>{e(notice["summary"])}<br>'
                     f'<a href="{e(notice["source"])}">店舗公式の休業案内</a>（{e(notice["checked"])}確認）</aside>')
        elif special:
            end = max(special['days'])
            start = min(special['days'])
            alert = (f'<aside class="visit-alert" data-from="{start}" data-through="{end}">'
                     f'<strong>2026年末〜2027年始</strong><br>{e(special["summary"])}<br>'
                     f'<a href="{e(special["source"])}">公式発表</a>（{e(special["checked"])}確認）</aside>')
        for key,label in [('address','住所'),('hours','通常時間'),('closed','休み'),('phone','電話')]:
            if notice and key in ('hours','closed'): continue
            if special and key=='closed': label='通常の休み'
            value = f.get(key,'')
            if not value or '確認中' in value or '要確認' in value: continue
            if key=='hours' and f.get('civic',{}).get('kind')=='hospital': label='外来受付時間'
            display = e(value)
            if key=='phone' and value.replace('-','').isdigit():
                display = f'<a href="tel:{value}">{display}</a>'
                schema['telephone']=value
            if key=='hours': desc += 'の通常時間は'+value+'。'
            facts += f'<dt>{label}</dt><dd>{display}</dd>'
        if visit:
            for label, value in [('駐車場',visit.get('parking')),('予約',visit.get('reservation')),
                                 ('サービス','・'.join(visit.get('services',[])))]:
                if value: facts += f'<dt>{label}</dt><dd>{e(value)}</dd>'
            facts += f'<dt>利用案内</dt><dd><a href="{e(visit["source"])}">公式情報</a>（{e(visit["checked"])}確認）</dd>'
        if f.get('instagram') and f.get('instagramChecked'):
            handle = f['instagram'].rstrip('/').split('/')[-1]
            facts += f'<dt>公式SNS</dt><dd><a href="{e(f["instagram"])}">Instagram @{e(handle)}</a>（{e(f["instagramChecked"])}確認）</dd>'
        info = '公式サイト・店舗検索' if f.get('directoryLink') else '公式情報を見る'
        if f.get('hoursSource'):
            facts += f'<dt>営業時間の出典</dt><dd><a href="{e(f["hoursSource"])}">公式案内</a>（{e(f["hoursChecked"])}確認）</dd>'
        official = f['officialUrl']
        assert official.startswith(('https://','http://'))
        maps = 'https://www.google.com/maps/search/?api=1&amp;query='+quote(f['name']+' '+addr)
        photo = photos.get(str(i))
        figure = ''
        if photo and photo['name']==f['name']:
            schema['image']=BASE+photo['src']
            figure = f"""<figure><img src="../{e(photo['src'])}" alt="{name}の外観"><figcaption>{e(photo['date'])}撮影・<a href="{e(photo['source'])}">{e(photo['author'])}</a> / <a href="{e(photo['licenseUrl'])}">{e(photo['license'])}</a>（縮小・WebP変換）<br>現在の外観と異なる場合があります。</figcaption></figure>"""
        elif not photo and not notice:
            # A locator photo of the host building is never a tenant image or schema:image.
            mall = None
            if official.startswith("https://www.izumi.jp/tenpo/nakatsu/shop/") and "蛭子町3丁目99" in addr:
                mall = photos["21"]
            elif official.startswith("https://sankoh.aeonmall.jp/shop/") and "イオンモール三光 " in addr:
                mall = photos["20"]
            if mall:
                location = e(mall["name"]) + "の外観"
                figure = (f'<figure class="host-building"><strong>入居施設の外観　{e(mall["name"])}</strong><img loading="lazy" decoding="async" src="../{e(mall["src"])}" alt="{location}">'
                          f'<figcaption>入居先の建物を撮影した写真です。<br>'
                          f'{e(mall["date"])}撮影・<a href="{e(mall["source"])}">{e(mall["author"])}</a> / '
                          f'<a href="{e(mall["licenseUrl"])}">{e(mall["license"])}</a>（縮小・WebP変換）<br>現在の外観と異なる場合があります。</figcaption></figure>')
        note = '' if notice else e(f.get('memo',''))
        if f.get('calendar',{}).get('rule') == 'raffine' and f.get('hoursChecked') and note == '最終受付は19:30。':
            note = ''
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
        related = [other for other in rows if other.get('reviewed') and not other.get('temporaryNotice') and other['id'] != i and
                   category_label(other) == category_label(f) and f['category'] != '雨の日に行ける場所']
        more = ''
        if related:
            anchors = ''.join(f'<li><a href="{r["id"]}.html">{e(r["name"])}</a></li>' for r in related[:3])
            more = f'<h2>ほかの{e(category_label(f))}</h2><ul>{anchors}</ul>'
        for slug, (title, _, _, items) in TIME_GUIDES.items():
            if any(item[1] == i for item in items):
                more = f'<h2>営業時間を比べる</h2><p><a href="../{slug}.html">{e(title)} →</a></p>' + more
        eligible = f['category'] in SHOP_CATEGORIES or i in (20,21,2084)
        confirmation = e(f["sourceMemo"]) if f.get("civic") else '確認。臨時休業や特別営業時間は公式情報をご確認ください。'
        body = f"""<a href="./">お店・施設一覧へ</a>
<h1>{name}</h1>{alert}{figure}<dl>{facts}</dl>
<p>{note}</p>{credit}<nav><a href="{maps}">地図を見る</a><a href="{e(official)}">{info}</a></nav>
<p class="note">{e(f['updatedAt'])} {confirmation}</p>
<a class="primary" href="{detail}">ナビで詳細を見る・お気に入りに追加 →</a>{more}"""
        page(path,f'{f["name"]}の所在地・利用案内',desc+'地図と公式情報を掲載。',body,schema,i if eligible else None)
    for old in folder.glob('*.html'):
        if old.stem.isdigit() and 'places/'+old.name not in urls:
            raise ValueError(f'Plan the redirect for {old} before retiring its page')
    # Keep every destination in the HTML so links work without JavaScript.
    import re
    groups=[
        ('food','グルメ',r'からあげ|^カフェ|ラーメン|定食|居酒屋|弁当|飲食|焼肉|肉料理|ご飯|パン屋|洋菓子'),
        ('shops','買い物',r'スーパー|雑貨|ファッション|ペット'),
        ('health','病院・薬局',r'病院|歯科|薬局|ドラッグ'),
        ('school','子育て・教育',r'学校|大学|幼稚園|こども園|学習塾'),
        ('visit','観光・公園',r'観光|公園|釣り|ホテル|ゲーム'),
        ('rain','雨の日',r'雨の日'),
        ('public','手続き・相談',r'市役所|相談|銀行'),
        ('drive','車・駐車場',r'車|ガソリン'),
        ('life','暮らし・美容',r'.')
    ]
    grouped={key:[] for key,_,_ in groups}
    for f,anchor in zip(sorted(rows,key=lambda x:x['name']),links):
        key=next(key for key,_,pat in groups if re.search(pat,f['category']))
        grouped[key].append(anchor)
    menu=[]
    sections=[]
    for key,label,_ in groups:
        items=grouped[key]
        if not items: continue
        menu.append(f'<a href="#{key}">{label}</a>')
        sections.append(f'<section id="{key}"><h2>{label} </h2><ul>'+ '\n'.join(items)+'</ul><a class="back" href="#categories">分類に戻る ↑</a></section>')
    directory=f"""<div id="directory"><h1>中津市のお店・施設一覧</h1>
<p>分類を選ぶと、その一覧に移動します。</p>
<a class="primary" href="../shops.html">店名・営業中・現在地から探す →</a>
<nav id="categories" aria-label="施設の分類">{''.join(menu)}</nav>
{''.join(sections)}</div>"""
    page('places/','中津市のお店・施設一覧','中津市の飲食店、スーパー、病院・薬局、学校、公共施設などを分類別に探せます。',directory,{'@context':'https://schema.org','@type':'CollectionPage','name':'中津市のお店・施設一覧','url':BASE+'places/'})
    (root/'sitemap.txt').write_text(''.join(BASE+path+'\n' for path in urls),encoding='utf8')
    (root/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'<url><loc>{BASE}{path}</loc></url>\n' for path in urls)+'</urlset>\n')
