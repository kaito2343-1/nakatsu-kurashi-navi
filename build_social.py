import json,re
from html import escape
from datetime import date

def render(root, rows):
    posts=json.loads((root/'data/ig-posts.json').read_text())
    if len({p['topic'] for p in posts})!=len(posts):
        raise ValueError('Duplicate social link')
    links=['<small>@nakatsu_kurashi_navi　｜　投稿から探す</small>']
    for p in sorted(posts,key=lambda x:x['published'] or '',reverse=True):
        if not p['published']: continue
        date.fromisoformat(p['published'])
        if not re.fullmatch(r'[a-z0-9_]{3,40}',p['topic']):
            raise ValueError('Invalid topic')
        if not re.fullmatch(r'(?:places/\d+|[a-z]+)\.html(?:#[a-zA-Z0-9_-]+)?',p['href']):
            raise ValueError('Only internal links')
        links.append(f'<a href="{escape(p["href"])}" data-topic="{p["topic"]}">{escape(p["title"])}</a>')
    suggestions={p['topic']:[p['href'],p['title']] for p in posts}
    for href,title in suggestions.values():
        if not re.fullmatch(r'[a-z]+\.html(?:#[a-zA-Z0-9_-]+)?',href) or not (root/href.split('#')[0]).is_file():
            raise ValueError(href)
    links.append('<script type="application/json" id="igRoutes">'+json.dumps(suggestions,ensure_ascii=False).replace('<',r'\u003c')+'</script>')
    path=root/'ig.html'
    path.write_text(re.sub('<!-- featured -->.*?<!-- /featured -->',lambda _: '<!-- featured -->\n'+'\n'.join(links)+'\n<!-- /featured -->',path.read_text(),flags=re.S))
