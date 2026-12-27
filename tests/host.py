"""Build both modes without connecting to Cloudflare or modifying the checkout."""
from pathlib import Path
import subprocess,sys,tempfile,re,json
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as temp:
    for release in (False,True):
        out=Path(temp)/('release' if release else 'preview')
        origin='https://example.org'
        subprocess.run([sys.executable,str(root/'build_host.py'),str(out)]+(['--origin',origin] if release else []),check=True)
        public=out/'public'
        assert ('noindex' in (public/'_headers').read_text()) != release
        assert json.loads((out/'wrangler.json').read_text())['assets']['html_handling']=='none'
        for path in ['analytics.js','supabase-auth.js','sitemap.txt','index.html','places/22.html']:
            assert (('kaito2343-1.github.io/nakatsu-kurashi-navi/' in (public/path).read_text() or 'https://kaito2343-1.github.io"' in (public/path).read_text()) != release),path
        for path in ['service-worker.js','app-shell.js']:
            assets=re.findall(r'"([a-zA-Z0-9_./-]+\.(?:html|bin|js|css|webp|png|webmanifest))(?:\?v=\d+)?"',(public/path).read_text())
            assert assets
            for name in assets:
                assert (public/name).is_file(),name
        assert not any(p.suffix in {'.sql','.zip','.py'} for p in public.rglob('*'))
        print('Preview' if not release else 'Release','asset checks OK')
