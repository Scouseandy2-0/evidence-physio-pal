#!/usr/bin/env python3
"""Reproducible bounded surface and normals trial on the pinned right subscapularis."""
import base64
import gzip
import hashlib
import json
from pathlib import Path
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

expected = '94eec6e982477cac69b68ae659f1a1c73e26bcd25055e4d78370900183cbaa4f'
root = Path(sys.argv[1])
compressed = (root/'shoulder-review.json.gz').read_bytes()
assert hashlib.sha256(compressed).hexdigest() == expected
m = next(m for m in json.loads(gzip.decompress(compressed))['meshes'] if m['id'] == 107)
p = np.frombuffer(base64.b64decode(m['position']), '<f4').reshape(-1,3).astype(float)
f = np.frombuffer(base64.b64decode(m['indices']), '<u4').reshape(-1,3)
n = len(p)
edges, freq = np.unique(np.sort(np.concatenate([f[:,[0,1]], f[:,[1,2]], f[:,[2,0]]]),axis=1),
                        axis=0,return_counts=True)
u,v = edges.T
adj = coo_matrix((np.ones(len(u)*2),(np.r_[u,v],np.r_[v,u])),shape=(n,n)).tocsr()
degree = np.asarray(adj.sum(axis=1)).ravel()
groups, membership = connected_components(adj,directed=False)
assert degree.min() > 0
assert len(f) == 288468 and (freq>2).sum() == 345 and not (freq==1).any()
fixed = np.zeros(n, dtype=bool)
fixed[edges[freq != 2]] = True
# Include a one-ring buffer around exceptional edges; do not move extremal points.
fixed |= (adj @ fixed.astype(float)) > 0
fixed |= ((p == p.min(0)) | (p == p.max(0))).any(axis=1)

def faces(x):
    t = x[f]
    return np.cross(t[:,1]-t[:,0], t[:,2]-t[:,0])

def unit(x):
    return x/np.maximum(1e-15,np.linalg.norm(x,axis=1,keepdims=True))

def vertex_normals(x, cross):
    normals = np.zeros_like(x)
    t = x[f]
    for c in range(3):
        left = unit(t[:,(c+1)%3]-t[:,c])
        right = unit(t[:,(c+2)%3]-t[:,c])
        angle = np.arctan2(np.linalg.norm(np.cross(left,right),axis=1),np.sum(left*right,axis=1))
        np.add.at(normals,f[:,c],unit(cross)*angle[:,None])
    return unit(normals)

def radial_clip(d, cap):
    return d*np.minimum(1,cap/np.maximum(1e-15,np.linalg.norm(d,axis=1,keepdims=True)))

b = faces(p)
normal = vertex_normals(p,b)
# Smooth the normal component only; retain sharp/inconsistent neighbourhoods more strongly.
alignment = (1+np.sum(normal[u]*normal[v],axis=1))*.5
weights = alignment**4
mat = coo_matrix((np.r_[weights,weights],(np.r_[u,v],np.r_[v,u])),shape=(n,n)).tocsr()
den = np.maximum(1e-9,np.asarray(mat.sum(axis=1))).reshape(-1,1)
q = p.copy()
for _ in range(5):
    for amount in (.52,-.53):
        d = mat@q/den - q
        d = np.sum(normal*d,axis=1,keepdims=True)*normal
        d[fixed] = 0
        q = p + radial_clip(q-p+amount*d,.119)
delta = np.rint((q-p)*1000).astype('<i2')
q = (p+delta*.001).astype('<f4').astype(float)
cross = faces(q)
dist = np.linalg.norm(q-p,axis=1)
assert not np.any(np.linalg.norm(cross,axis=1)<1e-8) and np.all(np.sum(cross*b,axis=1)>0)
assert np.max(dist)<=.121 and np.array_equal(q[fixed],p[fixed])
# Same signed winding correction used by the V5 viewer. This does not change topology.
volume6 = np.sum(np.sum(p[f[:,0]]*b,axis=1))
sign = 1 if volume6>=0 else -1
# Render-only angle-weighted normals, lightly blended in coherent neighbourhoods.
norms = {}
for name,vertices,c in [('raw',p,b),('trial',q,cross)]:
    z = vertex_normals(vertices,c)*sign
    d = np.sum(z[u]*z[v],axis=1)
    kept = d > np.cos(np.deg2rad(40))
    aa,bb,ww = u[kept],v[kept],d[kept]**4
    smooth = coo_matrix((np.r_[ww,ww],(np.r_[aa,bb],np.r_[bb,aa])),shape=(n,n)).tocsr()
    z2 = unit(.7*z+.3*unit(smooth@z))
    z2[fixed] = z[fixed]
    norms[name] = np.rint(z2*32767).astype('<i2')
pack = lambda a: base64.b64encode(a.tobytes()).decode()
data = gzip.compress(json.dumps(dict(kind='alvar-edge-review-107',parent=expected,
    delta=pack(delta),normals={k:pack(x) for k,x in norms.items()}),separators=(',',':')).encode(),mtime=0)
outfile = Path(sys.argv[2])
outfile.mkdir(parents=True,exist_ok=True)
(outfile/'edge-trial.json.gz').write_bytes(data)
raw_area, processed_area = (np.linalg.norm(x,axis=1).sum()/2 for x in [b,cross])
receipt = dict(assetSha256=hashlib.sha256(data).hexdigest(), assetBytes=len(data),label=107,
    rawSha256=expected, vertices=n, triangles=len(f), openEdges=int((freq==1).sum()),
    nonManifoldEdges=int((freq>2).sum()), meshVertexComponents=groups,
    largestMeshVertexComponents=sorted(np.bincount(membership).tolist(),reverse=True)[:8],
    pinnedVertices=int(fixed.sum()), maxDisplacementMm=float(dist.max()),
    p95DisplacementMm=float(np.quantile(dist,.95)), p50DisplacementMm=float(np.quantile(dist,.5)),
    rawAreaMm2=float(raw_area), processedAreaMm2=float(processed_area),
    areaDeltaPct=float(100*(processed_area/raw_area-1)), facesRemoved=0, sourceVoxelsChanged=0,
    flippedOrDegenerateFaces=0, volumeChangeMm3=None,
    volumeLimitation='Non-manifold input and not a validated enclosed volume; volume change not asserted.',
    limitations='Same indices and bounded corresponding-face displacement; does not prove absence of self-intersections or anatomical accuracy.')
(outfile/'edge-trial-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps(receipt,indent=2))
