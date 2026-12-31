"""Dated public events. Build only from reviewed editorial records, never news titles."""
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from html import escape as esc
import json
import re
import unicodedata
from urllib.parse import quote

from frame import frame, icon
from search_data import encode

JST = timezone(timedelta(hours=9))
CITY = "https://www.city-nakatsu.jp/doc/"
CORE = "https://ayumukunchi.com/coreyamakuni/%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88/"


@dataclass(frozen=True)
class Event:
    slug: str
    title: str
    start: str
    end: str
    time: str
    venue: str
    street: str
    source: str
    checked: str
    intro: str
    advice: str
    calendar: str = ""
    deadline: str = ""
    free: bool = False
    end_day: str = ""

    @property
    def path(self):
        return 'event-' + self.start[:10].replace('-', '') + '-' + self.slug

    @property
    def source_url(self):
        return CITY + self.source + "/" if self.source.isdigit() else self.source

    @property
    def until(self):
        return self.end_day or self.start[:10]


# The time column can describe daily differences and approximate finishes.
# Leave the end timestamp empty unless the end time is explicitly published.
EVENTS = (
    Event("hachimen", "八面山四季の丘公園 クリスマスイルミネーション",
          "2026-12-12", "", "期間中の点灯は毎日18:00〜21:00",
          "八面山四季の丘公園", "三光田口3572番地5", "2026111600098", "2026-12-31",
          "紅葉のライトアップに続く冬の催しです。年明けは1月3日の夜まで、公園のイルミネーションを楽しめます。",
          "車で行く場合は八面山荘下駐車場へ。国道10号の八面山入口交差点から山側に約4.9kmです。",
          end_day="2027-01-03"),
    Event("rail", "鉄道おもちゃパーク（新春プラ鉄開催）",
          "2027-01-01", "", "1日 13:00〜18:00 ／ 2日 11:00〜18:00 ／ 3日 11:00〜17:00",
          "コアやまくに プレイルーム", "山国町守実130番地", CORE, "2026-12-31",
          "大型ジオラマや列車の走行展示は入場・見学ともに無料。レールを組んで列車を走らせる体験コーナーもあります。",
          "走行体験は子ども1人600円で、一緒に遊ぶ保護者は無料。列車の貸し出しがあり、混雑時は25分で入れ替わります。",
          end_day="2027-01-03"),
    Event("yamakuni", "令和9年 新春山国", "2027-01-10T13:00", "", "13:00から",
          "コアやまくに タウンホール", "山国町守実130番地", CORE, "2026-12-31",
          "山国で新年を祝う催しです。神楽のほか、餅つきや餅まきが予定されています。",
          "槻木レンジャーも登場する予定です。会場はコアやまくにのタウンホール。演目の最新情報は施設の案内でご確認ください。"),
    Event("park", "なかつプレーパーク 外あそびの日", "2027-01-16T10:00", "12:00", "10:00〜12:00",
          "なかつプレーパーク", "沖代町1丁目1番11号（中津市教育福祉センター横）",
          "2026121600033", "2026-12-31", "こま遊びやたこあげを楽しめる土曜日の催しです。七草がゆも予定されています。",
          "参加無料。会場は教育福祉センターの横にある屋外の遊び場で、雨天時は中止です。",
          calendar="park", free=True),
    Event("play", "なかつプレーパーク おっちょるデー", "2027-01-17T10:00", "12:00", "10:00〜12:00",
          "なかつプレーパーク", "沖代町1丁目1番11号（中津市教育福祉センター横）",
          "2026121600033", "2026-12-31", "日曜日はたこを作って飛ばしたり、竹馬に挑戦したりできます。前日の外あそびの日とは内容が異なります。",
          "参加無料。屋外での開催で、雨天時は中止です。集合場所は教育福祉センターの建物の横です。",
          calendar="play", free=True),
    Event("hase", "長谷八十八箇所めぐり歴史探訪トレッキング",
          "2027-01-23T09:00", "", "8:30受付、9:00出発、12:30ごろ解散",
          "三光支所駐車場（集合・解散）", "三光原口644番地7", "2026120100060", "2026-12-31",
          "三光支所からマイクロバスで長谷寺へ向かい、約3kmの山道を歩きます。参加費は500円、事前申込制で先着20人です。",
          "約2時間半、急坂や岩場を自力で歩ける方が対象です。登山靴などの装備と持ち物は申込前に市の案内をご確認ください。少雨決行です。",
          deadline="2027-01-15"),
    Event("futsal", "第10回耶馬溪フットサル交流大会",
          "2027-02-06T09:00", "12:30", "9:00〜12:30（予定）",
          "耶馬溪B&G海洋センター「やばすぽ」", "耶馬溪町大字大島2286-1", "2026122100037", "2026-12-31",
          "5人でチームを組んで参加する大会です。小学1〜4年、小学5・6年、中学生、高校生以上の4部門があります。",
          "小学生の2部門は各8チーム、中学生と大人の部は各4チームが上限です。中学生と大人は合同になる場合があります。",
          calendar="futsal", deadline="2027-01-28"),
    Event("sports", "B&G 3世代交流耶馬溪軽スポーツ大会",
          "2027-02-13T09:00", "", "9:00〜正午ごろ",
          "耶馬溪B&G海洋センター「やばすぽ」", "耶馬溪町大字大島2286-1", "2026122100068", "2026-12-31",
          "チームでモルック、ペタンク、スカットボール、スマイルボウリングの4種目に挑み、総合成績を競います。",
          "小学生以下の部と一般の部を合わせて先着30チームです。チームでの申し込み方法は市の募集案内をご確認ください。",
          calendar="sports", deadline="2027-01-29"),
)


def status(event, news, today):
    """Remove expired or withdrawn listings. A dated notice can cover just one day."""
    if today > event.until:
        return "終了"
    for note in news.get("events", []):
        title = unicodedata.normalize("NFKC", note["title"]).replace("雨天中止", "")
        if note["id"] != event.source or not re.search("中止|延期|取りやめ", title):
            continue
        dates = re.findall(r"(\d{1,2})月(\d{1,2})日", title)
        if dates and not any(event.start[:10].endswith(f"-{int(m):02d}-{int(d):02d}") for m, d in dates):
            continue
        return "延期" if "延期" in title else "中止"
    if event.calendar and not any(
        r["kind"] == event.calendar and r["doc"] == event.source and r["start"] == event.start[:10]
        and (not event.free or r.get("free") is True) for r in news.get("calendar", [])
    ):
        return "日程を再確認中"
    return ""


def date_label(value):
    d = date.fromisoformat(value[:10])
    return f"{d.year}年{d.month}月{d.day}日（{'月火水木金土日'[d.weekday()]}）"


def detail(event, url, state, today):
    label = date_label(event.start)
    if event.end_day:
        label += "〜" + date_label(event.end_day)
    address = "大分県中津市" + event.street
    source = "中津市" if event.source.isdigit() else "コアやまくに"
    title = (f"【{state}】" if state else "") + event.title
    summary = f"{label}、{event.venue}。{event.time}。{event.intro}"
    schema = ""
    if not state:
        data = {
            "@context": "https://schema.org", "@type": "Event", "@id": url + "#event",
            "name": event.title, "url": url,
            "mainEntityOfPage": {"@type": "WebPage", "@id": url, "citation": event.source_url,
                                 "lastReviewed": event.checked, "inLanguage": "ja"},
            "startDate": event.start + ("+09:00" if "T" in event.start else ""),
            "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
            "location": {"@type": "Place", "name": event.venue,
                         "address": {"@type": "PostalAddress", "addressCountry": "JP",
                                     "addressRegion": "大分県", "addressLocality": "中津市",
                                     "streetAddress": event.street}},
            "description": event.time + "。" + event.intro + event.advice,
        }
        if event.end_day:
            data["endDate"] = event.end_day
        elif event.end:
            data["endDate"] = event.until + "T" + event.end + "+09:00"
        if event.free:
            data["isAccessibleForFree"] = True
        schema = '<script type="application/ld+json">' + encode(data) + '</script>'
    else:
        summary = state + "。掲載時の予定です。最新情報は主催者の発表をご確認ください。"
        schema = '<meta name="robots" content="noindex,follow">'
    deadline = ""
    if event.deadline:
        deadline = (f'<dt>申込期限</dt><dd><time datetime="{event.deadline}">{date_label(event.deadline)}</time>'
                    '（定員に達し次第締め切り）' + ('　期限を過ぎました。' if today > event.deadline else '') + '</dd>')
    reviewed = date_label(event.checked).split("（")[0]
    maps = "https://www.google.com/maps/search/?api=1&amp;query=" + quote(address)
    return f"""<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}｜{esc(label)}｜中津暮らしナビ</title><meta name="description" content="{esc(summary)}">
<link rel="canonical" href="{url}"><meta property="og:url" content="{url}"><meta property="og:type" content="article">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(summary)}">
<link rel="icon" href="icons/favicon-32.png"><link rel="stylesheet" href="town.css?v=6"><link rel="stylesheet" href="guide.css?v=2">
<script defer src="town.js?v=6"></script><script defer src="analytics.js?v=14"></script>{schema}</head>
<body data-page="guide"><a class="skip-town" href="#guide">本文へ移動</a>{frame('event')}
<main id="guide" class="guide-main event-page" data-until="{event.until}" data-state="{esc(state)}">
<a href="./#events">中津市のイベント一覧へ</a>
<p class="event-when">{icon('events')}<time datetime="{event.start[:10]}">{esc(label)}</time></p>
<h1>{esc(title)}</h1>
<p>{esc(summary if state else event.intro)}</p>
<dl><dt>時間</dt><dd>{esc(event.time)}</dd><dt>会場</dt><dd>{esc(event.venue)}<br>{esc(address)}<br><a href="{maps}">地図を開く ↗</a></dd>{deadline}</dl>
<h2>参加にあたって</h2><p>{esc(event.advice)}</p>
<a class="guide-link" href="{esc(event.source_url)}">{source}の公式案内を見る ↗</a>
<p class="reviewed">{reviewed}に公式案内を確認。当日の変更や受付状況は案内元でご確認ください。</p>
<nav class="guide-chips"><a href="./#events">ほかの催し</a><a href="family.html">子どもの遊び場</a><a href="day.html">食事とおでかけ</a></nav>
</main><footer class="site-footer"><a href="business.html">掲載情報の修正</a></footer></body></html>
"""


def build_events(dest, origin, now=None):
    today = (now or datetime.now(JST)).astimezone(JST).date().isoformat()
    news = json.loads((dest/"city-news.json").read_text())
    anchors, extra = [], []
    for event in EVENTS:
        state = status(event, news, today)
        url = origin + "/" + event.path
        (dest/(event.path + ".html")).write_text(detail(event, url, state, today))
        if state:
            continue
        extra.append(url)
        date_text = date_label(event.start)
        if event.end_day:
            date_text += "〜" + date_label(event.end_day)
        anchors.append(f'<li><a href="{event.path}" data-day="{event.start[:10]}" data-until="{event.until}" '
                       f'data-source="{esc(event.source_url)}"><small>{date_text}</small>{esc(event.title)}</a></li>')
    if not extra:
        return
    home = dest/"index.html"
    marker = '<div id="dates" aria-live="polite"></div>'
    if home.read_text().count(marker) != 1:
        raise ValueError("Calendar target not found")
    block = ('<details id="eventGuides"><summary>日程・会場・申込期限をまとめて見る</summary>'
             '<ul>' + "".join(anchors) + '</ul></details>')
    home.write_text(home.read_text().replace(marker, marker + block))
    xml = dest/"sitemap.xml"
    entries = "".join(f"<url><loc>{u}</loc></url>\n" for u in extra)
    xml.write_text(xml.read_text().replace("</urlset>", entries + "</urlset>"))
    # A separate Search Console report can track just the short-lived event pages.
    (dest/"sitemap-events.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + entries + '</urlset>\n')
    with (dest/"sitemap.txt").open("a") as f:
        f.writelines(u + "\n" for u in extra)
