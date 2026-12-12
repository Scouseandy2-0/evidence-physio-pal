import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
assert.equal(process.argv.length,5,'VENDOR_CLI_JS PINNED_PACKAGE_TGZ OUTPUT_JSON');
const [vendorPath,archivePath,outputPath]=process.argv.slice(2).map(p=>resolve(p));
const text=readFileSync(vendorPath,'utf8');
const start=text.indexOf('async function loginOrRefreshIfRequired(props) {');
const end=text.indexOf('\n\tasync function logout(profile)',start);
assert.ok(start>=0&&end>start);
const body=text.slice(start,end),cases=[
 {name:'expired interactive credentials can start login',stored:{accessToken:{}},expired:true,refresh:'expired',ci:false,expectedLogin:1,expected:true},
 {name:'expired credentials in CI stop without login',stored:{accessToken:{}},expired:true,refresh:'expired',ci:true,expectedLogin:0,expected:false,reason:'token-expired-non-interactive'},
 {name:'missing credentials in CI stop without login',stored:{},ci:true,expectedLogin:0,expected:false,reason:'no-credentials-non-interactive'},
 {name:'unreachable refresh does not start replacement login',stored:{accessToken:{}},expired:true,refresh:'unreachable',ci:false,expectedLogin:0,expected:false,reason:'token-refresh-unreachable'},
 {name:'valid credentials are retained',stored:{accessToken:{}},expired:false,ci:true,expectedLogin:0,expected:true},
 {name:'successful existing credential refresh needs no login',stored:{accessToken:{}},expired:true,refresh:'refreshed',ci:true,expectedLogin:0,expected:true},
 {name:'existing environment credentials need no login',env:true,stored:{},ci:true,expectedLogin:0,expected:true}
];
const results=[];
for(const c of cases){
 let loginCalls=0,refreshCalls=0;
 const ctx={hasEnvCredentials:()=>Boolean(c.env),isNonInteractiveOrCI:()=>c.ci,logger:{}};
 const fn=new Function('ctx','readStoredAuthState','getStorage','isRefreshNeeded','refreshToken','login','return ('+body+');')(
 ctx,()=>c.stored,()=>({}),()=>c.expired,async()=>{refreshCalls++;return c.refresh},async()=>{loginCalls++;return true});
 const actual=await fn({});assert.equal(actual.loggedIn,c.expected,c.name);assert.equal(loginCalls,c.expectedLogin,c.name);if(c.reason)assert.equal(actual.reason,c.reason);
 results.push({name:c.name,passed:true,loginCalls,refreshCalls});
}
const hash=x=>createHash('sha256').update(x).digest('hex');
const report={date:'2026-12-12',version:'4.169.1',packageSHA256:hash(readFileSync(archivePath)),vendorAuthFunctionSHA256:hash(body),sourceChain:'whoami -> getUserInfo -> API fetch -> resolveCredentials -> requireLoggedIn -> loginOrRefreshIfRequired; expired/rejected stored credential may reach interactive login.',tests:results,scope:'Exact vendor auth decision function with mocked storage/refresh/login; no real credentials, provider requests, OAuth codes, browser or credential changes. Not an end-to-end Mac test.',ownerReported:'whoami command opened Cloudflare login page',actualMacCredentialCauseEstablished:false,futurePreflight:'CI=true npx --yes wrangler@4.169.1 whoami --json',futurePreflightRequestedNow:false,hostedRunnerAlreadyForcesCI:true,workNetworkRestrictionResolved:false};
writeFileSync(outputPath,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:results.length,failed:0,realNetworkRequests:0,ownerRerunRequested:false}));
