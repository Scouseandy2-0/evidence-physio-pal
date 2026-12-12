"""Measure actual academic PDF and Word OOXML/LibreOffice renders. No network."""
import sys,json,re,zipfile,hashlib,io
from pathlib import Path
from xml.etree import ElementTree as E
import fitz
from fontTools.ttLib import TTFont
base,render,out=map(Path,sys.argv[1:]);out.mkdir(exist_ok=True)
manifest=json.loads((base/'manifest.json').read_text());ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main','r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'};W='{'+ns['w']+'}';R='{'+ns['r']+'}'
compact=lambda s:re.sub(r'\s+','',s)
def lines(page):
    result=[]
    for block in page.get_text('rawdict')['blocks']:
        for line in block.get('lines',[]):
            spans=[{**span,'text':''.join(c['c'] for c in span['chars'])} for span in line['spans']]
            ink=[c for span in spans for c in span['chars'] if not c['c'].isspace()]
            if not ink:continue
            # Text-span boxes include invisible trailing spaces beyond a margin;
            # measure actual non-whitespace character boxes, never widen margins.
            box=(min(c['bbox'][0] for c in ink),min(c['bbox'][1] for c in ink),max(c['bbox'][2] for c in ink),max(c['bbox'][3] for c in ink))
            result.append((''.join(s['text'] for s in spans),box,spans))
    return result
def numeric_lines(page,indent):
    result=[]
    for text,box,spans in lines(page):
        # PDF extractors may group a two-digit number and its body into one
        # logical line. Split by measured character coordinates, not by text.
        for lo,hi in [(0,72+indent-0.2),(72+indent-0.2,float('inf'))]:
            parts=[]
            for span in spans:
                chars=[c for c in span['chars'] if lo<=c['bbox'][0]<hi]
                if chars:parts.append({**span,'chars':chars,'text':''.join(c['c'] for c in chars)})
            ink=[c for span in parts for c in span['chars'] if not c['c'].isspace()]
            if ink:result.append((''.join(s['text']for s in parts),(min(c['bbox'][0]for c in ink),min(c['bbox'][1]for c in ink),max(c['bbox'][2]for c in ink),max(c['bbox'][3]for c in ink)),parts))
    return result
reports={}
for style in manifest['expected']:
    expected=manifest['expected'][style];layout=expected['layout'];entries=expected['entries'];numeric=layout['numeric']
    with zipfile.ZipFile(base/(style+'.docx')) as z:
        xml=E.fromstring(z.read('word/document.xml'));paras=xml.findall('.//w:body/w:p',ns)
        texts=[''.join(t.text or '' for t in p.findall('.//w:t',ns)) for p in paras]
        assert len(paras)==len(entries)+1 and texts[0]=='References'
        assert compact('\n'.join(texts))==compact((base/(style+'.txt')).read_text()),style+' Word/TXT content mismatch'
        assert not any('vbaProject' in n or 'embeddings/' in n for n in z.namelist())
        for i,p in enumerate(paras[1:]):
            indent=p.find('w:pPr/w:ind',ns);target=layout['numberIndent'] if numeric else 36
            assert int(indent.get(W+'hanging'))==int(target*20) and int(indent.get(W+'left'))==int(target*20)
            spacing=p.find('w:pPr/w:spacing',ns);assert int(spacing.get(W+'line'))==round(240*layout['lineMultiple']) and spacing.get(W+'lineRule')=='auto'
            for run in p.findall('.//w:r',ns):
                assert run.find('w:rPr/w:color',ns).get(W+'val')=='000000'
                assert int(run.find('w:rPr/w:sz',ns).get(W+'val'))==24
            italics=''.join(''.join(t.text or '' for t in run.findall('.//w:t',ns)) for run in p.findall('.//w:r',ns) if (run.find('w:rPr/w:i',ns) is not None and run.find('w:rPr/w:i',ns).get(W+'val')!='false'))
            assert compact(italics)==compact(''.join(r['text'] for r in entries[i]['runs'] if r.get('italic'))),(style,i,'Word italics')
        expectedLinks={r['link'] for ref in entries for r in ref['runs'] if r.get('link')}
        documentRels=E.fromstring(z.read('word/_rels/document.xml.rels'));linkTargets={n.get('Id'):n.get('Target') for n in documentRels if n.get('Type','').endswith('/hyperlink')}
        assert set(linkTargets.values())==expectedLinks,(style,'Word DOI targets')
        for h in xml.findall('.//w:hyperlink',ns):
            assert linkTargets[h.get(R+'id')] in expectedLinks
            for r in h.findall('.//w:r',ns):assert r.find('w:rPr/w:color',ns).get(W+'val')=='000000' and r.find('w:rPr/w:u',ns).get(W+'val')=='none'
        margins=xml.find('.//w:pgMar',ns);assert all(margins.get(W+k)=='1440' for k in ['top','right','bottom','left'])
        ft=E.fromstring(z.read('word/fontTable.xml'));rels=E.fromstring(z.read('word/_rels/fontTable.xml.rels'));targets={n.get('Id'):n.get('Target') for n in rels};fontfaces=[]
        family=next(f for f in ft if f.get(W+'name')=='Liberation Serif')
        for face in ['embedRegular','embedBold','embedItalic','embedBoldItalic']:
            n=family.find('w:'+face,ns);assert n is not None
            key=bytes.fromhex(n.get(W+'fontKey').replace('{','').replace('}','').replace('-',''))[::-1]
            data=bytearray(z.read('word/'+targets[n.get(R+'id')]))
            for i in range(32):data[i]^=key[i%16]
            f=TTFont(io.BytesIO(data));assert f['OS/2'].fsType==0
            assert 'Liberation Serif' in f['name'].getDebugName(1)
            fontfaces.append({'face':face,'sha256':hashlib.sha256(data).hexdigest(),'embeddingRestrictions':0})
    docreports={}
    for kind,path in [('PDF',base/(style+'.pdf')),('Word',next((render/style).glob('*.pdf')))]:
        pdf=fitz.open(path);alltext='\n'.join(p.get_text() for p in pdf);assert not re.search(r'PhysioSidekick|Check:|WARNING:|Numeric reference order',alltext)
        assert '\ufffd' not in alltext
        actions=[a for page in pdf for a in page.get_links()]
        assert {a.get('uri') for a in actions}==expectedLinks,(style,kind,'complete DOI destinations')
        assert all(a['kind']==fitz.LINK_URI and str(a.get('uri','')).startswith('https://') and (style=='harvard-ctr' or str(a.get('uri','')).startswith('https://doi.org/')) for a in actions)
        longTarget=max(expectedLinks,key=len) if expectedLinks else None
        if longTarget and len(longTarget)>120:assert sum(a['uri']==longTarget for a in actions)>=3,(style,kind,'wrapped DOI not clickable on all fragments')
        pages=[compact(p.get_text()) for p in pdf]
        sequence=[compact(alltext).index(compact(ref['text'])) for ref in entries];assert sequence==sorted(sequence),(style,kind,'reference ordering')
        for ref in entries:
            match=next((page for page in pdf if compact(ref['text']) in compact(page.get_text())),None)
            assert match is not None,(style,kind,'reference split/missing',ref['number'])
            rendered=numeric_lines(match,layout['numberIndent']) if numeric else lines(match);first=next(line for line in rendered if compact(ref['text']).startswith(compact(line[0])) and not line[0].strip().isdigit())
            assert abs(first[1][0]-(72+layout['numberIndent'] if numeric else 72))<0.2,(style,kind,'paragraph first-line alignment',ref['number'])
            if numeric:assert any(line[0].strip()==str(ref['number'])+'.' and abs(line[1][0]-72)<0.2 and abs(line[1][1]-first[1][1])<0.2 for line in rendered),(style,kind,'number-label alignment',ref['number'])
            chars=[(c['c'],'Italic' in span['font']) for _,_,spans in lines(match) for span in spans for c in span['chars'] if not c['c'].isspace()]
            stream=''.join(c for c,_ in chars);needle=compact(ref['text']);start=stream.index(needle);actual=''.join(c for c,italic in chars[start:start+len(needle)] if italic)
            assert actual==compact(''.join(r['text'] for r in ref['runs'] if r.get('italic'))),(style,kind,'rendered italics mismatch',ref['number'])
        for page in pdf:
            assert abs(page.rect.width-595.28)<0.2 and abs(page.rect.height-841.89)<0.2
            for text,box,spans in lines(page):
                if text.strip().isdigit():continue
                assert box[0]>=71.8 and box[2]<=page.rect.width-71.6 and box[1]>=71.8 and box[3]<=page.rect.height-71.6,(style,kind,box,text)
                for s in spans:
                    assert s['color']==0 and 'LiberationSerif' in s['font'].replace('-',''),(kind,s)
                    assert abs(s['size']-(layout['titleSize'] if text=='References' else 12))<0.02
        firstlines=[x for x in lines(pdf[0]) if x[0]!='References' and not x[0].strip().isdigit()]
        if numeric:
            label=next(x for x in firstlines if x[0].strip()=='1.');first=next(i for i,x in enumerate(firstlines) if compact(x[0]).startswith(compact(entries[0]['text'])[:35]));a,b=firstlines[first:first+2]
            assert abs(a[1][0]-label[1][0]-layout['numberIndent'])<0.2
        else:
            first=next(i for i,x in enumerate(firstlines) if compact(x[0]).startswith(compact(entries[0]['text'])[:35]));a,b=firstlines[first:first+2]
            assert abs(b[1][0]-a[1][0]-36)<0.2
        baseline=b[1][1]-a[1][1]
        heading=next(x for x in lines(pdf[0]) if x[0]=='References');assert any('Bold' in s['font'] for s in heading[2])
        if style=='apa':assert abs((heading[1][0]+heading[1][2])/2-pdf[0].rect.width/2)<0.3
        for i,p in enumerate(pdf,1):p.get_pixmap(matrix=fitz.Matrix(1.1,1.1)).save(out/f'{style}-{kind.lower()}-{i}.png')
        docreports[kind]={'pages':len(pdf),'measuredLineAdvancePt':baseline,'blackAcademicFont':True,'marginAndAlignmentChecked':True,'allReferencesWholeAndPresent':True,'renderedItalicsMatchExpected':True,'completeDOITargets':len(expectedLinks),'clickableDOIFragments':len(actions),'longWrappedDOITargetRetained':len(longTarget or '')>120}
    assert abs(docreports['PDF']['measuredLineAdvancePt']-docreports['Word']['measuredLineAdvancePt'])<0.06,(style,'line advance differs',docreports)
    reports[style]={'documents':docreports,'wordFontFaces':fontfaces,'wordParagraphLineMultiple':layout['lineMultiple'],'hangingIndentPt':None if numeric else 36,'numberColumnPt':layout['numberIndent'] if numeric else None,'italicsMatchExpectedRuns':True}
    print(style,json.dumps(docreports))
for name,spec in manifest['files'].items():
    raw=(base/name).read_bytes();assert hashlib.sha256(raw).hexdigest()==spec['sha256'] and len(raw)==spec['bytes']
reports['scope']='Actual Word OOXML/font deobfuscation and LibreOffice rendering versus generated PDF. Not native Microsoft Word/Safari acceptance, an independent style-expert sign-off or a submission-readiness certificate.'
(out/'measurements.json').write_text(json.dumps(reports,indent=2)+'\n')
