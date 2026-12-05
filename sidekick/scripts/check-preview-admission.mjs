// Rehearse exactly what a visitor sees from the packaged preview Worker.
// Uses fictional credentials and local SQLite only; never opens a network connection.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

const sidekick = new URL('../', import.meta.url);
const sql = new DatabaseSync(':memory:');
const load = path => readFileSync(new URL(path, sidekick), 'utf8');
const tables = ['accounts', 'account_invites', 'account_sessions'];
const origin = 'https://preview-fixture.example.invalid';
const paths = {form: '/__preview/account/register', api: '/api/account/register'};
const checks = [];
try {
 sql.exec(load('drizzle/0003_accounts.sql'));
 const state = () => tables.map(table => sql.prepare('SELECT * FROM '+table).all());
 const initialState = state();
 const {default:worker} = await import(new URL('dist-preview/server/index.js', sidekick));
 const env = {
  ACCOUNT_MODE:'multi',
  PREVIEW_PASSWORD:'fictional-preview-password-not-a-record',
  PREVIEW_SESSION_SECRET:'fictional-preview-secret-not-a-record-32',
  PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
  ASSETS:{fetch:async()=>assert.fail('Registration must use only the Worker.')},
  DB:{
   prepare(statement) {
    return {bind(...args) {
     return {first:async()=>sql.prepare(statement).get(...args)??null};
    }};
   },
   batch:async()=>assert.fail('No valid invite; registration must not write.')
  }
 };
 const req = (path, options) => worker.fetch(new Request(origin+path, options),env,{});
 const postForm = (path, body, cookie) => req(path, {
  method:'POST',
  headers:{origin, 'content-type':'application/x-www-form-urlencoded', ...(cookie ? {cookie} : {})},
  body:new URLSearchParams(body)
 });
 const postJSON = (path, body, cookie) => req(path, {
  method:'POST', headers:{origin, 'content-type':'application/json', ...(cookie ? {cookie} : {})},
  body:JSON.stringify(body)
 });
 const identity = {email:'learner@example.invalid', displayName:'Fictional learner', password:'ExampleFixture-password-66'};
 const stop = async (description, response, status, expectedMessage) => {
  assert.equal(response.status,status,description);
  assert.equal(response.headers.get('set-cookie'),null,description);
  assert.match(response.headers.get('cache-control')??'',/no-store/,description);
  if(expectedMessage) assert.match(await response.text(),expectedMessage,description);
  checks.push(description);
 };
 // Before the gate there is no registration page or API admission.
 const signIn = await req(paths.form,{headers:{accept:'text/html'}});
 assert.equal(signIn.status,302);
 assert.equal(new URL(signIn.headers.get('location')).pathname,'/__preview/login');
 assert.equal(signIn.headers.get('set-cookie'),null);
 checks.push('anonymous registration page redirects to gate');
 await stop('anonymous registration form post blocked',await postForm(paths.form, {...identity,confirmPassword:identity.password}),401);
 await stop('anonymous registration API post blocked',await postJSON(paths.api, identity),401);
 // Knowing the gate password is not by itself a registration invite.
 const gate = await postForm('/__preview/login',{password:env.PREVIEW_PASSWORD,next:paths.form});
 assert.equal(gate.status,303);
 const cookie = gate.headers.get('set-cookie').split(';')[0];
 const invitePage = await req(paths.form,{headers:{cookie,accept:'text/html'}});
 assert.equal(invitePage.status,200);
 assert.match(await invitePage.text(),/Registration is invite-only/);
 checks.push('gate-authenticated form requires explicit invite');
 for(const [label, code] of [['missing',undefined],['unknown','fictional-unused-invite-never-issued']]){
  const data = code ? {...identity,code} : identity;
  const message = /invite code is invalid, used or expired/i;
  await stop(label+' invite rejected by form',await postForm(paths.form,{...data,confirmPassword:identity.password},cookie),400,message);
  await stop(label+' invite rejected by API',await postJSON(paths.api,data,cookie),400,message);
 }
 assert.deepEqual(state(),initialState,'Failed admission changed local account storage.');
 checks.push('account, session and invite tables unchanged');
 console.log(JSON.stringify({scope:'packaged preview admission; fictional data, local only',passed:checks.length,checks}));
} finally {
 sql.close();
}
