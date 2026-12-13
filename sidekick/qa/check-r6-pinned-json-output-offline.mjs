// Actual pinned vendor handlers/logger; fictional providers, no CLI module load.
import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import * as util from 'node:util';
import {childEnvironment,inspectR6Preflight} from '../scripts/r6-cloudflare-readonly-preflight.mjs';
const text=readFileSync(process.argv[2],'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(text),'02d03426bd6d29cd940d16b609974857e1727eaf801233751f6a2a5d096aa8c1');
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
function between(start,end,offset=0){const a=text.indexOf(start,offset);assert.ok(a>=0);const b=text.indexOf(end,a+start.length);assert.ok(b>a);return text.slice(a,b);}
const levels=new Function('return '+between('LOGGER_LEVELS$1 = {',';',text.indexOf('//#region ../workers-utils/src/logger.ts')).slice('LOGGER_LEVELS$1 = '.length))();
const rawSource=between('logRaw = (msg) => {','\n\tlog = (msg)',text.indexOf('function getLogLevel()')).trim().replace(/;$/,'');
const levelSource=between('function getLoggerLevel() {','\n/**'),diskSource=between('function shouldLogToDisk(','\nfunction consoleMethodToLoggerLevel'),classSource=between('Logger = class Logger {','\n\tlogger$4 = new Logger();').trim().replace(/;$/,'');
const pieces={logRaw:sha(rawSource),loggerLevel:sha(levelSource),diskPolicy:sha(diskSource),Logger:sha(classSource)};
function logging(env){
 const output=[];let writes=0;const process={env,stdout:{columns:80,isTTY:false}},sink={log:s=>output.push(String(s)),info:()=>{},warn:()=>{},error:()=>{},debug:()=>{}};
 const getLevel=new Function('getLogLevelFromEnv','LOGGER_LEVELS$1',levelSource+';return getLoggerLevel;')(()=>env.WRANGLER_LOG,levels);
 const shouldLog=new Function('process',diskSource+';return shouldLogToDisk;')(process);
 const Logger=new Function('overrideLoggerLevel','getLoggerLevel','process','shouldLogToDisk','appendToDebugLogFile','LOGGER_LEVELS$1','node_util','console','LOGGER_LEVEL_FORMAT_TYPE_MAP',classSource.replace('Logger = class Logger','const Logger = class Logger')+';return Logger;')({getStore:()=>null},getLevel,process,shouldLog,()=>writes++,levels,util,sink,{error:'error',warn:'warning',log:undefined});
 const logger=new Logger();const raw=new Function('getLogLevel','LOGGER_LEVELS','stdout',rawSource.replace('logRaw = ','return '))(()=>logger.loggerLevel,levels,{write:s=>output.push(s.replace(/\n$/,''))});
 return {logger,raw,process,stdout:()=>output.join('\n')+(output.length?'\n':''),writes:()=>writes,shouldLog};
}
function handler(region,signature,names){const source=between(signature,'\n\t\t}\n\t});',text.indexOf(region));pieces[region]=sha(source+'\n\t\t}');return new AsyncFunction('args','{config}',...names,source.slice(signature.length));}
const status=handler('deploymentsStatusCommand = createCommand','handler: async function versionsDeploymentsStatusHandler(args, { config }) {',['sendMetricsEvent','requireAuth','fetchLatestDeployment','UserError$1','logRaw']);
const version=handler('versionsViewCommand = createCommand','async handler(args, { config }) {',['sendMetricsEvent','requireAuth','fetchVersion','UserError$1','logRaw']);
const d1=handler('d1ExecuteCommand = createCommand','async handler(args, { config }) {',['logger$4','executeSql','process','createFatalError','JsonFriendlyFatalError']);
const fixture=JSON.parse(readFileSync('qa/fixtures/r6-preflight-2026-12-13/original-44.json')),pins=fixture.constants,payloads=fixture.cases[0].input.results.map(x=>JSON.parse(x.result.stdout));
const tokens={PSK_R6_WORKER_READ_TOKEN:'fictional-worker',PSK_R6_D1_READ_TOKEN:'fictional-db'};let providerCalls=0;
async function produce(stage,level){const env=childEnvironment(tokens,'product-tokens',stage);if(level)env.WRANGLER_LOG=level;const io=logging(env),config={send_metrics:false},auth=async()=>pins.accountId,fetch=async()=>{providerCalls++;return payloads[stage==='deployment_status'?0:1];};
 if(stage==='deployment_status')await status({name:pins.workerName,json:true},{config},()=>{},auth,fetch,Error,io.raw);
 else if(stage==='version_view')await version({name:pins.workerName,versionId:pins.versionId,json:true},{config},()=>{},auth,fetch,Error,io.raw);
 else await d1({database:pins.databaseId,remote:true,json:true,command:'FICTIONAL_METADATA_QUERY'},{config},io.logger,async()=>{providerCalls++;io.logger.log('PRIVATE_SENTINEL_INTERMEDIATE');return payloads[2];},io.process,()=>Error('FICTIONAL'),Error);
 return io;
}
const checks=[],failures=[];async function check(name,fn){try{await fn();checks.push(name);}catch{failures.push(name);}}
let transcript=[];
await check('Reproduce old error-level suppression for deployment, version and D1 output',async()=>{for(const stage of ['deployment_status','version_view','d1_schema']){const io=await produce(stage,'error');assert.equal(io.stdout(),'');assert.equal(io.writes(),0);}});
await check('Actual pinned success writers emit whole JSON at corrected wrapper log level',async()=>{for(const stage of ['deployment_status','version_view','d1_schema']){const io=await produce(stage);assert.deepEqual(JSON.parse(io.stdout()),payloads[transcript.length]);assert.equal(io.writes(),0);assert.ok(!io.stdout().includes('PRIVATE_SENTINEL'));transcript.push({status:0,signal:null,stdout:io.stdout(),stderr:''});}});
await check('Actual vendor-produced fictional transcript passes unchanged strict parser',()=>{let calls=0;const result=inspectR6Preflight(()=>transcript[calls++],{pins});assert.equal(calls,3);assert.equal(result.receipt,null);assert.equal(result.report.changes,0);});
await check('Old suppression reproduces exact first-stage STOP and no later call',()=>{let calls=0;const result=inspectR6Preflight(()=>{calls++;return {status:0,signal:null,stdout:'',stderr:''};},{pins});assert.equal(calls,1);assert.deepEqual(result.receipt,{schemaVersion:1,outcome:'stop',stage:'deployment_status',classification:'MALFORMED_SUCCESS_JSON',exitStatus:0,signal:null,spawnCode:null,httpStatus:null,providerCodes:[],timeout:false,outputLimit:false,causeUnconfirmed:false});});
await check('Noisy stdout still stops rather than extracting a JSON fragment',()=>{let calls=0;const result=inspectR6Preflight(()=>{calls++;return {...transcript[0],stdout:'PRIVATE_SENTINEL_NOISE\n'+transcript[0].stdout};},{pins});assert.equal(calls,1);assert.equal(result.receipt.classification,'MALFORMED_SUCCESS_JSON');assert.ok(!JSON.stringify(result).includes('PRIVATE_SENTINEL'));});
await check('Standard disk logging disabled and per-stage credentials unchanged',()=>{for(const stage of ['deployment_status','version_view','d1_schema']){const env=childEnvironment(tokens,'product-tokens',stage);assert.equal(env.WRANGLER_LOG,'log');assert.equal(env.WRANGLER_WRITE_LOGS,'false');assert.equal(env.WRANGLER_LOG_SANITIZE,'true');assert.equal(logging(env).shouldLog(false),false);assert.equal(env.CLOUDFLARE_API_TOKEN,stage==='d1_schema'?tokens.PSK_R6_D1_READ_TOKEN:tokens.PSK_R6_WORKER_READ_TOKEN);}});
writeFileSync(process.argv[3],JSON.stringify({date:'2026-12-13',passed:checks.length,failed:failures.length,skipped:0,checks,failures,pinnedCLISourceSHA256:sha(text),extractedSourceSHA256:pieces,fictionalProviderStubCalls:providerCalls,realCLIInvoked:false,vendorPackageImported:false,realNetworkRequests:0,standardDiskLogsWritten:0,ownerCause:'Log suppression deterministically reproduced from pinned source; owner raw stdout was not requested or inspected.',applicationRegressionRerun:false,wrapperSHA256:sha(readFileSync('scripts/r6-cloudflare-readonly-preflight.mjs'))},null,2)+'\n');console.log(JSON.stringify({passed:checks.length,failed:failures.length,failures,realCLIInvoked:false}));if(failures.length)process.exitCode=1;
