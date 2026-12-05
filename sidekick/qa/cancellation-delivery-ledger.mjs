// Fictional, local delivery rehearsal. No provider or network access.
const states=['attempted','accepted','received','uncertain'];
const guard=(condition,code)=>{if(!condition)throw Error(code);};
export const fixtureRun=value=>typeof value==='string'&&/^[a-f0-9]{24}$/.test(value);

export function setupFictionalLedger(db){
 db.exec(`CREATE TABLE IF NOT EXISTS notice_delivery_drill (
  run TEXT PRIMARY KEY,
  state TEXT NOT NULL CHECK (state IN ('attempted','accepted','received','uncertain'))
 );`);
}

export function createFictionalDelivery(db,run){
 guard(fixtureRun(run),'INVALID_QA_FIXTURE');
 const transition=(from,to)=>db.prepare('UPDATE notice_delivery_drill SET state=? WHERE run=? AND state=? RETURNING state').get(to,run,from)?.state;
 const get=()=>db.prepare('SELECT state FROM notice_delivery_drill WHERE run=?').get(run)?.state;
 return {
  attempt(){
   guard(!!db.prepare("INSERT INTO notice_delivery_drill VALUES (?,'attempted') ON CONFLICT(run) DO NOTHING RETURNING state").get(run),
    'QA_SEND_ALREADY_ATTEMPTED_DO_NOT_RETRY');
   return 'attempted';
  },
  recordProviderOutcome(outcome){
   guard(outcome==='accepted'||outcome==='uncertain','QA_PROVIDER_OUTCOME_INVALID');
   guard(transition('attempted',outcome)===outcome,'QA_PROVIDER_OUTCOME_CONFLICT');
   return outcome;
  },
  recordIndependentReceipt(){
   guard(transition('accepted','received')==='received','QA_PROVIDER_ACCEPTANCE_REQUIRED');
   return 'received';
  },
  status(){return get()??'not_attempted';}
 };
}

export function auditFictionalDelivery(db,run){
 guard(fixtureRun(run),'INVALID_QA_FIXTURE');
 const status=db.prepare('SELECT state FROM notice_delivery_drill WHERE run=?').get(run)?.state??'not_attempted';
 guard(status==='not_attempted'||states.includes(status),'QA_LEDGER_STATE_INVALID');
 return {
  evidence:'fictional-local-only',
  status,
  attemptRecorded:status!=='not_attempted',
  providerAccepted:status==='accepted'||status==='received',
  independentReceipt:status==='received',
  reviewBeforeRetry:status==='attempted'||status==='uncertain',
  liveReleaseReady:false
 };
}
