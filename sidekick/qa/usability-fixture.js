// Fictional, local-only CPD selection fixture. Never an account seed or deployment.
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {newAppraisal} from '../web/appraisal.js';
export const usabilityNow = new Date('2026-12-05T09:00:00Z');
export const usabilityFilters = {from:'2026-11-01',to:'2026-11-30',kind:'Research reading',term:'FICTIONAL INCLUDED',followUp:'recorded',review:''};
export function usabilityFixture() {
 const papers=[['199999991','Fictional knee reference'],['199999992','Fictional shoulder reference'],['199999993','EXCLUDED reference']].map(([pmid,title])=>({id:`MED:${pmid}`,pmid,title,authors:'Example A; Fiction B',year:'2026',journal:'Fictional QA journal',recordURL:`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`}));
 const appraisals=papers.map((paper,i)=>({...newAppraisal(paper,`fixture-appraisal-${i+1}`,usabilityNow),basis:'abstract',design:'Fictional reader-recorded design',findings:`${i===2?'EXCLUDED':'Included'} appraisal findings`,nextStep:'Read the original source; no clinical claim.'}));
 const reflection=(id,date,title,extra={})=>({id,date,title,minutes:25,kind:'Research reading',learning:'Fictional learning: uncertainty remains; café £ α.',action:'Check the original reference.',outcome:'Fictional follow-up recorded.',followUpDate:'2026-12-15',source:'',...extra});
 const reflections=[
  reflection('included-start','2026-11-01','FICTIONAL INCLUDED knee learning',{minutes:20,source:papers[0].recordURL,appraisalId:appraisals[0].id,paperId:papers[0].id,basis:'abstract'}),
  reflection('included-end','2026-11-30','FICTIONAL INCLUDED shoulder learning',{minutes:35,source:papers[1].recordURL,appraisalId:appraisals[1].id,paperId:papers[1].id,basis:'abstract'}),
  reflection('excluded-before','2026-10-31','EXCLUDED before date',{source:papers[2].recordURL,appraisalId:appraisals[2].id,paperId:papers[2].id,basis:'abstract'}),
  reflection('excluded-after','2026-12-01','EXCLUDED after date'),
  reflection('excluded-kind','2026-11-15','FICTIONAL INCLUDED EXCLUDED activity',{kind:'Teaching'}),
  reflection('excluded-term','2026-11-16','EXCLUDED unmatched text'),
  reflection('excluded-outcome','2026-11-17','FICTIONAL INCLUDED EXCLUDED no outcome',{outcome:''})
 ];
 return validateWorkspace({...emptyWorkspace(),saved:papers,appraisals,reflections});
}
