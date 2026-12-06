#!/usr/bin/env python3
"""Local-only static viewer; no file listing or tracking."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
PUBLIC = {
    'index.html','edge-trial.json.gz','studio.css','studio.js','teaching-notes.js','ASSET-NOTICES.md',
    'shoulder-review.json.gz','native-context.json.gz','native-context-receipt.json',
    'lighter-bone.json.gz','lighter-bone-receipt.json','v4-surfaces.json.gz','v4-surfaces-receipt.json',
    'vendor/three.module.js','vendor/three.core.js','vendor/OrbitControls.js'
}

class LocalHandler(SimpleHTTPRequestHandler):
    def allowed(self):
        url = urlsplit(self.path)
        expected = f'127.0.0.1:{self.server.server_port}'
        if self.headers.get('Host') != expected or url.scheme or url.netloc:
            self.send_error(400); return False
        name = unquote(url.path).lstrip('/') or 'index.html'
        if name not in PUBLIC or (ROOT/name).resolve() != ROOT/name:
            self.send_error(404); return False
        self.path = '/'+name
        return True
    def do_GET(self):
        if self.allowed(): super().do_GET()
    def do_HEAD(self):
        if self.allowed(): super().do_HEAD()
    def log_message(self, fmt, *args): pass
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        super().end_headers()
    def list_directory(self,path):
        self.send_error(404); return None

if not all((ROOT/p).is_file() for p in PUBLIC):
    sys.exit('The V6 kit is incomplete. Unzip the full folder before launching.')
with ThreadingHTTPServer(('127.0.0.1',0),partial(LocalHandler,directory=str(ROOT))) as server:
    url=f'http://127.0.0.1:{server.server_port}/'
    print(f'PhysioSidekick V6, local review only: {url}\nKeep Terminal open. Press Control+C to stop.',flush=True)
    if sys.platform=='darwin' and '--no-open' not in sys.argv:
        subprocess.Popen(['/usr/bin/open',url])
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nLocal viewer stopped.')
