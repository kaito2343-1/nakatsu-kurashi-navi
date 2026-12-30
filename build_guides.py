"""Curated landing pages. Use catalog names and hours at build time."""
from html import escape
import json
from frame import frame
from build_places import BASE

GUIDES = {
    'station':('中津駅周辺のカフェ・ランチ・居酒屋','電車の前後に寄れる店を、朝の待ち合わせ、昼食、夕食に分けて紹介します。','中津駅',[
        ('朝の待ち合わせ',605,'南口から徒歩8分。駅から離れる時間と帰りの時間を見込んでおきましょう。'),
        ('日ノ出町でお昼に',620,'昼と夜の間に休憩があります。遅い昼食なら、昼の終了時刻を確認してから。'),
        ('夕方から食事をするなら',204,'日ノ出町で夕方から開く店。早めに集まるときの候補です。'),
        ('島田で魚料理を',203,'ラストオーダーは22時30分。帰りの電車の時刻と合わせてご確認ください。')]),
    'karaage':('中津からあげの持ち帰り３軒','朝から買いたい、店内で食べたい、夕方に受け取りたい。時間と食べ方で３軒を比べられます。','からあげ',[
        ('豊後町で朝から買う',16,'店が開くのは8時30分。揚げ物を買うなら9時以降に。日曜は定休です。'),
        ('昼は座って食べたい',709,'昼の店内利用は14時まで。持ち帰りは店内よりも早く始まり、夕方まで利用できます。'),
        ('夕方、万田で受け取る',15,'不定休のため、出発前に電話で営業と受け取り時間を確認しておくと安心です。')]),
    'yabakei':('耶馬溪・山国の道の駅と温泉','本耶馬渓から山国へ。車で立ち寄る前に、土産店、直売所、温泉の受付時間を確認できます。','耶馬渓',[
        ('本耶馬渓でお土産を選ぶ',4077,'土産店と食事処の利用時間は異なります。食事も予定しているときは施設の案内を確認してください。'),
        ('山国で直売所へ寄る',6002,'販売所の時間はレストランと異なります。食事をするならラストオーダーの14時30分までに。'),
        ('帰りに温泉へ',4079,'温泉の最終受付は20時30分。閉館時刻より早いのでご注意ください。')]),
    'family':('中津市の子どもの室内遊び場','雨の日の外出先を、休館日や昼休みで選べます。市の案内で対象年齢や予約の要否、月ごとの行事も確認してください。','屋内',[
        ('昼をまたいで遊ぶなら',2034,'サンリブ中津3階の「なかつ・こどもいきいきプレイルーム」は9時30分から18時まで、受付は17時30分まで。第1・第3月曜が休みです。', 'プレイルームの案内'),
        ('午前と午後で時間を選ぶ',None,'教育福祉センター内の桜っ子広場は9時30分〜12時と13時〜16時。火曜・日曜・祝日が休みです。','桜っ子広場の案内'),
        ('平日の午前中に',None,'如水こども園内の「なずな」と、いずみの園サマリア館内の「ポール」は9時〜14時。土日・祝日が休みです。','支援センターの行事予定')]),
}
# Keep the two time-based guides usable without JavaScript.
TIME_GUIDES = {
    'market':('中津市のスーパー・買い物先4店｜夜22時以降と24時間営業','夜勤明けの買い出しや仕事帰りの買い足しに。下池永・中殿町・上如水・大新田の4店を、閉店の早い順に比べられます。22時を過ぎたときは下池永の案内へ。','スーパー',[
        ('20時まで｜フレスポ中津北で買い物',3063,'大新田のトキハインダストリーは朝9時30分から。20時に間に合わない日は、中殿町と上如水の2店も確認できます。'),
        ('22時まで｜中殿町で買い足す',2033,'ダイレックスの中津中殿店です。同じ市内に中津店もあるので、地図を開いたら中殿町3丁目の住所を確認してください。'),
        ('22時まで｜東中津方面なら上如水へ',2036,'マルショク東中津店は朝9時から。中殿町のダイレックスと同じ閉店時刻なので、帰り道に合う方を地図で選べます。'),
        ('22時以降・早朝｜下池永で24時間営業',2031,'トライアル中津店は通常24時間営業です。ただしドラッグ売り場は9時から22時まで。深夜は利用したい売り場の時間を公式案内で確認してください。')]),
    'cafe':('中津市のカフェ・喫茶店4選｜朝7時から夕方まで','中津駅での待ち合わせ、牛神での甘味、買い物の合間の休憩。朝から開く店と午後に寄れる店を、住所と通常営業時間で比較できます。','カフェ',[
        ('朝7時、車で集まるなら',601,'金谷森ノ丁のコメダは駐車場があり、電源と無料Wi-Fiの案内もあります。掲載4店の中でいちばん早く開く店です。'),
        ('朝8時、中津駅南口から歩くなら',605,'東本町のスターバックスまでは南口から徒歩約8分。列車に乗る前なら、駅に戻る時間も忘れずに。'),
        ('10時から、ゆめタウンでひと休み',6003,'珈琲館はゆめタウン中津の2階です。ラストオーダーは18時30分。夕方の待ち合わせは注文できる時刻を目安に。'),
        ('11時から、牛神で甘味を楽しむなら',612,'武蔵屋は菓子の販売と店内の甘味処で時間が違います。菓子店は9時、菓寮は11時から。席で食べたい日は菓寮の時間を確認しましょう。')]),
    'nakadono':('中津市の中殿町・下池永で朝食と深夜の食事｜4店の営業時間','中津市で朝早く、または夜勤明けに食事をしたい人へ。中殿町と下池永の4店を、午前3時台の休業や店内とドライブスルーの違いまで比較します。','中殿町',[
        ('午前3時台は下池永のうどん店へ',2010,'資さんうどんは通常24時間営業。すき家の休業時間に重なるなら、こちらも候補です。臨時の設備点検などは公式案内をご確認ください。'),
        ('午前4時から中殿町で牛丼を',2007,'すき家の213号中津店は翌朝3時で一度閉まります。午前3時から4時までは休業なので、出発前に時計を確認してください。'),
        ('朝5時以降、店内で食べるなら',2025,'マクドナルドの下記時間は店内用です。朝マックは通常10時30分まで。ドライブスルーは別の時間で、日曜深夜から月曜早朝にはメンテナンス休業の案内があります。'),
        ('遅めの夕食は21時30分の注文までに',2009,'かつやの閉店は22時ですが、ラストオーダーはその30分前です。21時30分を過ぎる場合は、上の牛丼やうどんの営業時間を見比べてください。')])
}
GUIDES.update(TIME_GUIDES)

def generate_guides(root,rows):
    from urllib.parse import quote
    by_id = {f['id']:f for f in rows if f.get('reviewed')}
    for slug,(title,desc,query,items) in GUIDES.items():
        path = slug+'.html'
        url = BASE+path
        entries,links,summary=[],[],[]
        timed=slug in TIME_GUIDES
        date='2026年12月28日' if slug=='market' else '2026年12月27日' if timed else '2026年12月24日'
        analytics=9 if timed else 4
        for heading,number,text,*extra in items:
            f = by_id[number] if number else None
            source = 'https://www.city-nakatsu.jp/doc/2020090400021/' if extra else f['officialUrl']
            name = extra[0] if extra else f['name']
            target = f'places/{number}.html' if not extra else source
            entries.append({'@type':'ListItem','position':len(entries)+1,'name':name,'url':BASE+target if not extra else target})
            facts = ''
            if not extra:
                facts = f'<p>{escape(f["address"])}<br>通常時間　{escape(f["hours"])}</p>'
                if f.get('special'):
                    s = f['special']
                    facts += (f'<p><b>2026年末〜2027年始</b>　{escape(s["summary"])} '
                              f'<a href="{escape(s["source"])}">公式発表</a>（{escape(s["checked"])}確認）</p>')
            note = '<a href="places/2034.html">建物の住所と地図を見る</a>' if extra and f else ''
            anchor=ref=''
            if timed:
                anchor=f' id="shop-{number}" style="scroll-margin-top:90px"'
                summary.append(f'<a href="#shop-{number}">{escape(name)}<span>{escape(f["hours"])}</span></a>')
                if source.startswith('https://'):
                    ref=f'<a href="{escape(source,quote=True)}">公式案内で確認 ↗</a>'
            links.append(f'<section class="guide-panel"{anchor}><h2>{heading}</h2><p>{text}</p>{facts}<a class="guide-link" href="{target}">{name} →</a>{note}{ref}</section>')
        overview=('<h2>通常営業時間の早見表</h2><p>年末年始などは時間が変わることがあります。店名を選ぶと詳しい案内に移動します。</p><nav class="guide-list" aria-label="店名と通常営業時間">'+''.join(summary)+'</nav>') if timed else ''
        related=''.join(f'<a href="{k}.html">{v[0]}</a>' for k,v in GUIDES.items() if k!=slug)
        schema=json.dumps({'@context':'https://schema.org','@type':'ItemList','name':title,'url':url,'itemListElement':entries},ensure_ascii=False).replace('<',r'\u003c')
        (root/path).write_text(f'''<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}｜中津暮らしナビ</title><meta name="description" content="{desc}">
<link rel="canonical" href="{url}"><meta property="og:url" content="{url}"><meta property="og:type" content="article">
<meta property="og:title" content="{title}｜中津暮らしナビ"><meta property="og:description" content="{desc}">
<meta property="og:image" content="{BASE}icons/icon-512.png">
<link rel="icon" href="icons/favicon-32.png"><link rel="stylesheet" href="town.css?v=6"><link rel="stylesheet" href="guide.css?v=1">
<script defer src="town.js?v=6"></script><script defer src="analytics.js?v={analytics}"></script>
<script type="application/ld+json">{schema}</script></head>
<body data-page="guide"><a href="#guide" class="skip-town">本文へ移動</a>
{frame(slug)}
<main id="guide" class="guide-main"><a href="index.html">ホーム</a> ／ 地域ガイド
<h1>{title}</h1><p class="guide-intro">{desc}</p>{overview}{''.join(links)}
<p>{date}編集。休業や利用条件の変更は、各施設の公式案内をご確認ください。</p>
<a class="guide-action" href="shops.html?q={quote(query)}">「{query}」でもっと探す</a>
<h2>あわせて読む</h2><a href="day.html">ランチ・親子の遊び場・居酒屋を時間で比較 →</a><nav class="guide-chips">{related}</nav>
</main><footer class="site-footer"><a href="business.html">掲載・情報修正のご連絡</a></footer></body></html>
''')
    from build_day import build_day
    build_day(root,rows,BASE)
    return [k+'.html' for k in GUIDES]+['day.html']
