"""Run from a clean main checkout. Read inbox blobs as data, never execute inbox code."""
import datetime as dt
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit

def git(*args):
    return subprocess.check_output(['git',*args])

def catalog():
    return {r['id']:r for r in json.loads(gzip.decompress(Path('listings.bin').read_bytes()))}

def decision(s,c,day,today):
    k=c['field']
    v=c['after']
    if s.get('temporaryNotice') and k in ('hours','closed','officialUrl','special'):
        return 'closure_review'
    if k=='officialUrl' and s.get('visitInfo') and v!=s.get(k):
        return 'source_review'
    if k not in ('hours','closed','instagram','officialUrl','special'):
        return 'manual'
    if s.get(k)==v: return 'already_applied'
    if 'before' not in c or s.get(k)!=c['before']: return 'conflict'
    if not 0 <= (today-day).days <= 2 or c.get('checked_on')!=str(day): return 'stale'
    if (c.get('confidence')!='high' or c.get('scope')!='store'
        or c.get('apply')!='compare_and_merge_field_only'): return 'manual'
    source=c.get('source_url')
    if not source or source!=s.get('officialUrl') or not source.startswith('https://'):
        return 'source_review'
    if not isinstance(v,str) or len(v)>150: return 'manual'
    if k=='instagram':
        if s.get(k) or not re.fullmatch(r'https://www[.]instagram[.]com/[a-zA-Z0-9._]{1,30}/',v):
            return 'manual'
        if v.split('/')[-2].lower() in ('reel','p','stories','explore','accounts'): return 'manual'
    elif k in ('hours','closed'):
        if s.get('calendar') or s.get('ownerHours') or not s.get('reviewed'): return 'calendar_review'
        if k=='hours':
            m=re.fullmatch(r'((?:[01]\d|2[0-3]):[0-5]\d)〜((?:[01]\d|2[0-3]):[0-5]\d)',v)
            if not m or m[1]>=m[2]: return 'manual'
        elif not re.fullmatch('(?:[月火水木金土日]曜(?:日)?|年中無休|不定休)',v): return 'manual'
    elif k=='officialUrl':
        a,b=urlsplit(source),urlsplit(v)
        if (b.scheme!='https' or a.netloc!=b.netloc or b.query or b.fragment
            or not re.fullmatch(r'/[a-zA-Z0-9_./-]+',b.path)): return 'manual'
    else: return 'manual'
    return 'applied'

def process(doc,day,today,rows):
    if (doc.get('task')!='daily_store_review' or doc.get('schema_version')!='1.0'
        or doc['checked_on']!=str(day) or not isinstance(doc['results'],list)):
        raise ValueError('Invalid review envelope')
    seen=set()
    result=[]
    updates=[]
    for r in doc['results']:
        i=r['store_id']
        if type(i)!=int or i in seen: raise ValueError('Invalid or repeated store')
        seen.add(i)
        s=rows.get(i)
        fields=set()
        original_source=s.get('officialUrl') if s else None
        for c in r['changes']:
            k=c['field']
            if k in fields or not re.fullmatch('[a-zA-Z_]{1,40}',k): raise ValueError('Invalid or repeated field')
            fields.add(k)
            state='identity_review'
            if s and c['store_id']==i and r['name']==s['name']:
                state=decision(s,c,day,today)
                if state=='applied' and original_source!=c['source_url']: state='source_review'
                if state=='applied' and k=='instagram' and any(x.get(k)==c['after'] for x in rows.values()):
                    state='duplicate_account'
                if state=='applied':
                    updates.append([i,k,c['before'],c['after'],c['source_url'],str(day)])
                    s[k]=c['after']
            record=dict(store_id=i,field=k,status=state)
            if k in ('temporaryNotice','special','status') and state not in ('applied','already_applied'):
                # Do not echo arbitrary inbox text, including URLs and notes, to CI.
                record['priority']='urgent'
                print(f'::warning::Review hours or closure notice for store {i} ({day})')
            result.append(record)
    return result,updates

def run(ref):
    rows=catalog()
    pending=[]
    updates=[]
    for path in git('ls-tree','-r','--name-only',ref,'incoming/').decode().splitlines():
        m=re.fullmatch(r'incoming/store-review-([0-9]{8}).json',path)
        if not m: continue
        day=dt.datetime.strptime(m[1],'%Y%m%d').date()
        target=Path('dot-results')/Path(path).name
        key=ref+':'+path
        if int(git('cat-file','-s',key))>500000: raise ValueError('Oversized review')
        blob=git('show',key)
        digest=hashlib.sha256(blob).hexdigest()
        if target.exists():
            if json.loads(target.read_text())['sha256']!=digest: raise ValueError('Changed immutable inbox file')
            continue
        today=dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).date()
        result,changes=process(json.loads(blob),day,today,rows)
        pending.append((target,dict(sha256=digest,checked_on=str(day),results=result)))
        updates.extend(changes)
    if not pending: return
    if updates:
        with Path('data/dot-approved.js').open('a') as out:
            for change in updates:
                out.write('applyDot('+json.dumps(change)+');\n')
        subprocess.run([sys.executable,'build_catalog.py'],check=True)
        if catalog()!=rows: raise ValueError('Unexpected catalog changes')
        worker=Path('service-worker.js')
        old=worker.read_text()
        new=re.sub(r'const CACHE = PREFIX \+ "v(\d+)";',lambda m:'const CACHE = PREFIX + "v'+str(int(m[1])+1)+'";',old)
        if new==old: raise ValueError('Cache version')
        worker.write_text(new)
    subprocess.run([sys.executable,'build_pages.py'],check=True)
    for path,report in pending:
        path.parent.mkdir(exist_ok=True)
        path.write_text(json.dumps(report,indent=2)+'\n')

if __name__=='__main__': run(sys.argv[1])
