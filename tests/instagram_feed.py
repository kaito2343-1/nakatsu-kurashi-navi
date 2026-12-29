"""Run with python tests/instagram_feed.py (test dependency: jsonschema)."""
from copy import deepcopy
from datetime import datetime
import json, sys, tempfile
from pathlib import Path
from jsonschema import Draft202012Validator, FormatChecker

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from build_pages import render
from instagram_feed import JST, generate, validate

origin='https://nakatsu-navi.pages.dev'
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)/'production'
    render(root,origin,False)
    now=datetime(2026,12,29,13,tzinfo=JST)
    data=generate(root,origin,now)
    spec=json.loads((root/'data/instagram-feed.schema.json').read_text())
    Draft202012Validator.check_schema(spec)
    validator=Draft202012Validator(spec,format_checker=FormatChecker())
    validator.validate(data)
    assert data==generate(root,origin,now)
    for key in ('shops','features','events','deals'):
        for row in data[key]:
            assert row['photo']['sns_allowed'] is False
            assert row['photo']['url'] is None
            route=row['page_url'].split('#')[0].removeprefix(origin+'/')
            assert (root/((route or 'index')+'.html')).is_file()
            if row['status']=='cancelled': assert not row['post_allowed']
    for change in [dict(phone='private'),dict(verification_status='pending'),
                   dict(photo={'rights':'unknown'}),dict(expires_on='2026-12-28'),
                   dict(name='掲載647件'),dict(verified_on='2026-12-32')]:
        bad=deepcopy(data)
        bad['shops'][0].update(change)
        try: validate(bad,origin)
        except ValueError: continue
        raise AssertionError(change)
    later=generate(root,origin,datetime(2027,1,5,tzinfo=JST))
    validator.validate(later)
    assert all(row['expires_on']>='2027-01-05' for key in ('shops','events','features','deals') for row in later[key])
    path=root/'city-news.json'
    news=json.loads(path.read_text())
    news['calendar']=[dict(doc='2026121600033',kind='park',start='2027-01-16',date='2026-12-29')]
    news['events']=[]
    path.write_text(json.dumps(news))
    def sample():
        return next(r for r in generate(root,origin,now)['events'] if r['id']=='event_park_2027-01-16')
    original=sample()
    news['events']=[dict(id='2026121600033',title='開催中止')]
    path.write_text(json.dumps(news))
    changed=sample()
    assert original['post_allowed'] and not changed['post_allowed'] and original['revision']!=changed['revision']
    print('Schema, privacy, expiry, cancellation and revision checks OK')
    assert data['schema_version']=='1.2'
    from instagram_feed import public_details
    assert public_details({'instagram':'https://instagram.com/p/','hours':'確認中','description':'非公開'},'')['instagram_handle'] is None
    assert all(not v for v in public_details({'instagram':'https://example.com/user/','description':'未確認','hours':'要確認'},'').values())
    shops={x['id']:x for x in data['shops']}
    assert shops['shop_2043']['name']=='ダイソー イオンモール三光店'
    assert any(not s['measurement_target'] for s in shops.values())
    for s in shops.values():
        assert s['review_from']<s['expires_on']
        assert bool(s['instagram_url'])==bool(s['instagram_handle'])
    check=generate(root,origin,datetime(2027,1,17,tzinfo=JST))
    validator.validate(check)
    assert check['review_due']
    for s in check['shops']:
        assert (s['id'] in check['review_due'])==(s['review_from']<='2027-01-17')
        previous=shops[s['id']]
        if s['status']==previous['status']:
            assert s['revision']==previous['revision']
        else:
            assert previous['status']=='new' and s['status']=='open' and previous['revision']!=s['revision']
    print('1.2 queue, stable IDs and field checks OK')
