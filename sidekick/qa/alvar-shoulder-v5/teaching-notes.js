// Original introductory teaching notes, separate from geometry and pending independent review.
export const anatomySources=[
 {id:'TTUHSC',label:'Texas Tech University HSC anatomy lab: rotator-cuff table',href:'https://anatomy.ttuhscep.edu/schemes/axilla_ans.html'},
 {id:'OPENSTAX',label:'OpenStax Anatomy and Physiology §11.5: upper-limb muscles',href:'https://openstax.org/books/anatomy-and-physiology/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs'},
 {id:'MOCHIZUKI',label:'Mochizuki et al. (2008): cadaveric attachment study, PMID 18451386',href:'https://pubmed.ncbi.nlm.nih.gov/18451386/'},
 {id:'CURTIS',label:'Curtis et al. (2006): cadaveric footprint study, PMID 16762697',href:'https://pubmed.ncbi.nlm.nih.gov/16762697/'}
];
export const topicNames=['Origin','Insertion','Innervation','Actions'];
export const notes={
 121:{rows:[
  ['The supraspinous fossa, on the back of the scapula above its spine.',['TTUHSC']],
  ['Broadly, onto the upper part of the greater tubercle of the humerus. Exact tendon boundaries can differ between descriptions and specimens.',['TTUHSC','MOCHIZUKI','CURTIS']],
  ['Motor supply from the suprascapular nerve.',['TTUHSC']],
  ['Contributes to arm abduction and helps steady the humeral head during shoulder movement.',['TTUHSC','OPENSTAX']]
 ]},
 56:{rows:[
  ['The infraspinous fossa, on the back of the scapula below its spine.',['TTUHSC']],
  ['The greater tubercle of the humerus, commonly taught with the middle facet as its landmark. Actual footprint extent may cross simple facet descriptions.',['TTUHSC','MOCHIZUKI','CURTIS']],
  ['Motor supply from the suprascapular nerve.',['TTUHSC']],
  ['Contributes to external rotation of the arm and stability of the glenohumeral joint.',['TTUHSC','OPENSTAX']]
 ]},
 107:{rows:[
  ['The subscapular fossa, on the rib-facing surface of the scapula.',['TTUHSC']],
  ['Typically described at the lesser tubercle of the humerus. This summary does not define any capsular contribution or full footprint.',['TTUHSC','CURTIS']],
  ['Motor supply via the upper and lower subscapular nerves.',['TTUHSC']],
  ['Contributes to internal rotation of the arm and stability of the glenohumeral joint.',['TTUHSC','OPENSTAX']]
 ]},
 123:{rows:[
  ['The upper region of the scapula’s lateral border.',['TTUHSC']],
  ['The lower facet region of the greater tubercle of the humerus, below the usual infraspinatus landmark.',['TTUHSC','CURTIS']],
  ['Motor supply from the axillary nerve.',['TTUHSC']],
  ['Contributes to external rotation of the arm and stability of the glenohumeral joint.',['TTUHSC','OPENSTAX']]
 ]}
};

// Contextual text is independently reviewable and not a mesh annotation.
anatomySources.push(
 {id:'ELEVATION',label:'Roles of deltoid and cuff in shoulder elevation · PMID 11415669',href:'https://pubmed.ncbi.nlm.nih.gov/11415669/'},
 {id:'OTIS',label:'Cuff moment arms with abduction and rotation · PMID 8175814',href:'https://pubmed.ncbi.nlm.nih.gov/8175814/'},
 {id:'ACKLAND',label:'Shoulder axial-rotation moment arms · PMID 21064160',href:'https://pubmed.ncbi.nlm.nih.gov/21064160/'},
 {id:'SUBREGIONS',label:'Cuff subregions during rotation, cadaveric study · PMID 37429101',href:'https://pubmed.ncbi.nlm.nih.gov/37429101/'}
);
export const functionContext={
 121:[['A useful reference when learning how the cuff and deltoid contribute to arm elevation. Supraspinatus leverage changes with arm position and rotation.',['ELEVATION'],'Functional relevance']],
 56:[['Cadaveric measurements suggest a contribution to scapular-plane elevation in some positions, in addition to external rotation.',['OTIS'],'Secondary action'],
      ['Compare it with teres minor when learning posterior cuff rotation. Leverage varies with elevation and subregion.',['ACKLAND','SUBREGIONS'],'Functional relevance']],
 107:[['Cadaveric measurements suggest a contribution to scapular-plane elevation in some positions, in addition to internal rotation.',['OTIS'],'Secondary action'],
       ['This is the anterior cuff muscle. Different portions show different rotational leverage in cadaveric measurement.',['ACKLAND','SUBREGIONS'],'Functional relevance']],
 123:[['Compare this smaller posterior cuff muscle with infraspinatus when learning external rotation. Measured leverage changes with arm position.',['SUBREGIONS'],'Functional relevance']]
};
