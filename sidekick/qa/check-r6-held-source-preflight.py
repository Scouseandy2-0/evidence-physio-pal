import subprocess,tempfile,pathlib,json,hashlib,os,shutil,sys
repo=pathlib.Path(__file__).resolve().parents[2];script=repo/'sidekick/scripts/r6-owner-fixture-held.sh';helper=repo/'sidekick/scripts/r6-source-preflight.mjs';rel='sidekick/qa/candidates/r6-isolated-execution-graph-2026-12-13.json';graph=json.loads((repo/rel).read_text());pin=hashlib.sha256((repo/rel).read_bytes()).hexdigest();checks=[];failures=[]
def check(name,fn):
 try:fn();checks.append(name)
 except Exception as e:failures.append({'id':name,'type':type(e).__name__})
def shell(env):return subprocess.run(['/bin/bash','--noprofile','--norc','-p',str(script)],env={'PATH':'/usr/bin:/bin',**env},capture_output=True,text=True,timeout=20)
def clean():
 r=shell({});assert r.returncode==0;data=json.loads(r.stdout);assert data['credentialsRequested']==False and data['networkRequests']==0 and data['outcome'].startswith('held_')
check('Clean held launcher either verifies source or holds missing fixed Mac runtime, with no prompts',clean)
with tempfile.TemporaryDirectory() as d:
 marker=pathlib.Path(d)/'executed';startup=pathlib.Path(d)/'startup';startup.write_text('touch '+str(marker)+'\n')
 for key,value in [('NODE_OPTIONS','--require=/fictional'),('NODE_PATH','/fictional'),('BASH_ENV',str(startup)),('ENV',str(startup)),('CLOUDFLARE_API_TOKEN','fictional-secret-canary'),('CF_API_BASE_URL','https://example.invalid'),('SSL_CERT_FILE','/fictional'),('HTTP_PROXY','https://example.invalid'),('HTTPS_PROXY','https://example.invalid'),('ALL_PROXY','https://example.invalid'),('NO_PROXY','*')]:
  def run(key=key,value=value):
   r=shell({key:value});assert r.returncode!=0 and 'fictional-secret-canary' not in r.stdout+r.stderr and not marker.exists()
  check(key+' refused before runtime/credential boundary',run)
node=shutil.which('node');assert node and os.path.isabs(node)
def preflight(root,expected=pin):return subprocess.run([node,str(helper),str(root),rel,expected],env={'PATH':'/usr/bin:/bin'},capture_output=True,text=True,timeout=20)
def valid():
 r=preflight(repo);assert r.returncode==0;data=json.loads(r.stdout);assert data['staticSourceGraphVerified'] and data['privateSnapshotVerified'] and not data['credentialsRequested'] and not data['liveScopeBound']
check('Complete 27-file source/data graph and private immutable snapshot verified',valid)
def wrong():
 r=preflight(repo,'f'*64);assert r.returncode!=0 and json.loads(r.stdout)['outcome']=='hold_source_graph_invalid'
check('Wrong outer graph pin refused before source use',wrong)
with tempfile.TemporaryDirectory() as d:
 root=pathlib.Path(d)
 for name in list(graph['files'])+[rel]:
  target=root/name;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes((repo/name).read_bytes())
 target=root/'sidekick/scripts/r6-isolated-contract.mjs';original=target.read_bytes()
 def drift():
  target.write_bytes(original+b'\n// drift\n');r=preflight(root);assert r.returncode!=0 and json.loads(r.stdout)['outcome']=='hold_source_graph_invalid'
 check('Changed imported helper refused despite unchanged launcher',drift)
 target.write_bytes(original)
 def link():
  target.unlink();target.symlink_to(repo/'sidekick/scripts/r6-isolated-contract.mjs');r=preflight(root);assert r.returncode!=0 and json.loads(r.stdout)['outcome']=='hold_source_graph_invalid'
 check('Linked source refused without importing it',link)
def startup():
 r=subprocess.run(['/bin/bash','--noprofile','--norc',str(script)],env={'PATH':'/usr/bin:/bin'},capture_output=True,text=True);assert r.returncode!=0
check('Unprivileged Bash entry refused',startup)
p=pathlib.Path(sys.argv[1]);p.write_text(json.dumps({'date':'2026-12-13','passed':len(checks),'failed':len(failures),'skipped':0,'checks':checks,'failures':failures,'graphSHA256':pin,'sourceFiles':len(graph['files']),'credentialsRequested':False,'networkRequests':0,'scope':'Source/held-launcher verification only; OS and existing Node trust assumed, no live executor.'},indent=2)+'\n');print(json.dumps({'passed':len(checks),'failed':len(failures),'failures':failures}));sys.exit(bool(failures))
