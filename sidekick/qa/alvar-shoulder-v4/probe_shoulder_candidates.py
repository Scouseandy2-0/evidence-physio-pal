#!/usr/bin/env python3
"""Probe nine source labels on a handful of Alvar planes, not a segmentation."""
import importlib.util
import json
from pathlib import Path
import h5py
import numpy as np
spec=importlib.util.spec_from_file_location('alvar_v1',Path(__file__).resolve().parent.parent/'alvar-shoulder'/'extract.py')
alvar=importlib.util.module_from_spec(spec);spec.loader.exec_module(alvar)
targets={31:'Spinal part of right deltoid',59:'Acromial part of right deltoid',88:'Clavicular part of right deltoid',
         118:'Right teres major',57:'Long head of right biceps brachii',69:'Short head of right biceps brachii',
         39:'Long head of right triceps brachii',43:'Lateral head of right triceps brachii',75:'Medial head of right triceps brachii'}
reader=alvar.BoundedRangeFile()
data=[]
with h5py.File(reader,'r') as file:
    m=file['Musculature/Muscles'];t=file['Alvar/Tissues']
    names=alvar.strings(m,'muscleNames')
    assert m.shape==alvar.SHAPE and t.shape==m.shape
    for i,name in targets.items():assert names[i-1]==name
    for z in [2490,2520,2570,2660,2750,2800]:
        muscles=m[z,:,:];roi=muscles[6:307,717:1097]
        data.append({'z':z,'planesOutsideExistingBoneEdge':z<2508 or z>=2896,
          'pixelsByLabel':{i:{'acrossPlane':int(np.count_nonzero(muscles==i)),'withinExistingYXWindow':int(np.count_nonzero(roi==i))} for i in targets}})
print(json.dumps({'sourceVersion':'17.0.0','readBytes':reader.transferred,'targetNames':targets,'planes':data,
                  'anatomicalVerification':False,'meshesAdded':0},indent=2))
