"""Extract only the original right teres minor buffers for a local rendering test."""
from pathlib import Path
import base64
import gzip
import hashlib
import json
import shutil
import sys

base, out = map(Path,sys.argv[1:])
out.mkdir(exist_ok=True)
sample=(base/'shoulder-review.json.gz').read_bytes()
assert hashlib.sha256(sample).hexdigest()=='94eec6e982477cac69b68ae659f1a1c73e26bcd25055e4d78370900183cbaa4f'
m=next(x for x in json.loads(gzip.decompress(sample))['meshes'] if x['id']==123)
p,f=(base64.b64decode(m[k],validate=True) for k in ('position','indices'))
assert len(p)==57036*12 and len(f)==114248*12
m.update(positionSha256=hashlib.sha256(p).hexdigest(),indexSha256=hashlib.sha256(f).hexdigest())
(out/'teres-minor.json').write_text(json.dumps(m,separators=(',',':')))
for name in ('bench.html','render.mjs'):
    shutil.copy2(Path(__file__).resolve().with_name(name),out/name)
for name in ('three.module.js','three.core.js','THREE-LICENSE.txt'):
    shutil.copy2(base/'vendor'/name,out/name)
