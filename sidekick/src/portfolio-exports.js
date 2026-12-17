import {ctrWebLink} from '../web/harvard-ctr.js';
// Loaded only when a portfolio PDF or Word document is requested. No remote conversion.
import {doiURL} from '../web/research.js';
import {academicReferenceLayout} from '../web/references.js';
import {academicFontName,academicFontFiles,academicWordFonts,academicFontLineHeightCorrection} from './academic-fonts.js';
import {appraisalSourceURL} from '../web/appraisal.js';
import pdfMake from './vendor/pdfmake-patched.mjs';
import virtualFonts from 'pdfmake/build/vfs_fonts.js';
import {Document,Paragraph,TextRun,Bookmark,InternalHyperlink,ExternalHyperlink,HeadingLevel,Packer,Footer,Header,PageNumber,AlignmentType,TabStopType} from 'docx';
import {filterReflections,portfolioSummary,portfolioEvidence,portfolioScope,portfolioActivityBreakdown,portfolioActivityLine,
 portfolioReviewChecklist,portfolioReviewLine,portfolioReviewNotice,portfolioSourceLink,portfolioReviewDate,portfolioAppraisalLabel} from '../web/portfolio.js';
import {learningSections,learningTitles} from '../web/learning-documents.js';
import {appraisalFields,basisLabels} from '../web/appraisal.js';
// PDF assets are local, pinned fonts. Evidence URLs are annotations, not resources.
pdfMake.setUrlAccessPolicy(() => false);
pdfMake.addVirtualFileSystem({...virtualFonts,...academicFontFiles});
pdfMake.addFonts({[academicFontName]:{normal:'LiberationSerif-Regular.ttf',bold:'LiberationSerif-Bold.ttf',italics:'LiberationSerif-Italic.ttf',bolditalics:'LiberationSerif-BoldItalic.ttf'}});
const notice='Personal records and self-reported time. This export does not establish accreditation, regulatory approval or competence. Planned sessions and revision ratings are not counted as completed learning.';
const value=text=>String(text || 'Not recorded');
// Both formats use the same ordered sections, sources and snapshot warnings.
export function portfolioSections(workspace,filters={},now=new Date()) {
 const records=filterReflections(workspace.reflections,filters,now);
 if(!records.length)throw new Error('Select at least one reflection before exporting.');
 const stats=portfolioSummary(records),evidence=portfolioEvidence(workspace,records);
 const sections=[{kind:'title',text:'My personal CPD portfolio'},{kind:'text',text:`PhysioSidekick · Exported ${now.toISOString()}`},{kind:'text',text:portfolioScope(filters,now)},{kind:'text',text:notice},{kind:'heading',text:'Selected learning'},{kind:'text',text:`${stats.count} ${stats.count===1?'reflection':'reflections'} · ${stats.minutes} recorded minutes · ${stats.activities} ${stats.activities===1?'activity type':'activity types'} · ${stats.followedUp} with follow-up recorded`}];
 const text=t=>sections.push({kind:'text',text:value(t)}),heading=(t,level)=>sections.push({kind:'heading',text:t,...(level?{level}:{})}),field=(label,t)=>{sections.push({kind:'label',text:label});text(t);};
 heading('Time by activity type',2);
 for(const row of portfolioActivityBreakdown(records))text(portfolioActivityLine(row));
 const reflectionAnchor=index=>`psk_reflection_${index+1}`;
 if(records.length>1){
  heading('Jump to a reflection',2);
  records.forEach((r,index)=>sections.push({kind:'jump',text:`${r.date} · ${r.title}`,jump:reflectionAnchor(index)}));
 }
 for(const [index,r] of records.entries()){
  sections.push({kind:'heading',level:2,text:r.title,...(records.length>1?{id:reflectionAnchor(index)}:{})});
  text(`${r.date} · ${r.minutes} minutes · ${r.kind}`);if(r.sourceRetracted)text('WARNING: source marked as retracted. Check the original record and retraction notice.');
  field('What I learned',r.learning);field('Intended next step',r.action);field('Outcome / follow-up',r.outcome);text(`Review date: ${portfolioReviewDate(r) || 'Not recorded'}`);
  const url=portfolioSourceLink(r.source);
  if(url){sections.push({kind:'label',text:'Source'},{kind:'link',text:r.source,url});}
  else field('Source',r.source);
  if(r.appraisalId){text(`${portfolioAppraisalLabel(r,evidence.appraisals)}: ${r.appraisalId}`);text(`Reading basis at reflection: ${basisLabels[r.basis] || 'Not recorded'}`);}
 }
 const reviews=portfolioReviewChecklist(records,now);
 if(reviews.length){
  heading('Review-date checklist');text(portfolioReviewNotice);
  for(const row of reviews)text(portfolioReviewLine(row));
 }
 heading('Evidence appendix');text('Appraisals below are current saved notes at export and may have changed since the reflection. They are reader-authored notes, not an app quality assessment.');
 for(const paper of evidence.papers){text(paper.title);sections.push({kind:'link',text:paper.url,url:paper.url});if(paper.citation)text(paper.citation);if(paper.retracted)text('WARNING: source marked as retracted in the saved index record.');}
 for(const a of evidence.appraisals){
  heading(`Paper appraisal: ${a.title}`,2);if(a.sourceRetracted)text('WARNING: source marked as retracted. Check the original record and retraction notice.');text(a.citation);const source=appraisalSourceURL(a);if(source)sections.push({kind:'link',text:source,url:source});text(`Appraisal ID: ${a.id} · Last edited: ${a.updatedAt}`);text(`Reading basis: ${basisLabels[a.basis] || 'Not recorded'}`);field('Study design (recorded by me)',a.design);
  for(const [key,label]of appraisalFields)field(label,a[key]);
  text('Personal appraisal notes, not an automatic evidence grade or an accredited checklist.');
 }
 if(evidence.missingAppraisals.length)text(`Linked appraisal notes unavailable: ${evidence.missingAppraisals.join(', ')}. Reflection text is retained above.`);
 return sections;
}
// Accept only canonical HTTPS DOI targets; a run cannot create arbitrary links.
function doiTarget(link){try{const u=new URL(link);return u.origin==='https://doi.org'&&!u.search&&!u.hash&&doiURL(decodeURIComponent(u.pathname.slice(1)))===link?link:undefined;}catch{return undefined;}}
const referenceTarget=(link,style)=>doiTarget(link)||(style==='harvard-ctr'?ctrWebLink(link):undefined);
const pdfReferenceRun=(r,style)=>({text:r.text,italics:r.italic===true,...(referenceTarget(r.link,style)?{link:r.link,color:'#000000',decoration:[]}: {})});
const wordReferenceRun=(r,defaults={},style)=>{const child=new TextRun({...defaults,text:r.text,italics:r.italic===true,...(referenceTarget(r.link,style)?{color:'000000',underline:{type:'none'}}:{})});return referenceTarget(r.link,style)?new ExternalHyperlink({link:r.link,children:[child]}):child;};
export async function documentPDF(sections,title) {
 if(sections[0]?.academicStyle)return academicPDF(sections,title);
 // Like Word's keepNext, keep a heading/field label with the first line
 // of its following content; long reflection bodies can still span pages.
 const definition={
  pageSize:'A4',pageMargins:[45,48,45,48],info:{title,author:'',creator:'PhysioSidekick'},
  defaultStyle:{font:'Roboto',fontSize:11,lineHeight:1.25,color:'#173550'},
  // Move an ordinary split reference to the next page. If a reference itself
  // exceeds a whole page, allow it to flow from the top rather than clipping it.
  pageBreakBefore:(node,container)=>node.headlineLevel===1&&container.getFollowingNodesOnPage().length===0
   ||node.headlineLevel===2&&node.pageNumbers.length>1&&node.startPosition.top>49,
  content:sections.map(s=>({text:s.runs?.map(r=>pdfReferenceRun(r,sections[0]?.referenceStyle))||s.text,
   ...(['heading','label'].includes(s.kind)?{headlineLevel:1}:s.kind==='reference'?{headlineLevel:2}:{}),
   ...(s.kind==='title'?{fontSize:23,bold:true,margin:[0,0,0,14]}:s.kind==='heading'?{fontSize:15,bold:true,margin:[0,16,0,8]}:s.kind==='label'?{bold:true,margin:[0,9,0,4]}:{margin:[0,0,0,8]}),
   ...(s.id?{id:s.id}:{}),
   ...(s.url?{link:s.url,color:'#175ca4',decoration:'underline'}:s.jump?{linkToDestination:s.jump,color:'#175ca4',decoration:'underline'}:{})})),
  footer:(page,pages)=>({text:`PhysioSidekick · ${page} / ${pages}`,alignment:'center',fontSize:9,color:'#52677c',margin:[0,15,0,0]})
 };
 return new Uint8Array(await pdfMake.createPdf(definition).getBuffer());
}
export async function documentWord(sections,title) {
 if(sections[0]?.academicStyle)return academicWord(sections,title);
 const children=sections.flatMap(s=>s.text.split(/\r\n|\r|\n/).map((line,index)=>new Paragraph({
  ...(s.kind==='title'?{heading:HeadingLevel.TITLE}:s.kind==='heading'?{heading:s.level===2?HeadingLevel.HEADING_2:HeadingLevel.HEADING_1}:{}),
  ...(s.kind==='reference'?{indent:{left:360,hanging:360}}:{}),
  keepNext:s.kind==='heading'||s.kind==='label',spacing:{before:index===0&&(s.kind==='heading'||s.kind==='label')?160:0,after:100},
  children:s.url?[new ExternalHyperlink({link:s.url,children:[new TextRun({text:line,style:'Hyperlink'})]})]
   :s.jump?[new InternalHyperlink({anchor:s.jump,children:[new TextRun({text:line,style:'Hyperlink'})]})]
   :s.id&&index===0?[new Bookmark({id:s.id,children:[new TextRun(line)]})]
   :s.runs?s.runs.map(r=>wordReferenceRun(r,{},sections[0]?.referenceStyle)):[new TextRun({text:line,bold:s.kind==='label'})]
 })));
 const document=new Document({title,creator:'PhysioSidekick',description:'Selected personal learning records and linked evidence',styles:{default:{document:{run:{font:'Calibri',size:22,color:'173550'},paragraph:{spacing:{after:100,line:280}}}}},sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1000,right:1000,bottom:1000,left:1000}}},footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun('PhysioSidekick · '),new TextRun({children:[PageNumber.CURRENT]})]})]})},children}]});
 return new Uint8Array(await Packer.toArrayBuffer(document));
}

export const portfolioPDF=(workspace,filters={},now=new Date())=>documentPDF(portfolioSections(workspace,filters,now),'My personal CPD portfolio');
export const portfolioWord=(workspace,filters={},now=new Date())=>documentWord(portfolioSections(workspace,filters,now),'My personal CPD portfolio');
export const learningPDF=(kind,record,now=new Date())=>documentPDF(learningSections(kind,record,now),learningTitles[kind]);
export const learningWord=(kind,record,now=new Date())=>documentWord(learningSections(kind,record,now),learningTitles[kind]);

// Academic lists deliberately share one style contract across Word and PDF.
// Detailed checks remain in a separate verification report; source warnings are
// still identified in the actual reference text before reaching this renderer.
export function academicDocumentDefinition(sections,title='References'){
 const layout=academicReferenceLayout(sections[0].academicStyle,sections.length-1);
 const content=sections.map(s=>{
  if(s.kind==='title')return {text:s.text,fontSize:layout.titleSize,bold:true,alignment:layout.titleAlignment,headlineLevel:1,margin:[0,0,0,layout.spaceAfter]};
  const runs=(s.runs||[{text:s.text}]).map(r=>pdfReferenceRun(r,sections[0].academicStyle));
  return layout.numeric?{columns:[{width:layout.numberIndent,text:s.number+'.'},{width:595.28-2*layout.margin-layout.numberIndent,text:runs}],columnGap:0,headlineLevel:2,margin:[0,0,0,layout.spaceAfter]}
   :{text:runs,leadingIndent:-layout.hanging,headlineLevel:2,margin:[layout.hanging,0,0,layout.spaceAfter]};
 });
 return {pageSize:'A4',pageMargins:[layout.margin,layout.margin,layout.margin,layout.margin],info:{title,author:'',creator:'PhysioSidekick'},defaultStyle:{font:layout.font,fontSize:layout.fontSize,color:'#000000',lineHeight:layout.lineMultiple*academicFontLineHeightCorrection},content,
  pageBreakBefore:(node,container)=>node.headlineLevel===1&&container.getFollowingNodesOnPage().length===0||node.headlineLevel===2&&node.pageNumbers.length>1&&node.startPosition.top>layout.margin+1&&container.getPreviousNodesOnPage().some(previous=>previous.headlineLevel===2),
  header:page=>({text:String(page),alignment:'right',font:layout.font,fontSize:layout.fontSize,color:'#000000',lineHeight:1,margin:[layout.margin,36,layout.margin,0]})};
}
async function academicPDF(sections,title){return new Uint8Array(await pdfMake.createPdf(academicDocumentDefinition(sections,title)).getBuffer());}
async function academicWord(sections,title){
 const layout=academicReferenceLayout(sections[0].academicStyle,sections.length-1),run={font:layout.font,size:layout.fontSize*2,color:'000000',kern:0};
 const line=Math.round(240*layout.lineMultiple),paragraph={spacing:{before:0,after:Math.round(layout.spaceAfter*20),line,lineRule:'auto'},widowControl:true};
 const children=sections.map(s=>new Paragraph({
  ...paragraph,keepLines:true,keepNext:s.kind==='title',
  ...(s.kind==='title'?{heading:HeadingLevel.HEADING_1,alignment:layout.titleAlignment=== 'center'?AlignmentType.CENTER:AlignmentType.LEFT}:
   {indent:{left:Math.round((layout.numeric?layout.numberIndent:layout.hanging)*20),hanging:Math.round((layout.numeric?layout.numberIndent:layout.hanging)*20)},...(layout.numeric?{tabStops:[{type:TabStopType.LEFT,position:Math.round(layout.numberIndent*20)}]}:{})}),
  children:s.kind==='title'?[new TextRun({...run,text:s.text,bold:true,size:layout.titleSize*2})]:[...(layout.numeric?[new TextRun({...run,text:s.number+'.\t'})]:[]),...(s.runs||[{text:s.text}]).map(r=>wordReferenceRun(r,run,sections[0].academicStyle))]
 }));
 const doc=new Document({title,creator:'PhysioSidekick',description:'Academic reference list; detailed checks are supplied separately',fonts:academicWordFonts(),styles:{default:{document:{run,paragraph}},paragraphStyles:[{id:'Heading1',name:'heading 1',basedOn:'Normal',next:'Normal',run:{...run,bold:true,size:layout.titleSize*2},paragraph:{...paragraph,keepNext:true}}]},
  sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1440,right:1440,bottom:1440,left:1440,header:720}}},headers:{default:new Header({children:[new Paragraph({alignment:AlignmentType.RIGHT,spacing:{before:0,after:0,line:240},children:[new TextRun({...run,children:[PageNumber.CURRENT]})]})]})},children}]});
 return new Uint8Array(await Packer.toArrayBuffer(doc));
}
