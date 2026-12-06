"""Review-only mesh comparisons. No reconstructed mesh replaces the source."""
import base64, gzip, hashlib, json
from pathlib import Path
import sys
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from skimage.measure import marching_cubes, mesh_surface_area
from trimesh import Trimesh
from trimesh.proximity import closest_point

root=Path(sys.argv[1])
raw=Path(sys.argv[2]).read_bytes()
assert hashlib.sha256(raw).hexdigest()=='94eec6e982477cac69b68ae659f1a1c73e26bcd25055e4d78370900183cbaa4f'
old=json.loads(gzip.decompress(raw))['meshes']
r=np.load(root/'native.npz'); mus,tis,start,center,spacing=(r[k] for k in ['muscle','tissue','start','center','spacing'])
meta=json.loads((root/'native-meta.json').read_text())
mm=float(spacing[0]); voxel=mm**3
assert np.all(spacing==mm) and mus.max()<512 and tis.max()<128

def stats(v,f):
    n=len(v)
    directed=f[:,[0,1,1,2,2,0]].reshape(-1,2)
    e, inv, freq=np.unique(np.sort(directed,axis=1),axis=0,return_counts=True,return_inverse=True)
    orientation=np.bincount(inv,weights=np.where(directed[:,0]<directed[:,1],1,-1))
    x,y=e.T
    graph=coo_matrix((np.ones(len(x)),(x,y)),shape=(n,n)).tocsr()
    groups,_=connected_components(graph,directed=False)
    openEdges=int((freq==1).sum()); many=int((freq>2).sum())
    mismatch=int(np.sum((freq==2)&(orientation!=0)))
    vol6=np.einsum('ij,ij->i',v[f[:,0]],np.cross(v[f[:,1]],v[f[:,2]])).sum()
    return dict(vertices=n,faces=len(f),edgeComponents=groups,openEdges=openEdges,nonManifoldEdges=many,
                opposingWindingFailures=mismatch,euler=n-len(e)+len(f),surfaceMm2=float(mesh_surface_area(v,f)),
                signedVolumeDiagnosticMm3=float(abs(vol6)/6) if not(openEdges or many or mismatch) else None)

def surf(mask,sp,level,origin):
    v,f,*_=marching_cubes(mask,level=level,spacing=(sp,)*3,allow_degenerate=False)
    return v.astype(float)+origin,f.astype(np.uint32)

def compare(a,b):
    seed=np.random.default_rng(107)
    results=[]
    for (v,f),(w,g) in [(a,b),(b,a)]:
        t=v[f]; ar=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)
        sample=t[seed.choice(len(f),2048,p=ar/ar.sum())]
        s=seed.uniform(size=(len(sample),2)); s=np.where(s.sum(1,keepdims=True)>1,1-s,s)
        points=sample[:,0]+s[:,0,None]*(sample[:,1]-sample[:,0])+s[:,1,None]*(sample[:,2]-sample[:,0])
        surface=Trimesh(vertices=w,faces=g,process=False)
        dist=np.concatenate([closest_point(surface,x)[1] for x in np.array_split(points,64)])
        results.append(dict(n=len(dist),median=float(np.median(dist)),p95=float(np.quantile(dist,.95)),max=float(dist.max())))
    return dict(rawToExperiment=results[0],experimentToRaw=results[1])

def histogram(vals,names):
    count=np.bincount(vals); keys=np.argsort(-count,kind='stable')[:12]
    return [dict(id=int(i),name=names[i-1] if i else '0 / no label in this array',voxels=int(count[i])) for i in keys if count[i]]

metrics={}
flags=np.zeros(mus.shape,dtype=np.uint8)
for item in old:
    i=item['id']; full=mus==i
    points=np.argwhere(full); lo=points.min(0); hi=points.max(0)
    sl=tuple(slice(a-1,b+2) for a,b in zip(lo,hi)); mask=full[sl]
    coord=lo+start-1
    v,f=surf(mask,mm,.5,coord*mm)
    # Replay the original exporter operation order and float32 encoding exactly.
    v0,f0,*_=marching_cubes(mask,level=.5,spacing=spacing,allow_degenerate=False)
    scene=((v0+coord*spacing-center*spacing)[:,[2,0,1]]).astype('<f4')
    saved_v=np.frombuffer(base64.b64decode(item['position']),'<f4').reshape(-1,3)
    saved_f=np.frombuffer(base64.b64decode(item['indices']),'<u4').reshape(-1,3)
    assert saved_f.tobytes() == f0.astype('<u4').tobytes() and saved_v.tobytes() == scene.tobytes(), i
    cc={}
    for k in [1,2,3]:
        labels,count=ndi.label(mask,structure=ndi.generate_binary_structure(3,k))
        sizes=np.bincount(labels[mask],minlength=count+1)
        order=np.argsort(-sizes,kind='stable')[:8]
        cc[str(6 if k==1 else 18 if k==2 else 26)]=dict(components=count,largest=int(sizes.max()),
                   outsideLargest=int(mask.sum()-sizes.max()),topSizes=[int(sizes[idx]) for idx in order if sizes[idx]])
        if k==1:
            groups=[]
            main=np.argwhere(labels==order[0]); tree=cKDTree(main)
            for ix,j in enumerate(order[:3],1):
                q=np.argwhere(labels==j)
                gap={}
                if ix>1:
                    dist,match=tree.query(q,k=1); jmin=int(np.argmin(dist))
                    u,w=main[match[jmin]],q[jmin]
                    path=np.unique(np.rint(np.linspace(u,w,41)).astype(int),axis=0)
                    gap=dict(nearestMainCenterMm=float(dist[jmin]*mm),pair=[(u+coord).tolist(),(w+coord).tolist()],shortLineMuscleIds=mus[sl][tuple(path.T)].tolist(),shortLineTissueIds=tis[sl][tuple(path.T)].tolist())
                groups.append(dict(**gap,voxels=int(sizes[j]),lo=(q.min(0)+coord).tolist(),hi=(q.max(0)+coord).tolist(),
                                   representative=(q[np.argmin(np.sum((q-q.mean(0))**2,axis=1))]+coord).tolist()))
            maproot=np.zeros(count+1,dtype=np.uint8);maproot[1:]=4;maproot[order[:3]]=np.arange(1,4)
            flags[sl]|=maproot[labels]
    # The face-adjacent halo is unique native voxels, not an inference about attachments.
    full_shell=ndi.binary_dilation(full)&~full
    zcount=mask.sum(axis=(1,2))
    row=dict(name=item['name'],voxelCount=len(points),sourceOccupancyMm3=len(points)*voxel,
             low=(lo+start).tolist(),high=(hi+start).tolist(),internalEmptyAxialPlanes=int((zcount[1:-1]==0).sum()),
             replayPositionsExact=True,replayIndicesExact=True,connectedComponents=cc,largestRegions6=groups,
             faceAdjacentMuscleLabels=histogram(mus[full_shell],meta['muscleNames']),
             faceAdjacentTissueLabels=histogram(tis[full_shell],meta['tissueNames']),
             midpoint=stats(v,f))
    if i==107:
        sdf=(ndi.distance_transform_edt(mask)-ndi.distance_transform_edt(~mask)).astype('f4')
        experiments={'native-grid SDF':surf(sdf,mm,0,coord*mm)}
        # Factor-two trilinear sampling of the field, same native centres and sign.
        fine=ndi.zoom(sdf,(np.array(sdf.shape)*2-1)/np.array(sdf.shape),order=1,prefilter=False,grid_mode=False)
        assert np.array_equal(fine[::2,::2,::2]>0,mask)
        experiments['half-spacing linear SDF']=surf(fine,mm/2,0,coord*mm)
        for k,(w,g) in experiments.items():
            row.setdefault('experiments',{})[k]={**stats(w,g),'surfaceDistanceMm':compare((v,f),(w,g)),
                  'nativeVoxelsReclassified':0,'topologyMayChange':True}
    metrics[str(i)]=row
    print(i,cc['6'],flush=True)
receipt={k:meta[k] for k in ('bounds','planes','transferred','crop')}
receipt.update(spacingMm=mm,models=metrics,clinicalApproval=False,mayDeploy=False)
(root/'native-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
# Palette packing is lossless: 9 bits exact muscle ID, 7 bits exact tissue ID.
packed=(mus.astype('<u2')|(tis.astype('<u2')<<9)).astype('<u2')
def pack(x):
    flat=x.reshape(-1); boundaries=np.r_[0,np.flatnonzero(flat[1:]!=flat[:-1])+1,len(flat)]
    start=boundaries[:-1]; count=np.diff(boundaries)
    parts=[]
    while len(start):
        parts.append((flat[start].astype(np.uint32)|(np.minimum(count,65535).astype(np.uint32)<<16)).astype('<u4'))
        if np.all(count<=65535):break
        # Process each long run in its original position, including runs >65k.
        enc=[]
        for at,n in zip(boundaries[:-1],np.diff(boundaries)):
            q,rem=divmod(int(n),65535)
            enc.extend([int(flat[at])|(65535<<16)]*q)
            if rem:enc.append(int(flat[at])|(rem<<16))
        parts=[np.asarray(enc,dtype='<u4')];break
    return base64.b64encode(np.concatenate(parts).tobytes()).decode()
asset=gzip.compress(json.dumps(dict(shape=mus.shape,start=start.tolist(),spacing=mm,
                 bytes=pack(packed),flags=pack(flags),models={k:{a:v[a] for a in ('name','largestRegions6')} for k,v in metrics.items()},
                 muscleNames=meta['muscleNames'],tissueNames=meta['tissueNames']),separators=(',',':')).encode(),mtime=0)
(root/'native-cuff.json.gz').write_bytes(asset)
print('Browser payload SHA-256:',hashlib.sha256(asset).hexdigest(),'bytes:',len(asset),flush=True)
