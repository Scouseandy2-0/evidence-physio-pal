import { validateWorkspace } from './workspace-data.js';
export const backupVersion=7, backupLimit=4*1024*1024;
const sections=['saved','reflections','searches','appraisals','teachingPlans','studySets'];
const envelopeFields=['version','exportedAt','workspace'];
const accountExportFields=['exportedAt','account','membership','workspace','revision','updatedAt','privacyRequests'];
const nestingLimit=16;
const keepOriginal='Keep the original file; no records have been imported.';
const unsupportedField=()=>new Error('This backup contains an unsupported record field. '+keepOriginal);
const isObject=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const utf8Bytes=text=>new TextEncoder().encode(text).length;
export function parseWorkspaceBackup(text) {
  if(typeof text!=='string'||utf8Bytes(text)>backupLimit)throw new Error('Use a workspace export file no larger than 4 MB.');
  const json=text.replace(/^\uFEFF/,'');
  let raw;try{raw=JSON.parse(json);}catch{throw new Error('This file is not valid JSON. The account copy has not been changed.');}
  checkDuplicateKeys(json);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('This file does not contain a workspace.');
  if(Object.hasOwn(raw,'workspace')) {
    if(!Object.hasOwn(raw,'version')&&Object.hasOwn(raw,'account'))return accountExportWorkspace(raw);
    if(!Number.isInteger(raw.version)||raw.version<1||raw.version>backupVersion)throw new Error('This backup version is not supported. Keep the original file and use a matching app version.');
    if(Object.keys(raw).some(key=>!envelopeFields.includes(key)))throw unsupportedField();
    return checkedWorkspace(raw.workspace,raw.version===backupVersion);
  }
  return checkedWorkspace(raw);
}
function accountExportWorkspace(input) {
  // The existing signed-in account download is a separate unversioned envelope.
  // Recognise that exact storage format, but restore learning records only.
  // None of the enclosing identity, membership, revision or privacy data is
  // used as authority, copied to the workspace or returned to the importer.
  const optional=['preferences','privacyRequestsTruncated'];
  const valid=Object.keys(input).every(key=>accountExportFields.includes(key)||optional.includes(key))&&
    accountExportFields.every(key=>Object.hasOwn(input,key))&&
    (!Object.hasOwn(input,'preferences')||isObject(input.preferences))&&
    (!Object.hasOwn(input,'privacyRequestsTruncated')||typeof input.privacyRequestsTruncated==='boolean')&&
    typeof input.exportedAt==='string'&&Number.isFinite(Date.parse(input.exportedAt))&&isObject(input.account)&&
    typeof input.account.id==='string'&&input.account.id.length>0&&typeof input.account.email==='string'&&
    typeof input.account.name==='string'&&['owner','member'].includes(input.account.role)&&
    (input.membership===null||isObject(input.membership))&&Array.isArray(input.privacyRequests)&&
    Number.isSafeInteger(input.revision)&&input.revision>=0&&(input.updatedAt===null||typeof input.updatedAt==='string');
  if(!valid)throw new Error('This is not a recognised PhysioSidekick account export. '+keepOriginal);
  if(input.workspace===null)throw new Error('This account export contains no saved learning workspace. '+keepOriginal);
  // The account dump is a stored snapshot (including any valid legacy shape),
  // so use the existing legacy-section compatibility rather than zeroing data.
  return checkedWorkspace(input.workspace);
}

export function workspaceBackup(workspace,now=new Date()) {
  const envelope={version:backupVersion,exportedAt:now.toISOString(),workspace};
  const formatted=JSON.stringify(envelope,null,2);
  // Large valid workspaces with densely nested records can be under the
  // account limit while indentation alone exceeds the import file limit.
  // Never discard records to make a file fit. Recovery downloads retain all
  // supplied content even if the original data already exceeds limits.
  return utf8Bytes(formatted)<=backupLimit?formatted:JSON.stringify(envelope);
}

// JSON.parse accepts duplicate object keys and keeps only the last value.
// Scan the already validated JSON tokens while preserving object/array context
// and decode escaped key names, so ambiguous hand-edited exports fail closed.
function checkDuplicateKeys(json) {
  const containers=[];
  for(const token of json.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\]]/gs)){
    const value=token[0],container=containers.at(-1);
    if(value==='{'||value==='['){
      if(containers.length>=nestingLimit)throw unsupportedField();
      containers.push(value==='{'?new Set():null);
    }
    else if(value==='}'||value===']')containers.pop();
    else if(container){
      let after=token.index+value.length;
      while(json[after]===' '||json[after]==='\t'||json[after]==='\r'||json[after]==='\n')after++;
      if(json[after]!==':')continue;
      const key=JSON.parse(value);
      if(container.has(key))throw new Error('This backup repeats a JSON field, so its contents are ambiguous. '+keepOriginal);
      container.add(key);
    }
  }
}

// Compare the imported object shape to the validator's canonical output. The
// validator may add defaults, but unknown persisted fields must not disappear.
// The only deliberately omitted fields are empty optional reflection linkage
// and retraction flags when no linked information was recorded.
function checkRecordShape(input,canonical,section) {
  if(typeof canonical==='boolean'&&typeof input!=='boolean')
    throw new Error('This backup contains an invalid true/false flag. '+keepOriginal);
  if(Array.isArray(input)){
    if(!Array.isArray(canonical)||input.length!==canonical.length)throw unsupportedField();
    input.forEach((value,i)=>checkRecordShape(value,canonical[i],section));
    return;
  }
  if(input!==null&&typeof input==='object'){
    if(!canonical||typeof canonical!=='object'||Array.isArray(canonical))throw unsupportedField();
    for(const key of Object.keys(input)){
      if(!Object.hasOwn(canonical,key)){
        const value=input[key];
        if(section==='reflections'&&((key==='sourceRetracted'&&value===false)||
          (['appraisalId','paperId','basis'].includes(key)&&(value==null||value===''))))continue;
        throw unsupportedField();
      }
      if(section==='saved'&&key==='fullText'&&canonical[key]===null&&input[key]!==null&&input[key]!=='')
        throw new Error('This backup contains an invalid full-text link. '+keepOriginal);
      checkRecordShape(input[key],canonical[key],section);
    }
  }else if(canonical!==null&&typeof canonical==='object'){
    // Explicit null, a string or false is not an empty record or list.
    // Omitted keys never enter this comparison, preserving older exports.
    throw unsupportedField();
  }
}

function checkedWorkspace(input,complete=false) {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('This backup does not contain a workspace. The account copy has not been changed.');
  if(Object.keys(input).some(key=>!sections.includes(key)))throw new Error('This backup contains an unsupported record type. Keep the original file; no records have been imported.');
  if(!Object.keys(input).length)throw new Error('This file has no workspace record sections. '+keepOriginal);
  // Older exports can omit sections added later. A current export must contain all
  // sections, and a present section must never silently become an empty list.
  if(complete&&sections.some(key=>!Object.hasOwn(input,key)))throw new Error('This workspace backup is incomplete. Keep the original file; no records have been imported.');
  if(sections.some(key=>Object.hasOwn(input,key)&&!Array.isArray(input[key])))throw new Error('This workspace backup has an invalid record section. Keep the original file; no records have been imported.');
  const workspace=validateWorkspace(input);
  for(const section of sections)if(Object.hasOwn(input,section))checkRecordShape(input[section],workspace[section],section);
  if(utf8Bytes(JSON.stringify(workspace))>2*1024*1024)throw new Error('The workspace exceeds the 2 MB account limit. Keep the original file and reduce a copy before importing.');
  return workspace;
}

export function backupFilename(now = new Date(), recovery = false) {
  return `physiosidekick-${recovery ? 'device-recovery' : 'workspace'}-${now.toISOString().replace(/[:.]/g, '-')}.json`;
}
