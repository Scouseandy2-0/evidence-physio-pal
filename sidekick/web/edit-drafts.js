// Unsubmitted or rejected edits stay in memory, separate from the last accepted workspace.
const sameValue=(left,right)=>JSON.stringify(left)===JSON.stringify(right);
export class EditDrafts {
  constructor(){this.entries=new Map();}
  get size(){return this.entries.size;}
  has(key){return this.entries.has(key);}
  stage(key,record,fields){
    const entry=this.entries.get(key)||{base:{},fields:{},error:''};
    for(const [field,value] of Object.entries(fields)){
      if(sameValue(value,record[field])){delete entry.base[field];delete entry.fields[field];continue;}
      if(!Object.hasOwn(entry.base,field))entry.base[field]=record[field];
      entry.fields[field]=value;
    }
    if(Object.keys(entry.fields).length)this.entries.set(key,entry);else this.entries.delete(key);
    return this.view(key,record);
  }
  view(key,record){return {...record,...this.entries.get(key)?.fields};}
  attempt(key,record,commit){
    const entry=this.entries.get(key);if(!entry)return true;
    if(Object.entries(entry.base).some(([field,value])=>!sameValue(record[field],value))){entry.error='The saved record changed while this draft was open. Download your draft, then discard it and compare with the saved record.';return false;}
    try{
      if(!commit(this.view(key,record))){entry.error='These edits could not be queued. Check account saving, then retry. Your text is kept in this tab.';return false;}
      this.entries.delete(key);return true;
    }catch(error){entry.error=error.message||'These edits could not be queued.';return false;}
  }
  error(key){return this.entries.get(key)?.error||'';}
  forget(key){this.entries.delete(key);}
  clear(){this.entries.clear();}
  text(key){const entry=this.entries.get(key);return entry?['PhysioSidekick unsaved edit draft','Not confirmed by account saving. Keep patient-identifiable information out of this file.','',...Object.entries(entry.fields).map(([field,value])=>`${field}:\n${String(value)}`)].join('\n\n'):'';}
}
