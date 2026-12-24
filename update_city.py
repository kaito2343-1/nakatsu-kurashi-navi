"""Generate a bounded public news snapshot from Nakatsu City Atom feeds."""
import json, re, sys
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent
TARGET = ROOT/'city-news.json'
SOURCES = {'news':'infokubun/topics','city':'infokubun/shiseijoho','events':'kijikubun/event','tourism':'infokubun/kankojoho'}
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

def refresh():
    data=json.loads(TARGET.read_text()) if TARGET.exists() else {}
    failed=[]
    for key,path in SOURCES.items():
        try:
            url='https://www.city-nakatsu.jp/categories/'+path+'/index.atom'
            with urlopen(url,timeout=20) as response:
                if response.geturl()!=url: raise ValueError('Redirect')
                rows=parse(response.read(LIMIT+1))
            if data.get(key) and rows[0]['date']<data[key][0]['date']: raise ValueError('Older feed')
            data[key]=rows
        except Exception as error:
            print(key,type(error).__name__,file=sys.stderr)
            failed.append(key)
    if set(data)!=set(SOURCES) or len(failed)==len(SOURCES): return 1
    temp=TARGET.with_suffix('.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    temp.replace(TARGET)
    return int(bool(failed))

if __name__=='__main__': sys.exit(refresh())
