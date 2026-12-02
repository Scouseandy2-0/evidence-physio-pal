import test from 'node:test';
import assert from 'node:assert/strict';
import { anatomyPracticeCards, createAnatomyPractice } from '../web/anatomy-practice.js';
import { createAnatomyVisibility } from '../src/anatomy-visibility.js';

test('anatomy practice uses exact indexed reference fields and preserves source/version',()=>{
  const cards=anatomyPracticeCards('muscles',['deltoid','frontalis','invented'],'Origin');
  assert.equal(cards.length,1);assert.equal(cards[0].id,'deltoid');
  assert.match(cards[0].answer,/Lateral clavicle/);assert.ok(cards[0].sources[0].url.startsWith('https://'));assert.ok(cards[0].version);
  assert.equal(anatomyPracticeCards('skeleton',['right-femur'],'Origin').length,0);
  assert.throws(()=>anatomyPracticeCards('muscles',['deltoid'],'guessed nerve roots'));
});
test('text identity exercises accept every matching side and exclude missing profiles',()=>{
  const cards=anatomyPracticeCards('skeleton',['right-femur','left-femur']);
  assert.equal(cards.length,1);assert.match(cards[0].answer,/Right femur/);assert.match(cards[0].answer,/Left femur/);assert.match(cards[0].question,/Key landmarks/);
  assert.equal(anatomyPracticeCards('muscles',['frontalis']).length,0);
});
test('revealing or skipping never records completion; repeated ratings cannot inflate counts',()=>{
  const session=createAnatomyPractice(anatomyPracticeCards('muscles',['deltoid','soleus'],'Actions'));
  assert.throws(()=>session.rate('recalled'));session.reveal();assert.equal(session.progress.rated,0);
  session.rate('again');session.rate('recalled');assert.deepEqual(session.progress,{rated:1,recalled:1});
  session.next();assert.equal(session.revealed,false);session.next();assert.equal(session.progress.rated,1);
  assert.throws(()=>session.rate('recalled'));assert.equal('minutes' in session.progress,false);
});
test('retry pool includes only explicitly rated Again cards and starts unrevealed',()=>{
  const session=createAnatomyPractice(anatomyPracticeCards('muscles',['deltoid','soleus'],'Actions'));
  session.reveal();session.rate('again');session.next();session.reveal();session.rate('recalled');
  const retry=session.retry();assert.equal(retry.total,1);assert.equal(retry.revealed,false);assert.equal(retry.progress.rated,0);
  assert.equal(createAnatomyPractice([]).card,null);assert.throws(()=>createAnatomyPractice([]).rate('again'));
});
test('hidden structures stay hidden across selection and restore leaves allowed region intact',()=>{
  const display=createAnatomyVisibility(['a','b','c']);display.allow(['a','b']);display.select('a');display.hide('a');
  display.select('b');assert.equal(display.visible('a'),false);assert.equal(display.hiddenCount,1);
  display.restore();assert.equal(display.visible('a'),true);assert.equal(display.visible('c'),false);
  display.hide('unknown');assert.equal(display.hiddenCount,0);
});
test('isolation restores selected hidden entry and invalid selection exits isolation',()=>{
  const display=createAnatomyVisibility(['a','b']);display.hide('a');display.select('a');display.isolate(true);
  assert.equal(display.visible('a'),true);assert.equal(display.visible('b'),false);
  display.select('unknown');assert.equal(display.visible('b'),true);
});
