import test from 'node:test';
import assert from 'node:assert/strict';
import {singleReviewPacket,reviewInventory} from '../scripts/check-clinical-review-intake.mjs';

test('a narrow FCP packet contains one exact-draft hash, original source map and blank response',()=>{
 const inventory=reviewInventory();
 const item=inventory.items.find(x=>x.id==='safety-netting-referral');
 const other=inventory.items.find(x=>x.id==='diagnostic-uncertainty');
 const md=singleReviewPacket('fcp',item.id);
 assert.ok(md.includes(item.title)&&md.includes(item.draftHash)&&md.includes(inventory.digest));
 assert.ok(!md.includes(other.draftHash));
 assert.match(md,/Fictional case and discussion/);
 assert.match(md,/Original source map/);
 assert.match(md,/- Overall decision for this draft only:\n/);
 assert.match(md,/not approved/);
});

test('student packet includes linked source location and excluded or mismatched draft IDs are refused',()=>{
 const md=singleReviewPacket('student','finding-papers');
 assert.match(md,/Location: /);
 assert.match(md,/https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/help\//);
 assert.throws(()=>singleReviewPacket('student','anatomy-evidence'),/OUT_OF_SCOPE/);
 assert.throws(()=>singleReviewPacket('fcp','finding-papers'),/OUT_OF_SCOPE/);
});
