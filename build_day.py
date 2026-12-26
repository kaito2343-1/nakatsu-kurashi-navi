"""Time comparisons checked on 2026-12-26. Review notes when regular hours change."""
from html import escape
import json
from frame import frame

def build_day(root, rows, base):
    places = {p['id']:p for p in rows if p.get('reviewed')}
    url = base+'day.html'
    title = '中津市のランチ・子連れの室内遊び場・中津駅周辺の居酒屋'
    desc = '中津市で昼食をとれる時間、雨の日の遊び場の受付、夜のラストオーダーを比較。住所・電話・休みと案内元を掲載。'
    groups = [
        ('lunch','昼ごはん','中津市のランチ','11時台なら中央町へ。日ノ出町での待ち合わせは正午から。','karaage','中津からあげの持ち帰り',[
            (709,'11時から店内で','持ち帰りの受付は店内より1時間早く始まります。14時を過ぎたら持ち帰りを検討してみてください。'),
            (620,'正午から商店街で','昼の営業は15時まで。日曜の団体利用や大型連休中の営業はお店にご相談ください。')]),
        ('kids','親子で','雨の日の室内遊び場','昼休みの有無と、入場の受付が終わる時間を見て選べます。','family','子育て支援センターも見る',[
            (None,'なかつ・こどもいきいきプレイルーム','サンリブ中津3階','9:30〜18:00','第1・第3月曜','受付は17時30分まで。建物の営業時間と異なります。'),
            (None,'桜っ子広場','教育福祉センター','9:30〜12:00 ／ 13:00〜16:00','火曜・日曜・祝日','12時からの1時間はお休み。午後に遊ぶなら13時からです。')]),
        ('night','夕方から','中津駅周辺の居酒屋','16時からの日ノ出町と、17時からの島田。帰りの電車に合わせて注文を。','station','駅周辺のカフェも見る',[
            (204,'16時から早めの夕食','日ノ出町での早い集合に。水曜日は定休日です。'),
            (203,'17時から魚料理','料理も飲み物もラストオーダーは22時30分。休みは店舗のInstagramで確認を。')])]
    items, sections, tabs = [], [], []
    for key,label,heading,intro,slug,more,choices in groups:
        tabs.append(f'<a href="#{key}">{label}</a>')
        cards=[]
        for number,*info in choices:
            if number:
                p=places[number]
                name,address,hours,closed,source,phone=[escape(p[k]) for k in ('name','address','hours','closed','officialUrl','phone')]
                target=f'places/{number}.html'
                actions=f'<a href="{target}">詳細・地図</a><a href="tel:{phone}">{phone}</a>'
                note=info[-1]
                source_label='店舗公式' if key=='lunch' else '中津耶馬渓観光協会'
                link=base+target
            else:
                name,address,hours,closed,note=info
                source=link='https://www.city-nakatsu.jp/doc/2020090400021/'
                source_label='中津市の利用案内'
                actions='<a href="places/2034.html">建物の地図</a>' if 'サンリブ' in address else ''
            items.append(dict(position=len(items)+1,name=name,url=link,**{'@type':'ListItem'}))
            cards.append(f'<article><h3>{name}</h3><p>{address}</p><strong>{hours}</strong><p>休み　{closed}</p><p>{note}</p><div>{actions}<a href="{source}">{source_label} ↗</a></div></article>')
        sections.append(f'<section id="{key}"><h2>{heading}</h2><p>{intro}</p><div class="pair">{"".join(cards)}</div><a href="{slug}.html">{more} →</a></section>')
    schema=json.dumps({'@context':'https://schema.org','@type':'ItemList','name':title,'url':url,'itemListElement':items},ensure_ascii=False).replace('<',r'\u003c')
    (root/'day.html').write_text(f'''<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}｜中津くらしナビ</title><meta name="description" content="{desc}">
<link rel="canonical" href="{url}"><meta property="og:url" content="{url}"><meta property="og:type" content="article">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}"><meta property="og:image" content="{base}icons/icon-512.png">
<link rel="stylesheet" href="town.css?v=4"><link rel="stylesheet" href="day.css?v=1">
<script defer src="town.js?v=4"></script><script defer src="analytics.js?v=3"></script>
<script type="application/ld+json">{schema}</script></head>
<body data-page="guide"><a class="skip-town" href="#day">本文へ移動</a>{frame('day')}
<main id="day"><a href="./">中津くらしナビ</a>　／　おでかけ特集
<h1>中津で過ごす、昼から夜</h1>
<nav aria-label="目的から選ぶ">{"".join(tabs)}</nav>
<p>2026年12月26日確認。以下は通常の時間です。年末年始の営業や当日の利用条件は各案内先でご確認ください。</p>
{"".join(sections)}
<a href="shops.html">ほかのお店・施設を探す →</a></main></body></html>
''')
