"""Enhance the published detail pages using only fields already rendered in HTML."""
from html import escape
import re

from local_topics import EXTRA
from build_guides import GUIDES, TIME_GUIDES

ICONS = {
    '地図を見る':'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    '電話する':'M3 4l4-1 3 6-2 2q2 4 5 5l2-2 6 3-1 4Q5 23 3 4Z',
    '公式情報':'M14 4h6v6M20 4 10 14M10 5H4v15h15v-6',
}

def action(url, label, icon):
    svg = (f'<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" '
           f'stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">'
           f'<path d="{ICONS[icon]}"/></svg>')
    return f'<a href="{url}">{svg}{label}</a>'

def enhance(text, listing_id):
    # Consume the static template, never unpublished catalog attributes.
    head, body = text.split('</h1>',1)
    before, rest = body.split('<dl>',1)
    facts, rest = rest.split('</dl>',1)
    note, rest = rest.split('<nav>',1)
    links, tail = rest.split('</nav>',1)
    (maps,_),(official,label) = re.findall(r'<a href="([^"]+)">([^<]*)</a>',links)
    fields = dict(re.findall(r'<dt>(.*?)</dt><dd>(.*?)</dd>',facts,re.S))
    if ''.join(f'<dt>{k}</dt><dd>{v}</dd>' for k,v in fields.items()) != facts:
        raise ValueError('Unexpected detail fields')
    alert, sep, photo = before.partition('<figure')
    nav = action(maps,'地図を見る','地図を見る')
    phone = re.search(r'href="(tel:[0-9-]+)"',fields.get('電話',''))
    if phone: nav += action(phone[1],'電話する','電話する')
    nav += action(official,'公式情報' if label=='公式情報を見る' else label,'公式情報')
    schedule = next((key for key in ('通常時間','外来受付時間') if key in fields),None)
    order = [schedule,'休み','通常の休み','住所','駐車場','予約','電話']
    facts = ''.join(f'<dt>{k}</dt><dd>{fields[k]}</dd>' for k in dict.fromkeys(order+list(fields)) if k in fields)
    if schedule:
        caption = '営業時間' if schedule=='通常時間' else schedule
        facts = facts.replace('<dt>'+schedule+'</dt>',f'<dt class="hours">{schedule}</dt>',1)
    else:
        caption = '休業案内' if '休業中' in alert else '所在地'
    topics = [caption]
    if '駐車場' in fields: topics.append('駐車場')
    if '予約' in fields: topics.append('予約')
    topics.append('アクセス')
    suffix = 'の'+'・'.join(topics)+'｜中津暮らしナビ'
    head = head.replace('の所在地・利用案内｜中津暮らしナビ',suffix)
    if schedule=='外来受付時間':
        head = head.replace('の通常時間は','の外来受付時間は')
    extra = ''.join(f'{k}：{fields[k]}。' for k in ('駐車場','予約') if k in fields)
    head = head.replace('地図と公式情報を掲載。',extra+'地図と公式情報を掲載。')
    head = head.replace('directory.css?v=3','directory.css?v=4')
    head = head.replace('<a href="./">お店・施設一覧へ</a>',
        '<div class="trail"><a href="../">ホーム</a>　›　<a href="./">お店・施設一覧</a></div>')
    guides = ''.join(f'<li><a href="../{slug}">{escape(title)}</a></li>'
        for slug,(title,_,_,items) in (GUIDES | EXTRA).items() if slug not in TIME_GUIDES
        and any(row[1]==listing_id for row in items))
    if guides and '休業中' not in alert:
        tail = tail.replace('</main>',f'<h2>この施設が登場する特集</h2><ul>{guides}</ul></main>')
    return (head+'</h1>'+alert+'<nav class="visit-links" aria-label="アクセスと問い合わせ">'+nav+'</nav>'
            +'<dl class="visit-facts">'+facts+'</dl>'+note.replace('<p></p>','')+sep+photo+tail)
