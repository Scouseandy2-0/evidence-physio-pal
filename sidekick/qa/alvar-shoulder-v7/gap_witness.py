"""Find direct native-axis gaps between major face-connected portions of label 107."""
import json
from pathlib import Path
import sys
import numpy as np
from scipy import ndimage as ndi

root=Path(sys.argv[1])
source=np.load(root/'native.npz')
mus,tis,start,spacing=[source[k] for k in ('muscle','tissue','start','spacing')]
meta=json.loads((root/'native-meta.json').read_text())
mask=mus==107;c,n=ndi.label(mask)
sizes=np.bincount(c[mask]); largest,second,third=np.argsort(-sizes,kind='stable')[:3]
rows=[]
for axis in range(3):
    m=np.moveaxis(c,axis,-1)
    for part in (second,third):
        hits=np.argwhere((m==largest).any(-1)&(m==part).any(-1))
        examples=[]
        for q in hits:
            line=m[tuple(q)]; nz=np.flatnonzero(line)
            q1,q2=nz[:-1],nz[1:]
            same=((line[q1]==largest)&(line[q2]==part))|((line[q2]==largest)&(line[q1]==part))
            for a,b in zip(q1[same],q2[same]):
                if 5<=b-a-1<=45: examples.append((int(b-a-1),tuple(q),int(a),int(b)))
        if not examples:continue
        length,q,a,b=sorted(examples,key=lambda row:(abs(row[0]-15),row[1]))[0]
        lo=np.insert(q,axis,a);hi=np.insert(q,axis,b);idx=np.array([lo.copy() for _ in range(length)])
        idx[:,axis]=np.arange(a+1,b)
        ij=tuple(idx.T)
        midpoint=(lo+hi)//2
        rows.append(dict(axis=axis,region=2 if part==second else 3,
            eligibleLines=len(examples),endpoints=[(lo+start).tolist(),(hi+start).tolist()],
            center=(midpoint+start).tolist(),voidRunVoxels=length,voidRunMm=length*float(spacing[axis]),
            interveningMuscleCounts={str(int(i)):int((mus[ij]==i).sum()) for i in np.unique(mus[ij])},
            interveningTissueCounts={meta['tissueNames'][i-1] if i else 'unlabelled':int((tis[ij]==i).sum()) for i in np.unique(tis[ij])}))
assert rows
(root/'gap-witness.json').write_text(json.dumps(rows,indent=2)+'\n')
