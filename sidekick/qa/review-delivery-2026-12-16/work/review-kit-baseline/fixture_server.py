"""Exact-candidate UI fixture server. Mock API, memory-only fictional data. No hosted/auth acceptance."""
import argparse,copy,hashlib,ipaddress,json,mimetypes,re,threading
from datetime import datetime,timezone
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from urllib.parse import urlsplit
PIN='1bc35da7d694cc37af3eebd7a92902c02806d7402ac6b87f3a3d6fda0daa24a6'
PRIVATE=[ipaddress.ip_network(n)for n in ['10.0.0.0/8','172.16.0.0/12','192.168.0.0/16']]
def bind_policy(bind,client=None):
 address=ipaddress.ip_address(bind)
 if str(address)=='127.0.0.1':
  if client:raise ValueError('Client allowlist is only for explicit private LAN mode')
  return {'127.0.0.1'}
 if not isinstance(address,ipaddress.IPv4Address)or not any(address in n for n in PRIVATE)or not client:raise ValueError('Use loopback, or explicit RFC1918 Mac address and iPhone client address; no public/wildcard bind')
 phone=ipaddress.ip_address(client)
 if not isinstance(phone,ipaddress.IPv4Address)or not any(phone in n for n in PRIVATE):raise ValueError('iPhone client must be an explicit RFC1918 address')
 return {str(address),str(phone)}
def verify_pair(folder):
 folder=Path(folder).resolve();release=(folder/'release.json').read_bytes()
 if hashlib.sha256(release).hexdigest()!=PIN:raise ValueError('Wrong candidate package')
 r=json.loads(release);manifest=json.loads((folder/'manifest-plan.json').read_text())['requestBody']
 if hashlib.sha256(json.dumps(manifest,separators=(',',':')).encode()).hexdigest()!=r['manifestSHA256']:raise ValueError('Changed backing manifest')
 files={'release.json','manifest-plan.json'}
 def check(path,spec):
  file=folder/path
  if file.is_symlink()or not file.is_file():raise ValueError('Symlink/missing asset')
  b=file.read_bytes()
  if len(b)!=spec['bytes']or hashlib.sha256(b).hexdigest()!=spec['sha256']:raise ValueError('Changed package file '+path)
  files.add(path)
 for path,spec in r['backing'].items():
  if not re.fullmatch(r'/[A-Za-z0-9_.-]+',path):raise ValueError('Unexpected asset path')
  check('full-assets'+path,spec)
 for role in ['candidate','rollback']:
  for name,spec in r['variants'][role]['modules'].items():check(role+'/'+name,spec)
  for path,spec in {**r['backing'],**r['variants'][role]['overlays']}.items():check(role+'-assets'+path,spec)
 actual={p.relative_to(folder).as_posix()for p in folder.rglob('*')if p.is_file()}
 if len(files)!=221 or actual!=files or any(p.is_symlink()for p in folder.rglob('*')):raise ValueError('Exact221-file package required')
 return folder,r
class FixtureServer(ThreadingHTTPServer):
 daemon_threads=True
 def __init__(self,pair,fixture,bind='127.0.0.1',port=0,client=None,reject=False,empty=False):
  self.allowed=bind_policy(bind,client);self.pair,self.release=verify_pair(pair);self.fixture=copy.deepcopy(fixture);self.workspace={k:[]for k in fixture['workspace']}if empty else copy.deepcopy(fixture['workspace']);self.revision=1;self.reject=reject;self.lock=threading.Lock();super().__init__((bind,port),FixtureHandler);self.expected_host=bind+':'+str(self.server_port)
class FixtureHandler(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def reply(self,status,body=b'',kind='application/json'):
  if isinstance(body,dict):body=json.dumps(body,ensure_ascii=False).encode()
  self.send_response(status);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.send_header('X-Robots-Tag','noindex, nofollow');self.send_header('Content-Security-Policy',"default-src 'self'; connect-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'");self.send_header('X-PhysioSidekick-Fixture','fictional-memory-only');self.end_headers()
  if self.command!='HEAD':self.wfile.write(body)
 def allowed(self):
  if self.client_address[0]not in self.server.allowed or self.headers.get('Host')!=self.server.expected_host:return False
  origin=self.headers.get('Origin');return origin in [None,'http://'+self.server.expected_host]and self.headers.get('Sec-Fetch-Site')not in ['cross-site']
 def do_GET(self):
  if not self.allowed():self.reply(403,{'error':'Local fixture boundary'});return
  u=urlsplit(self.path);path=u.path
  if u.query or '%'in path or '..'in path:self.reply(404,{});return
  if path=='/api/account':self.reply(200,{'mode':'single','preview':True,'account':{'id':'qa-render','email':'fictional@example.invalid'}});return
  if path=='/api/workspace':
   with self.server.lock:self.reply(200,{'account':{'id':'qa-render'},'membership':{'kind':'free'},'revision':self.server.revision,'workspace':self.server.workspace})
   return
  match=re.fullmatch(r'/api/learning/(unit|pack)/([a-z0-9-]+)',path)
  if match:
   kind,id=match.groups();items=self.server.fixture['units'if kind=='unit'else'packs'];item=next((x for x in items if x['id']==id),None)
   if id=='anatomy-evidence':self.reply(403,{'error':'Anatomy hold'});return
   if item and item['id']!=items[0]['id']:self.reply(403,{'error':'This learning draft requires the separately gated paid fixture'});return
   self.reply(200 if item else 404,{'item':item});return
  name='index.html'if path=='/'else path.removeprefix('/')
  if '.'not in name:name+='.html'
  if not re.fullmatch(r'[A-Za-z0-9_.-]+',name)or '/'+name not in {**self.server.release['backing'],**self.server.release['variants']['candidate']['overlays']}or name.endswith('.glb'):self.reply(404,{});return
  file=self.server.pair/'candidate-assets'/name;self.reply(200,file.read_bytes(),mimetypes.guess_type(name)[0]or'application/octet-stream')
 do_HEAD=do_GET
 def do_POST(self):
  if not self.allowed():self.reply(403,{});return
  if self.path=='/api/research':
   rows=[{'source':'MED','id':p['pmid'],'title':p['title'],'authorString':p.get('authors','Fictional Author'),'pubYear':p.get('year','2026'),'journalTitle':p.get('journal','Fictional journal'),'abstractText':'Fictional local software-test response. Not research evidence.'}for p in self.server.fixture['workspace']['saved']if p.get('pmid')]
   self.reply(200,{'hitCount':len(rows),'resultList':{'result':rows},'provider':'Fictional local fixture','executedQuery':'Fictional fixture only','nextCursorMark':None});return
  self.reply(503,{'error':'No real registration, email, billing or external provider in this visual fixture'})
 def do_PUT(self):
  if not self.allowed():self.reply(403,{});return
  if self.path!='/api/workspace':self.reply(404,{});return
  try:
   size=int(self.headers.get('Content-Length','0'))
   if not 0<size<=2*1024*1024:raise ValueError('Request size')
   body=json.loads(self.rfile.read(size));workspace=body['workspace']
   if not isinstance(workspace,dict)or set(workspace)!=set(self.server.workspace)or not all(isinstance(v,list)for v in workspace.values()):raise ValueError('Fictional fixture record shape')
   if self.server.reject or len(json.dumps(workspace,ensure_ascii=False,separators=(',',':')).encode())>1900000:self.reply(413,{'error':'Fictional capacity rejection. Your pending text stays in this browser.','code':'WORKSPACE_CAPACITY'});return
   with self.server.lock:
    if body.get('accountId')!='qa-render'or body.get('revision')!=self.server.revision:self.reply(409,{'error':'Fictional fixture version/account mismatch'});return
    self.server.workspace=copy.deepcopy(workspace);self.server.revision+=1;self.reply(200,{'revision':self.server.revision,'updatedAt':datetime.now(timezone.utc).isoformat()})
  except (ValueError,KeyError,json.JSONDecodeError):self.reply(400,{'error':'Invalid fictional fixture request'})
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--package',required=True);p.add_argument('--fixture',default=str(Path(__file__).resolve().parents[2]/'qa/rendered/draft-recovery-2026-12-16/fixture.json'));p.add_argument('--bind',default='127.0.0.1');p.add_argument('--allow-client');p.add_argument('--port',type=int,default=0);p.add_argument('--reject-writes',action='store_true');p.add_argument('--empty',action='store_true');args=p.parse_args()
 server=FixtureServer(args.package,json.loads(Path(args.fixture).read_text()),args.bind,args.port,args.allow_client,args.reject_writes,args.empty)
 print('FICTIONAL MEMORY-ONLY UI FIXTURE; exact candidate assets; no real accounts/saving/security/billing acceptance.',flush=True);print('Open http://'+server.expected_host+'/#home ; stop with Control-C. No browser installation or profile access.',flush=True)
 try:server.serve_forever()
 except KeyboardInterrupt:pass
 finally:server.server_close()
