import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {mainAuthPromotion} from '../scripts/check-main-auth-promotion.mjs';
test('actual main promotion entry refuses both current source and an isolated promotion flag change',async()=>{
 const current=await mainAuthPromotion();assert.equal(current.allowed,false);assert.ok(current.errors.includes('SOURCE_PROMOTION_BLOCKED'));
 const changed=await mainAuthPromotion(async(path,encoding)=>path==='docs/preview-source-promotion.json'?JSON.stringify({sourceBuildAllowed:true}):readFile(path,encoding));
 assert.equal(changed.allowed,false);assert.ok(changed.errors.includes('MAIN_AUTH_RELEASE_NOT_ACCEPTED'));
});
test('deploy stops before installs, credentials, remote access or wholesale migration, even with arguments',async()=>{
 const source=await readFile('scripts/deploy-protected-preview.sh','utf8');
 assert.ok(source.indexOf('node scripts/check-main-auth-promotion.mjs')<source.indexOf('npm ci'));
 assert.ok(source.indexOf('node scripts/check-main-auth-promotion.mjs')<source.indexOf('wrangler whoami'));
 assert.doesNotMatch(source,/wrangler d1 migrations apply/);
 const check=spawnSync('bash',['scripts/deploy-protected-preview.sh','--check-only'],{encoding:'utf8'});assert.equal(check.status,0);
 const deploy=spawnSync('bash',['scripts/deploy-protected-preview.sh','--force'],{encoding:'utf8'});
 assert.equal(deploy.status,1);assert.match(deploy.stdout,/MAIN_AUTH_RELEASE_NOT_ACCEPTED/);assert.doesNotMatch(deploy.stdout,/Exporting|Running checks before any remote changes|deployed and public/);
});
