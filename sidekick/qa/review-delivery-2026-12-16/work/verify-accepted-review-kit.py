"""Changed-delivery verification; no browser, socket, provider or credentials."""
import hashlib, importlib.util, json, re, tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
KIT=ROOT/'outputs/PhysioSidekick-R6-Accepted-Build-Visual-Review-2026-12-16'
PAIR=ROOT/'work/PhysioSidekick-Corrected-Private-QA-Release/corrected-pair'
def load(name,path):
    s=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
v=load('accepted_visual',KIT/'runtime/mac_visual.py')
f=load('accepted_fixture',KIT/'runtime/fixture_server.py')
results=[]
manifest=v.verify_kit(KIT)
with tempfile.TemporaryDirectory(prefix='r6-review-delta-') as temporary:
    out=Path(temporary)/'pair';v.extract_pair(KIT,manifest,out);f.verify_pair(out)
    assert all((out/p).read_bytes()==(PAIR/p).read_bytes() for p in manifest['pairFiles'])
    results.append({'case':'all_221_accepted_sealed_bytes_and_both_existing_verifiers','pass':True})
    (out/'candidate-assets/app.js').write_bytes((out/'candidate-assets/app.js').read_bytes()+b'\n')
    try:f.verify_pair(out)
    except ValueError:pass
    else:raise AssertionError('Changed application bytes accepted')
    results.append({'case':'modified_current_candidate_refused','pass':True})
    (out/'release.json').write_text('{}')
    try:f.verify_pair(out)
    except ValueError:pass
    else:raise AssertionError('Wrong release accepted')
    results.append({'case':'wrong_or_old_release_refused','pass':True})
raw=(KIT/'package-manifest.json').read_bytes()
assert hashlib.sha256(raw).hexdigest() in (KIT/'Start-PhysioSidekick.command').read_text()
assert manifest['releaseSHA256']==v.PIN==f.PIN
for n in ['app.js','index.html','plans.js','styles.css']:
    assert manifest['pairFiles']['candidate-assets/'+n]['sha256']==hashlib.sha256((PAIR/'candidate-assets'/n).read_bytes()).hexdigest()
results.append({'case':'launcher_manifest_and_four_changed_overlays_bound_to_accepted_source','pass':True})
receipt={'kind':'accepted-build-review-delivery-delta/v1','pass':True,'cases':results,'completedBaselineTestsRerun':False,'hostedCalls':0,'browserOpened':False,'renderedCases':0,'nativeAcceptance':'NOT RUN','applicationChanged':False}
print(json.dumps(receipt,indent=2))
