"""Create a V7 local review folder from the full extracted V6 folder."""
from pathlib import Path
import json
import hashlib
import shutil
import sys

source, assets, out = map(Path,sys.argv[1:])
assert (source/'Launch-Shoulder-V6.command').is_file() and not out.exists()
root=Path(__file__).resolve().parent
shutil.copytree(source,out)
for p in ['source-review.html','source-review.js']:
    shutil.copy2(root/p,out/p)
for p in ['native-cuff.json.gz','native-receipt.json','V7-REVIEW.md']:
    shutil.copy2(assets/p,out/p)
data=(out/'native-cuff.json.gz').read_bytes()
expected=json.loads((root/'native-receipt.json').read_text())['browserAssetSha256']
if hashlib.sha256(data).hexdigest()!=expected:
    raise ValueError('Native asset hash differs from V7 receipt')
def edit(file,a,b):
    p=out/file; s=p.read_text()
    if s.count(a)!=1: raise ValueError('V6 template did not match '+file+': '+a)
    p.write_text(s.replace(a,b))
edit('source-review.js','__NATIVE_HASH__',expected)
edit('source-review.js','__GAP_WITNESSES__',json.dumps(json.loads((root/'gap-witness.json').read_text()),separators=(',',':')))
(out/'Launch-Shoulder-V6.command').rename(out/'Launch-Shoulder-V7.command')
edit('index.html','revision 6','revision 7')
edit('index.html','REVISION 06','REVISION 07')
edit('index.html',' <div class="loading">',' <p><a href="./source-review.html">Open the native axial, sagittal and coronal review</a></p>\n <div class="loading">')
edit('index.html','      <label class="check"><input type="checkbox" id="dark-view"> Dark scene</label>',
     '      <label class="check"><input type="checkbox" id="dark-view"> Dark scene</label>\n'
     '      <label class="check"><input type="checkbox" id="soft-light"> Low-glare diagnostic lighting (both panes)</label>\n'
     '      <label class="check"><input type="checkbox" id="balanced-normals"> Angle-balanced cuff normals (original view only)</label>')
edit('launch-local.py',"'index.html','edge-trial.json.gz'","'index.html','source-review.html','source-review.js','native-cuff.json.gz','edge-trial.json.gz'")
edit('launch-local.py','V6 kit','V7 kit');edit('launch-local.py','PhysioSidekick V6,','PhysioSidekick V7,')
edit('studio.js',"const render=()=>{","let diagnosticLights=[];\nconst render=()=>{")
p=out/'studio.js'
p.write_text((root/'balanced-normals.js').read_text()+'\n'+p.read_text())
edit('studio.js'," if(!renderer||sceneLost)return;", " if(!renderer||sceneLost)return;\n updateDiagnosticNormals();")
edit('studio.js'," scene.add(...lights);"," diagnosticLights=lights.map(light=>[light,light.intensity]);\n scene.add(...lights);")
needle="$('dark-view').onchange=()=>$('scene').classList.toggle('dark',$('dark-view').checked);"
edit('studio.js',needle,needle+"""
$('balanced-normals').onchange=render;
$('soft-light').onchange=()=>{
 const soft=$('soft-light').checked;
 for(const [i,[light,unchanged]] of diagnosticLights.entries())
  light.intensity=soft?(i===0?1.8:unchanged*.65):unchanged;
 render();
};""")
edit('studio.js'," $('dark-view').onchange();setHover(null);"," $('dark-view').onchange();$('balanced-normals').checked=false;$('soft-light').checked=false;$('soft-light').onchange();setHover(null);")
edit('studio.js',"function showTrial(enabled){","function showTrial(enabled){\n restoreDiagnosticNormals(true);")
edit('START-HERE.txt','SHOULDER WORKSTATION V6','SHOULDER WORKSTATION V7')
p=out/'START-HERE.txt'
p.write_text(p.read_text().replace('Launch-Shoulder-V6.command','Launch-Shoulder-V7.command').replace('Study-v6/','Study-v7/')+
             '\nV7: Open the native axial, sagittal and coronal review from the home screen.\n'
             'V6 geometry comparisons remain unchanged. The new optional low-glare lighting\n'
             'applies to both panes. Optional balanced normals work in the original view only.\n')
with (out/'ASSET-NOTICES.md').open('a') as f:
    f.write('\nV7 adds a lossless selected crop of two native Alvar label arrays, and display-only\n'
            'six-neighbour classifications and crosshairs. Alvar-derived source payload is\n'
            'CC BY-SA 4.0 with the same credits above. No benchmark replacement mesh is bundled.\n')
print(out)
