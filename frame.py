"""Build static page navigation. This markup works before script startup."""
from pathlib import Path
import re

PATHS = {
 'home':'M3 11 12 3l9 8v10h-6v-7H9v7H3Z',
 'search':'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
 'fav':'m12 3 2.85 5.9 6.6.9-4.8 4.6 1.18 6.5L12 17.8l-5.83 3.1 1.18-6.5-4.8-4.6 6.6-.9Z',
 'events':'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h2m4 0h2m-8 3h2',
 'life':'M4 7h16v14H4ZM9 8V6a3 3 0 0 1 6 0v2M9 14h6m-3-3v6',
 'menu':'M3 6h18M3 12h18M3 18h18',
 'clock':'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
 'food':'M4 3v6q3 5 6 0V3M7 3v18M19 21V3q-5 2-5 11h5',
 'family':'M12 21a9 9 0 1 1 0-18 9 9 0 1 1 0 18ZM9 4q7 0 3 4M8 11v1m8-1v1M9 15q3 3 6 0',
 'care':'M3 12h18M12 3v18M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5',
 'pin':'M20 10q0 5-8 12-8-7-8-12a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 'walk':'M2 19 10 5l5 9 3-5 5 10ZM7 11l3 2 3-2M17 4h1',
}
def icon(key):
    return f'<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="{PATHS[key]}"/></svg>'
logo = """<svg viewBox="0 0 50 44" width="46" height="40" aria-hidden="true">
<circle cx="34" cy="12" r="10" fill="#ed633c"/>
<path d="M4 28h37l-7-6H11ZM8 20h29l-8-6H16ZM13 12h19l-9.5-8Z" fill="#123d47"/>
<path d="M16 14v6m13-6v6M11 21v9m23-9v9M19 22v6m7-6v6" stroke="#123d47" stroke-width="2"/>
<path d="M2 34q6-4 12 0t12 0t12 0t10 0M8 40q4-3 9 0t10 0t10 0" fill="none" stroke="#00877c" stroke-width="2.6"/></svg>"""
pages = ['articles', 'business', 'cafe', 'changes', 'day', 'family', 'favorites', 'index', 'karaage', 'market', 'nakadono', 'rankings', 'shops', 'station', 'tourism', 'yabakei']
links = [('index','ホーム'),('shops','お店・施設'),('index#events','イベント'),('index#localDesk','暮らし'),('articles','特集'),('tourism','観光')]
def frame(page):
    def anchor(key,label,extra=''):
        name,_,fragment=key.partition('#')
        href=name+'.html'+('#'+fragment if fragment else '')
        current=' aria-current="page"' if key==page else ''
        return f'<a href="{href}"{current}{extra}>{label}</a>'
    nav=''.join(anchor(k,t) for k,t in links)
    more=''.join(anchor(k,t) for k,t in [('business','掲載・修正'),('index#areas','エリアから探す'),('index#cityUpdates','中津市の新着'),('changes','開店・閉店'),('rankings','ジャンルから探す'),('index#life','暮らしと子育て'),('shop-dashboard','店舗管理')])
    bottom=''.join(anchor(k,icon(i)+'<span>'+t+'</span>',f' data-nav="{i}"') for k,i,t in
        [('index','home','ホーム'),('shops','search','探す'),('index#events','events','イベント'),('index#localDesk','life','暮らし'),('favorites','fav','お気に入り')])
    if page=='index':
        nav=nav.replace('index.html#','#')
        bottom=bottom.replace('index.html#','#')
    if page=='shops': bottom=bottom.replace('href="shops.html"','href="#keywordInput"')
    return f"""<!-- frame -->
<header class="mast"><div class="mast-inner">
<a class="signature" href="index.html">{logo}<strong>中津暮らしナビ</strong></a>
<nav aria-label="主要ページ">{nav}</nav>
{anchor("favorites",icon("fav")+'<span>お気に入り</span>', ' class="save-link" aria-label="お気に入り"')}
<details class="town-menu"><summary aria-label="メニュー">{icon("menu")}<span>メニュー</span></summary>
<nav aria-label="サイト内メニュー">{nav}{more}<a href="places/">掲載施設一覧</a></nav></details>
</div></header>
<nav id="bottomNav" aria-label="下部メニュー">{bottom}</nav>
<!-- /frame -->"""
def rebuild():
    for name in pages:
        f=Path(__file__).parent/(name+'.html')
        s=f.read_text()
        s,n=re.subn(r'<!-- frame -->.*?<!-- /frame -->',lambda _:frame(name),s,flags=re.S)
        assert n==1, name
        f.write_text(s)
if __name__=='__main__':
    rebuild()
