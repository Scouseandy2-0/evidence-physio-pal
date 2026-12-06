import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {buildProblemReport} from '../web/help.js';
import {readinessReviewed,v1Criteria} from '../web/readiness.js';

const support=parseHTML(readFileSync(new URL('../web/support.html',import.meta.url),'utf8')).document;
const description='The app displayed a fictional save interruption.';
const when=new Date('2026-12-05T11:00:00.000Z');
const navigation=[{kind:'route',from:'#cpd',to:'#paper/123456',token:'private-fixture-value'}];
const draft=(input={},context={})=>buildProblemReport({category:'saving',description,...input},context,when);

test('support jump links resolve once to focusable, clearly labelled headings',()=>{
 const links=[...support.querySelectorAll('nav[aria-label="Jump to a help topic"] a')];
 assert.equal(links.length,8);
 assert.equal(new Set(links.map(link=>link.getAttribute('href'))).size,links.length);
 for(const link of links){
  const href=link.getAttribute('href'),target=support.getElementById(href.slice(1));
  assert.match(href,/^#[a-z-]+$/);
  assert.equal(target?.tagName,'H2');
  assert.equal(target.getAttribute('tabindex'),'-1');
  assert.ok(target.textContent.trim());
 }
});
test('support gives a safe first action for each distinct kind of save/recovery interruption',()=>{
 const save=support.getElementById('saving-and-recovery').parentNode;
 const guidance=[...save.querySelectorAll('dt')].map(head=>[head.textContent,head.nextElementSibling.textContent]);
 assert.deepEqual(guidance.map(x=>x[0]),['Changes pending or Save interrupted','Changes need review',
  'Recovery storage could not be checked','Signed-in account changed']);
 assert.match(guidance[0][1],/Keep this tab open.*retry saving.*Account saved/);
 assert.match(guidance[1][1],/Export this device’s version before choosing Combine both versions/);
 assert.match(guidance[2][1],/retry the storage check before editing or importing/);
 assert.match(guidance[3][1],/using the original account/);
 assert.match(save.textContent,/Do not clear browser or site data to troubleshoot/);
 assert.match(save.textContent,/not the backup file/);
});
test('reports add recent navigation only when the form explicitly selects it',()=>{
 for(const includeNavigation of [undefined,false,'true','on',1]){
  const text=draft({includeNavigation},{navigation});
  assert.match(text,/Recent app navigation: not included/);
  assert.doesNotMatch(text,/Page cpd → paper|private-fixture-value/);
 }
 const opted=draft({includeNavigation:true},{navigation});
 assert.match(opted,/Page cpd → paper/);
 assert.doesNotMatch(opted,/123456|private-fixture-value/);
 assert.match(opted,/has not been sent/);
});
test('unknown mode and pending evidence never claim an account or a clean device',()=>{
 const missing=draft({}, {syncStatus:'saved'});
 assert.match(missing,/Storage: Not confirmed\nSave status: not confirmed\nUnconfirmed device changes: not confirmed/);
 assert.doesNotMatch(missing,/Account workspace|Account save status/);
 const unknown=draft({}, {mode:'private-mode-fixture',pending:'no'});
 assert.doesNotMatch(unknown,/private-mode-fixture/);
 assert.match(unknown,/Unconfirmed device changes: not confirmed/);
 for(const [mode,status,expected] of [['trial','saved','Trial save status: saved'],['account','conflict','Account save status: conflict'],['browse','unavailable','Account saving: not enabled']]){
  assert.match(draft({}, {mode,pending:true,syncStatus:status}),new RegExp(expected+'\\nUnconfirmed device changes: yes'));
  assert.match(draft({}, {mode,pending:false,syncStatus:status}),/Unconfirmed device changes: no/);
 }
});
test('readiness wording separates demonstrated and local results from remaining release gates',()=>{
 assert.equal(readinessReviewed,'29 November 2026'); // existing V1 scope baseline is unchanged
 const byId=new Map(v1Criteria.map(row=>[row.id,[row.state,row.doneWhen].join(' ')]));
 assert.match(byId.get('V1-P'),/Local inspection checked filtered exports.*Physical cross-device/);
 assert.match(byId.get('V1-U'),/Exact announcement.*not separately confirmed/i);
 assert.match(byId.get('V1-D'),/wider retention\/device gates remain open/);
 assert.match(byId.get('V1-S'),/independent review pending/);
 assert.match(byId.get('V1-F'),/independent clinical review pending/);
});

test('support separates trial, downgrade, and sign-out from live billing',()=>{
 const faq=support.getElementById('plans-faq').parentNode;
 assert.equal(faq.querySelectorAll('details').length,4);
 assert.match(faq.textContent,/does not convert to a paid subscription automatically/);
 assert.match(faq.textContent,/read and export the work you already saved/);
 assert.match(faq.textContent,/Creating more records above that limit is blocked/);
 assert.match(faq.textContent,/separate from signing out/);
 assert.equal(faq.querySelector('[href="/cancellation.html"]').textContent,'cancellation and refunds');
});
