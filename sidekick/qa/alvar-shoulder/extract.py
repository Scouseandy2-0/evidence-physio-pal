#!/usr/bin/env python3
"""Bounded, local-only review extraction. No publication, auth or cloud resources."""
import argparse
import base64
import collections
import csv
import gzip
import hashlib
import io
import json
import re
import urllib.request
from pathlib import Path

import h5py
import numpy as np
from scipy.ndimage import label
from skimage.measure import marching_cubes

URL = 'https://zenodo.org/records/14901199/files/Alvar_v17_0_0.h5'
SIZE = 2213307046
BLOCK = 262144
LIMIT = 16 * 1024 * 1024
SHOULDER = {121: 'Right supraspinatus', 56: 'Right infraspinatus',
            107: 'Right subscapularis', 123: 'Right teres minor'}
SHAPE = (3439, 542, 1310)
SLAB = (2460, 2980)

class BoundedRangeFile(io.RawIOBase):
    def __init__(self):
        self.pos, self.transferred, self.cache = 0, 0, {}

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos

    def seek(self, offset, whence=0):
        self.pos = offset if whence == 0 else (self.pos if whence == 1 else SIZE) + offset
        if not 0 <= self.pos <= SIZE:
            raise ValueError('Position outside pinned file')
        return self.pos

    def readinto(self, buffer):
        count = min(len(buffer), SIZE-self.pos)
        left = count
        while left:
            start = self.pos // BLOCK * BLOCK
            block = self.cache.get(start)
            if block is None:
                stop = min(start+BLOCK-1, SIZE-1)
                length = stop-start+1
                if self.transferred+length > LIMIT:
                    raise ValueError('Stopped at the 16 MiB range budget')
                req = urllib.request.Request(f'{URL}?download=1&review_range={start}',
                    headers={'Range':f'bytes={start}-{stop}', 'Accept-Encoding':'identity'})
                with urllib.request.urlopen(req, timeout=20) as reply:
                    if (reply.status, reply.headers.get('Content-Range')) != (206, f'bytes {start}-{stop}/{SIZE}'):
                        raise ValueError('Expected exactly the pinned partial response')
                    block = reply.read(length+1)
                if len(block) != length:
                    raise ValueError('Wrong partial response length')
                self.cache[start] = block
                self.transferred += length
            offset = self.pos-start
            take = min(left, len(block)-offset)
            buffer[count-left:count-left+take] = block[offset:offset+take]
            self.pos += take
            left -= take
        return count

def strings(dataset, key):
    return [x.decode('utf-8', errors='strict') if isinstance(x, bytes) else str(x)
            for x in dataset.attrs[key].reshape(-1)]

def side_for(name):
    sides = re.findall(r'\b(left|right)\b', name, flags=re.I)
    return sides[0].lower() if len(sides) == 1 else 'unmarked'

def audit(names, out):
    counts = collections.Counter(names)
    by_name = collections.defaultdict(list)
    for i, name in enumerate(names, start=1):
        by_name[name.casefold()].append(i)
    rows = []
    for i, name in enumerate(names, start=1):
        side = side_for(name)
        candidates = by_name.get(re.sub(r'\b'+side+r'\b', {'left':'right','right':'left'}[side],name,
                                         count=1,flags=re.I).casefold(),[]) if side != 'unmarked' else []
        rows.append((i,name,side,','.join(map(str,candidates)),counts[name],
                     'matched' if len(candidates)==1 else 'multiple' if candidates else 'none' if side!='unmarked' else 'not assessed'))
    with (out/'muscle-label-audit.csv').open('x',encoding='utf-8',newline='') as fp:
        writer=csv.writer(fp)
        writer.writerow(['source_label_id','exact_source_name','side_in_name','exact_opposite_ids','exact_name_count','opposite_name_match'])
        writer.writerows(rows)
    return {'entries':len(rows),'distinctNames':len(counts),
            'sides':dict(collections.Counter(row[2] for row in rows)),
            'oppositeNameMatch':dict(collections.Counter(row[5] for row in rows)),
            'duplicateNames':{name:count for name,count in counts.items() if count>1},
            'unmatchedSidedIds':[row[0] for row in rows if row[5]=='none']}

def mesh_stats(vertices, faces):
    edges=np.sort(np.concatenate((faces[:,[0,1]],faces[:,[1,2]],faces[:,[0,2]])),axis=1)
    _, frequencies=np.unique(edges,axis=0,return_counts=True)
    return {'vertices':len(vertices),'triangles':len(faces),'openEdges':int(np.sum(frequencies==1)),
            'nonManifoldEdges':int(np.sum(frequencies>2))}

def pack(values,dtype):
    return base64.b64encode(np.ascontiguousarray(values,dtype=dtype).tobytes()).decode('ascii')

def muscle_shape(points, spacing):
    lo,hi=points.min(0),points.max(0)
    mask=np.zeros(hi-lo+3,dtype=bool)
    mask[tuple((points-lo+1).T)]=True
    components,count=label(mask)
    sizes=np.bincount(components.ravel());sizes[0]=0
    big=components==np.argmax(sizes)
    def surface(volume):
        v,f,_,_=marching_cubes(volume,level=.5,spacing=spacing,allow_degenerate=False)
        return v+(lo-1)*spacing,np.asarray(f,dtype=np.uint32)
    vertices,faces=surface(mask)
    # Comparison only. Never replace the raw display by an automatic repair.
    simple_vertices,simple_faces=surface(big)
    return vertices,faces,{'voxelCount':len(points),'components6':count,'largestComponentVoxels':int(sizes.max()),
            'raw':mesh_stats(vertices,faces),
            'largestOnlyComparison':{'removedVoxels':len(points)-int(sizes.max()),**mesh_stats(simple_vertices,simple_faces)}}

def main():
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('out',type=Path)
    out=args.parse_args().out
    out.mkdir(mode=0o700)
    source=BoundedRangeFile()
    with h5py.File(source,'r') as file:
        muscles=file['Musculature/Muscles'];tissues=file['Alvar/Tissues']
        names=strings(muscles,'muscleNames');tissue_names=strings(tissues,'tissueNames')
        if len(names)!=398 or any(names[i-1]!=name for i,name in SHOULDER.items()):
            raise ValueError('Dataset identity or verified source labels differ')
        if muscles.shape != SHAPE or tissues.shape != SHAPE:
            raise ValueError('Pinned grid geometry differs')
        spacing=np.asarray(muscles.attrs['voxelSize'])*1000
        tissue_spacing=np.asarray(tissues.attrs['voxelSize'])*1000
        if not np.array_equal(spacing,tissue_spacing) or not np.allclose(spacing,.51163,atol=.00002):
            raise ValueError('Same-grid tissue context cannot be established')
        found={i:[] for i in SHOULDER}
        for z in range(*SLAB,10):
            slab=muscles[z:min(SLAB[1],z+10),:,:]
            for i in found:
                points=np.argwhere(slab==i)
                if points.size:
                    points[:,0]+=z
                    found[i].append(points)
        grid={i:np.concatenate(blocks) for i,blocks in found.items()}
        all_points=np.concatenate(list(grid.values()))
        # An observed empty rim limits crop ambiguity, not whole-file absence.
        if min(all_points[:,0])<=SLAB[0] or max(all_points[:,0])>=SLAB[1]-1:
            raise ValueError(f'Extraction touches the axial crop boundary ({all_points[:,0].min()} to {all_points[:,0].max()})')
        lo=all_points.min(0);hi=all_points.max(0)
        shift=(lo+hi)/2*spacing
        meshes=[]; rows={}
        for i,points in grid.items():
            vertices,faces,metrics=muscle_shape(points,spacing)
            # right-handed reorder: dataset z,y,x -> x,z,y. No mirroring.
            scene=(vertices-shift)[:,[2,0,1]]
            meshes.append({'id':i,'name':SHOULDER[i],'position':pack(scene,'<f4'),'indices':pack(faces,'<u4')})
            rows[str(i)]={'name':SHOULDER[i],'observedCropMin':points.min(0).tolist(),'observedCropMax':points.max(0).tolist(),**metrics}
        # Use one paired axial sample in the same source grid. Combine cortical and
        # cancellous only for a 2D context panel; do not invent named bones.
        z=int((lo[0]+hi[0])//2)
        y1,y2=int(max(0,lo[1]-12)),int(min(SHAPE[1],hi[1]+13))
        x1,x2=int(max(0,lo[2]-12)),int(min(SHAPE[2],hi[2]+13))
        tissue_slice=tissues[z,y1:y2,x1:x2]
        muscle_slice=muscles[z,y1:y2,x1:x2]
        indices=[tissue_names.index(name)+1 for name in ('cancellous_bone','cortical_bone')]
        bone=np.isin(tissue_slice,indices)
        # Slice pixel value 0=background, 1=bone tissue, 2-5=cuff labels.
        ref=np.where(bone,1,0).astype(np.uint8)
        for colour,i in enumerate(SHOULDER,start=2):
            ref[muscle_slice==i]=colour
        assert np.any(bone)
        package={'version':'alvar-17.0.0','licence':'CC BY-SA 4.0','frame':'source-array-axes-not-clinical-landmarks','meshes':meshes,
                 'tissueContext':{'index':z,'width':x2-x1,'height':y2-y1,'data':pack(ref,'u1'),'bonePixels':int(bone.sum()),'boneIds':indices}}
        encoded=json.dumps(package,separators=(',',':')).encode('utf-8')
        compressed=gzip.compress(encoded,compresslevel=9,mtime=0)
        (out/'shoulder-review.json.gz').write_bytes(compressed)
        report={'sourceVersion':'17.0.0','sourceURL':URL,'fileBytes':SIZE,
                'licence':'CC BY-SA 4.0','sourceDigestNote':'Range sample only; full archive digest not checked',
                'sourceReadBytes':source.transferred,'gridShape':list(SHAPE),'voxelSpacingMm':spacing.tolist(),
                'roiZHalfOpen':list(SLAB),'catalogue':audit(names,out),'tissueNames':tissue_names,
                'boneContext':{k:v for k,v in package['tissueContext'].items() if k!='data'},
                'models':rows,'assetBytes':len(compressed),'assetSHA256':hashlib.sha256(compressed).hexdigest(),
                'clinicalApproval':False,'mayDeploy':False}
        (out/'receipt.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
        print('Local Alvar review cut: 4 muscle masks, aligned 2D tissue context; no clinical approval or deployment.')

if __name__=='__main__':
    main()
