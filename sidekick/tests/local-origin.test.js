import test from 'node:test';
import assert from 'node:assert/strict';
import {localRequestURL} from '../scripts/local-origin.mjs';

test('local preview preserves the browser-visible host for same-origin checks',()=>{
 assert.equal(localRequestURL({url:'/api/research',headers:{host:'localhost:4173'}}).origin,'http://localhost:4173');
 assert.equal(localRequestURL({url:'/api/research',headers:{host:'127.0.0.1:4173'}}).origin,'http://127.0.0.1:4173');
 assert.equal(localRequestURL({url:'/api/research',headers:{}}).origin,'http://127.0.0.1:4173');
 assert.equal(localRequestURL({url:'/api/research?x=1',headers:{host:'localhost:5000'}},5000).href,'http://localhost:5000/api/research?x=1');
});
