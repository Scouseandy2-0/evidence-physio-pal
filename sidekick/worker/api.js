import {retainWorkspaceSourceWarnings} from './source-warnings.js';
import {workspaceRequestLimit,storageWriteAllowed,capacityMessage} from '../web/workspace-capacity.js';
import {learningSourceID} from '../web/research.js';
import {careerPreferencesAPI,careerPreferencesEnabled} from './career-preferences.js';
import {learningPreferencesAPI,learningPreferencesEnabled} from './learning-preferences.js';
import {libraryPreferencesAPI} from './library-preferences.js';
import {membershipFor} from './membership.js';
import {freeWorkspaceViolation,plusAccess} from '../web/plans.js';
import { validateWorkspace, emptyWorkspace } from '../web/workspace-data.js';
const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store, private', 'x-content-type-options': 'nosniff', 'vary': 'Cookie' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
export async function workspaceAPI(request, env) {
  const url = new URL(request.url);
  if (url.pathname === '/api/career-preference') return careerPreferencesAPI(request,env);
  if (url.pathname === '/api/library-preference') return libraryPreferencesAPI(request,env);
  if (url.pathname === '/api/learning-preferences') return learningPreferencesAPI(request,env);
  if (url.pathname !== '/api/workspace') return json({ error: 'Not found' }, 404);
  const owner = request.headers.get('oai-authenticated-user-id');
  if (!owner || !request.headers.get('oai-authenticated-user-email')) return json({ error: 'Sign in to use your account workspace.' }, 401);
  if (!env.DB) return json({ error: 'Account storage is not available. Your browser copy has not been removed.' }, 503);
  if (!['GET', 'PUT'].includes(request.method)) return new Response(null, { status: 405, headers: { ...headers, allow: 'GET, PUT' } });
  try {
    if (request.method === 'GET') {
      const row = await env.DB.prepare('SELECT data, revision, updated_at FROM workspaces WHERE owner_id = ?').bind(owner).first();
      let name = request.headers.get('oai-authenticated-user-full-name') || 'Your workspace';
      if (request.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') { try { name = decodeURIComponent(name); } catch { name = 'Your workspace'; } }
      return json({ membership: await membershipFor(request,env), account: { id: owner, name, ...(careerPreferencesEnabled(env)?{careerPreferences:true}:{}), ...(learningPreferencesEnabled(env)?{learningPreferences:true}:{}) }, workspace: row ? JSON.parse(row.data) : emptyWorkspace(), revision: row?.revision || 0, updatedAt: row?.updated_at || null });
    }
    if (request.headers.get('origin') !== url.origin || request.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'Request origin does not match.' }, 403);
    if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Expected JSON.' }, 415);
    const limit = workspaceRequestLimit;
    if (Number(request.headers.get('content-length') || 0) > limit) return json({ error: capacityMessage, code:'WORKSPACE_CAPACITY' }, 413);
    const reader = request.body?.getReader(); if (!reader) return json({ error: 'Missing workspace.' }, 400);
    let bytes = 0; const chunks = [];
    while (true) { const { done, value } = await reader.read(); if (done) break; bytes += value.byteLength; if (bytes > limit) { await reader.cancel(); return json({ error: capacityMessage, code:'WORKSPACE_CAPACITY' }, 413); } chunks.push(value); }
    const buffer = new Uint8Array(bytes); let at = 0; for (const chunk of chunks) { buffer.set(chunk, at); at += chunk.byteLength; }
    let body, workspace;
    try { body = JSON.parse(new TextDecoder().decode(buffer)); workspace = validateWorkspace(body.workspace); } catch (e) { return json({ error: e.message || 'Invalid workspace.' }, 400); }
    if (body.accountId !== undefined && body.accountId !== owner) return json({ error: 'The signed-in account changed. Reload before saving. Your pending changes remain on the original device.' }, 409);
    if (!Number.isSafeInteger(body.revision) || body.revision < 0) return json({ error: 'Invalid workspace revision.' }, 400);
    // Older tabs must not silently remove newer appraisal or abstract provenance.
    const current = await env.DB.prepare('SELECT data, revision FROM workspaces WHERE owner_id = ?').bind(owner).first();
    if((current?.revision??0)!==body.revision)
      return json({error:'This workspace changed on another device. Your pending changes have been kept.'},409);
    const prior = current ? JSON.parse(current.data) : null;
    // An older editor must not replace a mixed workspace with its PMID-only view.
    // This is a compatibility guard, not authentication; identity/revision still apply.
    const hasDOI=records=>Boolean(records?.saved?.some(r=>r.id?.startsWith('DOI:'))||
      records?.appraisals?.some(r=>r.paperId?.startsWith('DOI:'))||records?.reflections?.some(r=>r.paperId?.startsWith('DOI:')));
    if ((hasDOI(prior)||hasDOI(workspace)) && body.doiWorkspaceVersion!==1)
      return json({error:'This tab cannot safely save a workspace with DOI-only records. Export pending changes and reload; your saved workspace has not changed.',code:'DOI_CLIENT_RELOAD'},409);
    // Stop introducing new DOI records on rollback/disable, while an updated
    // reader still allows export and edits of existing DOI records.
    if (env.DOI_WORKSPACE!=='true') {
      const hasNewDOI=(collection,key,identity)=>workspace[collection].some(r=>
        r[key]?.startsWith('DOI:')&&!prior?.[collection]?.some(old=>old[identity]===r[identity]&&old[key]===r[key]));
      if(hasNewDOI('saved','id','id')||hasNewDOI('appraisals','paperId','id')||hasNewDOI('reflections','paperId','id'))
        return json({error:'Adding DOI-only records is paused on this copy. Existing data remains available.',code:'DOI_WORKSPACE_PAUSED'},409);
    }
    // Reader-first rollout: preserve existing typed learning snapshots but
    // introduce none until every permitted rollback target understands them.
    const learningDOIs=records=>{
      const pairs=new Map();
      for(const plan of records?.teachingPlans||[]){
        for(const source of plan.sources||[])if(source.paperId?.startsWith('DOI:'))
          pairs.set(JSON.stringify(['teaching',plan.id,source.paperId]),source);
      }
      for(const set of records?.studySets||[]){
        for(const card of set.cards||[])if(card.source?.paperId?.startsWith('DOI:'))
          pairs.set(JSON.stringify(['revision',set.id,card.id,card.source.paperId]),card.source);
      }
      return pairs;
    };
    const existingLearning=learningDOIs(prior), nextLearning=learningDOIs(workspace);
    if((existingLearning.size||nextLearning.size)&&body.learningSourceVersion!==1)
      return json({error:'This tab cannot safely save DOI teaching or revision sources. Reload before saving; your account copy has not changed.',code:'LEARNING_SOURCE_CLIENT_RELOAD'},409);
    for(const [key,source] of nextLearning){
      if(!existingLearning.has(key))return json({error:'Adding DOI teaching and revision sources is paused. Existing records remain available.',code:'LEARNING_SOURCE_CREATION_PAUSED'},409);
      if(existingLearning.get(key).retracted===true)source.retracted=true;
    }
    const priorWarnings=new Set();
    for(const plan of prior?.teachingPlans||[])for(const source of plan.sources||[]){
      const id=learningSourceID(source);
      if(id?.startsWith('MED:')&&source.retracted===true)priorWarnings.add(JSON.stringify(['teaching',plan.id,id]));
    }
    for(const set of prior?.studySets||[])for(const card of set.cards||[]){
      const id=learningSourceID(card.source);
      if(id?.startsWith('MED:')&&card.source.retracted===true)priorWarnings.add(JSON.stringify(['revision',set.id,card.id,id]));
    }
    for(const plan of workspace.teachingPlans)for(const source of plan.sources)
      if(priorWarnings.has(JSON.stringify(['teaching',plan.id,learningSourceID(source)])))source.retracted=true;
    for(const set of workspace.studySets)for(const card of set.cards)
      if(priorWarnings.has(JSON.stringify(['revision',set.id,card.id,learningSourceID(card.source)])))card.source.retracted=true;
    const membership=await membershipFor(request,env);
    const violation=freeWorkspaceViolation(workspace,prior||{});
    if(violation&&!plusAccess(membership))return json({error:violation,code:'PLUS_REQUIRED'},402);
    if (!Array.isArray(body.workspace.appraisals) && prior?.appraisals?.length) return json({ error: 'This app tab is out of date. Export pending changes, then reload before saving appraisal records.' }, 409);
    if (!Array.isArray(body.workspace.teachingPlans) && prior?.teachingPlans?.length) return json({ error: 'This app tab is out of date. Export pending changes, then reload before saving teaching plans.' }, 409);
    if (!Array.isArray(body.workspace.studySets) && prior?.studySets?.length) return json({ error: 'This app tab is out of date. Export pending changes, then reload before saving revision cards.' }, 409);
    for (const reflection of workspace.reflections) {
      const raw = body.workspace.reflections.find(r => r.id === reflection.id);
      const old = prior?.reflections?.find(r => r.id === reflection.id);
      if (old?.followUpDate && !Object.hasOwn(raw,'followUpDate') && old.followUpDate < reflection.date) return json({ error: 'This activity has a newer follow-up record. Reload the app before changing its date.' }, 409);
      if ((old?.paperId===reflection.paperId&&old?.sourceRetracted) || prior?.saved?.some(p => p.id === reflection.paperId && p.retracted) || prior?.appraisals?.some(a => a.id === reflection.appraisalId && a.paperId===reflection.paperId && a.sourceRetracted)) reflection.sourceRetracted = true;
      if (old) for (const key of ['outcome','followUpDate']) if (!Object.hasOwn(raw,key)) reflection[key] = old[key] || '';
    }
    // Retain historical source warnings when an older tab omits them or removes its library copy.
    for (const appraisal of workspace.appraisals) {
      if (prior?.appraisals?.some(a => a.id === appraisal.id && a.paperId===appraisal.paperId && a.sourceRetracted) || prior?.saved?.some(p => p.id === appraisal.paperId && p.retracted)) appraisal.sourceRetracted = true;
    }
    for (const paper of workspace.saved) {
      const old = prior?.saved?.find(p => p.id === paper.id);
      if (!paper.abstractSource && old?.abstractSource && paper.abstract === old.abstract) {
        for (const key of ['abstractSource', 'abstractStatus', 'abstractRetrievedAt', 'abstractCopyright']) paper[key] = old[key];
      }
    }
    retainWorkspaceSourceWarnings(workspace,prior);
    const data = JSON.stringify(workspace), updatedAt = new Date().toISOString();
    if (!storageWriteAllowed(data,current?.data,owner,updatedAt)) return json({ error: capacityMessage, code:'WORKSPACE_CAPACITY' }, 413);
    // Over-cap new identities require live entitlement at the same database
    // statement that creates/updates the workspace. Never rely on a stale
    // asynchronous membership read or the worker clock for final admission.
    // Existing records below or above the Free cap remain editable.
    const livePlus=Boolean(violation&&membership.kind!=='owner');
    const clock="CAST(strftime('%s','now') AS INTEGER)*1000+CAST(substr(strftime('%f','now'),4,3) AS INTEGER)";
    const plusGuard=livePlus?` AND EXISTS (SELECT 1 FROM memberships WHERE owner_id=? AND risk_hold=0 AND (COALESCE(paid_until,0)>${clock} OR COALESCE(trial_ends_at,0)>${clock}))`:'';
    const extra=livePlus?[owner]:[];
    const result = body.revision === 0
      ? await (env.ACCOUNT_MODE==='multi'
        ? env.DB.prepare(`INSERT INTO workspaces (owner_id, data, revision, updated_at)
            SELECT id, ?, 1, ? FROM accounts WHERE id = ? AND disabled_at IS NULL${plusGuard}
            ON CONFLICT(owner_id) DO NOTHING RETURNING revision`).bind(data,updatedAt,owner,...extra)
        : livePlus
          ? env.DB.prepare(`INSERT INTO workspaces (owner_id, data, revision, updated_at) SELECT ?, ?, 1, ? WHERE 1=1${plusGuard} ON CONFLICT(owner_id) DO NOTHING RETURNING revision`).bind(owner,data,updatedAt,...extra)
          : env.DB.prepare('INSERT INTO workspaces (owner_id, data, revision, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(owner_id) DO NOTHING RETURNING revision').bind(owner,data,updatedAt)).first()
      : await (env.ACCOUNT_MODE==='multi'
        ? env.DB.prepare(`UPDATE workspaces SET data = ?, revision = revision + 1, updated_at = ? WHERE owner_id = ? AND revision = ?
            AND EXISTS (SELECT 1 FROM accounts WHERE id = workspaces.owner_id AND disabled_at IS NULL)${plusGuard} RETURNING revision`)
        : env.DB.prepare(`UPDATE workspaces SET data = ?, revision = revision + 1, updated_at = ? WHERE owner_id = ? AND revision = ?${plusGuard} RETURNING revision`))
        .bind(data,updatedAt,owner,body.revision,...extra).first();
    if (!result) return json({ error: livePlus?'This workspace or membership changed. Your pending changes have been kept.':'This workspace changed on another device. Your pending changes have been kept.' }, 409);
    return json({ revision: result.revision, updatedAt });
  } catch { return json({ error: 'Account storage could not complete this request. Your local changes have been kept.' }, 503); }
}
