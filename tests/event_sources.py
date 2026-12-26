"""Municipal calendar extraction with no network or user data."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from update_city import calendar_rows

def parse(body):
    return calendar_rows("2026121600033",body.encode(),"2026-12-26")

sample="""なかつプレーパーク情報
<h2>開催日時</h2>
<li>外あそびの日「遊び」　1月16日（土曜日）10時～12時</li>
<h2>場所・料金</h2>
<p>中津市教育福祉センター横　※雨天中止</p><p>参加無料</p>
プレーパーク告知2027年01月"""
row,=parse(sample)
assert row['free'] and row['start']=='2027-01-16' and row['date']=='2026-12-26'
assert not parse(sample.replace('参加無料','無料駐車場あり'))[0]['free']
assert parse('開催中止'+sample)==[]
for invalid in ['申込期限 2027年1月16日',sample.replace('土曜日','日曜日'),sample.replace('01月','02月'),sample.replace('10時','11時')]:
    try: parse(invalid)
    except (ValueError,AttributeError): pass
    else: raise AssertionError(invalid)
print('Calendar: dates, weekdays, fee, cancellation and malformed schedules OK')
