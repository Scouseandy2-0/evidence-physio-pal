import {studentUnits} from '../web/student-units.js';
import {learningPacks} from '../web/learning-packs.js';
import {membershipFor,memberJSON} from './membership.js';
import {plusAccess,freeLearningAccess} from '../web/plans.js';
export async function learningLibraryAPI(request,env){
 if(request.method!=='GET')return memberJSON({error:'Use GET'},405);
 const match=new URL(request.url).pathname.match(/^\/api\/learning\/(unit|pack)\/([a-z0-9-]+)$/);if(!match)return memberJSON({error:'Not found'},404);
 const items=match[1]==='unit'?studentUnits:learningPacks,item=items.find(x=>x.id===match[2]);if(!item)return memberJSON({error:'Not found'},404);
 try{if(!freeLearningAccess(match[1],item)&&!plusAccess(await membershipFor(request,env)))return memberJSON({error:'This learning draft is included with PhysioSidekick+.'},403);return memberJSON({item});}catch{return memberJSON({error:'Learning access could not be verified. Retry shortly.'},503);}
}
