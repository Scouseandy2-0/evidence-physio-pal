// Only trusted Node builtins before byte verification. This program never
// imports an executor or reads environment credentials, and cannot do network.
import {readFile,lstat,realpath,open,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {constants} from 'node:fs';import {createHash} from 'node:crypto';import {resolve,join,dirname} from 'node:path';import {tmpdir} from 'node:os';
const sha=x=>createHash('sha256').update(x).digest('hex');
let snapshot;
try{
 const [rootArg,graphArg,expected]=process.argv.slice(2);if(process.argv.length!==5||!/^\w[\w/.-]*$/.test(graphArg??'')||!/^[a-f0-9]{64}$/.test(expected??'')||!/^v2[4-9]\./.test(process.version))throw Error();
 const root=resolve(rootArg);const rootState=await lstat(root);if(await realpath(root)!==root||!rootState.isDirectory()||rootState.uid!==process.getuid())throw Error();const graphPath=resolve(root,graphArg);if(!graphPath.startsWith(root+'/'))throw Error();
 const graphBytes=await readFile(graphPath);if(sha(graphBytes)!==expected)throw Error();const graph=JSON.parse(graphBytes);
 if(graph.schemaVersion!==1||!graph.files||Object.keys(graph.files).length<5||Object.keys(graph.files).length>100)throw Error();
 snapshot=await mkdtemp(join(tmpdir(),'psk-r6-reviewed-source-'));
 for(const [path,pin]of Object.entries(graph.files)){
  if(!/^sidekick\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+$/.test(path)||path.split('/').some(x=>x==='.'||x==='..')||!/^[a-f0-9]{64}$/.test(pin))throw Error();
  let parent=dirname(join(root,path));while(parent!==root){const d=await lstat(parent);if(!d.isDirectory()||d.isSymbolicLink())throw Error();parent=dirname(parent);}
  const input=await open(join(root,path),constants.O_RDONLY|constants.O_NOFOLLOW);let bytes;
  try{const a=await input.stat();if(!a.isFile()||a.nlink!==1||a.size>12000000)throw Error();bytes=await input.readFile();const b=await input.stat();if(a.ino!==b.ino||a.size!==b.size||a.mtimeMs!==b.mtimeMs||sha(bytes)!==pin)throw Error();}finally{await input.close();}
  const dest=join(snapshot,path);await mkdir(dirname(dest),{recursive:true,mode:0o700});const f=await open(dest,'wx',0o600);try{await f.writeFile(bytes);await f.sync();}finally{await f.close();}
 }
 // Verify the immutable private copy too; no shared checkout is imported.
 for(const [path,pin]of Object.entries(graph.files))if(sha(await readFile(join(snapshot,path)))!==pin)throw Error();
 console.log(JSON.stringify({outcome:'held_before_credentials',staticSourceGraphVerified:true,graphSHA256:expected,privateSnapshotVerified:true,liveScopeBound:false,credentialsRequested:false,networkRequests:0,mutations:0}));
}catch{console.log(JSON.stringify({outcome:'hold_source_graph_invalid',credentialsRequested:false,networkRequests:0,mutations:0}));process.exitCode=1;}
finally{if(snapshot)await rm(snapshot,{recursive:true,force:true});}
