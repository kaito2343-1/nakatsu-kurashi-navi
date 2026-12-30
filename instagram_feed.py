"""Read only staged public assets. No network or third-party packages in Pages."""
from datetime import date, datetime, timedelta, timezone
from html import escape, unescape
from urllib.parse import urlsplit
import gzip, hashlib, json, re

JST = timezone(timedelta(hours=9))
DAY = {'type':'string','format':'date'}
TIME = {'type':'string','format':'date-time'}
TEXT = {'type':'string','minLength':1}
URL = dict(TEXT, pattern=r'^https://[a-zA-Z0-9.-]+/[^\s]*$')
OPTIONAL = dict(TEXT,type=['string','null'])
BOOL = {'type':'boolean'}

def obj(**fields):
    return dict(type='object',properties=fields,required=list(fields),additionalProperties=False)

def group(kind, statuses, **fields):
    item = obj(topic_id=TEXT,revision=dict(TEXT,pattern='^[a-f0-9]{16}$'),id=dict(TEXT,pattern='^'+kind+'_[a-z0-9_-]+$'), page_url=URL,
        source=TEXT,source_url=URL,verified_on=DAY,verification_status={'const':'verified'},
        priority={'enum':['urgent','high','medium','low']}, updated_at=TIME,expires_on=DAY,
        status={'enum':statuses},post_allowed=BOOL,
        photo={'const':{'rights':'none','sns_allowed':False,'url':None}}, **fields)
    return dict(type='array',items=item)

def schema(origin):
    return obj(schema_version={'const':'1.2'},review_due={'type':'array','items':TEXT},generated_at=TIME,
        site={'const':dict(name='中津暮らしナビ',url=origin+'/')},
        shops=group('shop',['open','new','closed'],name=TEXT,category=TEXT,measurement_target=BOOL,
            address=OPTIONAL,hours=OPTIONAL,closed=OPTIONAL,description=OPTIONAL,
            instagram_handle=dict(OPTIONAL,pattern=r'^@[A-Za-z0-9._]{1,30}$'),
            instagram_url=dict(OPTIONAL,pattern=r'^https://www[.]instagram[.]com/[A-Za-z0-9._]{1,30}/$'),
            review_from=DAY,details_source_url=URL,details_verified_on=DAY,
            opened_on={'type':['string','null'],'format':'date'},closed_on={'type':['string','null'],'format':'date'}),
        events=group('event',['scheduled','cancelled','postponed'],title=TEXT,place=TEXT,
            starts_on=DAY,ends_on=DAY,starts_at={'type':['string','null'],'format':'date-time'},
            ends_at={'type':['string','null'],'format':'date-time'}),
        features=group('feature',['published'],title=TEXT,url=URL,published_on=DAY),
        deals=group('deal',['active','upcoming'],shop_id=TEXT,title=TEXT,valid_from=DAY,valid_until=DAY),
        utm={'const':dict(source='instagram',campaign='launch30',mediums=['profile','social','story'],
             reel_medium='social',entry_url=origin+'/ig',content_rule='既存の投稿別topicを使用。未登録IDは計測対象外。')})

def check(x, rule):
    # The subset of JSON Schema used above, plus strict calendar checks.
    def require(ok):
        if not ok: raise ValueError('Invalid public Instagram feed')
    if 'const' in rule:
        require(json.dumps(x,sort_keys=True)==json.dumps(rule['const'],sort_keys=True))
    if 'enum' in rule: require(x in rule['enum'])
    typ = rule.get('type')
    if not typ: return
    if isinstance(typ,list):
        if x is None and 'null' in typ: return
        typ=typ[0]
    require(type(x) is {'string':str,'array':list,'boolean':bool,'object':dict}[typ])
    if typ=='object':
        require(set(x)==set(rule['required']))
        for k,v in x.items(): check(v,rule['properties'][k])
    elif typ=='array':
        for v in x: check(v,rule['items'])
    elif typ=='string':
        require(len(x.strip())>=rule.get('minLength',0))
        if 'pattern' in rule: require(re.fullmatch(rule['pattern'],x))
        if rule.get('format')=='date': require(date.fromisoformat(x).isoformat()==x)
        if rule.get('format')=='date-time': require(datetime.fromisoformat(x).tzinfo and 'T' in x)

def due(feed,today):
    return [s['id'] for s in sorted(feed['shops'],key=lambda s:(s['expires_on'],s['id']))
            if s['review_from']<=today<=s['expires_on']]

def public_details(s,html):
    def read(key):
        value=(s.get(key) or '').strip()
        if not value or re.search(r'未確認|確認中|要確認|非公開|不明|�|https?://|@|[<>]|(?:0[0-9]{1,4}-[0-9]{1,4}-[0-9]{4})|[0-9０-９]+件',value):
            return None
        if key!='description' and '<dd>'+escape(value)+'</dd>' not in html:
            return None
        return value
    fields={k:read(k) for k in ('address','hours','closed','description')}
    ig=re.fullmatch(r'https://(?:www[.])?instagram[.]com/([A-Za-z0-9._]{1,30})/?',s.get('instagram') or '')
    handle=ig[1] if ig and ig[1].lower() not in ('p','reel','stories','explore','accounts') else None
    return dict(**fields,instagram_handle='@'+handle if handle else None,
                instagram_url=f'https://www.instagram.com/{handle}/' if handle else None)

def validate(feed, origin):
    check(feed,schema(origin))
    today=datetime.fromisoformat(feed['generated_at']).date().isoformat()
    if feed['review_due']!=due(feed,today): raise ValueError('Invalid review queue')
    seen=set()
    shops={s['id'] for s in feed['shops']}
    for key in ('shops','events','features','deals'):
        for row in feed[key]:
            if (row['id'] in seen or not row['page_url'].startswith(origin+'/')
                or not row['verified_on']<=today<=row['expires_on']
                or row['post_allowed'] != (row['status'] not in ('cancelled','postponed'))
                or re.search(r'[0-9０-９,，]+\s*件|掲載数|掲載件数',json.dumps(row,ensure_ascii=False))):
                raise ValueError(row['id'])
            seen.add(row['id'])
            if key=='deals' and (row['shop_id'] not in shops or row['valid_from']>row['valid_until']):
                raise ValueError('Invalid offer')
            if key=='events' and row['starts_on']>row['ends_on']: raise ValueError('Invalid event')

def generate(dest,origin,now=None):
    now=(now or datetime.now(JST)).astimezone(JST)
    today=now.date().isoformat()
    spec=schema(origin)
    feed={k:v.get('const',[]) for k,v in spec['properties'].items()}
    feed['generated_at']=now.isoformat(timespec='seconds')
    def add(key,code,path,source,link,checked,expiry,status,priority,**fields):
        if not checked<=today<=expiry: return
        # Only day precision is available for editorial updates. Compare full rows as well.
        item_id=key[:-1]+'_'+str(code)
        topic='event_'+str(code) if key=='deals' else item_id
        record=dict(id=item_id,topic_id=topic,page_url=origin+path,source=source,
            source_url=link,verified_on=checked,verification_status='verified',
            updated_at=checked+'T00:00:00+09:00',expires_on=expiry,priority=priority,status=status,
            post_allowed=status not in ('cancelled','postponed'),
            photo=dict(rights='none',sns_allowed=False,url=None),**fields)
        feed[key].append(record)
    changes=(dest/'changes.html').read_text()
    catalog=json.loads(gzip.decompress((dest/'listings.bin').read_bytes()))
    for s in catalog:
        i=s['id']
        file=dest/f'places/{i}.html'
        if s.get('reviewed') is not True or not file.is_file(): continue
        # 1.2 has no temporary closure state. Do not infer a permanent closure
        # or allow the shop to be recommended until reopening is confirmed.
        notice=s.get('temporaryNotice')
        if notice and notice['start'] <= today and (not notice.get('end') or today <= notice['end']):
            continue
        special=s.get('special',{})
        if special.get('source','').endswith('/doc/2026122800081/') and special['checked'] <= today <= max(special['days']):
            # Suppress regular-hours posts while the municipal advisory is current.
            continue
        html=file.read_text()
        target=f'data-listing="n{i}"' in html
        if not target and s['category'] not in {
            '生活サービス','雨の日に行ける場所','ゲームセンター','観光スポット',
            '美容室','美容室・床屋','エステ','ドラッグストア','フィットネス'}: continue
        name=s['name']
        url=s['officialUrl']
        if (not url.startswith('https://') or not re.fullmatch(r'(?:|(?:id|mode|code|d)=[a-zA-Z0-9_-]+)',urlsplit(url).query)
            or urlsplit(url).fragment
            or f'<h1>{escape(name)}</h1>' not in html or f'href="{escape(url)}"' not in html
            or f'class="note">{s["updatedAt"]} 確認' not in html
            or re.search('閉店|営業終了|休業中|未確認',name+s.get('description',''))): continue
        checked=s['updatedAt'].replace('/','-')
        expiry=(date.fromisoformat(checked)+timedelta(days=30)).isoformat()
        details_date,details_url,details_expiry=checked,url,expiry
        status='open'
        opened=closed=None
        source=urlsplit(url).hostname
        for article in changes.split('<article ')[1:]:
            article=article.split('</article>')[0]
            if f'href="shops?place={i}"' not in article or '未確認' in article: continue
            match=re.search(r'data-kind="(開店|閉店・閉館)" data-day="([0-9-]+)"',article)
            ref=re.search(r'class="refs"><a href="(https://[^"]+)"',article)
            stamp=re.search(r'／　確認 ([0-9.]+)',article)
            if not (match and ref and stamp and 'の発表' in article): continue
            kind,day=match.groups()
            if kind=='閉店・閉館':
                closed=day
                if day<today: status='closed'
            elif day<=today:
                opened=day
                if (now.date()-date.fromisoformat(day)).days<=30: status='new'
            else:
                status='pending'
                break
            url=unescape(ref[1])
            source=urlsplit(url).hostname
            checked=stamp[1].replace('.','-')
            expiry=(date.fromisoformat(checked)+timedelta(days=30)).isoformat()
            break
        if status=='pending': continue
        expiry=min(expiry,details_expiry)
        if details_date>today: continue
        # Stable start date for staggered reviews, independent of deploy frequency.
        review=(date.fromisoformat(expiry)-timedelta(days=7+i%14)).isoformat()
        add('shops',i,f'/places/{i}',source,url,checked,expiry,status,'low' if status=='open' else 'high',
            name=name,category=s['category'],measurement_target=target,
            details_verified_on=details_date,details_source_url=details_url,review_from=review,
            **public_details(s,html),opened_on=opened,closed_on=closed)
    city='https://www.city-nakatsu.jp/doc/'
    journal=(dest/'journal.js').read_text()
    home=(dest/'index.html').read_text()
    news=json.loads((dest/'city-news.json').read_text())
    def event(code,title,place,start,end,link,checked,status='scheduled',hours=(None,None),priority='high'):
        add('events',code,'/#events','中津市' if link.startswith(city) else place,link,checked,end,
            status,priority,title=title,place=place,starts_on=start,ends_on=end,
            starts_at=start+'T'+hours[0]+':00+09:00' if hours[0] else None,
            ends_at=end+'T'+hours[1]+':00+09:00' if hours[1] else None)
    for r in news.get('calendar',[]):
        if r['kind'] not in ('park','play') or not re.fullmatch(r'\d{13}',r['doc']): continue
        title=re.search(r"\['"+r['kind']+r"','([^']+)'\]",journal)
        if not title or '中津市教育福祉センター横・10〜12時' not in journal: continue
        event(r['kind']+'_'+r['start'],title[1],'中津市教育福祉センター横',r['start'],r['start'],
              city+r['doc']+'/',r['date'],hours=('10:00','12:00'),priority='medium')
    # Explicit source checks for manual stories. Drop any changed or withdrawn record.
    if '12月30日（水）の漁師さんの朝市は中止' in home and '2020090300055' in home:
        event('market_2026-12-30','漁師さんの朝市','小祝漁港荷さばき所','2026-12-30','2026-12-30',
              city+'2020090300055/','2026-12-29','cancelled',priority='urgent')
    sale='https://sankoh.aeonmall.jp/event/b4ede749-81f0-4a6b-a92c-fc34f06cd69a'
    for line in journal.splitlines():
        if not line.strip().startswith('["20'): continue
        try: row=json.loads(line.strip().rstrip(','))
        except ValueError: continue
        if row==['2027-01-01','2027-01-04','新春初売り','イオンモール三光',sale]:
            event('sanko_2027',row[2],row[3],*row[:2],sale,'2026-12-29')
            if any(s['id']=='shop_20' and s['status']=='open' for s in feed['shops']):
                add('deals','sanko_2027','/#events',row[3],sale,'2026-12-29',row[1],
                    'upcoming' if today<row[0] else 'active','high',shop_id='shop_20',
                    title=row[2],valid_from=row[0],valid_until=row[1])
        if row==['2026-12-12','2027-01-03','クリスマスイルミネーション','八面山四季の丘公園・18〜21時','2026111600098']:
            event('hachimen_2026',row[2],row[3].split('・')[0],*row[:2],city+row[4]+'/','2026-12-29',
                  hours=('18:00','21:00'))
    season=(dest/'season.html').read_text()
    for anchor,title,doc,end in [('traffic','年末年始コミュニティバス運行変更','2026121700016','2027-01-03'),
                                 ('papers','コンビニ証明書交付の停止','2026080600105','2027-01-07')]:
        section=season.partition('<section id="'+anchor+'">')[2].partition('</section>')[0]
        if title in section and doc in section and end in section:
            path='/season#'+anchor
            add('features',anchor+'_2026',path,'中津市',city+doc+'/','2026-12-29',end,'published',
                'high',url=origin+path,title=title,published_on='2026-12-28')
    advisory=season.partition('<section id="closures">')[2].partition('</section>')[0]
    title='中津市の観光施設の年末年始休業'
    source=city+'2026122800081/'
    if title in advisory and source in advisory and '2027-01-05' in advisory:
        path='/season#closures'
        add('features','closures_2026',path,'中津市',source,'2026-12-30','2027-01-05',
            'published','high',url=origin+path,title=title,published_on='2026-12-28')
    # Suppress stale calendar entries when a newer city headline flags a change.
    for item in feed['events']:
        if item['status']!='scheduled': continue
        for note in news.get('events',[]):
            if (item['source_url']==city+note['id']+'/' and re.search('中止|延期|取りやめ',note['title'])):
                dates=re.findall(r'(\d{1,2})月(\d{1,2})日',note['title'])
                if dates and item['starts_on']==item['ends_on'] and not any(
                    item['starts_on'].endswith(f'-{int(m):02d}-{int(d):02d}') for m,d in dates):
                    continue
                item['status']='postponed' if '延期' in note['title'] else 'cancelled'
                item['priority']='urgent'
                item['post_allowed']=False
    for key in ('shops','features','events','deals'):
        for record in feed[key]:
            record['revision']=hashlib.sha256(json.dumps(record,sort_keys=True).encode()).hexdigest()[:16]
    feed['review_due']=due(feed,today)
    validate(feed,origin)
    folder=dest/'data'
    folder.mkdir(exist_ok=True)
    for name,body in [('instagram-feed',feed),('instagram-feed.schema',spec)]:
        (folder/(name+'.json')).write_text(json.dumps(body,ensure_ascii=False,separators=(',',':'))+'\n')
    return feed
