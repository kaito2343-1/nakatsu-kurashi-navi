"""Generate a bounded public news snapshot from Nakatsu City Atom feeds."""
from html import unescape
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


def calendar_rows(doc, raw, checked):
    """Read only known municipal formats. Never derive event dates from Atom updates."""
    if len(raw)>LIMIT or not re.fullmatch(r'[0-9]{13}',doc): raise ValueError('Invalid event source')
    text=unescape(re.sub('<[^>]*>', '\n', raw.decode('utf-8')))
    lines=[s.strip() for s in text.splitlines() if s.strip()]
    text='\n'.join(lines)
    if re.search('中止|延期|取りやめ',text.replace('雨天中止','')): return []
    section=lines.index('開催日時')+1
    result=[]
    def add(year,month,day,weekday,kind,free=False):
        dt=datetime(int(year),int(month),int(day),tzinfo=JST)
        if '月火水木金土日'[dt.weekday()]!=weekday: raise ValueError('Weekday mismatch')
        result.append(dict(doc=doc,start=dt.date().isoformat(),kind=kind,free=free,date=checked))
    if 'なかつプレーパーク情報' in text:
        year,month=re.search(r'プレーパーク告知(20\d\d)年(\d+)月',text).groups()
        end=lines.index('場所・料金',section)
        if '中津市教育福祉センター横' not in lines[end+1]: raise ValueError('Venue changed')
        for line in lines[section:end]:
            match=re.fullmatch(r'(外あそびの日|おっちょるデー)「[^」]+」\s*(\d+)月(\d+)日（([月火水木金土日])曜日）10時～12時',line)
            if not match or int(match[2])!=int(month): raise ValueError('Unexpected park schedule')
            add(year,month,match[3],match[4],'park' if match[1]=='外あそびの日' else 'play',lines[end+2]=='参加無料')
    elif '耶馬溪B&G海洋センター「やばすぽ」' in text and '小学生' in text:
        kind='futsal' if '耶馬溪フットサル交流大会' in text else 'sports' if '3世代交流耶馬溪軽スポーツ大会' in text else None
        match=re.match(r'令和(\d+)年(\d+)月(\d+)日（([月火水木金土日])曜日）',lines[section])
        if kind and match and lines[section+1]=='会場' and 'やばすぽ' in lines[section+2]:
            add(int(match[1])+2018,*match.groups()[1:],kind)
    if not result: raise ValueError('Unrecognized schedule')
    return result


def sync_calendar(data):
    now=datetime.now(JST).date().isoformat()
    retained={(r['doc'],r['start']):r for r in data.get('calendar',[]) if r['start']>=now}
    ids=[r['id'] for key in ('events','family','sport') for r in data.get(key,[])
         if re.search('なかつプレーパーク情報|耶馬溪フットサル交流大会|3世代交流耶馬溪軽スポーツ大会',r['title'])]
    for doc in list(dict.fromkeys(ids+[doc for doc,_ in retained]))[:8]:
        if not re.fullmatch('[0-9]{13}',doc): continue
        url='https://www.city-nakatsu.jp/doc/'+doc+'/'
        try:
            with urlopen(url,timeout=9) as res:
                if res.geturl()!=url: raise ValueError('Redirect')
                rows=calendar_rows(doc,res.read(LIMIT+1),now)
            retained={k:r for k,r in retained.items() if k[0]!=doc}
            for row in rows:
                if row['start']>=now: retained[doc,row['start']]=row
        except Exception as error:
            print('::warning::Calendar '+doc+' '+type(error).__name__,file=sys.stderr)
    data['calendar']=sorted(retained.values(),key=lambda r:(r['start'],r['doc']))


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
    sync_calendar(data)
    # Rebuild the date-sensitive Pages feed once per JST day even when all
    # headlines are unchanged. This is a build marker, not a verification date.
    data['edition']=[dict(date=datetime.now(JST).date().isoformat())]
    temp=TARGET.with_suffix('.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    temp.replace(TARGET)
    return int(bool(failed))

if __name__=='__main__': sys.exit(refresh())
