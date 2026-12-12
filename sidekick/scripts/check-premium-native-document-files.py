"""Offline text/structure checks for the exact-R2 fictional native sample pack.

PDF extractors can split a DOI across lines. Normalise whitespace only within
exact DOI identifiers/URLs already present in the expected TXT, then compare all
remaining text exactly after ordinary whitespace normalisation. Visual and native
acceptance are separate.
"""
import fitz, zipfile, json, re, sys, hashlib
from pathlib import Path
from xml.etree import ElementTree as E
base=Path(sys.argv[1]);render=Path(sys.argv[2]);out=Path(sys.argv[3]);out.mkdir(exist_ok=True)
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
norm=lambda s:' '.join(s.split())
reports={}
for style in ['apa','harvard','vancouver','ama']:
    txt=(base/(style+'.txt')).read_text()
    with zipfile.ZipFile(base/(style+'.docx')) as z:
        doc=E.fromstring(z.read('word/document.xml'))
        words=[''.join(n.text or '' for n in p.findall('.//w:t',ns)) for p in doc.findall('.//w:p',ns)]
        assert norm('\n'.join(words))==norm(txt),style+' DOCX mismatch'
        assert sum(n.get('{'+ns['w']+'}hanging')=='360' for n in doc.findall('.//w:ind',ns))==6
        assert not any('vbaProject' in name or 'embeddings/' in name for name in z.namelist())
    pdf=fitz.open(base/(style+'.pdf'))
    pdftext=re.sub(r'PhysioSidekick · \d+ / \d+','', '\n'.join(p.get_text() for p in pdf))
    for identifier in sorted(set(re.findall(r'(?:https://doi.org/)?10\.0000/\S+',txt)),key=len,reverse=True):
        pdftext=re.sub(r'\s*'.join(re.escape(c) for c in identifier),lambda m:identifier,pdftext)
    assert norm(pdftext)==norm(txt),(style,'PDF text mismatch')
    for i,page in enumerate(pdf,1):
        for b in page.get_text('blocks'):
            assert b[0]>=0 and b[1]>=0 and b[2]<=page.rect.width+1 and b[3]<=page.rect.height+1,(style,i,'bounds')
        page.get_pixmap(matrix=fitz.Matrix(1.1,1.1)).save(out/f'{style}-{i}.png')
    rendered=list((render/style).glob('page-*.png'))
    assert rendered,style+' DOCX not rendered'
    reports[style]={'pdfPages':len(pdf),'actualPDFAndDOCXTextMatchTXTAfterKnownDOIWrapNormalisation':True,'wordHangingIndents':6,'macrosOrEmbeddings':False,'pdfWithinPageBounds':True,'docxRenderedPages':len(rendered)}
    print(style,json.dumps(reports[style]))
manifest=json.loads((base/'manifest.json').read_text())
for name,record in manifest['files'].items():
    raw=(base/name).read_bytes()
    assert len(raw)==record['bytes'] and hashlib.sha256(raw).hexdigest()==record['sha256'],name
reports['scope']='Offline actual files only. Initial strict PDF text comparison exposed line-wrap spaces within dummy DOIs; those exact known identifiers alone are normalised. No application bytes changed. Native Word/Preview and RIS manager import remain pending.'
reports['verifiedManifestFiles']=len(manifest['files'])
(out/'structural-checks.json').write_text(json.dumps(reports,indent=2)+'\n')
