// Fictional test metadata; journal names exercise NLM verification, not real publication claims.
const person=(family,given)=>({family,given});
export const inputsFixture=[
 {id:'chapter',doi:'10.0000/psk-fictional-chapter',type:'book-chapter',title:'FICTIONAL CPD and NHS learning.',year:'2024',authors:[person('Brown','Lee')],editors:[person('Smart','Pat'),person('Wise','Jo')],journal:'FICTIONAL learning handbook.',publisher:'Fictional Press',publisherPlace:'Test City',edition:'2nd ed.',pages:'31-48'},
 {id:'later-byline',doi:'10.0000/psk-fictional-clark',type:'journal-article',title:'FICTIONAL UK education: CPD in practice.',year:'2023',authors:[person('Anderson','Alex'),person('Clark','Bea')],journal:'Physical therapy',volume:'5',issue:'2',articleNumber:'e1002'},
 {id:'same-year-z',doi:'10.0000/psk-fictional-zulu',type:'journal-article',title:'FICTIONAL Zulu learning study.',year:'2025',authors:[person('Anderson','Alex'),person('Brown','Bea')],journal:'Physical therapy',volume:'7',issue:'1',pages:'31-40',authorsTruncated:false,publicationNotices:[{kind:'retraction',doi:'10.0000/psk-fictional-notice'}]},
 {id:'edited-book',doi:'10.0000/psk-fictional-editors',type:'edited-book',title:'FICTIONAL professional learning.',year:'2026',authors:[],editors:[person('Patel','Sam'),person('Jones','Alex')],publisher:'Fictional Press',publisherPlace:'Test City',edition:'3'},
 {id:'same-year-a',doi:'10.0000/psk-fictional-alpha',type:'journal-article',title:'FICTIONAL Alpha learning study.',year:'2025',authors:[person('Anderson','Alex'),person('Brown','Bea')],journal:'Physical therapy',volume:'7',issue:'1',articleNumber:'e1001'},
 {id:'book',doi:'10.0000/psk-fictional-book',type:'book',title:'FICTIONAL clinical education.',year:'2025',authors:[person("O’Connor",'Anne-Marie')],publisher:'Fictional Press',publisherPlace:'Test City',edition:'2nd ed.'}
];

inputsFixture.push(
 {id:'truncated',doi:'10.0000/psk-fictional-truncated',type:'journal-article',title:'FICTIONAL incomplete author metadata',year:'2026',authors:[person('Incomplete','Ian')],authorsTruncated:true,journal:'Fictional Journal',volume:'2',pages:'11-12'},
 {id:'long-doi',doi:'10.0000/'+('long-identifier-segment-'.repeat(14))+'x'.repeat(160)+'end',type:'journal-article',title:'FICTIONAL long identifier and wrapping: '+('professional learning and uncertainty '.repeat(4)).trim(),year:'2025',authors:[person('Zed','Zara')],journal:'British journal of sports medicine',volume:'60',issue:'1',pages:'21-29'},
 {id:'many-authors',doi:'10.0000/psk-fictional-many-authors',type:'journal-article',title:'FICTIONAL complete 21-author byline',year:'2024',authors:Array.from({length:21},(_,i)=>person('Person'+String(i+1).padStart(2,'0'),'Fictional Name')),journal:'BMC musculoskeletal disorders',volume:'25',articleNumber:'e432'}
);
for(let i=0;i<3;i++)inputsFixture.push({id:'extra-'+i,doi:'10.0000/psk-fictional-extra-'+i,type:'journal-article',title:'FICTIONAL numeric alignment control '+i,year:'2023',authors:[person('Control'+i,'Fictional')],journal:'The Journal of orthopaedic and sports physical therapy',volume:'53',issue:'4',pages:'101-109'});
export const papers=inputsFixture.map(m=>({id:m.id,doi:m.doi,title:m.title,year:m.year,journal:m.journal||'',authors:'Fictional indexed names',types:[m.type],...(m.id==='same-year-z'?{retracted:true}:{}),...(m.authorsTruncated?{authorsTruncated:true}:{} )}));
export const metadata=new Map(inputsFixture.map(m=>[m.doi,m]));
export const options={metadata,accessDates:new Map(papers.map(p=>[p.doi,'2026-12-01']))};
