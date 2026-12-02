#!/usr/bin/env python3
"""Lossless indexed GLB trial from the checksum-pinned official IS-A archive.

Never writes runtime assets. Keeps one shared source-to-view transform; does not
infer individual muscle names, sides or independent anatomical approval.
"""
import argparse
import csv
import hashlib
import json
import math
import pathlib
import struct
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]


def pack_obj(text, element):
    points, triangles = [], []
    for line in text.splitlines():
        fields = line.split()
        if not fields:
            continue
        if fields[0] == 'v':
            point = tuple(map(float, fields[1:4]))
            if len(point) != 3 or not all(math.isfinite(v) for v in point):
                raise ValueError('Invalid vertex')
            # Explicit rigid transform + units only. No per-structure centring.
            x, y, z = point
            points.append((x * .001, z * .001, -y * .001))
        elif fields[0] == 'f':
            indices = [int(f.split('/')[0]) for f in fields[1:]]
            indices = [i - 1 if i > 0 else len(points) + i if i < 0 else -1 for i in indices]
            # Avoid inventing a triangulation of an unexamined polygon.
            if len(indices) != 3 or len(set(indices)) != 3 or any(i < 0 or i >= len(points) for i in indices):
                raise ValueError('Expected valid triangular source faces')
            triangles.append(indices)
    if not points or not triangles:
        raise ValueError('Empty geometry')
    normals = [[0., 0., 0.] for _ in points]
    for a, b, c in triangles:
        u = [points[b][i] - points[a][i] for i in range(3)]
        v = [points[c][i] - points[a][i] for i in range(3)]
        cross = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]]
        if sum(n*n for n in cross) <= 1e-30:
            raise ValueError('Zero-area source triangle')
        for index in (a, b, c):
            normals[index] = [normals[index][i] + cross[i] for i in range(3)]
    for index, normal in enumerate(normals):
        length = math.sqrt(sum(v*v for v in normal))
        if length == 0:
            raise ValueError('Unused vertex or cancelling normals')
        normals[index] = [v / length for v in normal]
    positions = struct.pack('<' + 'f' * len(points) * 3, *(v for p in points for v in p))
    normal_bytes = struct.pack('<' + 'f' * len(points) * 3, *(v for p in normals for v in p))
    indices = struct.pack('<' + 'I' * len(triangles) * 3, *(v for t in triangles for v in t))
    binary = positions + normal_bytes + indices
    bounds = {'min':[min(p[i] for p in points) for i in range(3)], 'max':[max(p[i] for p in points) for i in range(3)]}
    gltf = {
        'asset':{'version':'2.0','copyright':'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International','generator':'PhysioSidekick isolated BP3D candidate; review pending'},
        'scene':0, 'scenes':[{'nodes':[0]}],
        'nodes':[{'name':element,'mesh':0,'extras':{'sourceElement':element,'independentlyReviewed':False}}],
        'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1},'indices':2}]}],
        'buffers':[{'byteLength':len(binary)}],
        'bufferViews':[{'buffer':0,'byteOffset':0,'byteLength':len(positions),'target':34962},
                       {'buffer':0,'byteOffset':len(positions),'byteLength':len(normal_bytes),'target':34962},
                       {'buffer':0,'byteOffset':len(positions)+len(normal_bytes),'byteLength':len(indices),'target':34963}],
        'accessors':[{'bufferView':0,'componentType':5126,'count':len(points),'type':'VEC3',**bounds},
                     {'bufferView':1,'componentType':5126,'count':len(points),'type':'VEC3'},
                     {'bufferView':2,'componentType':5125,'count':len(triangles)*3,'type':'SCALAR'}]
    }
    metadata = json.dumps(gltf, separators=(',',':')).encode()
    metadata += b' ' * (-len(metadata) % 4)
    glb = struct.pack('<III',0x46546c67,2,28+len(metadata)+len(binary))
    glb += struct.pack('<II',len(metadata),0x4e4f534a) + metadata
    glb += struct.pack('<II',len(binary),0x004e4942) + binary
    rounded = struct.unpack('<'+'f'*len(points)*3, positions)
    error = max(abs(a-b) for a,b in zip((v for p in points for v in p),rounded))
    return glb, {'vertices':len(points),'triangles':len(triangles),'viewBounds':bounds,'maxFloat32CoordinateErrorInViewUnits':error}


def build(archive, output, selections):
    audit = json.loads((ROOT/'docs/bodyparts3d-isa-crosswalk-2026-12-02.json').read_text())
    if hashlib.sha256(archive.read_bytes()).hexdigest() != audit['inputs']['archive']['sha256']:
        raise ValueError('Official archive checksum differs from the audited source')
    output = output.resolve()
    if output == ROOT or ROOT/'web' == output or ROOT/'web' in output.parents:
        raise ValueError('Candidate output must be outside runtime assets')
    if output.exists():
        raise ValueError('Use a new output folder; existing evidence is preserved')
    mappings = [m for m in audit['mappings'] if m['id'] in selections]
    if len(mappings) != len(set(selections)) or any(not m['allConstituentsMapped'] for m in mappings):
        raise ValueError('Every requested selection needs a complete pinned mapping')
    elements = sorted({e for m in mappings for e in m['candidateElementFiles']})
    checks = {r['element']:r for r in audit['candidateMeshRecords']}
    # Prepare everything before writing, so a rejected mesh cannot leave a partial trial.
    models, records = {}, []
    with zipfile.ZipFile(archive) as source:
        paths = {pathlib.PurePosixPath(p).stem:p for p in source.namelist() if p.endswith('.obj')}
        for element in elements:
            raw = source.read(paths[element])
            if hashlib.sha256(raw).hexdigest() != checks[element]['sha256']:
                raise ValueError('Element hash differs from audited source')
            try:
                models[element], metrics = pack_obj(raw.decode('utf-8-sig'), element)
            except ValueError as error:
                raise ValueError(f'{element}: {error}') from error
            records.append({'element':element,'sourceSha256':checks[element]['sha256'],
                            'glbSha256':hashlib.sha256(models[element]).hexdigest(),
                            'sourceBytes':len(raw),'glbBytes':len(models[element]),**metrics})
    report = {'scope':'Isolated geometry trial; not a deployed atlas or independent approval.',
              'inputs':audit['inputs'],'attribution':audit['attribution'],'licenceURL':audit['licenceURL'],
              'changes':'OBJ to indexed GLB; source triangles retained, area-weighted normals recalculated; float32 positions; shared (x,z,-y)*0.001 transform. No decimation or per-mesh centring.',
              'selectionMappings':mappings,'elements':records,
              'totals':{'uniqueElements':len(records),'sourceBytes':sum(r['sourceBytes'] for r in records),'glbBytes':sum(r['glbBytes'] for r in records)},
              'independentlyReviewed':False,
              'limitations':['No inferred side/head labels for elements. Original selection mappings retained.',
                             'Float32 packing may round coordinates; no anatomical surface approval.',
                             'No anatomical registration, orientation, topology, mobile or rendering acceptance.',
                             'No nerve geometry, reference-content expansion or completeness claim.']}
    output.mkdir(parents=True)
    for element, data in models.items():
        (output/f'{element}.glb').write_bytes(data)
    with (output/'independent-review.csv').open('w',newline='') as review:
        fields=['element','sourceSha256','glbSha256','reviewer','qualification','date','decision','corrections','recheck']
        writer=csv.DictWriter(review,fieldnames=fields);writer.writeheader()
        for record in records:writer.writerow({key:record[key] for key in fields[:3]})
    (output/'manifest.json').write_text(json.dumps(report, indent=2)+'\n')
    (output/'ATTRIBUTION.txt').write_text(report['attribution']+'\nhttps://creativecommons.org/licenses/by/4.0/\n'+report['licenceURL']+'\n'+report['changes']+'\nIndependent anatomical review pending.\n')
    return report


def assess_archive(archive):
    audit = json.loads((ROOT/'docs/bodyparts3d-isa-crosswalk-2026-12-02.json').read_text())
    if hashlib.sha256(archive.read_bytes()).hexdigest() != audit['inputs']['archive']['sha256']:
        raise ValueError('Archive checksum mismatch')
    results = []
    with zipfile.ZipFile(archive) as source:
        paths = {pathlib.PurePosixPath(p).stem:p for p in source.namelist() if p.endswith('.obj')}
        for record in audit['candidateMeshRecords']:
            element=record['element']
            raw=source.read(paths[element])
            if hashlib.sha256(raw).hexdigest() != record['sha256']:
                raise ValueError(f'{element}: source checksum mismatch')
            try:
                data, metrics=pack_obj(raw.decode('utf-8-sig'),element)
                results.append({'element':element,'state':'packed','sourceSha256':record['sha256'],
                                'glbSha256':hashlib.sha256(data).hexdigest(),'sourceBytes':len(raw),
                                'glbBytes':len(data),**metrics})
            except ValueError as error:
                results.append({'element':element,'state':'rejected','reason':str(error)})
    rejected={r['element'] for r in results if r['state']=='rejected'}
    accepted=[r for r in results if r['state']=='packed']
    affected=[{'system':m['system'],'id':m['id'],'rejectedElements':sorted(rejected.intersection(m['candidateElementFiles']))}
              for m in audit['mappings'] if rejected.intersection(m['candidateElementFiles'])]
    return {'scope':'Numerical conversion/QC audit only. No atlas replacement, mobile or anatomical approval.',
            'inputs':audit['inputs'],'attribution':audit['attribution'],'licenceURL':audit['licenceURL'],
            'changes':'One shared (x,z,-y)*0.001 transform; indexed float32 GLB; area-weighted normals; no decimation.',
            'totals':{'examinedElements':len(results),'packedElements':len(accepted),'rejectedElements':len(rejected),
                      'acceptedSourceBytes':sum(r['sourceBytes'] for r in accepted),'acceptedGLBBytes':sum(r['glbBytes'] for r in accepted),
                      'maxCoordinateRoundingErrorInViewUnits':max((r['maxFloat32CoordinateErrorInViewUnits'] for r in accepted),default=0)},
            'affectedSelections':affected,'elements':results,'independentlyReviewed':False,
            'limits':'Numerical rejection is not proof of anatomical absence. Failed meshes are not repaired, silently omitted or published. Existing runtime models remain unchanged.'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive',type=pathlib.Path,required=True)
    parser.add_argument('--output',type=pathlib.Path,required=True)
    parser.add_argument('--audit-only',action='store_true',help='Assess every mapped element; write a JSON report, no GLBs')
    parser.add_argument('--selections',nargs='+',default=['right-femur','right-humerus','deltoid','supraspinatus','gastrocnemius','soleus'])
    args=parser.parse_args()
    if args.audit_only:
        if args.output.exists():raise ValueError('Preserve existing audit evidence; choose a new path')
        report=assess_archive(args.archive)
        args.output.write_text(json.dumps(report,indent=2)+'\n')
        print(json.dumps(report['totals']))
    else:
        print(json.dumps(build(args.archive,args.output,args.selections)['totals']))
