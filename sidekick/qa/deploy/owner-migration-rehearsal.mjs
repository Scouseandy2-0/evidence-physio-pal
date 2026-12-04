var u={revision:"owner-schema-v1",steps:[{file:"0010_passkey_candidate.sql",sha256:"00047f7f5539cdc31503130199ce31e30d8dbaad1bfc243e177304f394fb02b2",statements:[`CREATE TABLE passkey_accounts (
 account_id TEXT PRIMARY KEY NOT NULL,
 user_handle TEXT NOT NULL UNIQUE,
 mode TEXT NOT NULL DEFAULT 'legacy' CHECK(mode IN ('legacy','passkey')),
 epoch INTEGER NOT NULL DEFAULT 0,
 recovery_hash TEXT,
 recovery_issued_at INTEGER,
 recovery_operation TEXT,
 created_at INTEGER NOT NULL
);`,`CREATE TABLE passkey_credentials (
 id TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL,
 public_key TEXT NOT NULL,
 counter INTEGER NOT NULL CHECK(counter >= 0),
 device_type TEXT NOT NULL,
 backed_up INTEGER NOT NULL CHECK(backed_up IN (0,1)),
 transports TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 last_used_at INTEGER
);`,"CREATE INDEX passkey_credentials_account ON passkey_credentials(account_id);",`CREATE TABLE passkey_challenges (
 id TEXT PRIMARY KEY NOT NULL,
 challenge TEXT NOT NULL UNIQUE,
 purpose TEXT NOT NULL CHECK(purpose IN ('register','login','reauth','invite')),
 account_id TEXT,
 session_hash TEXT,
 browser_hash TEXT NOT NULL,
 origin TEXT NOT NULL,
 rp_id TEXT NOT NULL,
 epoch INTEGER,
 payload TEXT,
 expires_at INTEGER NOT NULL
);`,"CREATE INDEX passkey_challenges_expiry ON passkey_challenges(expires_at);",`CREATE TABLE passkey_sessions (
 token_hash TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL,
 epoch INTEGER NOT NULL,
 level TEXT NOT NULL CHECK(level IN ('passkey','enroll','recover')),
 authenticated_at INTEGER NOT NULL,
 credential_id TEXT
);`,`CREATE TRIGGER passkey_credentials_limit BEFORE INSERT ON passkey_credentials
WHEN (SELECT COUNT(*) FROM passkey_credentials WHERE account_id=NEW.account_id) >= 8
BEGIN SELECT RAISE(ABORT,'PSK_PASSKEY_LIMIT'); END;`,`CREATE TRIGGER passkey_no_password_downgrade BEFORE UPDATE OF mode ON passkey_accounts
WHEN OLD.mode='passkey' AND NEW.mode!='passkey'
BEGIN SELECT RAISE(ABORT,'PSK_NO_PASSWORD_DOWNGRADE'); END;`,`CREATE TRIGGER passkey_account_security_change
AFTER UPDATE OF password_hash,email,role,disabled_at ON accounts
WHEN EXISTS(SELECT 1 FROM passkey_accounts WHERE account_id=NEW.id) AND
 (OLD.password_hash IS NOT NEW.password_hash OR OLD.email IS NOT NEW.email
 OR OLD.role IS NOT NEW.role OR OLD.disabled_at IS NOT NEW.disabled_at)
BEGIN
 UPDATE passkey_accounts SET epoch=epoch+1,recovery_hash=NULL,recovery_issued_at=NULL WHERE account_id=NEW.id;
 UPDATE account_sessions SET revoked_at=NEW.updated_at WHERE account_id=NEW.id AND revoked_at IS NULL;
 DELETE FROM passkey_challenges WHERE account_id=NEW.id;
END;`,`CREATE TRIGGER passkey_account_deleted AFTER DELETE ON accounts
BEGIN
 DELETE FROM passkey_credentials WHERE account_id=OLD.id;
 DELETE FROM passkey_challenges WHERE account_id=OLD.id;
 DELETE FROM passkey_sessions WHERE account_id=OLD.id;
 DELETE FROM passkey_accounts WHERE account_id=OLD.id;
END;`,`CREATE TRIGGER passkey_session_deleted AFTER DELETE ON account_sessions
BEGIN DELETE FROM passkey_sessions WHERE token_hash=OLD.token_hash; END;`],schema:[{type:"index",name:"passkey_challenges_expiry",tbl_name:"passkey_challenges",sql:"CREATE INDEX passkey_challenges_expiry ON passkey_challenges(expires_at)"},{type:"index",name:"passkey_credentials_account",tbl_name:"passkey_credentials",sql:"CREATE INDEX passkey_credentials_account ON passkey_credentials(account_id)"},{type:"table",name:"passkey_accounts",tbl_name:"passkey_accounts",sql:`CREATE TABLE passkey_accounts (
 account_id TEXT PRIMARY KEY NOT NULL,
 user_handle TEXT NOT NULL UNIQUE,
 mode TEXT NOT NULL DEFAULT 'legacy' CHECK(mode IN ('legacy','passkey')),
 epoch INTEGER NOT NULL DEFAULT 0,
 recovery_hash TEXT,
 recovery_issued_at INTEGER,
 recovery_operation TEXT,
 created_at INTEGER NOT NULL
)`},{type:"table",name:"passkey_challenges",tbl_name:"passkey_challenges",sql:`CREATE TABLE passkey_challenges (
 id TEXT PRIMARY KEY NOT NULL,
 challenge TEXT NOT NULL UNIQUE,
 purpose TEXT NOT NULL CHECK(purpose IN ('register','login','reauth','invite')),
 account_id TEXT,
 session_hash TEXT,
 browser_hash TEXT NOT NULL,
 origin TEXT NOT NULL,
 rp_id TEXT NOT NULL,
 epoch INTEGER,
 payload TEXT,
 expires_at INTEGER NOT NULL
)`},{type:"table",name:"passkey_credentials",tbl_name:"passkey_credentials",sql:`CREATE TABLE passkey_credentials (
 id TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL,
 public_key TEXT NOT NULL,
 counter INTEGER NOT NULL CHECK(counter >= 0),
 device_type TEXT NOT NULL,
 backed_up INTEGER NOT NULL CHECK(backed_up IN (0,1)),
 transports TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 last_used_at INTEGER
)`},{type:"table",name:"passkey_sessions",tbl_name:"passkey_sessions",sql:`CREATE TABLE passkey_sessions (
 token_hash TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL,
 epoch INTEGER NOT NULL,
 level TEXT NOT NULL CHECK(level IN ('passkey','enroll','recover')),
 authenticated_at INTEGER NOT NULL,
 credential_id TEXT
)`},{type:"trigger",name:"passkey_account_deleted",tbl_name:"accounts",sql:`CREATE TRIGGER passkey_account_deleted AFTER DELETE ON accounts
BEGIN
 DELETE FROM passkey_credentials WHERE account_id=OLD.id;
 DELETE FROM passkey_challenges WHERE account_id=OLD.id;
 DELETE FROM passkey_sessions WHERE account_id=OLD.id;
 DELETE FROM passkey_accounts WHERE account_id=OLD.id;
END`},{type:"trigger",name:"passkey_account_security_change",tbl_name:"accounts",sql:`CREATE TRIGGER passkey_account_security_change
AFTER UPDATE OF password_hash,email,role,disabled_at ON accounts
WHEN EXISTS(SELECT 1 FROM passkey_accounts WHERE account_id=NEW.id) AND
 (OLD.password_hash IS NOT NEW.password_hash OR OLD.email IS NOT NEW.email
 OR OLD.role IS NOT NEW.role OR OLD.disabled_at IS NOT NEW.disabled_at)
BEGIN
 UPDATE passkey_accounts SET epoch=epoch+1,recovery_hash=NULL,recovery_issued_at=NULL WHERE account_id=NEW.id;
 UPDATE account_sessions SET revoked_at=NEW.updated_at WHERE account_id=NEW.id AND revoked_at IS NULL;
 DELETE FROM passkey_challenges WHERE account_id=NEW.id;
END`},{type:"trigger",name:"passkey_credentials_limit",tbl_name:"passkey_credentials",sql:`CREATE TRIGGER passkey_credentials_limit BEFORE INSERT ON passkey_credentials
WHEN (SELECT COUNT(*) FROM passkey_credentials WHERE account_id=NEW.account_id) >= 8
BEGIN SELECT RAISE(ABORT,'PSK_PASSKEY_LIMIT'); END`},{type:"trigger",name:"passkey_no_password_downgrade",tbl_name:"passkey_accounts",sql:`CREATE TRIGGER passkey_no_password_downgrade BEFORE UPDATE OF mode ON passkey_accounts
WHEN OLD.mode='passkey' AND NEW.mode!='passkey'
BEGIN SELECT RAISE(ABORT,'PSK_NO_PASSWORD_DOWNGRADE'); END`},{type:"trigger",name:"passkey_session_deleted",tbl_name:"account_sessions",sql:`CREATE TRIGGER passkey_session_deleted AFTER DELETE ON account_sessions
BEGIN DELETE FROM passkey_sessions WHERE token_hash=OLD.token_hash; END`}]},{file:"0011_passkey_recovery_resume.sql",sha256:"56575fdcd4668556c2bba0eb462ac31d3f74343d4adf88f69443f25c79576fa1",statements:["ALTER TABLE passkey_accounts ADD COLUMN recovery_resume_hash TEXT;","ALTER TABLE passkey_accounts ADD COLUMN recovery_resume_until INTEGER;","DROP TRIGGER passkey_account_security_change;",`CREATE TRIGGER passkey_account_security_change
AFTER UPDATE OF password_hash,email,role,disabled_at ON accounts
WHEN EXISTS(SELECT 1 FROM passkey_accounts WHERE account_id=NEW.id) AND
 (OLD.password_hash IS NOT NEW.password_hash OR OLD.email IS NOT NEW.email
 OR OLD.role IS NOT NEW.role OR OLD.disabled_at IS NOT NEW.disabled_at)
BEGIN
 UPDATE passkey_accounts SET epoch=epoch+1,recovery_hash=NULL,recovery_issued_at=NULL,
   recovery_resume_hash=NULL,recovery_resume_until=NULL WHERE account_id=NEW.id;
 UPDATE account_sessions SET revoked_at=NEW.updated_at WHERE account_id=NEW.id AND revoked_at IS NULL;
 DELETE FROM passkey_challenges WHERE account_id=NEW.id;
END;`],schema:[{type:"index",name:"passkey_challenges_expiry",tbl_name:"passkey_challenges",sql:"CREATE INDEX passkey_challenges_expiry ON passkey_challenges(expires_at)"},{type:"index",name:"passkey_credentials_account",tbl_name:"passkey_credentials",sql:"CREATE INDEX passkey_credentials_account ON passkey_credentials(account_id)"},{type:"table",name:"passkey_accounts",tbl_name:"passkey_accounts",sql:`CREATE TABLE passkey_accounts (
 account_id TEXT PRIMARY KEY NOT NULL,
 user_handle TEXT NOT NULL UNIQUE,
 mode TEXT NOT NULL DEFAULT 'legacy' CHECK(mode IN ('legacy','passkey')),
 epoch INTEGER NOT NULL DEFAULT 0,
 recovery_hash TEXT,
 recovery_issued_at INTEGER,
 recovery_operation TEXT,
 created_at INTEGER NOT NULL
, recovery_resume_hash TEXT, recovery_resume_until INTEGER)`},{type:"table",name:"passkey_challenges",tbl_name:"passkey_challenges",sql:`CREATE TABLE passkey_challenges (
 id TEXT PRIMARY KEY NOT NULL,
 challenge TEXT NOT NULL UNIQUE,
 purpose TEXT NOT NULL CHECK(purpose IN ('register','login','reauth','invite')),
 account_id TEXT,
 session_hash TEXT,
 browser_hash TEXT NOT NULL,
 origin TEXT NOT NULL,
 rp_id TEXT NOT NULL,
 epoch INTEGER,
 payload TEXT,
 expires_at INTEGER NOT NULL
)`},{type:"table",name:"passkey_credentials",tbl_name:"passkey_credentials",sql:`CREATE TABLE passkey_credentials (
 id TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL,
 public_key TEXT NOT NULL,
 counter INTEGER NOT NULL CHECK(counter >= 0),
 device_type TEXT NOT NULL,
 backed_up INTEGER NOT NULL CHECK(backed_up IN (0,1)),
 transports TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 last_used_at INTEGER
)`},{type:"table",name:"passkey_sessions",tbl_name:"passkey_sessions",sql:`CREATE TABLE passkey_sessions (
 token_hash TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL,
 epoch INTEGER NOT NULL,
 level TEXT NOT NULL CHECK(level IN ('passkey','enroll','recover')),
 authenticated_at INTEGER NOT NULL,
 credential_id TEXT
)`},{type:"trigger",name:"passkey_account_deleted",tbl_name:"accounts",sql:`CREATE TRIGGER passkey_account_deleted AFTER DELETE ON accounts
BEGIN
 DELETE FROM passkey_credentials WHERE account_id=OLD.id;
 DELETE FROM passkey_challenges WHERE account_id=OLD.id;
 DELETE FROM passkey_sessions WHERE account_id=OLD.id;
 DELETE FROM passkey_accounts WHERE account_id=OLD.id;
END`},{type:"trigger",name:"passkey_account_security_change",tbl_name:"accounts",sql:`CREATE TRIGGER passkey_account_security_change
AFTER UPDATE OF password_hash,email,role,disabled_at ON accounts
WHEN EXISTS(SELECT 1 FROM passkey_accounts WHERE account_id=NEW.id) AND
 (OLD.password_hash IS NOT NEW.password_hash OR OLD.email IS NOT NEW.email
 OR OLD.role IS NOT NEW.role OR OLD.disabled_at IS NOT NEW.disabled_at)
BEGIN
 UPDATE passkey_accounts SET epoch=epoch+1,recovery_hash=NULL,recovery_issued_at=NULL,
   recovery_resume_hash=NULL,recovery_resume_until=NULL WHERE account_id=NEW.id;
 UPDATE account_sessions SET revoked_at=NEW.updated_at WHERE account_id=NEW.id AND revoked_at IS NULL;
 DELETE FROM passkey_challenges WHERE account_id=NEW.id;
END`},{type:"trigger",name:"passkey_credentials_limit",tbl_name:"passkey_credentials",sql:`CREATE TRIGGER passkey_credentials_limit BEFORE INSERT ON passkey_credentials
WHEN (SELECT COUNT(*) FROM passkey_credentials WHERE account_id=NEW.account_id) >= 8
BEGIN SELECT RAISE(ABORT,'PSK_PASSKEY_LIMIT'); END`},{type:"trigger",name:"passkey_no_password_downgrade",tbl_name:"passkey_accounts",sql:`CREATE TRIGGER passkey_no_password_downgrade BEFORE UPDATE OF mode ON passkey_accounts
WHEN OLD.mode='passkey' AND NEW.mode!='passkey'
BEGIN SELECT RAISE(ABORT,'PSK_NO_PASSWORD_DOWNGRADE'); END`},{type:"trigger",name:"passkey_session_deleted",tbl_name:"account_sessions",sql:`CREATE TRIGGER passkey_session_deleted AFTER DELETE ON account_sessions
BEGIN DELETE FROM passkey_sessions WHERE token_hash=OLD.token_hash; END`}]}],rejectedMigrations:["0009_password_rehash.sql","0012_passkey_assistance.sql"],mainApplyAllowed:!1};var m=e=>e.replace(/[\s`";]+/g,"").toLowerCase(),k=async e=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(e))),a=>a.toString(16).padStart(2,"0")).join("");function O(e,a=""){if(a&&!/^owner_migration_r1_$/.test(a))throw Error("Unreviewed namespace");let s=new Set(["accounts","account_sessions","journal",...e.steps.flatMap(c=>c.schema.flatMap(E=>[E.name,E.tbl_name]))]),t=c=>c.replace(/\b[a-zA-Z_][a-zA-Z_0-9]*\b/g,E=>s.has(E)?a+E:E);return{...e,steps:e.steps.map(c=>({...c,statements:c.statements.map(t),schema:c.schema.map(E=>({...E,name:t(E.name),tbl_name:t(E.tbl_name),sql:t(E.sql)}))}))}}async function N(e,a,s=""){let t=s+"journal",E=await e.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").bind(t).first()?(await e.prepare("SELECT file,sha256 FROM "+t+" ORDER BY position").all()).results:[];if(E.length>a.steps.length||E.some((d,_)=>d.file!==a.steps[_].file||d.sha256!==a.steps[_].sha256))throw Error("Migration journal differs");let T=s+"passkey_*",p=(await e.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name GLOB ? ORDER BY type,name").bind(T).all()).results,o=E.length?a.steps[E.length-1].schema:[],R=d=>d.map(_=>[_.type,_.name,_.tbl_name,m(_.sql)]);if(JSON.stringify(R(p))!==JSON.stringify(R(o)))throw Error("Migration schema differs");return{completed:E.length,remaining:a.steps.length-E.length}}async function i(e,a,{prefix:s="",fault:t=!1,allowMain:c=!1}={}){if(!s&&!c||s!=="owner_migration_r1_")throw Error("Main migration execution is disabled");let E=await N(e,a,s);if(!E.remaining)return{completed:E.completed,changed:!1};let T=a.steps[E.completed],p=[e.prepare("CREATE TABLE IF NOT EXISTS "+s+"journal(position INTEGER PRIMARY KEY,file TEXT NOT NULL UNIQUE,sha256 TEXT NOT NULL)"),...T.statements.map(o=>e.prepare(o)),e.prepare("INSERT INTO "+s+"journal VALUES(?,?,?)").bind(E.completed,T.file,T.sha256)];return t&&p.push(e.prepare("INSERT INTO "+s+"forced_missing_table VALUES(1)")),await e.batch(p),{...await N(e,a,s),changed:!0}}async function L(e){let a=["accounts","account_sessions","workspaces","passkey_accounts","passkey_credentials","passkey_sessions","passkey_challenges"],s=[];for(let t of a){let c=(await e.prepare("SELECT * FROM "+t+" ORDER BY 1").all()).results;s.push([t,c])}return k(JSON.stringify(s))}var n="owner_migration_r1_",r=(e,a)=>{if(!e)throw Error(a)};async function l(e,a){let s=!1;try{await e()}catch{s=!0}r(s,a)}async function y(e,a){let s=O(a,n),t=[],c=await L(e),E=await e.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name GLOB 'owner_migration_r1_*'").first();r(E.n===0,"Rehearsal namespace occupied; preserve it for inspection"),await e.batch([e.prepare("CREATE TABLE "+n+"accounts(id TEXT PRIMARY KEY,password_hash TEXT,email TEXT,role TEXT,disabled_at INTEGER,updated_at INTEGER)"),e.prepare("CREATE TABLE "+n+"account_sessions(token_hash TEXT PRIMARY KEY,account_id TEXT,revoked_at INTEGER)"),e.prepare("CREATE TABLE "+n+"workspaces(owner_id TEXT PRIMARY KEY,data TEXT)"),e.prepare("INSERT INTO "+n+"accounts VALUES('fictional-owner','unchanged','fiction@example.invalid','owner',NULL,1)"),e.prepare("INSERT INTO "+n+"account_sessions VALUES('fictional-session','fictional-owner',NULL)"),e.prepare("INSERT INTO "+n+"workspaces VALUES('fictional-owner','fictional-record')")]);let T=JSON.stringify(await e.prepare("SELECT * FROM "+n+"accounts").first());await l(()=>i(e,s,{prefix:n,fault:!0}),"First D1 batch must roll back"),r((await N(e,s,n)).completed===0,"First migration partial state"),t.push("0010 schema and journal roll back atomically on interruption"),r((await i(e,s,{prefix:n})).completed===1,"0010 completion"),t.push("0010 additive schema and hash journal commit together"),await l(()=>i(e,s,{prefix:n,fault:!0}),"Second D1 batch must roll back"),r((await N(e,s,n)).completed===1,"0011 partial state"),t.push("0011 ALTER and trigger replacement roll back without losing 0010"),r((await i(e,s,{prefix:n})).completed===2,"0011 completion"),t.push("Fresh invocation resumes only the next exact pinned migration"),r((await i(e,s,{prefix:n})).changed===!1,"Replay changed schema"),t.push("Completed journal replay is a no-op"),await e.prepare("UPDATE "+n+"journal SET sha256='unexpected' WHERE position=1").run(),await l(()=>i(e,s,{prefix:n}),"Journal drift accepted"),await e.prepare("UPDATE "+n+"journal SET sha256=? WHERE position=1").bind(s.steps[1].sha256).run(),t.push("Unknown journal checksum is refused"),await e.prepare("CREATE INDEX "+n+"passkey_unreviewed ON "+n+"passkey_accounts(epoch)").run(),await l(()=>i(e,s,{prefix:n}),"Schema drift accepted"),await e.prepare("DROP INDEX "+n+"passkey_unreviewed").run(),t.push("Unexpected schema object is refused"),r(JSON.stringify(await e.prepare("SELECT * FROM "+n+"accounts").first())===T,"Legacy account mutated"),r((await e.prepare("SELECT data FROM "+n+"workspaces").first()).data==="fictional-record","Workspace mutated"),r((await e.prepare("SELECT revoked_at FROM "+n+"account_sessions").first()).revoked_at===null,"Session mutated"),t.push("Additive migration preserves fictional credentials, sessions and records"),await e.prepare("INSERT INTO "+n+"passkey_accounts(account_id,user_handle,mode,created_at) VALUES('fictional-owner','fictional-handle','passkey',1)").run(),await l(()=>e.prepare("UPDATE "+n+"passkey_accounts SET mode='legacy'").run(),"Password downgrade accepted"),t.push("Passkey downgrade trigger still refuses legacy policy");let p=["passkey_sessions","passkey_challenges","passkey_credentials","passkey_accounts","account_sessions","accounts","workspaces","journal"];return await e.batch(p.map(o=>e.prepare("DROP TABLE "+n+o))),r((await e.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name GLOB 'owner_migration_r1_*'").first()).n===0,"Cleanup incomplete"),r(await L(e)===c,"Unrelated QA state changed"),t.push("Only owned fictional objects removed; unrelated QA state unchanged"),{revision:"owner-schema-r1",passed:!0,checks:t.length,details:t,namespaceClean:!0,unrelatedQaStatePreserved:!0,migrationFiles:a.steps.map(o=>({file:o.file,sha256:o.sha256})),mainChanged:!1,scope:"Exact 0010/0011 SQL with identifier-only namespacing on existing disposable D1. No main migration, provider restore, app/device retest or message."}}var I=e=>e.PHYSIOSIDEKICK_QA_ONLY==="disposable-signin-v1"&&e.ACCOUNT_MODE==="multi"&&e.PLUS_BILLING_ENABLED==="false"&&e.PLUS_MERCHANT_READY==="false"&&typeof e.QA_SECRET=="string"&&e.QA_SECRET.length>=43,D={async scheduled(e,a){if(!I(a))throw Error("Disposable target refused");if(await a.DB.prepare("CREATE TABLE IF NOT EXISTS owner_schema_rehearsal_receipts(revision TEXT PRIMARY KEY,report TEXT NOT NULL)").run(),await a.DB.prepare("SELECT revision FROM owner_schema_rehearsal_receipts WHERE revision='owner-schema-r1'").first())return;let s=await y(a.DB,u);await a.DB.prepare("INSERT INTO owner_schema_rehearsal_receipts VALUES(?,?)").bind(s.revision,JSON.stringify(s)).run()},async fetch(){return new Response("Disposable schema rehearsal only. No enrollment or sign-in is available here.",{status:503,headers:{"cache-control":"no-store","x-robots-tag":"noindex, nofollow"}})}};export{D as default};
