import json,re
from html import escape
from datetime import date

def render(root, rows):
    posts=json.loads((root/'data/ig-posts.json').read_text())
    if len({p['topic'] for p in posts})!=len(posts):
        raise ValueError('Duplicate social link')
    links=[f'<small>中津市のお店・施設　{len(rows)}件掲載</small>']
    for p in sorted(posts,key=lambda x:x['published'] or '',reverse=True):
        if not p['published']: continue
        date.fromisoformat(p['published'])
        if not re.fullmatch(r'f(?:0[1-9]|1[0-3])_post(?:0[1-9]|1[0-3])|r0[1-4]_reel0[1-4]',p['topic']):
            raise ValueError('Invalid topic')
        if not re.fullmatch(r'(?:places/\d+|[a-z]+)\.html(?:#[a-zA-Z0-9_-]+)?',p['href']):
            raise ValueError('Only internal links')
        links.append(f'<a href="{escape(p["href"])}" data-topic="{p["topic"]}">{escape(p["title"])}</a>')
    path=root/'ig.html'
    path.write_text(re.sub('<!-- featured -->.*?<!-- /featured -->',lambda _: '<!-- featured -->\n'+'\n'.join(links)+'\n<!-- /featured -->',path.read_text(),flags=re.S))
