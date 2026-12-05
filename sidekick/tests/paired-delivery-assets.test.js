import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectDeliveryPackage,verifyDeliveryPair,compareDeliveryReceipts} from '../scripts/check-paired-delivery-assets.mjs';

const pages=['/support.html','/privacy.html','/storage.html','/terms.html','/cancellation.html'];
const privateModules=['/app.js','/sync.js','/help.js','/portfolio-exports.js'];
const iconPath=size=>'/icon-'+size+'.png';
function png(size){
 const out=Buffer.alloc(33);
 out.set([137,80,78,71,13,10,26,10]);out.writeUInt32BE(13,8);out.write('IHDR',12);
 out.writeUInt32BE(size,16);out.writeUInt32BE(size,20);return out;
}
function setup(){
 const calls=[],table=new Map();
 const html=(body,head='')=>'<html><head><title>PhysioSidekick</title><link rel="stylesheet" href="/styles.css">'+head+
  '</head><body><main id="main">'+body+'</main></body></html>';
 const add=(path,mime,body,head={})=>table.set(path,{mime,body,head});
 add('/','text/html',html('<a href="#main">Skip</a><a href="#home">Home</a><footer>'+
  ['/support.html','/privacy.html','/terms.html'].map(path=>'<a href="'+path+'">Notice</a>').join('')+'</footer>',
  '<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="./icon.svg"><link rel="apple-touch-icon" href="/icon-180.png">'));
 for(const page of pages)add(page,'text/html',html('<a href="/">Home</a><a name="footer" id="details" href="#details">Details</a><a href="mailto:support@example.invalid">Contact</a>'+
  '<a href="https://example.invalid/docs">Optional external reading</a><a href="/support.html#details">More help</a>'));
 add('/styles.css','text/css','@import "./styles/nested.css"; body { margin:0 }');
 add('/styles/nested.css','text/css','@font-face{font-family:fixture;src:url("./sample.woff2") format("woff2")} p{font-family:fixture}');
 add('/styles/sample.woff2','font/woff2',Buffer.from('fictional font fixture'));
 const manifest={id:'/',scope:'/',start_url:'/#home',display:'standalone',name:'PhysioSidekick',short_name:'PhysioSidekick',
  icons:[192,512].map(x=>({src:iconPath(x),sizes:x+'x'+x,type:'image/png',purpose:'any'}))};
 add('/manifest.webmanifest','application/manifest+json',JSON.stringify(manifest));
 for(const size of [180,192,512])add(iconPath(size),'image/png',png(size));
 for(const alias of ['/apple-touch-icon.png','/apple-touch-icon-precomposed.png'])add(alias,'image/png',png(180));
 for(const path of ['/favicon.ico','/icon.svg']) add(path,'image/svg+xml','<svg viewBox="0 0 12 12"></svg>');
 for(const path of privateModules)add(path,'text/javascript','const fullBuildVersion=1;');
 async function fetchAsset(path,method,{anonymous=false}={}){
  calls.push({path,method,anonymous});
  const asset=table.get(path);
  if(!asset)return new Response(null,{status:404});
  return new Response(method==='HEAD' ? asset.head.body??null : asset.body,{
   status:method==='HEAD'?asset.head.status??200:200,
   headers:{'content-type':method==='HEAD'?asset.head.mime??asset.mime:asset.mime,
    'cache-control':'no-store, private','x-content-type-options':'nosniff'}
  });
 }
 return {fetchAsset,table,calls,manifest};
}
test('served install metadata, notices, styles, fonts and release modules produce identical paired proof',async()=>{
 const left=setup(),right=setup();
 const receipt=await verifyDeliveryPair({standard:left.fetchAsset,preview:right.fetchAsset});
 assert.equal(receipt.hosted,false);assert.deepEqual(receipt.documents,['/',...pages]);
 assert.deepEqual(receipt.styles,['/styles.css','/styles/nested.css','/styles/sample.woff2']);
 assert.equal(receipt.assets.length,left.calls.length/2);
 assert.deepEqual(left.calls,right.calls);
 for(const path of ['/manifest.webmanifest','/favicon.ico','/apple-touch-icon-precomposed.png','/icon-512.png']){
  assert.ok(receipt.assets.some(row=>row.path===path));
  assert.ok(left.calls.some(c=>c.path===path&&c.anonymous&&c.method==='HEAD'));
 }
});
test('bad install scope, icon dimensions or signed-out alias byte drift stop a receipt',async()=>{
 let f=setup();
 f.manifest.start_url='/#other';
 f.table.get('/manifest.webmanifest').body=JSON.stringify(f.manifest);
 await assert.rejects(inspectDeliveryPackage(f.fetchAsset),/INSTALL_MANIFEST_SCOPE_DRIFT/);
 f=setup();
 f.table.get('/icon-192.png').body=png(193);
 await assert.rejects(inspectDeliveryPackage(f.fetchAsset),/INSTALL_ICON_DIMENSIONS_DRIFT \/icon-192.png/);
 f=setup();
 f.table.get('/favicon.ico').body='<svg viewBox="0 0 16 16"></svg>';
 await assert.rejects(inspectDeliveryPackage(f.fetchAsset),/INSTALL_ICON_ALIAS_DRIFT \/favicon.ico/);
});
test('packaged documentation links, fragments and HEAD behavior must resolve in each package',async()=>{
 let f=setup();
 f.table.get('/terms.html').body=f.table.get('/terms.html').body.replace('/support.html#details','/support.html#missing');
 await assert.rejects(inspectDeliveryPackage(f.fetchAsset),/MISSING_PACKAGED_DOCUMENT_FRAGMENT \/terms.html/);
 f=setup();
 f.table.get('/privacy.html').head.body='HEAD must not disclose body';
 await assert.rejects(inspectDeliveryPackage(f.fetchAsset),/DELIVERY_ASSET_HEAD_DRIFT \/privacy.html/);
 f=setup();
 f.table.delete('/storage.html');
 await assert.rejects(inspectDeliveryPackage(f.fetchAsset),/DELIVERY_ASSET_NOT_AVAILABLE \/storage.html/);
});
test('the actual CSS graph detects missing nested dependencies and never follows external imports',async()=>{
 let f=setup();
 f.table.delete('/styles/sample.woff2');
 await assert.rejects(inspectDeliveryPackage(f.fetchAsset),/DELIVERY_ASSET_NOT_AVAILABLE \/styles\/sample.woff2/);
 f=setup();
 const before=f.table.get('/styles.css').body;
 f.table.get('/styles.css').body='@import "https://outside.example.invalid/not-read.css";'+before;
 await assert.rejects(inspectDeliveryPackage(f.fetchAsset),/UNEXPECTED_LOCAL_ASSET_URL/);
 assert.ok(f.calls.every(c=>c.path.startsWith('/')&&!c.path.includes('outside.example.invalid')));
});
test('paired receipt detects candidate byte drift and proposed scope admits exactly the expected paths',async()=>{
 const old=setup(),next=setup();
 const previous=await verifyDeliveryPair({standard:old.fetchAsset,preview:old.fetchAsset});
 next.table.get('/sync.js').body='const fullBuildVersion=2;';
 await assert.rejects(verifyDeliveryPair({standard:old.fetchAsset,preview:next.fetchAsset}),/PAIRED_DELIVERY_ASSET_DRIFT \/sync.js/);
 let current=await verifyDeliveryPair({standard:next.fetchAsset,preview:next.fetchAsset});
 assert.deepEqual(compareDeliveryReceipts(previous,current,['/sync.js']),
  {scope:'local-paired-delivery-delta',changed:['/sync.js'],hosted:false,releaseApproved:false});
 assert.throws(()=>compareDeliveryReceipts(previous,current,['/app.js']),/UNEXPECTED_DELIVERY_ASSET_DELTA/);
 next.table.get('/support.html').body=next.table.get('/support.html').body.replace('More help','Updated help');
 current=await verifyDeliveryPair({standard:next.fetchAsset,preview:next.fetchAsset});
 assert.throws(()=>compareDeliveryReceipts(previous,current,['/sync.js']),/UNEXPECTED_DELIVERY_ASSET_DELTA/);
 assert.throws(()=>compareDeliveryReceipts({...previous,hosted:true},current,['/sync.js']),/INVALID_DELIVERY_RECEIPT/);
});
