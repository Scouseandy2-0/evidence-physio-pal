#!/usr/bin/env python3
"""Remesh/fragment experiments on the native label; never emits a replacement mesh."""
import json
import runpy
import sys
from pathlib import Path

import h5py
import numpy as np
from scipy.ndimage import label
from skimage.measure import marching_cubes, mesh_surface_area

origin = runpy.run_path(str(Path(__file__).resolve().parent.parent/'alvar-shoulder'/'extract.py'))
path = Path(sys.argv[1])
source = origin['BoundedRangeFile']()
with h5py.File(source, 'r') as fp:
    data = fp['Musculature/Muscles']
    if data.shape != origin['SHAPE'] or origin['strings'](data, 'muscleNames')[106] != origin['SHOULDER'][107]:
        raise ValueError('Source label/grid mismatch')
    spacing = np.asarray(data.attrs['voxelSize']).ravel()*1000
    low, high = (2460, 2980)
    pts = []
    for start in range(low, high, 10):
        p = np.argwhere(data[start:start+10,:,:] == 107)
        if p.size:
            p[:,0] += start
            pts.append(p)
    pts = np.concatenate(pts)
    if len(pts) != 317129 or not np.allclose(spacing,.5116279069767442):
        raise ValueError('Source count/spacing mismatch')
    lo, hi = pts.min(0), pts.max(0)
    assert tuple(lo) == (2562,69,783) and tuple(hi) == (2807,261,984)
mask = np.zeros(hi-lo+3, dtype=bool)
mask[tuple((pts-lo+1).T)] = True
labeled, count = label(mask)
sizes = np.bincount(labeled[mask], minlength=count+1)
main = int(np.argmax(sizes))

def trial(name, volume, step=1, level=.5):
    v,f,*_ = marching_cubes(volume, level, spacing=spacing, step_size=step, allow_degenerate=False)
    return dict(name=name, level=level, voxelStep=step,
                maskVoxels=int(volume.sum()), surfaceAreaMm2=float(mesh_surface_area(v,f)),
                boundsMm=np.array([v.min(0),v.max(0)]).tolist(), **origin['mesh_stats'](v,f))

tests = [trial('source-mask / exact midpoint',mask), trial('lower isovalue',mask,level=.42),
         trial('upper isovalue',mask,level=.58), trial('coarse-grid remesh',mask,step=2),
         trial('delete single-voxel components (review only)',mask & (sizes[labeled] > 1)),
         trial('largest component only (rejected)',labeled == main)]
assert tests[0]['triangles'] == 288468 and tests[0]['nonManifoldEdges'] == 345
result = dict(label=107, spatialBounds=[lo.tolist(),hi.tolist()], slabHalfOpen=[low,high],
              emptyMarginVoxels=[int(lo[0]-low),int(high-1-hi[0])], gridSpacingMm=spacing.tolist(),
              sourceReadBytes=source.transferred, components6=count, largestComponentVoxels=int(sizes[main]),
              singletonVoxels=int(np.sum(sizes==1)), nonMainSizeLargest=sorted(sizes[1:].tolist(),reverse=True)[1:9],
              sourceMaskVolumeMm3=float(mask.sum()*np.prod(spacing)), tests=tests)
path.write_text(json.dumps(result,indent=2)+'\n')
