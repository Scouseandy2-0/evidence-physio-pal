import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';

const app=readFileSync(new URL('../web/app.js',import.meta.url),'utf8');
const page=(name)=>{const start=app.indexOf('function '+name+'()'),end=app.indexOf('\nfunction ',start+1);
 assert(start>=0&&end>start);return app.slice(start,end);};
test('the plans table and offer exclude private anatomy without changing Free retention or checkout gating',()=>{
 const s=page('plans'),start=s.indexOf('const rows='),end=s.indexOf(';',start);
 const rows=Function(s.slice(start,end)+';return rows;')();
 assert(!rows.some(row=>row.some(x=>/anatomy/i.test(x))));
 assert(rows.some(r=>r[0].includes('exports')&&r.slice(1).every(x=>x==='Always accessible')));
 const {document}=parseHTML('<html><body><main></main></body></html>');
 const main=document.querySelector('main');
 const m={kind:'free',billingEnabled:false};
 Function('main','document','membership','isPlus','sync','intro','esc','refreshMembership','accountSignInURL',
   s+'\nplans();')(main,document,()=>m,()=>false,{account:{id:'fictional'},mode:'multi'},()=>'',x=>x,()=>{},()=>'/');
 assert.match(document.querySelector('.plus-card').textContent,/saved papers.*CPD reflections.*revision and teaching/);
 assert.doesNotMatch(document.querySelector('.plus-card').textContent,/anatomy/i);
 assert.match(document.querySelector('.plus-card .notice')?.textContent??'',/Paid subscriptions are not open yet/);
 assert.match(document.body?.textContent||document.toString(),/not part of the planned paid launch/);
 assert.equal(document.querySelector('[data-checkout]'),null);
});
test('the Free anatomy info does not offer an upgrade and the existing reviewer viewer path stays intact',()=>{
 const s=page('learn'),cue=s.split("else if (learnTab === 'anatomy')")[1].split("else if (learnTab === 'sources')")[0];
 assert.match(cue,/if\(isPlus\(\)\)renderAnatomy\(area\)/);
 assert.match(cue,/not part of the planned paid launch/);
 assert.doesNotMatch(cue,/unlock|href="#plans"/i);
});
