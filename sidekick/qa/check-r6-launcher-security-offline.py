"""Focused launch-boundary checks; fictional inputs, no Wrangler or network calls."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

app = Path(__file__).resolve().parents[1]
launcher = app / 'scripts/r6-owner-product-readonly.sh'
wrapper = app / 'scripts/r6-cloudflare-readonly-preflight.mjs'
checks = []
failures = []
with tempfile.TemporaryDirectory(prefix='psk-launcher-fixtures-') as directory:
    root = Path(directory)
    marker = root / 'node-called'
    canary = root / 'injection-executed'
    stub = root / 'existing-node'
    stub.write_text('#!' + sys.executable + '\nimport os,pathlib,sys\n'
                    + f'p=pathlib.Path({str(marker)!r})\n'
                    + 'p.write_text("\\n".join(sorted(os.environ)))\nsys.exit(1)\n')
    stub.chmod(0o700)
    tested = root / launcher.name
    # Only replace the fixed Mac Node location in this Linux offline fixture.
    tested.write_text(launcher.read_text().replace('/opt/homebrew/bin/node', str(stub)))
    (root / wrapper.name).write_bytes(wrapper.read_bytes())
    evil = root / 'startup.sh'
    evil.write_text(f'printf executed > "{canary}"\n')
    preload = root / 'preload.cjs'
    preload.write_text(f'require("node:fs").writeFileSync({json.dumps(str(canary))},"executed")')
    env = {'HOME': str(root), 'PATH': '/usr/bin:/bin', 'TMPDIR': str(root)}

    def run(name, additions=None, args=None, privileged=True, expect_node=False):
        for p in (marker, canary):
            p.unlink(missing_ok=True)
        command = ['/bin/bash', '--noprofile', '--norc'] + (['-p'] if privileged else [])
        command += [str(tested)] + (args if args is not None else ['--approved-read-only'])
        result = subprocess.run(command, env=dict(env, **(additions or {})), input=b'',
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=5)
        passed = (result.returncode != 0 and marker.exists() == expect_node
                  and not canary.exists() and b'hidden' not in result.stderr
                  and b'PRIVATE_SENTINEL' not in result.stdout + result.stderr
                  and b'Existing approved' not in result.stdout + result.stderr)
        (checks if passed else failures).append(name)

    run('clean context reaches only inert pin verifier', expect_node=True)
    assert set(marker.read_text().splitlines()) <= {'HOME', 'PATH', 'TMPDIR', 'LANG', 'LC_CTYPE', '_'}
    for key, value in {
        'NODE_OPTIONS': '--require=' + str(preload), 'NODE_PATH': str(root),
        'NODE_DEBUG': 'http', 'NODE_COMPILE_CACHE': str(root),
        'NODE_TLS_REJECT_UNAUTHORIZED': '0', 'NODE_EXTRA_CA_CERTS': str(evil),
        'BASH_ENV': str(evil), 'ENV': str(evil),
        'CLOUDFLARE_API_TOKEN': 'PRIVATE_SENTINEL', 'CF_API_TOKEN': 'PRIVATE_SENTINEL',
        'CLOUDFLARE_API_KEY': 'PRIVATE_SENTINEL', 'CLOUDFLARE_EMAIL': 'PRIVATE_SENTINEL',
        'CLOUDFLARE_ACCOUNT_ID': 'PRIVATE_SENTINEL', 'CLOUDFLARE_AUTH_PROFILE': 'PRIVATE_SENTINEL',
        'CLOUDFLARE_API_BASE_URL': 'PRIVATE_SENTINEL', 'WRANGLER_TOKEN_URL': 'PRIVATE_SENTINEL',
        'WRANGLER_LOG_SANITIZE': 'false', 'SSL_CERT_FILE': str(evil),
        'SSL_CERT_DIR': str(root), 'OPENSSL_CONF': str(evil), 'OPENSSL_MODULES': str(root),
        'DYLD_INSERT_LIBRARIES': 'PRIVATE_SENTINEL', 'LD_LIBRARY_PATH': str(root),
        'PERL5OPT': 'PRIVATE_SENTINEL', 'PSK_R6_WORKER_READ_TOKEN': 'PRIVATE_SENTINEL',
    }.items():
        run('reject before runtime/prompt: ' + key, {key: value})
    run('ordinary Bash refused', privileged=False)
    run('missing execution approval refused', args=[])
    run('unexpected argument refused', args=['--approved-read-only', '--other'])
    fake_path = root / 'fake-path'
    fake_path.mkdir()
    for name in ('node', 'shasum', 'dirname'):
        f = fake_path / name
        f.write_text(f'#!/bin/sh\nprintf executed > "{canary}"\n')
        f.chmod(0o700)
    run('PATH commands ignored', {'PATH': str(fake_path)}, expect_node=True)
    run('imported shell function ignored', {'BASH_FUNC_node%%': f'() {{ printf executed > "{canary}"; }}'}, expect_node=True)
    run('startup shell options ignored', {'SHELLOPTS': 'xtrace:verbose', 'BASHOPTS': 'extdebug'}, expect_node=True)
    # Wrapper/hash changes stop before any Node runtime or credential prompt.
    (root / wrapper.name).write_text('fictional tampered wrapper\n')
    run('wrapper hash mismatch stops before Node')


    invocation = (app / 'scripts/r6-owner-approved-invocation.txt').read_text()
    assert hashlib.sha256(launcher.read_bytes()).hexdigest() in invocation
    target = root / 'outer-target.sh'
    target.write_text(f'printf executed > "{canary}"\n')
    invocation = invocation.replace('"$HOME/Downloads/PhysioSidekick-R6-JSON-Output-Correction/Owner/r6-owner-product-readonly.sh"', json.dumps(str(target)))
    for name, additions in [('outer hash mismatch rejects altered launcher', {}),
                            ('outer privileged startup ignores and rejects BASH_ENV', {'BASH_ENV': str(evil)})]:
        canary.unlink(missing_ok=True)
        result = subprocess.run(['/bin/bash', '--noprofile', '--norc', '-p', '-c', invocation],
                                env=dict(env, **additions), input=b'', stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, timeout=5)
        passed = result.returncode != 0 and not canary.exists() and b'Existing approved' not in result.stdout + result.stderr
        (checks if passed else failures).append(name)

report = {'date': '2026-12-13', 'scope': 'Launcher bootstrap only', 'passed': len(checks),
          'failed': len(failures), 'skipped': 0, 'checks': checks, 'failures': failures,
          'sourceLauncherSHA256': hashlib.sha256(launcher.read_bytes()).hexdigest(),
          'sourceWrapperSHA256': hashlib.sha256(wrapper.read_bytes()).hexdigest(),
          'macNodePathOnlySubstitutedInLinuxFixture': True,
          'realWranglerInvoked': False, 'cloudflareRequests': 0,
          'actualMacNativeExecution': False, 'applicationRegressionRerun': False}
Path(sys.argv[1]).write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps({k: v for k, v in report.items() if k not in ('checks',)}))
if failures:
    sys.exit(1)
