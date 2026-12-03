// Prints only the latest valid dedicated QA folder, never credentials or IDs.
import {readdir,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {loadSigninReceipt} from '../qa/signin-target.js';
const documents=resolve(process.argv[2]);
const matches=[];let existing=0;
for(const entry of await readdir(documents,{withFileTypes:true})){
  if(!entry.isDirectory()||!/^PhysioSidekick-Signin-QA\.[A-Za-z0-9]+$/.test(entry.name))continue;
  existing++;
  const directory=join(documents,entry.name);
  try{
    if(await loadSigninReceipt(directory))matches.push({directory,time:(await stat(join(directory,'signin-qa.config.json'))).mtimeMs});
  }catch{}
}
matches.sort((a,b)=>b.time-a.time);
if(matches.length)console.log(matches[0].directory);
else if(existing){console.error('Existing sign-in QA receipts could not be validated. Select the intended folder with PHYSIOSIDEKICK_QA_RECEIPT_DIR; no new QA resources created.');process.exitCode=2;}
