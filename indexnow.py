"""Submit changed public URLs only after the corresponding Pages deploy is live."""
import os
import re
import json
import sys
import time
from pathlib import Path
from urllib.request import Request, urlopen
import subprocess

HOST = "nakatsu-navi.pages.dev"
ROOT = "https://" + HOST + "/"
# Public ownership proof as specified by the IndexNow protocol.
KEY = "2b004e87068a3c54c7f78c116e07e866"
PROOF = KEY + ".txt"
MARKER = "indexnow-release.txt"

def publish(dest, commit):
    (dest / PROOF).write_text(KEY)
    if re.fullmatch("[0-9a-f]{40}",commit):
        (dest / MARKER).write_text(commit)
    with (dest / "_headers").open("a") as out:
        for name in (MARKER,PROOF):
            out.write(f"/{name}\n  Cache-Control: no-store\n  X-Robots-Tag: noindex\n")

def pages(directory):
    result = {}
    for url in (directory / 'sitemap.txt').read_text().splitlines():
        path = url.removeprefix(ROOT)
        if not url.startswith(ROOT) or not re.fullmatch('[a-z0-9/-]*',path) or path.startswith('/'):
            raise ValueError(url)
        file = path+'index.html' if not path or path.endswith('/') else path+'.html'
        result[url] = (directory/file).read_bytes()
    return result

def changes(previous, current):
    a,b = pages(previous), pages(current)
    return sorted(u for u in a.keys() | b.keys() if a.get(u)!=b.get(u))

def live(name):
    # Avoid a cached miss from requests made before Cloudflare switched releases.
    result = subprocess.run(['curl','--silent','--show-error','--fail','--max-time','8',
        '-H','Cache-Control: no-cache',ROOT+name+'?check='+str(time.time_ns())],
        stdout=subprocess.PIPE,check=True)
    return result.stdout.strip().decode('ascii')

def notify(urls, sha):
    if not urls:
        print("No changed pages")
        return
    if not re.fullmatch('[a-f0-9]{40}',sha):
        raise ValueError("Missing release identifier")
    for attempt in range(12):
        try:
            deployed = live(MARKER)
            print("Attempt",attempt+1,"expected",sha[:9],"published",deployed[:9],flush=True)
            if deployed==sha and live(PROOF)==KEY:
                break
        except (subprocess.CalledProcessError,UnicodeError) as error:
            print("Waiting for public files:",error,flush=True)
        time.sleep(8)
    else:
        raise RuntimeError("Production release not confirmed. No submission.")
    body = json.dumps(dict(host=HOST,key=KEY,keyLocation=ROOT+PROOF,urlList=urls)).encode()
    request = Request("https://api.indexnow.org/indexnow",body,{'Content-Type':'application/json; charset=utf-8','User-Agent':'NakatsuNavi/1.0'})
    with urlopen(request,timeout=20) as response:
        print("IndexNow",response.status,"URLs",len(urls))
        if response.status not in (200,202):
            raise RuntimeError(response.status)

if __name__=="__main__":
    notify(changes(Path(sys.argv[1]),Path('dist')),os.environ['GITHUB_SHA'])
