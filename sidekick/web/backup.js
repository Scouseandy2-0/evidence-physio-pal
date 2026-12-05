import { validateWorkspace } from './workspace-data.js';
export const backupVersion=7, backupLimit=4*1024*1024;
const sections=['saved','reflections','searches','appraisals','teachingPlans','studySets'];
const envelopeFields=['version','exportedAt','workspace'];
const nestingLimit=16;
const keepOriginal='Keep the original file; no records have been imported.';
const unsupportedField=()=>new Error('This backup contains an unsupported record field. '+keepOriginal);
export function parseWorkspaceBackup(text) {
  if(typeof text!=='string'||new TextEncoder().encode(text).length>backupLimit)throw new Error('Use a workspace export file no larger than 4 MB.');
  const json=text.replace(/^\uFEFF/,'');
  let raw;try{raw=JSON.parse(json);}catch{throw new Error('This file is not valid JSON. The account copy has not been changed.');}
  checkDuplicateKeys(json);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('This file does not contain a workspace.');
  if(Object.hasOwn(raw,'workspace')) {
    if(!Number.isInteger(raw.version)||raw.version<1||raw.version>backupVersion)throw new Error('This backup version is not supported. Keep the original file and use a matching app version.');
    if(Object.keys(raw).some(key=>!envelopeFields.includes(key)))throw unsupportedField();
    return checkedWorkspace(raw.workspace,raw.version===backupVersion);
  }
  return checkedWorkspace(raw);
}
export function workspaceBackup(workspace,now=new Date()) {
  return JSON.stringify({version:backupVersion,exportedAt:now.toISOString(),workspace},null,2);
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
      checkRecordShape(input[key],canonical[key],section);
    }
  }else if(input!==null&&canonical!==null&&typeof canonical==='object'){
    // A string/false value in a nested object or list is not an empty record.
    throw unsupportedField();
  }
}

function checkedWorkspace(input,complete=false) {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('This backup does not contain a workspace. The account copy has not been changed.');
  if(Object.keys(input).some(key=>!sections.includes(key)))throw new Error('This backup contains an unsupported record type. Keep the original file; no records have been imported.');
  // Older exports can omit sections added later. A current export must contain all
  // sections, and a present section must never silently become an empty list.
  if(complete&&sections.some(key=>!Object.hasOwn(input,key)))throw new Error('This workspace backup is incomplete. Keep the original file; no records have been imported.');
  if(sections.some(key=>Object.hasOwn(input,key)&&!Array.isArray(input[key])))throw new Error('This workspace backup has an invalid record section. Keep the original file; no records have been imported.');
  const workspace=validateWorkspace(input);
  for(const section of sections)if(Object.hasOwn(input,section))checkRecordShape(input[section],workspace[section],section);
  if(new TextEncoder().encode(JSON.stringify(workspace)).length>2*1024*1024)throw new Error('The workspace exceeds the 2 MB account limit. Keep the original file and reduce a copy before importing.');
  return workspace;
}

export function backupFilename(now = new Date(), recovery = false) {
  return `physiosidekick-${recovery ? 'device-recovery' : 'workspace'}-${now.toISOString().replace(/[:.]/g, '-')}.json`;
}
