import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {learningPacks} from '../web/learning-packs.js';
import {studentUnits} from '../web/student-units.js';
import {reviewInventory} from '../scripts/check-clinical-review-intake.mjs';

test('source audit covers the exact draft inventory and all 38 non-anatomy items',()=>{
 const contents=readFileSync(new URL('../docs/PRELIMINARY-EDUCATION-SOURCE-CROSSWALK-2026-12-06.md',import.meta.url),'utf8');
 const mapped=[...contents.matchAll(/^\| ([a-z][a-z0-9/-]+) \| /gm)].map(m=>m[1]);
 const expected=[...learningPacks.flatMap(p=>p.checks.map((_,i)=>p.id+'/'+(i+1))),
   ...studentUnits.filter(w=>w.id!=='anatomy-evidence').flatMap(u=>u.questions.map(q=>q.id))];
 assert.equal(expected.length,38);
 assert.deepEqual(mapped.sort(),expected.sort());
 assert.ok(contents.includes(reviewInventory().digest));
});
