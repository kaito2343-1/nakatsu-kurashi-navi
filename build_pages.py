"""Cloudflare Pages: python3 build_pages.py ; output dist. Keep previews out of search."""
import gzip, base64, hashlib, json, os, re, shutil, tempfile
from pathlib import Path
from build_host import build
from visit_page import enhance
from event_pages import build_events
from search_data import place_data

def render(dest, origin, preview):
    if dest.exists():
        raise ValueError('Choose an empty destination')
    with tempfile.TemporaryDirectory() as tmp:
        stage = Path(tmp)/'stage'
        build(stage, origin)
        shutil.copytree(stage/'public',dest)
    (dest/'_redirects').unlink()
    (dest/'404.html').write_text('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ページが見つかりません｜中津暮らしナビ</title><h1>ページが見つかりません</h1><a href="/">中津暮らしナビへ戻る</a></html>')
    if not preview and origin == 'https://nakatsu-navi.pages.dev':
        from indexnow import publish
        publish(dest, os.environ.get("CF_PAGES_COMMIT_SHA",""))
        home = dest/'index.html'
        tag = '<meta name="google-site-verification" content="qndv8MTnh_a2hEuZevGwr0Tr2zxliLsF9amn8fSvf40" />'
        home.write_text(home.read_text().replace('<head>', '<head>'+tag, 1))
    if preview:
        with (dest/'_headers').open('a') as headers:
            headers.write('  X-Robots-Tag: noindex, nofollow\n')
    (dest/'robots.txt').write_text('User-agent: *\n'+('Disallow: /\n' if preview else 'Allow: /\nSitemap: '+origin+'/sitemap.xml\n'))
    build_events(dest, origin)
    from local_topics import publish_topics
    publish_topics(dest, origin)
    for p in [*dest.rglob('*.html'),dest/'sitemap.xml',dest/'sitemap.txt']:
        text=p.read_text()
        text=re.sub(r'analytics\.js\?v=\d+', 'analytics.js?v=14', text)
        text=re.sub(re.escape(origin)+r'/([A-Za-z0-9/_-]+)\.html',lambda m:origin+'/'+m[1].removesuffix('index') if m[1] in ('index','places/index') else origin+'/'+m[1],text)
        text=re.sub(r'href="((?:\.\./)?(?:places/)?)([a-z0-9-]+)\.html(?=["?#])',lambda m:'href="'+(m[1] or './') if m[2]=='index' else 'href="'+m[1]+m[2],text)
        p.write_text(text)
    # Both entry points and their styles are root-level, so URL bases are
    # identical. Avoid a separate render-blocking round trip per stylesheet.
    def inline_style(match):
        css=(dest/match[1]).read_text()
        if '</style' in css.lower() or '@import' in css:
            raise ValueError('Expected a standalone local stylesheet')
        return '<style data-source="'+match[1]+'">'+css+'</style>'
    for name in ('index.html','shops.html'):
        entry=dest/name
        entry.write_text(re.sub(r'<link rel="stylesheet" href="([a-z-]+\.css)\?v=\d+">',
                                inline_style, entry.read_text()))
    p=dest/'manifest.webmanifest'
    manifest=json.loads(p.read_text())
    manifest['start_url']='/?source=pwa'
    p.write_text(json.dumps(manifest,ensure_ascii=False))
    p=dest/'analytics.js'
    text=p.read_text().replace('const route = location.pathname.slice(scope.length);','''const asFile = path => path && !path.endsWith("/") && !path.endsWith(".html") ? path + ".html" : path;
  const route = asFile(location.pathname.slice(scope.length));''').replace('exec(prior.pathname.slice(scope.length))','exec(asFile(prior.pathname.slice(scope.length)))')
    p.write_text('' if preview else text)
    p=dest/'service-worker.js'
    text=p.read_text().replace('const key = url.href === self.registration.scope', '''if (url.origin === self.location.origin && /^\\/(?:[a-z-]+|places\\/\\d+)$/.test(url.pathname) && url.pathname !== "/places") url.pathname += ".html";
  const key = url.href === self.registration.scope''')
    p.write_text(text)
    # Hash executable inline blocks after URL rewrites. JSON-LD is inert data.
    hashes=set()
    for html in dest.rglob('*.html'):
        for block in re.findall(r'<script>(.*?)</script>',html.read_text(),re.S):
            digest=base64.b64encode(hashlib.sha256(block.encode()).digest()).decode()
            hashes.add("'sha256-"+digest+"'")
    sdk="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js"
    policy=("frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; "
            "script-src 'self' https://www.googletagmanager.com "+sdk+" "+" ".join(sorted(hashes)))
    assert len(policy)<1800
    with (dest/'_headers').open('a') as headers:
        headers.write("  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=(self)\n")
        headers.write("  Content-Security-Policy: "+policy+"\n")
        for page in ('shop-dashboard','owner','report'):
            for suffix in ('','.html'):
                headers.write('/'+page+suffix+'\n  Cache-Control: private, no-store\n')
    # A redirect, duplicate or non-canonical URL in the release sitemap is a build error.
    from xml.etree import ElementTree as ET
    urls = [node.text for node in ET.parse(dest/'sitemap.xml').findall('.//{*}loc')]
    if not urls or len(set(urls)) != len(urls) or urls != (dest/'sitemap.txt').read_text().splitlines():
        raise ValueError('Sitemap disagreement')
    with (dest/'_headers').open('a') as headers:
        for file in ('sitemap.xml','sitemap.txt','sitemap-events.xml','robots.txt'):
            headers.write('/'+file+'\n  Cache-Control: public, max-age=300, must-revalidate\n')
    with gzip.open(dest/'listings.bin') as stream:
        listings = {row['id']: row for row in json.load(stream) if row.get('reviewed')}
    for path in urls:
        relative = path.removeprefix(origin+'/')
        assert path.startswith(origin+'/') and not relative.endswith('.html')
        target = dest/(relative+'index.html' if not relative or relative.endswith('/') else relative+'.html')
        text=target.read_text()
        if re.findall(r'<link rel="canonical" href="([^"]+)"',text)!=[path] or re.search(r'<meta name="robots" content="[^"]*noindex',text,re.I):
            raise ValueError('Unindexable sitemap URL: '+path)
        if re.fullmatch(r'places/[0-9]+', relative):
            text = enhance(text, int(target.stem))
            text = place_data(text, listings[int(target.stem)], path)
            title = re.search(r'<h1>(.*?)</h1>',text)[1]
            from html import unescape
            crumbs = {'@context':'https://schema.org','@type':'BreadcrumbList','itemListElement':[
                {'@type':'ListItem','position':1,'name':'中津暮らしナビ','item':origin+'/'},
                {'@type':'ListItem','position':2,'name':'お店・施設一覧','item':origin+'/places/'},
                {'@type':'ListItem','position':3,'name':unescape(title),'item':path}]}
            block=json.dumps(crumbs,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
            target.write_text(text.replace('</head>','<script type="application/ld+json">'+block+'</script></head>',1))


    from instagram_feed import generate
    generate(dest,origin)
    with (dest/"_headers").open("a") as headers:
        headers.write("/data/*\n  Cache-Control: no-cache, must-revalidate\n  X-Robots-Tag: noindex\n")

if __name__=='__main__':
    project=os.environ.get('CF_PAGES_PROJECT','nakatsu-navi')
    if not re.fullmatch('[a-z0-9-]+',project):
        raise ValueError('Invalid project')
    render(Path('dist'),'https://'+project+'.pages.dev',os.environ.get('CF_PAGES_BRANCH')!='main')
