"""Generate a bounded public news snapshot from Nakatsu City Atom feeds."""
import json, re, sys
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent
TARGET = ROOT/'city-news.json'
SOURCES = {'news':'infokubun/topics','city':'infokubun/shiseijoho','events':'kijikubun/event','tourism':'infokubun/kankojoho'}
EXTRA = {'work': 'kijikubun/kyujin', 'family': 'lifeevent/kosodatekyoiku', 'health': 'bunya/kenkoyobo', 'sport': 'bunya/sportsjinken', 'kids': 'bunya/kosodatekyoiku/teatejosei', 'paper': 'bunya/kohokocho/koho/shihonakatsu'}
JST = timezone(timedelta(hours=9))
ATOM = '{http://www.w3.org/2005/Atom}'
LIMIT = 2000000

def parse(raw):
    if len(raw)>LIMIT or b'<!DOCTYPE' in raw.upper(): raise ValueError('Unexpected XML')
    items={}
    for entry in ET.fromstring(raw).findall(ATOM+'entry'):
        title=' '.join(entry.findtext(ATOM+'title','').split())
        link=entry.find(ATOM+'link[@rel="alternate"]')
        match=re.fullmatch(r'https://www\.city-nakatsu\.jp/doc/([0-9]{13})/',link.get('href','') if link is not None else '')
        if not match or not 1<=len(title)<=180: continue
        try: dt=datetime.fromisoformat(entry.findtext(ATOM+'updated',''))
        except ValueError: continue
        if not dt.tzinfo or dt>datetime.now(JST)+timedelta(minutes=5): continue
        row=dict(id=match[1],title=title,date=dt.astimezone(JST).isoformat())
        if row['date']>items.get(row['id'],{}).get('date',''): items[row['id']]=row
    if not items: raise ValueError('Empty feed')
    return sorted(items.values(),key=lambda x:x['date'],reverse=True)[:12]

MALL = 'https://sankoh.aeonmall.jp/news?tab=renewal'
NOTICE = re.compile(r'<a\s+href="/news/renewal/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})"[^>]*>(.*?)</a>',re.S)

def parse_mall(raw):
    from html import unescape
    if len(raw)>LIMIT: raise ValueError('Large mall feed')
    page=raw.decode('utf-8')
    if '新店・閉店・リニューアル' not in page: raise ValueError('Unexpected mall page')
    result={}
    for uid,body in NOTICE.findall(page):
        title=re.search(r'<p class="name">([^<]{1,220})</p>',body)
        stamp=re.search(r'<p class="info">\s*(\d{4}/\d\d/\d\d)',body)
        if not title or not stamp: continue
        text=' '.join(unescape(title[1]).split())
        if not 1<=len(text)<=160: continue
        date=datetime.strptime(stamp[1],'%Y/%m/%d').replace(tzinfo=JST)
        result[uid]=dict(id=uid,title=text,date=date.isoformat())
    if '/news/renewal/' in page and not result: raise ValueError('Changed notice format')
    return sorted(result.values(),key=lambda x:x['date'],reverse=True)[:12]


def refresh():
    data=json.loads(TARGET.read_text()) if TARGET.exists() else {}
    failed=[]
    for key,path in {**SOURCES, **EXTRA}.items():
        try:
            url='https://www.city-nakatsu.jp/categories/'+path+'/index.atom'
            with urlopen(url,timeout=12) as response:
                if response.geturl()!=url: raise ValueError('Redirect')
                rows=parse(response.read(LIMIT+1))
            if data.get(key) and rows[0]['date']<data[key][0]['date']: raise ValueError('Older feed')
            data[key]=rows
        except Exception as error:
            print(key,type(error).__name__,file=sys.stderr)
            if key in SOURCES: failed.append(key)
            else: print('::warning::Unavailable optional feed: '+key)
    # Keep municipal announcements running independently of the shopping centre.
    try:
        with urlopen(MALL,timeout=12) as response:
            if response.geturl()!=MALL: raise ValueError('Redirect')
            data['mall']=parse_mall(response.read(LIMIT+1))
    except Exception as error:
        print('::warning::Sanko announcements unavailable, keeping last snapshot: '+type(error).__name__,file=sys.stderr)
    if not set(SOURCES).issubset(data) or (len(failed)==len(SOURCES) and 'mall' not in data): return 1
    temp=TARGET.with_suffix('.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    temp.replace(TARGET)
    return int(bool(failed))

if __name__=='__main__': sys.exit(refresh())
