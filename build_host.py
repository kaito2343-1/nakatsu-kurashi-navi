"""Build a clean Cloudflare Workers Static Assets directory. Never deploy or change DNS.

  python build_host.py /tmp/nakatsu-preview
  python build_host.py /tmp/nakatsu-release --origin https://example.org

Output must be new and outside the checkout. Preview retains current canonical
URLs, disables GA by origin and requests no indexing. Before switching domains,
configure Supabase redirects, verify Search Console/GA, test the new origin,
and plan a transition for device-local favorites and installed PWAs.
"""
from pathlib import Path
from xml.etree import ElementTree
import argparse,json,re,subprocess

root=Path(__file__).resolve().parent
old='https://kaito2343-1.github.io/nakatsu-kurashi-navi/'

def build(out,origin=None):
    out=out.resolve()
    if out==root or root in out.parents or out.exists():
        raise ValueError('Use a new output directory outside the checkout')
    if origin and not re.fullmatch(r'https://(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}',origin):
        raise ValueError('Use an HTTPS origin without a path')
    paths=subprocess.check_output(['git','ls-files','-z'],cwd=root).decode().strip('\0').split('\0')
    files={}
    for name in paths:
        p=root/name
        if p.is_symlink() or not p.is_file(): continue
        if '/' in name and not name.startswith(('places/','photos/','icons/','vendor/leaflet/')): continue
        if name.startswith(('nakatsu-kurashi-navi-ui-','google0')): continue
        if p.suffix not in {'.css','.js','.html','.png','.webp','.webmanifest'} and name not in {
            'listings.bin','catalog-names.json','city-news.json','sitemap.xml','sitemap.txt','vendor/leaflet/LICENSE'}: continue
        data=p.read_bytes()
        if origin and (p.suffix=='.html' or name in {'sitemap.xml','sitemap.txt','supabase-auth.js'}):
            data=data.replace(old.encode(),(origin+'/').encode())
        if origin and name=='analytics.js':
            data=data.replace(b'"/nakatsu-kurashi-navi/"',b'"/"').replace(b'"https://kaito2343-1.github.io"',json.dumps(origin).encode())
        files[name]=data
    base=origin+'/' if origin else old
    urls=[n.text for n in ElementTree.fromstring(files['sitemap.xml']).findall('.//{*}loc')]
    assert urls==files['sitemap.txt'].decode().splitlines()
    for url in urls:
        assert url.startswith(base),url
        name=url[len(base):]
        assert (name+'index.html' if not name or name.endswith('/') else name) in files,url
    # Keep existing .html links, service worker keys and analytics routes intact.
    files['_redirects']=b'/ /index.html 200\n/places /places/ 301\n/places/ /places/index.html 200\n'
    files['_headers']=b'/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n'
    if not origin:files['_headers']+=b'  X-Robots-Tag: noindex, nofollow\n'
    assert len(files)<=20000 and max(map(len,files.values()))<=25*1024*1024
    for name,data in files.items():
        dest=out/'public'/name
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_bytes(data)
    config=dict(name='nakatsu-kurashi-navi'+('' if origin else '-preview'),compatibility_date='2025-12-01',
                assets=dict(directory='./public',html_handling='none'))
    (out/'wrangler.json').write_text(json.dumps(config,indent=2)+'\n')
    print(len(files),'files,',len(urls),'sitemap entries,',sum(map(len,files.values())),'bytes')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    parser.add_argument('--origin')
    args=parser.parse_args()
    build(args.output,args.origin)
