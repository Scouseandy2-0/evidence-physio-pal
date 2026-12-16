"""Repackage the accepted sealed bytes for fictional local visual review only."""
import hashlib, json, re, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / 'work/review-kit-baseline'
PAIR = ROOT / 'work/PhysioSidekick-Corrected-Private-QA-Release/corrected-pair'
OUT = ROOT / 'outputs/PhysioSidekick-R6-Accepted-Build-Visual-Review-2026-12-16'
PIN = '4481b85ecd66b7bcada4ac6aca85da560839399b1dd362707e06f7a0ab16950b'
SOURCE = 'e7465128ba95e3f3fdcf90eff9323c509d7c9fbd'
OLD = '1bc35da7d694cc37af3eebd7a92902c02806d7402ac6b87f3a3d6fda0daa24a6'
sha = lambda b: hashlib.sha256(b).hexdigest()
spec = lambda b: {'bytes': len(b), 'sha256': sha(b)}

def build():
    assert sha((PAIR / 'release.json').read_bytes()) == PIN
    assert json.loads((PAIR / 'release.json').read_text())['source'] == SOURCE
    OUT.mkdir(exist_ok=False)
    (OUT / 'runtime').mkdir()
    for name in ['fixture_server.py', 'mac_visual.py']:
        data = (BASE / name).read_text().replace(OLD, PIN).replace('b7148d4cb473f7ad76b00e28abb0f9a92da9ebbc', SOURCE)
        (OUT / 'runtime' / name).write_text(data)
    (OUT / 'runtime/fixture.json').write_bytes((BASE / 'fixture.json').read_bytes())
    check = (BASE / 'CHECKLIST.md').read_text().replace('Exact application b7148d4; release1bc35da.', 'Exact application e7465128; release4481b85e. Hosted QA passed separately; this sheet records human observations only.')
    check += '\nCarry forward genuine prior observations only when their exact build and affected flow match. The older visual kit targets release1bc35da and cannot establish acceptance of these four changed overlays. Do not repeat hosted sign-in, 69/69 asset audits, Free-plan or same-D1 rollback. This fixture does not emulate the protected server-injected account script, security plane, actual provider APIs or paid content. Anatomy stays excluded.\n'
    (OUT / 'CHECKLIST.md').write_text(check)
    readme = (BASE / 'READ-ME-FIRST.txt').read_text()
    readme = readme.replace('and hosted acceptance remain separate.', 'remain separate. The accepted hosted receipt is preserved; no hosted retest is needed.')
    readme += '\nThis kit uses the unchanged accepted release4481b85e. Only the two fixture tooling pins, delivery manifest and review instructions changed. Its local APIs remain fictional. The sealed release.json is frozen with its original pre-execution flags; external accepted receipts record the later hosted pass. No app code, schema or policy changed. A technical HTTP self-check or browser-open request never marks the human checklist passed.\n'
    (OUT / 'READ-ME-FIRST.txt').write_text(readme)
    pairfiles = {p.relative_to(PAIR).as_posix(): p.read_bytes() for p in sorted(PAIR.rglob('*')) if p.is_file()}
    assert len(pairfiles) == 221
    def zip_write(z, name, data, mode=0o644):
        info = zipfile.ZipInfo(name, (2026, 12, 16, 17, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = (0o100000 | mode) << 16
        z.writestr(info, data)
    with zipfile.ZipFile(OUT / 'candidate-pair.zip', 'w') as z:
        for name, data in pairfiles.items(): zip_write(z, name, data)
    manifest = {'kind':'physiosidekick-self-contained-mac-visual/v1', 'applicationSource':SOURCE, 'rollbackSource':json.loads((PAIR/'release.json').read_text())['rollbackSource'], 'releaseSHA256':PIN, 'hostedRunId':'7ce841b3d46ae4442a2f767ff088598d', 'pairFiles':{n:spec(b) for n,b in pairfiles.items()}, 'files':{p.relative_to(OUT).as_posix():spec(p.read_bytes()) for p in sorted(OUT.rglob('*')) if p.is_file()}}
    raw = (json.dumps(manifest, indent=2) + '\n').encode()
    (OUT / 'package-manifest.json').write_bytes(raw)
    launcher = (BASE / 'Start-PhysioSidekick.command').read_text()
    old_manifest_pin = sha((BASE / 'package-manifest.json').read_bytes())
    assert old_manifest_pin in launcher
    (OUT / 'Start-PhysioSidekick.command').write_text(launcher.replace(old_manifest_pin, sha(raw)))
    (OUT / 'Start-PhysioSidekick.command').chmod(0o755)
    archive = OUT.with_suffix('.zip')
    with zipfile.ZipFile(archive, 'w') as z:
        for p in sorted(OUT.rglob('*')):
            if p.is_file(): zip_write(z, OUT.name+'/'+p.relative_to(OUT).as_posix(), p.read_bytes(), 0o755 if p.name.endswith('.command') else 0o644)
    print(json.dumps({'file':str(archive),'sha256':sha(archive.read_bytes()),'bytes':archive.stat().st_size,'applicationChanged':False,'hostedCalls':0}))

if __name__ == '__main__': build()
