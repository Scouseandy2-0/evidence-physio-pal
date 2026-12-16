"""Self-contained fictional visual session. Standard library only; no installs or hosted access."""
import argparse,contextlib,datetime,hashlib,importlib.util,ipaddress,json,os,platform,signal,stat,subprocess,sys,tempfile,threading,urllib.request,urllib.error,zipfile
from pathlib import Path,PurePosixPath
PIN='1bc35da7d694cc37af3eebd7a92902c02806d7402ac6b87f3a3d6fda0daa24a6'
SOURCE='b7148d4cb473f7ad76b00e28abb0f9a92da9ebbc'
MODES={'n':'normal','e':'empty','r':'rejected'}
def digest(data):return hashlib.sha256(data).hexdigest()
def safe_file(root,name):
    p=PurePosixPath(name)
    if not name or p.is_absolute()or '..'in p.parts or '\\'in name or str(p)!=name:raise ValueError('Invalid packaged path')
    target=root/p
    if any(x.is_symlink()for x in [target,*target.parents] if x!=root.parent and root in [x,*x.parents]):raise ValueError('Packaged symlink refused')
    return target

def verify_kit(root):
    root=Path(root).resolve();m=json.loads((root/'package-manifest.json').read_text())
    if m.get('releaseSHA256')!=PIN or m.get('applicationSource')!=SOURCE:raise ValueError('Wrong release identity')
    if len(m.get('pairFiles',{}))!=221:raise ValueError('Wrong package inventory')
    for name,spec in m['files'].items():
        p=safe_file(root,name)
        if not p.is_file()or p.stat().st_size!=spec['bytes']or digest(p.read_bytes())!=spec['sha256']:raise ValueError('Package integrity failed: '+name)
    return m

def load_fixture(root):
    spec=importlib.util.spec_from_file_location('psk_verified_fixture',root/'runtime/fixture_server.py')
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    return module

def extract_pair(root,manifest,out):
    out=Path(out)
    if out.exists():raise ValueError('Recovery output must be new')
    with zipfile.ZipFile(root/'candidate-pair.zip')as z:
        infos=z.infolist();names=[i.filename for i in infos]
        if len(names)!=221 or len(set(names))!=221 or set(names)!=set(manifest['pairFiles']):raise ValueError('Capsule inventory mismatch')
        for info in infos:
            safe_file(out,info.filename);spec=manifest['pairFiles'][info.filename]
            if stat.S_IFMT(info.external_attr>>16)==stat.S_IFLNK or info.file_size!=spec['bytes']:raise ValueError('Invalid capsule member')
        # Validate all archive bytes before creating output.
        content={i.filename:z.read(i)for i in infos}
        if any(digest(data)!=manifest['pairFiles'][name]['sha256']for name,data in content.items()):raise ValueError('Capsule member changed')
        out.mkdir(mode=0o700)
        for name,data in content.items():
            p=out/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    return out

def open_default(url):
    if sys.platform!='darwin':raise OSError('Automatic default-browser opening requires actual macOS')
    from urllib.parse import urlsplit
    parsed=urlsplit(url)
    if parsed.scheme!='http' or parsed.username or parsed.password or parsed.query or parsed.path!='/' or parsed.fragment!='home' or not parsed.port:raise ValueError('Only the exact local fixture URL may be opened')
    if parsed.hostname!='127.0.0.1':private_ip(parsed.hostname)
    result=subprocess.run(['/usr/bin/open',url],capture_output=True,timeout=15)
    if result.returncode:raise OSError('macOS did not accept the browser-open request')
    return 'requested; rendered outcome unverified'

def private_ip(value):
    ip=ipaddress.ip_address(value)
    if ip.version!=4 or not any(ip in ipaddress.ip_network(n)for n in ['10.0.0.0/8','172.16.0.0/12','192.168.0.0/16']):raise ValueError('An explicit private IPv4 address is required')
    return str(ip)

def mac_address():
    if sys.platform!='darwin':return ''
    for interface in ['en0','en1']:
        try:
            r=subprocess.run(['/usr/sbin/ipconfig','getifaddr',interface],capture_output=True,text=True,timeout=3)
            if r.returncode==0:return private_ip(r.stdout.strip())
        except (ValueError,OSError,subprocess.TimeoutExpired):pass
    return ''

def choose_iphone(ask=input):
    print('iPhone mode exposes ONLY this fictional fixture to one allowed iPhone on trusted private Wi-Fi. No firewall/router changes.')
    if ask('Type YES to approve this session only, or Return to stay Mac-only: ').strip()!='YES':return '127.0.0.1',None
    suggested=mac_address();mac=ask('Mac private IPv4'+(' ['+suggested+']'if suggested else'')+': ').strip()or suggested
    phone=ask('iPhone private IPv4 (Settings > Wi-Fi > network details): ').strip()
    return private_ip(mac),private_ip(phone)

def request(url,path,method='GET',data=None):
    req=urllib.request.Request(url+path,data=None if data is None else json.dumps(data).encode(),method=method,headers={'Origin':url})
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req,timeout=5)as response:return response.status,response.read()
    except urllib.error.HTTPError as response:
        try:return response.code,response.read()
        finally:response.close()

def automatic_checks(server,mode):
    url='http://'+server.expected_host;checks=[]
    for name in ['index.html','app.js','workspace-capacity.js']:
        status,body=request(url,'/'+name)
        if status!=200 or body!=(server.pair/'candidate-assets'/name).read_bytes():raise ValueError('Asset self-check failed')
        checks.append('exact asset '+name)
    status,raw=request(url,'/api/account');account=json.loads(raw)
    if status!=200 or account.get('account',{}).get('id')!='qa-render':raise ValueError('Fictional identity self-check failed')
    checks.append('fictional fixture identity')
    status,raw=request(url,'/api/workspace');state=json.loads(raw)
    if status!=200 or (mode=='empty'and any(state['workspace'].values())):raise ValueError('Fixture state self-check failed')
    checks.append('selected fixture state')
    status,raw=request(url,'/api/workspace','PUT',{'accountId':'qa-render','revision':state['revision'],'workspace':state['workspace']})
    if mode=='rejected':
        if status!=413 or json.loads(raw).get('code')!='WORKSPACE_CAPACITY':raise ValueError('Rejected-save self-check failed')
    elif status!=200:raise ValueError('Memory save self-check failed')
    checks.append('selected write behaviour')
    status,_=request(url,'/api/billing/checkout','POST',{})
    if status!=503:raise ValueError('Disabled billing self-check failed')
    checks.append('no billing route')
    return checks

class Session:
    def __init__(self,root,fixture_module,pair,mode,bind='127.0.0.1',client=None,opener=open_default):
        if mode not in MODES.values():raise ValueError('Unknown mode')
        fixture_module.bind_policy(bind,client)
        self.folder=Path(tempfile.mkdtemp(prefix='visual-',dir=root/'Sessions'));os.chmod(self.folder,0o700)
        self.summary={'releaseSHA256':PIN,'applicationSource':SOURCE,'python':platform.python_version(),'system':platform.system(),'architecture':platform.machine(),'mode':mode,'privateLAN':bind!='127.0.0.1','startedUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'packageIntegrity':'verified','browserOpen':'not requested','renderedAcceptance':'NOT RUN','nativeAcceptance':'NOT RUN','automaticHTTPChecks':[],'shutdownComplete':False}
        (self.folder/'OBSERVATIONS.md').write_bytes((root/'CHECKLIST.md').read_bytes())
        self.server=None;self.thread=None
        try:
            self.server=fixture_module.FixtureServer(pair,json.loads((root/'runtime/fixture.json').read_text()),bind=bind,client=client,reject=mode=='rejected',empty=mode=='empty')
            self.thread=threading.Thread(target=self.server.serve_forever,daemon=True);self.thread.start()
            self.summary['automaticHTTPChecks']=automatic_checks(self.server,mode);self.write()
            self.url='http://'+self.server.expected_host+'/#home'
            if opener is not None:
                try:self.summary['browserOpen']=opener(self.url)
                except (OSError,subprocess.TimeoutExpired):self.summary['browserOpen']='request failed; open printed local URL manually'
            self.write()
        except BaseException:
            self.summary['startup']='failed; no request bodies or exception details collected';self.close();raise
    def write(self):
        p=self.folder/'diagnostics.json';temp=p.with_suffix('.tmp');temp.write_text(json.dumps(self.summary,indent=2)+'\n');temp.replace(p)
    def close(self):
        if self.server:
            if self.thread and self.thread.is_alive():self.server.shutdown();self.thread.join(timeout=5)
            self.server.server_close();self.server=None
        self.summary['shutdownComplete']=True;self.write()

def run(root,verify_only=False,mode='normal',ask=input):
    root=Path(root).resolve();manifest=verify_kit(root);module=load_fixture(root)
    sessions=root/'Sessions'
    if sessions.is_symlink() or (sessions.exists() and not sessions.is_dir()):raise ValueError('Sessions must be an ordinary package-local directory')
    sessions.mkdir(mode=0o700,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='psk-visual-')as temporary:
        pair=extract_pair(root,manifest,Path(temporary)/'pair');module.verify_pair(pair)
        bind,client='127.0.0.1',None;session=None
        try:
            while True:
                session=Session(root,module,pair,mode,bind,client,opener=None if verify_only else open_default)
                print('FICTIONAL '+mode.upper()+' fixture. '+session.url,flush=True)
                print('Checks: '+str(len(session.summary['automaticHTTPChecks']))+' local HTTP checks; no rendered/native pass. Evidence: '+str(session.folder),flush=True)
                if verify_only:return session.folder
                print('Browser open requested where supported. Export useful fictional work before changing mode or stopping.')
                while True:
                    choice=ask('[N] Normal  [E] Empty  [R] Rejected writes  [I] iPhone mode  [Q/Return] Stop: ').strip().lower()
                    if choice in ['','q']:return session.folder
                    if choice not in [*MODES,'i']:print('Choose N, E, R, I or Q.');continue
                    if ask('Restart resets this fictional session. Export first. Restart? [y/N]: ').strip().lower()!='y':continue
                    if choice=='i':
                        bind,client=choose_iphone(ask)
                    else:mode=MODES[choice]
                    break
                session.close();session=None
        finally:
            if session:session.close()

def install_stop_handlers():
    def stop(*_):raise KeyboardInterrupt()
    for name in ['SIGTERM','SIGHUP']:
        if hasattr(signal,name):signal.signal(getattr(signal,name),stop)

def main():
    p=argparse.ArgumentParser();p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--verify-only',action='store_true');p.add_argument('--mode',choices=list(MODES.values()),default='normal');a=p.parse_args()
    if sys.version_info<(3,9):raise SystemExit('Existing Python3.9+ required; nothing installed')
    if sys.platform!='darwin'and not a.verify_only:raise SystemExit('Interactive launcher requires macOS; Linux --verify-only is HTTP verification, not Mac acceptance')
    install_stop_handlers()
    try:run(a.root,a.verify_only,a.mode)
    except (KeyboardInterrupt,EOFError):print('Stopped; local server closed. Observations preserved.')
    except (ValueError,OSError,zipfile.BadZipFile):raise SystemExit('Stopped safely: integrity, runtime or network check failed. No installation or system change attempted.')
if __name__=='__main__':main()
