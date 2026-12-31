"""Curated landing pages. Use catalog names and hours at build time."""
from html import escape
import json
from frame import frame
from build_places import BASE

GUIDES = {
    'station':('中津駅周辺のカフェ・ランチ・居酒屋','中津駅で待ち合わせるなら、ランチは正午からのひのでグリル、早めの夕食は16時からの二十八萬石が候補です。水曜は二十八萬石が休みなので、島田のぜんちゃんの営業日も確認してみてください。','中津駅',[
        ('朝の待ち合わせ',605,'南口から徒歩8分。駅から離れる時間と帰りの時間を見込んでおきましょう。'),
        ('日ノ出町でお昼に',620,'昼と夜の間に休憩があります。遅い昼食なら、昼の終了時刻を確認してから。'),
        ('夕方から食事をするなら',204,'日ノ出町で夕方から開く店。早めに集まるときの候補です。'),
        ('島田で魚料理を',203,'ラストオーダーは22時30分。帰りの電車の時刻と合わせてご確認ください。')]),
    'karaage':('中津からあげの持ち帰り３軒','中津で朝に揚げたてを買うなら、ぶんごや本店の揚げ物は9時から。中央町のチキンハウスは店内と持ち帰りで時間が違い、万田のもり山は通常20時まで営業しています。','からあげ',[
        ('豊後町で朝から買う',16,'店が開くのは8時30分。揚げ物を買うなら9時以降に。日曜は定休です。'),
        ('昼は座って食べたい',709,'昼の店内利用は14時まで。持ち帰りは店内よりも早く始まり、夕方まで利用できます。'),
        ('夕方、万田で受け取る',15,'不定休のため、出発前に電話で営業と受け取り時間を確認しておくと安心です。')]),
    'yabakei':('耶馬溪・山国の道の駅と温泉','本耶馬渓から山国へドライブするときは、食事と買い物の順番に気をつけて。道の駅やまくには販売所が17時まででも、レストランの注文は14時までです。','耶馬渓',[
        ('本耶馬渓でお土産を選ぶ',4077,'食事は11時から14時まで。木曜は券売機で注文する食事の提供がないので、昼食も兼ねる日はご注意ください。'),
        ('山国で直売所へ寄る',6002,'販売所の時間はレストランと異なります。レストランは11時から14時30分までで、注文は14時までです。'),
        ('帰りに温泉へ',4079,'温泉の受付は20時30分まで。夕食もとるなら、レストランの注文締切が19時30分なので先に食事を。第1・第3火曜は定休です。')]),
    'family':('中津市の子どもの室内遊び場','雨の日にお昼をまたいで遊ぶなら、サンリブ中津3階のプレイルームが候補です。桜っ子広場は正午から1時間休み。日曜日に出かける場合も、利用できる施設が違います。','屋内',[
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

# Each comparison links to its own source-backed section. Short labels identify
# the decision, and the full schedules below keep service-specific exceptions.
COMPARISONS = {
    "station": ("中津駅で何時に待ち合わせる？", [
        ("朝のコーヒー", "中津駅南口から徒歩約8分"),
        ("ランチ", "12:00〜15:00。日曜定休"),
        ("早めの夕食", "16:00開店。水曜定休"),
        ("夜の魚料理", "17:00開店。注文は22:30まで")]),
    "karaage": ("何時に、どう食べる？", [
        ("朝に買う", "開店は8:30、揚げ物は9:00から"),
        ("座って食べる", "店内は11:00〜14:00。持ち帰りは10:00から"),
        ("夕方に寄る", "通常20:00まで。不定休のため電話で確認")]),
    "yabakei": ("食事・買い物・温泉の締切", [
        ("本耶馬渓", "食事は14:00まで。木曜は提供内容に注意"),
        ("山国で昼食", "注文は14:00、販売所は17:00まで"),
        ("帰りに入浴", "夕食の注文は19:30、入浴受付は20:30まで")]),
    "family": ("昼休みと受付時間を比べる", [
        ("お昼をまたぐ", "なかつ・こどもいきいきプレイルーム", "9:30〜18:00。受付は17:30まで"),
        ("午後から遊ぶ", "桜っ子広場", "午後は13:00〜16:00。日曜・祝日・火曜休み"),
        ("朝9時から", "なずな・ポール", "平日9:00〜14:00。祝日は休み")]),
}


def generate_guides(root,rows,extra_only=False):
    from local_topics import EXTRA, CHOICES
    pages = EXTRA if extra_only else GUIDES
    from urllib.parse import quote
    by_id = {f['id']:f for f in rows if f.get('reviewed')}
    for slug,(title,desc,query,items) in pages.items():
        path = slug+'.html'
        url = BASE+path
        entries,links,summary=[],[],[]
        timed=slug in TIME_GUIDES
        date='2026年12月28日' if slug=='market' else '2026年12月27日' if timed else '2026年12月24日'
        analytics=9 if timed else 4
        if not timed:
            date = '2026年12月31日'
            question, choices = (CHOICES if extra_only else COMPARISONS)[slug]
            if len(choices) != len(items):
                raise ValueError("Guide comparison mismatch: " + slug)
        for index,(heading,number,text,*extra) in enumerate(items):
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
            else:
                anchor = f' id="choice-{index+1}"'
                choice = choices[index]
                label = choice[1] if extra else name
                summary.append(f'<a href="#choice-{index+1}"><strong>{escape(choice[0])}</strong>'
                               f'<span>{escape(label)}<small>{escape(choice[-1])}</small></span></a>')
                if not extra:
                    if f.get('closed') and not any(x in f['closed'] for x in ('確認中','要確認')):
                        facts += '<p>休み　' + escape(f['closed']) + '</p>'
                    publisher = '中津耶馬渓観光協会' if source.startswith('https://nakatsuyaba.com/') else '公式'
                    ref = f'<a class="guide-ref" href="{escape(source)}">{publisher}の案内を見る ↗</a>'
                if extra_only:
                    facts += '<p>掲載データ更新日　'+escape(f['updatedAt'])+'</p>'
            links.append(f'<section class="guide-panel"{anchor}><h2>{heading}</h2><p>{text}</p>{facts}<a class="guide-link" href="{escape(target)}">{escape(name)} →</a>{note}{ref}</section>')
        overview=('<h2>通常営業時間の早見表</h2><p>年末年始などは時間が変わることがあります。店名を選ぶと詳しい案内に移動します。</p><nav class="guide-list" aria-label="店名と通常営業時間">'+''.join(summary)+'</nav>') if timed else ''
        if not timed:
            overview = (f'<nav class="compare" aria-label="{escape(question)}"><h2>{escape(question)}</h2>'
                        + ''.join(summary) + '</nav><p class="reviewed">通常の利用時間です。年末年始や臨時休業は、下の各案内先でご確認ください。</p>')
        related=''.join(f'<a href="{k}.html">{v[0]}</a>' for k,v in pages.items() if k!=slug)
        if extra_only:
            related = '<a href="articles.html#local-topics">目的別ガイド一覧・選定方法</a>' + related
        schema=json.dumps({'@context':'https://schema.org','@type':'ItemList','name':title,'url':url,'itemListElement':entries},ensure_ascii=False).replace('<',r'\u003c')
        (root/path).write_text(f'''<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}｜中津暮らしナビ</title><meta name="description" content="{desc}">
<link rel="canonical" href="{url}"><meta property="og:url" content="{url}"><meta property="og:type" content="article">
<meta property="og:title" content="{title}｜中津暮らしナビ"><meta property="og:description" content="{desc}">
<meta property="og:image" content="{BASE}icons/icon-512.png">
<link rel="icon" href="icons/favicon-32.png"><link rel="stylesheet" href="town.css?v=6"><link rel="stylesheet" href="guide.css?v=2">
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
    if extra_only:
        return
    from build_day import build_day
    build_day(root,rows,BASE)
    return [k+'.html' for k in GUIDES]+['day.html']
