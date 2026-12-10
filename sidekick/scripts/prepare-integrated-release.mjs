// Single local entry point; reuses an already verified sealed package without re-running old QA.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {prepareIntegratedRelease} from './prepare-integrated-feature-release.mjs';
const [sealed,out]=process.argv.slice(2);assert.equal(process.argv.length,4,'Use a verified sealed package and a new absolute output folder.');
assert.equal(resolve(out),out);assert.equal(resolve(sealed),sealed);
const record=await prepareIntegratedRelease(sealed,out);
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(TOKEN|SECRET|PASSWORD|COOKIE|CREDENTIAL|API_KEY)/i.test(k)));
execFileSync(process.execPath,['scripts/rehearse-integrated-feature-release.mjs',out,sealed],{
 cwd:fileURLToPath(new URL('../',import.meta.url)),env,stdio:'inherit'});
console.log('INTEGRATED LOCAL PACKAGE VERIFIED: '+record.candidateSHA256+'; no hosted/staging/traffic permission.');
