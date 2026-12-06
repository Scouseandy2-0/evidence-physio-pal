"""Bounded source replay: no new muscle labels or inferred attachment geometry."""
import json
from pathlib import Path
import runpy
import sys

import h5py
import numpy as np

old = runpy.run_path(str(Path(__file__).resolve().parent.parent/'alvar-shoulder'/'extract.py'))
ids = list(old['SHOULDER'])
source = old['BoundedRangeFile']()
out = Path(sys.argv[1]); out.mkdir(exist_ok=True)
with h5py.File(source,'r') as file:
    a,t = file['Musculature/Muscles'],file['Alvar/Tissues']
    names=old['strings'](a,'muscleNames')
    spacing = np.asarray(a.attrs['voxelSize']).ravel()*1000
    assert a.shape == t.shape == old['SHAPE']
    assert all(names[i-1] == old['SHOULDER'][i] for i in ids)
    assert np.allclose(spacing,.5116279069767442)
    assert np.array_equal(a.attrs['voxelSize'],t.attrs['voxelSize'])
    # Scan the full original in-plane extent and every axial index, plus outer guards.
    bounds=(2410,3030)
    pts={i:[] for i in ids}
    seen=[]
    for z in range(bounds[0],bounds[1],10):
        data=a[z:z+10,:,:]
        assert data.shape[0] == 10
        seen.extend(range(z,z+10))
        for i in ids:
            p=np.argwhere(data==i)
            if p.size:
                p[:,0]+=z; pts[i].append(p)
    assert seen==list(range(*bounds))
    p={i:np.concatenate(seq) for i,seq in pts.items()}
    assert all(len(p[i]) and p[i][:,0].min()>=2460 and p[i][:,0].max()<2980 for i in ids)
    allp=np.concatenate(list(p.values()))
    lo,hi=allp.min(0),allp.max(0)
    start,stop=lo-5,hi+6
    rz,ry,rx=(slice(int(l),int(h)) for l,h in zip(start,stop))
    muscle,tissue=a[rz,ry,rx],t[rz,ry,rx]
    assert all(np.array_equal(np.argwhere(muscle==i)+start,p[i]) for i in ids)
    np.savez_compressed(out/'native.npz', muscle=muscle,tissue=tissue,start=start,stop=stop,spacing=spacing,center=(lo+hi)/2)
    (out/'native-meta.json').write_text(json.dumps(dict(bounds=bounds,planes=len(seen),transferred=source.transferred,
           muscleNames=names,tissueNames=old['strings'](t,'tissueNames'),crop=[start.tolist(),stop.tolist()]),indent=2))
print('Original slab and extra guards read; paired source masks saved locally.',flush=True)
