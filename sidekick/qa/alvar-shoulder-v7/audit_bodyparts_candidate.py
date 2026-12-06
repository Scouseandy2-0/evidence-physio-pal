"""Quantify the unmodified BodyParts3D 4.3 mirror candidates; no atlas merge."""
import hashlib, json, sys
from pathlib import Path
import numpy as np
import trimesh
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

root=Path(sys.argv[1])
r={}
for p in sorted(root.glob('*.obj')):
    mesh=trimesh.load_mesh(p,process=False)
    v,f=np.asarray(mesh.vertices),np.asarray(mesh.faces)
    # Collapse exactly coincident index entries only for the second diagnostic.
    unique,inv=np.unique(v,axis=0,return_inverse=True)
    def topo(v,f):
        edge,inv_edge,count=np.unique(np.sort(f[:,[0,1,1,2,2,0]].reshape(-1,2),axis=1),axis=0,return_counts=True,return_inverse=True)
        orient=np.bincount(inv_edge,weights=np.where(f[:,[0,1,1,2,2,0]].reshape(-1,2)[:,0]<f[:,[0,1,1,2,2,0]].reshape(-1,2)[:,1],1,-1))
        u,w=edge.T
        graph=coo_matrix((np.ones(len(u)),(u,w)),shape=(len(v),len(v))).tocsr()
        n,l=connected_components(graph,directed=False)
        sizes=np.bincount(l)
        return dict(vertices=len(v),faces=len(f),components=n,largestVertices=int(sizes.max()),
                    openEdges=int((count==1).sum()),nonManifoldEdges=int((count>2).sum()),euler=len(v)-len(edge)+len(f),windingFailures=int(np.count_nonzero((count==2)&(orient!=0))),bounds=(v.max(0)-v.min(0)).tolist())
    r[p.name]={'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'raw':topo(v,f),
                'coincidentVertexDiagnostic':topo(unique,inv[f])}
Path(sys.argv[2]).write_text(json.dumps(r,indent=2)+'\n')
for k,v in r.items():print(k,v['coincidentVertexDiagnostic'])
