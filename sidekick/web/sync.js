import { validateWorkspace, mergeWorkspaces, hasRecords, emptyWorkspace } from './workspace-data.js';

function recoverySnapshot(snapshot,rawDeviceCache) {
  return snapshot&&typeof snapshot==='object' ? structuredClone(snapshot) : {
    recoveryReason:'The device cache contains an invalid snapshot. Keep this original text for recovery; this is not an import-ready workspace.',
    rawDeviceCache
  };
}

export class WorkspaceSync {
  #parked=new Map();
  constructor({ onData, onStatus, storage = globalThis.localStorage, fetcher = (...args) => globalThis.fetch(...args), legacy = null, delay = 600 }) {
    Object.assign(this, { onData, onStatus, storage, fetcher, legacy, delay });
    this.status = 'loading'; this.account = null; this.revision = 0; this.pending = null; this.pendingBaseRevision = null; this.inflight = null; this.sequence = 0; this.timer = null; this.error = ''; this.updatedAt = null;
  }
  emit(status, error = '') { this.status = status; this.error = error; this.onStatus(this); }
  read(key) { try { return JSON.parse(this.storage.getItem(key)); } catch { return null; } }
  write(key,value) { try { this.storage.setItem(key,JSON.stringify(value)); return true; } catch { return false; } }
  get cacheFailed() { return !!(this.cacheReadBlocked||this.cacheWriteFailed||this.cacheCleanupFailed||this.cacheMarkerFailed); }
  get key() { return `physiosidekick.account.${this.account.id}`; }
  cacheSnapshot() {
    // The cache revision belongs to the pending snapshot, not simply the
    // most recently seen account response. Reload must keep genuine conflicts.
    return {revision:this.pending ? this.pendingBaseRevision : this.revision,
      pending:this.pending,invalidPending:this.invalidPending||null};
  }
  cache() {
    if(this.cacheReadBlocked)return;
    this.cacheWriteFailed=!this.write(this.key,this.cacheSnapshot());
  }
  #detachAccount() {
    // The durable snapshot remains in its old account key. Also park the tab
    // copy in memory in case the browser refused the storage write.
    if(this.account&&(this.pending||this.invalidPending))this.#parked.set(this.account.id,this.cacheSnapshot());
    clearTimeout(this.timer);
    this.account=null;this.membership=null;this.pending=null;this.pendingBaseRevision=null;this.invalidPending=null;
    this.recoveryRequired=false;this.cacheReadBlocked=false;this.cacheWriteFailed=false;this.cacheCleanupFailed=false;this.cacheMarkerFailed=false;
    this.revision=0;this.updatedAt=null;this.needsImport=false;this.sequence++;
    this.onData(emptyWorkspace());
  }
  async request(method = 'GET', body) {
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await this.fetcher('/api/workspace', { method, signal: controller.signal, credentials: 'same-origin', headers: { 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(method==='PUT'?{...body,doiWorkspaceVersion:1,learningSourceVersion:1}:body) } : {}) });
      const data = await response.json();
      if (!response.ok) { const error = new Error(data.error || 'Account storage is unavailable.'); error.status = response.status; error.code=data.code; throw error; }
      return data;
    } catch (e) { if (e.name === 'AbortError') throw new Error('Account storage took too long. Pending changes remain on this device.'); throw e; }
    finally { clearTimeout(timer); }
  }
  init() {
    if(this.initTask)return this.initTask;
    if(this.inflight||this.refreshing||this.combining||this.replacing)return Promise.resolve();
    this.initTask=this.initialize().finally(()=>{this.initTask=null;});
    return this.initTask;
  }
  async initialize() {
    this.signInRequired = false;
    try {
      const data = await this.request();
      if (!data.account?.id || !Number.isSafeInteger(data.revision) || data.revision < 0) throw new Error('Unexpected account response.');
      const remote = validateWorkspace(data.workspace);
      if(this.account?.id===data.account.id&&data.revision<this.revision)
        throw new Error('The account returned an older version. Your device changes remain; try the connection again.');
      if(this.account&&this.account.id!==data.account.id)this.#detachAccount();
      this.membership = data.membership || {kind:'free'}; this.account = data.account; this.revision = data.revision; this.updatedAt = data.updatedAt;
      const parked=this.#parked.get(this.account.id);
      // A reconnect can run on the same account after localStorage refused
      // to save an edit. Disk is not authoritative over the open tab.
      const inTab=(this.pending||this.invalidPending) ? this.cacheSnapshot() : null;
      const held=inTab||parked;
      // Multiple retries must not nest the same raw recovery copy indefinitely
      // when browser storage remains full.
      const alreadyHeld=raw=>!held?.pending&&held?.invalidPending?.rawDeviceCache===raw;
      let rawCache=null,cached=null,restoredFromTab=false;
      try { rawCache=this.storage.getItem(this.key); }
      catch {
        // An exception is not an empty cache. Do not let later edits or a
        // recovery action overwrite unknown records before we can read them.
        this.cacheReadBlocked=true;this.recoveryRequired=true;
        this.onData(remote);
        this.emit('error','This browser could not check for an earlier recovery copy. Account records are visible, but editing is paused. Retry the storage check before making changes.');
        return;
      }
      if(this.cacheReadBlocked){this.cacheReadBlocked=false;this.recoveryRequired=false;}
      try {
        cached = rawCache === null ? null : JSON.parse(rawCache);
        if (cached !== null && (typeof cached !== 'object' || Array.isArray(cached) || !Number.isSafeInteger(cached.revision) || cached.revision < 0)) throw new Error('Unexpected cache envelope');
        if (rawCache !== null && cached === null) throw new Error('Unexpected null cache');
      } catch {
        this.invalidPending = alreadyHeld(rawCache) ? held.invalidPending : { recoveryReason: 'The device cache could not be parsed. Keep this original text for recovery; this is not an import-ready workspace.', rawDeviceCache: rawCache,
          ...(held?{inTabDeviceCache:held}:{}) };
        if(parked)this.#parked.delete(this.account.id);
        this.pending=null;this.pendingBaseRevision=null;clearTimeout(this.timer);
        this.recoveryRequired = true; this.cache(); this.onData(remote);
        this.emit('error', 'The device recovery cache could not be read. Account records are shown unchanged. Export the recovery copy and review recovery options before editing.'); return;
      }
      if(held){
        this.#parked.delete(this.account.id);
        const persisted=cached&&(cached.pending!=null||cached.invalidPending!=null)
          ? {revision:cached.revision,pending:cached.pending??null,invalidPending:cached.invalidPending??null}:null;
        if(persisted&&!alreadyHeld(rawCache)&&JSON.stringify(persisted)!==JSON.stringify(held)){
          this.pending=null;this.pendingBaseRevision=null;clearTimeout(this.timer);
          this.invalidPending={recoveryReason:'Two device recovery copies were found. Keep both originals for review; this is not an import-ready workspace.',
            rawDeviceCache:rawCache,inTabDeviceCache:held};
          this.recoveryRequired=true;this.cache();this.onData(remote);
          this.emit('error','Two different device recovery copies need review. Export both from Backups & privacy before continuing.');
          return;
        }
        restoredFromTab=!persisted;
        cached=held;
      }
      if (cached?.invalidPending != null) {
        this.invalidPending = recoverySnapshot(cached.invalidPending,rawCache); this.recoveryRequired = true;
        // A failed later edit can coexist with an earlier, valid pending
        // snapshot. Keep both; a corrected import is allowed to merge that
        // earlier work but neither copy may auto-upload during recovery.
        if(cached.pending != null){
          try { this.pending=validateWorkspace(cached.pending); this.pendingBaseRevision=cached.revision; }
          catch { this.pending=null; this.pendingBaseRevision=null; this.invalidPending=recoverySnapshot(null,rawCache); }
        }
        if(restoredFromTab)this.cache();
        this.onData(remote); this.emit('error', 'A previous device version failed validation. Export it from Backups & privacy before correcting and importing it. The account copy is unchanged.'); return;
      }
      if (cached?.pending != null) {
        try { this.pending = validateWorkspace(cached.pending); this.pendingBaseRevision=cached.revision; }
        catch {
          // Keep the failed device snapshot exportable; never upload it or hide valid account records.
          this.pending = null; this.pendingBaseRevision=null; this.invalidPending = recoverySnapshot(cached.pending,rawCache); this.recoveryRequired = true;
          this.cache(); this.onData(remote);
          this.emit('error', 'A pending device copy failed validation. Your account records are shown unchanged. Export the device recovery copy from Backups & privacy before correcting and importing it, or review recovery options to use the account version.');
          return;
        }
        // A write can commit before the browser loses its acknowledgement.
        // Only identical validated records on a newer account revision can
        // confirm the device copy without writing or merging anything.
        if(this.revision>this.pendingBaseRevision&&JSON.stringify(remote)===JSON.stringify(this.pending)){
          this.pending=null;this.pendingBaseRevision=null;this.cache();
          this.onData(remote);this.emit('saved');this.checkLegacy();return;
        }
        if(restoredFromTab)this.cache();
        this.onData(this.pending);
        if (this.pendingBaseRevision !== this.revision) { this.emit('conflict', 'The account and device recovery versions differ. Your pending version is kept here.'); return; }
        this.emit('pending'); await this.flush();
      } else { this.onData(remote); this.emit('saved'); }
      this.checkLegacy();
    } catch (e) { this.signInRequired = !this.account && e.status === 401; this.emit(this.account ? 'offline' : 'unavailable', e.message); }
  }
  checkLegacy() {
    if (!this.legacy || !hasRecords(this.legacy)) return;
    const fingerprint = JSON.stringify(this.legacy);
    if (this.read(`${this.key}.imported`) !== fingerprint) this.needsImport = true;
    this.onStatus(this);
  }
  queue(workspace, { recovering = false } = {}) {
    if (!this.account || this.replacing || this.cacheReadBlocked) return false;
    if (this.recoveryRequired && !recovering) { this.emit('error', 'Workspace editing is paused to protect a recovered device copy. Export it and review recovery options before continuing.'); return false; }
    try {
      const next=validateWorkspace(workspace);
      if(!this.pending)this.pendingBaseRevision=this.revision;
      this.pending=next; this.invalidPending = null; this.recoveryRequired = false; this.sequence++;
      this.cache();
      if (this.status === 'conflict') { this.onStatus(this); return true; }
      this.emit('pending'); clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), this.delay); return true;
    } catch (e) {
      clearTimeout(this.timer); this.sequence++; this.invalidPending = structuredClone(workspace);
      this.cache();
      this.emit('error', `${e.message} Export this device’s version from Backups & privacy; the account copy has not been replaced.`); return false;
    }
  }
  async flush() {
    clearTimeout(this.timer);
    if (this.inflight) return this.inflight;
    if (this.refreshing || this.combining || this.replacing || this.cacheReadBlocked) return;
    if (!this.pending || !this.account || this.invalidPending || this.status === 'conflict') return;
    if(this.pendingBaseRevision!==this.revision){
      this.emit('conflict','The account and device recovery versions differ. Your pending version is kept here.');
      return;
    }
    const sequence = this.sequence, snapshot = this.pending, revision = this.pendingBaseRevision;
    this.emit('saving');
    this.inflight = (async () => {
      try {
        const data = await this.request('PUT', { revision, accountId: this.account.id, workspace: snapshot });
        if (data.revision !== revision + 1 || typeof data.updatedAt !== 'string' || !Number.isFinite(Date.parse(data.updatedAt))) throw new Error('Account saving was not confirmed. Your pending changes remain on this device.');
        this.revision = data.revision; this.updatedAt = data.updatedAt;
        // A confirmed PUT advances the base of any edit queued on this
        // same device while that exact snapshot was being saved.
        this.pendingBaseRevision=data.revision;
        if (this.invalidPending) { this.cache(); this.emit('error', 'This device has an invalid edit. Export it from Backups & privacy before correcting it.'); }
        else if (this.sequence === sequence) { this.pending = null; this.pendingBaseRevision=null; this.cache(); this.emit('saved'); }
        else { this.cache(); this.emit('pending'); }
      } catch (e) { this.emit(e.status === 409 ? 'conflict' : e.status===413&&e.code==='WORKSPACE_CAPACITY'?'capacity':'offline', e.message); }
      finally { this.inflight = null; }
    })();
    await this.inflight;
    if (this.pending && this.status === 'pending') return this.flush();
  }
  refresh() {
    if(this.cacheReadBlocked||this.initTask)return this.init();
    if (this.replacing) return Promise.resolve();
    if (this.refreshTask) return this.refreshTask;
    if (this.combining) return Promise.resolve();
    this.refreshTask = this.refreshAccount().finally(() => { this.refreshTask = null; });
    return this.refreshTask;
  }
  async refreshAccount() {
    if (this.invalidPending) { this.onStatus(this); return; }
    if (this.pending) { await this.flush(); if (this.pending) return; }
    const old = this.status, sequence = this.sequence, revision = this.revision;
    this.refreshing = true; this.emit('loading');
    try {
      const data = await this.request();
      if (data.account?.id !== this.account?.id) { this.#detachAccount(); this.emit('unavailable','The signed-in account changed. Retry the connection to continue.'); return; }
      this.membership=data.membership||{kind:'free'};
      if (!Number.isSafeInteger(data.revision) || data.revision < revision) throw new Error('The account refresh could not be verified. Your device version is unchanged.');
      const remote = validateWorkspace(data.workspace);
      if (this.invalidPending) { this.emit('error', 'This device has an invalid edit. Export it from Backups & privacy before correcting it.'); return; }
      if (this.sequence !== sequence || this.pending) {
        // A delayed read must never replace edits made while it was in flight.
        if (data.revision !== revision) this.emit('conflict', 'Another device changed these records while you were editing. Your pending version is kept here.');
        else this.emit('pending');
      } else {
        this.revision = data.revision; this.updatedAt = data.updatedAt; this.onData(remote); this.emit('saved'); this.checkLegacy();
      }
    } catch (e) { this.emit(old === 'conflict' ? old : 'offline', e.message); }
    finally { this.refreshing = false; }
    if (this.pending && this.status === 'pending') await this.flush();
  }
  async combine(device = this.pending, importing = false, acknowledgeLegacy = importing) {
    if (!this.account || !device || this.inflight || this.refreshTask || this.initTask || this.combining || this.replacing || this.cacheReadBlocked) return;
    const sequence = this.sequence, invalidBefore = this.invalidPending;
    this.combining = true;
    this.emit('loading');
    try {
      const data = await this.request();
      if (data.account?.id !== this.account.id) { this.#detachAccount(); this.emit('unavailable','The signed-in account changed. Retry the connection to continue.'); return; }
      this.membership=data.membership||{kind:'free'};
      if (this.sequence !== sequence || this.invalidPending !== invalidBefore) throw new Error('This device changed during recovery. Your new changes are kept here. Review recovery options again.');
      if (invalidBefore && !importing) throw new Error('Export and correct the invalid device version, then import that corrected backup.');
      if (!Number.isSafeInteger(data.revision) || data.revision < this.revision) throw new Error('The account version could not be verified. Keep your recovery file and retry.');
      const base = importing && this.pending && this.pending !== device ? mergeWorkspaces(data.workspace, this.pending) : data.workspace;
      const merged = mergeWorkspaces(base, device);
      // Only the explicit merge above may rebase a conflicted pending copy.
      this.revision = data.revision; this.pendingBaseRevision=data.revision;
      this.emit('pending'); if(!this.queue(merged, { recovering: importing }))return; this.onData(merged); this.combining = false; await this.flush();
      if (acknowledgeLegacy && importing && this.status === 'saved' && !this.pending && !this.invalidPending) { this.needsImport = false; this.cacheMarkerFailed=!this.write(`${this.key}.imported`,JSON.stringify(this.legacy)); this.onStatus(this); }
    } catch (e) { this.emit('conflict', e.message); }
    finally { this.combining = false; this.onStatus(this); }
  }
  async replaceRecords(mode, confirmation) {
    if (!['clear', 'account'].includes(mode)) return false;
    if (!this.account || this.replacing || this.inflight || this.refreshTask || this.initTask || this.combining || this.refreshing || this.cacheReadBlocked) return false;
    // The confirmation belongs to a particular device version, not a later edit.
    if (confirmation?.revision !== this.revision || confirmation?.sequence !== this.sequence) return false;
    if (mode === 'clear' && (this.status !== 'saved' || this.pending || this.invalidPending)) return false;
    const accountId = this.account.id, revision = this.revision, oldStatus = this.status;
    this.replacing = true; clearTimeout(this.timer); this.emit('loading');
    try {
      let data, records;
      if (mode === 'clear') {
        // Keep a monotonically increasing revision so stale devices cannot re-create records.
        data = await this.request('PUT', { accountId, revision, workspace: emptyWorkspace() });
        if (data.revision !== revision + 1 || !Number.isFinite(Date.parse(data.updatedAt))) throw new Error('Clearing was not confirmed. Refresh the account to check its current records before trying again.');
        records = emptyWorkspace();
      } else {
        data = await this.request();
        if (data.account?.id !== accountId || !Number.isSafeInteger(data.revision) || data.revision < revision) throw new Error('The account version could not be verified. Your device version is kept.');
        records = validateWorkspace(data.workspace);
      }
      this.revision = data.revision; this.updatedAt = data.updatedAt;
      this.pending = null; this.pendingBaseRevision=null; this.invalidPending = null; this.recoveryRequired = false; this.sequence++;
      if (mode === 'clear') {
        this.legacy = null; this.needsImport = false;
        try { this.storage.removeItem(this.key); this.storage.removeItem(`${this.key}.imported`); this.storage.removeItem('physiosidekick.workspace.v1'); this.cacheCleanupFailed=false; }
        catch { this.cacheCleanupFailed = true; }
      }
      this.cache(); this.onData(records); this.emit('saved'); return true;
    } catch (error) {
      this.emit(error.status === 409 || oldStatus === 'conflict' ? 'conflict' : 'offline', error.message);
      return false;
    } finally { this.replacing = false; this.onStatus(this); }
  }
}
