import {appraisalFields,basisLabels,appraisalSourceURL} from './appraisal.js';
import {readingLabels,teachingAgendaCheck,teachingSourceCheck} from './teaching.js';
import {recallLabels,revisionPracticeNote,revisionPracticeQuestions} from './study.js';
export const learningTitles={appraisal:'My paper appraisal',teaching:'My draft teaching plan',revision:'My personal revision set'};
export function learningSections(kind,record,now=new Date()){
 if(!learningTitles[kind]||!record)throw Error('Choose a saved learning record to export.');
 const out=[{kind:'title',text:learningTitles[kind]},{kind:'text',text:`PhysioSidekick · Exported ${now.toISOString()}`}];
 const printable=(value,fallback)=>value == null || !String(value).trim() ? fallback : String(value);
 const text=value=>out.push({kind:'text',text:printable(value,'Not recorded')}),heading=(value,level)=>out.push({kind:'heading',text:printable(value,'Untitled'),...(level?{level}:{})}),field=(label,value)=>{out.push({kind:'label',text:label});text(value);};
 const paper=source=>{const url=appraisalSourceURL(source);if(!url)throw Error('The source has no matching DOI or PMID.');text(source.title);text(source.citation);out.push({kind:'link',text:url,url});if(source.retracted)text('WARNING: marked as retracted in the attached index record. Check the retraction notice.');};
 heading(record.title);text(`Last edited: ${record.updatedAt || 'Not recorded'}`);
 if(kind==='appraisal'){
  text('Personal appraisal notes, not an automatic evidence grade or an accredited checklist. Reading basis is self-reported. Check the original paper and use a design-specific checklist where appropriate.');
  paper({...record,retracted:record.sourceRetracted===true});field('Reading basis',basisLabels[record.basis]);field('Study design (recorded by me)',record.design);
  for(const [key,label]of appraisalFields)field(label,record[key]);
 }else if(kind==='teaching'){
  text('Draft teaching plan. Clinical content requires professional review before delivery. Planned duration is not completed learning time; this document provides no accreditation or competency sign-off.');
  field('Audience',record.audience);field('Planned duration',`${record.minutes} minutes`);
  field('Timing check',teachingAgendaCheck(record.minutes,record.agenda));
  for(const [key,label]of [['objectives','Learning objectives'],['agenda','Agenda'],['discussion','Fictional case / discussion'],['preparation','Facilitator preparation'],['takeaways','Takeaways and next action'],['guidance','Guidance, versions and other references to check']])field(label,record[key]);
  heading('Indexed paper references');text(teachingSourceCheck(record.sources));
  for(const source of record.sources){paper(source);field('Reading basis',readingLabels[source.readingBasis]);text(`Attached: ${source.attachedAt}`);}
  text('References are saved snapshots. Check original records, currency and local pathways before teaching.');
 }else{
  text('Personal revision cards. Answers are written by the user and are not verified clinical guidance. Recall ratings are self-reported, not competency scores. No automatic CPD credit. This export contains the full study set, including answers.');
  text(`${record.cards.length} ${record.cards.length===1?'card':'cards'}`);
  if(record.cards.length){
   heading('Questions for practice');text(revisionPracticeNote);
   for(const question of revisionPracticeQuestions(record))text(question);
   heading('Saved answers and sources');
  }
  for(const [index,card]of record.cards.entries()){
   heading(`${index+1}. ${card.question}`,2);field('My saved answer',card.answer);paper(card.source);field('Reading basis',readingLabels[card.source.readingBasis]);field('Last recall rating',recallLabels[card.rating]);text(`Last reviewed: ${card.reviewedAt || 'Not reviewed'} · Review attempts: ${card.reviews}`);text(`Card last edited: ${card.updatedAt}`);
  }
  if(!record.cards.length)text('No revision cards recorded.');
 }
 return out;
}

// Render the existing authored resource export into readable document sections.
// Content, source locations and review caveats are retained; no generated advice.
export function resourceDocumentSections(markdown,title) {
 if(typeof markdown!=='string'||!markdown.trim()||markdown.length>200000||typeof title!=='string'||!title.trim())throw Error('Choose a complete learning resource.');
 const sections=[{kind:'title',text:title},{kind:'text',text:'PhysioSidekick · Learning resource · Review status and source limitations are retained below.'}];
 const plain=value=>value.replace(/\*\*([^*]+)\*\*/g,'$1').replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g,'$1 ($2)');
 for(const line of markdown.split(/\r?\n/)){
  const value=line.trim();if(!value)continue;
  const heading=/^(#{1,3})\s+(.+)$/.exec(value);if(heading){if(heading[1].length===1&&heading[2]===title)continue;sections.push({kind:'heading',level:heading[1].length>1?2:1,text:plain(heading[2])});}
  else sections.push({kind:'text',text:plain(value.replace(/^[-*] /,'• '))});
 }
 return sections;
}
