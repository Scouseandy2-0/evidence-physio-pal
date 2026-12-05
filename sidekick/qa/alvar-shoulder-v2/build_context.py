#!/usr/bin/env python3
"""Construct a separate reviewer layer from Alvar v17, not app runtime data."""
import argparse
import base64
import gzip
import hashlib
import importlib.util
import json
from pathlib import Path

import h5py
import numpy as np
from scipy.ndimage import binary_opening, label
from skimage.measure import marching_cubes

here = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('alvar_review_v1', here.parent/'alvar-shoulder'/'extract.py')
v1 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v1)
ORIGINAL = '94eec6e982477cac69b68ae659f1a1c73e26bcd25055e4d78370900183cbaa4f'
MAX_SHIFT_MM = .15
DELTA_MM = .0025

def sha(data):
    return hashlib.sha256(data).hexdigest()

def unpack(encoded, dtype):
    return np.frombuffer(base64.b64decode(encoded, validate=True), dtype=dtype).reshape(-1,3)

def edges(faces):
    all_edges = np.sort(np.concatenate((faces[:,[0,1]], faces[:,[1,2]], faces[:,[0,2]])), axis=1)
    return np.unique(all_edges,axis=0,return_counts=True)

def face_vectors(points, faces):
    a,b,c = (points[faces[:,i]] for i in range(3))
    return np.cross(b-a,c-a)

def topology(points, faces):
    _,n = edges(faces)
    return {'vertices':len(points),'triangles':len(faces),'openEdges':int(np.sum(n==1)),
            'nonManifoldEdges':int(np.sum(n>2))}

def preview_delta(points,faces):
    # One conservative Taubin-like pass. Keep exceptional edge vertices fixed.
    # Trial changes the surface preview only. It does not relabel source voxels.
    graph,incidence = edges(faces)
    j,k=graph.T
    degree=np.bincount(graph.ravel(),minlength=len(points))[:,None]
    fixed=np.zeros(len(points),dtype=bool)
    fixed[graph[incidence!=2].ravel()]=True
    def laplace(p):
        neighbours=np.zeros_like(p)
        np.add.at(neighbours,j,p[k]);np.add.at(neighbours,k,p[j])
        dv=neighbours/np.maximum(1,degree)-p
        dv[fixed]=0
        return dv
    smooth=points+.30*laplace(points)
    smooth-=.31*laplace(smooth)
    delta=smooth-points
    lengths=np.linalg.norm(delta,axis=1,keepdims=True)
    # Leave space for encoding rounding. Confirm the encoded geometry itself.
    delta*=np.minimum(1,.145/np.maximum(lengths,1e-12))
    quantised=np.rint(delta/DELTA_MM).astype(np.int8)
    measured=quantised*DELTA_MM
    before,after=face_vectors(points,faces),face_vectors(points+measured,faces)
    invalid=np.einsum('ij,ij->i',before,after)<=0
    # If an orientation check objects, freeze the whole muscle for this comparison.
    if invalid.any():
        quantised[:]=0
        measured=quantised*DELTA_MM
        after=before
    shifts=np.linalg.norm(measured,axis=1)
    if np.max(shifts)>MAX_SHIFT_MM:
        raise ValueError('Encoded comparison exceeds the displacement ceiling')
    area0=float(np.linalg.norm(before,axis=1).sum()/2)
    area1=float(np.linalg.norm(after,axis=1).sum()/2)
    # Diagnostic only. Open/non-manifold surfaces aren't used to estimate tissue volume.
    vol0,vol1=None,None
    if np.all(incidence==2):
        def volume(p,vectors):
            return abs(float(np.einsum('ij,ij->i',p[faces[:,0]],vectors).sum()/6))
        vol0=volume(points,before);vol1=volume(points+measured,after)
    return quantised,{'maxDisplacementMm':float(np.max(shifts)),
                      'p95DisplacementMm':float(np.quantile(shifts,.95)),
                      'areaChangePercent':(area1-area0)*100/area0,
                      'sourceVoxelsChanged':0,'fixedVertices':int(fixed.sum()),
                      'revertedBecauseOfFaceOrientation':bool(invalid.any()),
                      'estimatedSurfaceVolumeChangePercent':None if not vol0 else (vol1-vol0)*100/vol0}

def components(mask):
    connected,total=label(mask)
    counts=np.bincount(connected.ravel())[1:]
    strongest=sorted(counts.tolist(),reverse=True)
    return {'count6':total,'largestVoxelCounts':strongest[:8],
            'countAtLeast1000':int(np.sum(counts>=1000))}

def norm_check(vertices, faces, mask):
    # In voxel-index coordinates. An outward probe should leave the bone.
    # This is a sampled orientation check, not a test of anatomical correctness.
    offset=vertices[faces].mean(axis=1)
    norm = face_vectors(vertices,faces)
    norm /= np.maximum(np.linalg.norm(norm,axis=1,keepdims=True),1e-12)
    def lookup(pos):
        p=np.rint(pos).astype(np.int32)
        valid=((p>=0)&(p<mask.shape)).all(axis=1)
        return valid,mask[tuple(np.clip(p,0,np.array(mask.shape)-1).T)]
    inside_valid, inside = lookup(offset-.65*norm)
    outside_valid, outside = lookup(offset+.65*norm)
    a=inside_valid & outside_valid
    return int(np.count_nonzero(a & inside & ~outside)),int(np.count_nonzero(a & outside & ~inside))

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('v1',type=Path);ap.add_argument('out',type=Path);args=ap.parse_args()
    source_bytes=(args.v1/'shoulder-review.json.gz').read_bytes()
    baseline=json.loads((args.v1/'receipt.json').read_text())
    if sha(source_bytes)!=ORIGINAL or baseline['assetSHA256']!=ORIGINAL:
        raise ValueError('Raw v1 review asset does not match the approved comparison input')
    raw=json.loads(gzip.decompress(source_bytes))
    args.out.mkdir(mode=0o700)
    bounds=np.array([[[*row['observedCropMin']],[*row['observedCropMax']]] for row in baseline['models'].values()])
    low=bounds[:,0,:].min(axis=0);high=bounds[:,1,:].max(axis=0);anchor=(low+high)/2
    if not np.array_equal(anchor,[2701.5,156,906.5]):
        raise ValueError('Unexpected registration anchor')
    start=np.maximum(0,low-np.array([54,45,58]))
    end=np.minimum(v1.SHAPE,high+np.array([55,46,59]))
    context=[]
    r=v1.BoundedRangeFile()
    with h5py.File(r,'r') as file:
        t=file['Alvar/Tissues'];m=file['Musculature/Muscles']
        sizes=np.asarray(t.attrs['voxelSize']).reshape(-1)*1000
        # Origin and frame validated against the v1 receipt and exact matching grids.
        if t.shape!=v1.SHAPE or m.shape!=v1.SHAPE or not np.array_equal(t.attrs['voxelSize'],m.attrs['voxelSize']) or not np.array_equal(sizes,baseline['voxelSpacingMm']):
            raise ValueError('Source grids differ')
        names=v1.strings(t,'tissueNames')
        ids=[names.index(n)+1 for n in ('cancellous_bone','cortical_bone')]
        if ids!=[11,17]: raise ValueError('Unexpected tissue codes')
        for z in range(int(start[0]),int(end[0]),10):
            slab=t[z:min(z+10,int(end[0])),start[1]:end[1],start[2]:end[2]]
            context.append(np.isin(slab,ids))
    mask=np.concatenate(context)
    if not mask.any(): raise ValueError('No bone tissue in crop')
    vertices,faces,_,_=marching_cubes(mask,.5,allow_degenerate=False)
    plus,minus=norm_check(vertices,faces,mask)
    reverse=minus>plus
    if reverse:
        faces=faces[:,[0,2,1]]
    if max(plus,minus)<=min(plus,minus)*4:
        raise ValueError('Bone normals could not be oriented from sampled source field')
    ordered=((vertices+start-anchor)*2)[:,[2,0,1]]
    packed=np.rint(ordered).astype(np.int16)
    if not np.array_equal(packed,ordered): raise ValueError('Exact half-voxel representation failed')
    rows={};deltas={}
    for mesh in raw['meshes']:
        points=unpack(mesh['position'],'<f4').astype(np.float64);f=unpack(mesh['indices'],'<u4')
        warped,metrics=preview_delta(points,f)
        rows[str(mesh['id'])]=metrics
        deltas[str(mesh['id'])]=v1.pack(warped,'i1')
    raw_counts=components(mask);opened=binary_opening(mask,iterations=1);opened_counts=components(opened)
    cuts=[int(np.take(mask,k,axis=a).sum()) for a in range(3) for k in (0,mask.shape[a]-1)]
    mesh={'kind':'alvar-v17-native-context-v2','baselineSha256':ORIGINAL,'units':'mm',
          'halfVoxelMm':float(sizes[0]/2),'bone':{'label':'Unlabelled native bone tissue','positionGrid':v1.pack(packed,'<i2'),
          'indices':v1.pack(faces,'<u4')},'deltaMm':DELTA_MM,'comparison':deltas}
    encoded=gzip.compress(json.dumps(mesh,separators=(',',':')).encode(),compresslevel=9,mtime=0)
    (args.out/'native-context.json.gz').write_bytes(encoded)
    receipt={'sourceVersion':'17.0.0','v1AssetSHA256':ORIGINAL,'contextAssetSHA256':sha(encoded),'contextAssetBytes':len(encoded),
             'sourceReadBytes':r.transferred,'sourceSpacingMm':sizes.tolist(),'boneTissueIds':ids,'gatedFromCustomerAtlas':True,
             'cropMinIncludedZYX':start.tolist(),'cropMaxExcludedZYX':end.tolist(),'sharedAnchorZYX':anchor.tolist(),
             'boneVoxelsOnSixCutPlanes':cuts,'boneVoxels':int(mask.sum()),
             'boneMesh':topology(vertices,faces),'normalProbeOutward':max(plus,minus),'normalProbeInward':min(plus,minus),
             'faceWindingReversed':reverse,'boneComponents6':raw_counts,
             'diagnosticOpeningOnly':{'removedVoxels':int(mask.sum()-opened.sum()),**opened_counts},
             'muscleComparison':rows,'clinicalApproval':False,'boneNamesVerified':False}
    (args.out/'native-context-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    print('Generated bounded, same-grid bone context and optional measured muscle comparison. No bone names or clinical sign-off.')

if __name__=='__main__':
    main()
