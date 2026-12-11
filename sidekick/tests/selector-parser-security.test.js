import test from 'node:test';
import assert from 'node:assert/strict';
import {parse,stringify} from 'css-what';
test('selector parser preserves structural delimiter escaping instead of emitting another CSS rule',()=>{
 const escaped='.scope\\{\\} body';assert.equal(stringify(parse(escaped)),escaped);
 assert.throws(()=>parse('.scope }body{color:red}x'));
});
test('deep selector parsing and serialisation avoid the reproduced recursive call stack failure',()=>{
 const selector=':not('.repeat(10000)+'a'+')'.repeat(10000);
 const ast=parse(selector),serialized=stringify(ast);assert.equal(serialized,selector);
});
