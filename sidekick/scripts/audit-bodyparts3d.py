#!/usr/bin/env python3
"""Read-only BodyParts3D archive/compound crosswalk audit; never imports assets.

Requires only Python 3. Supply locally downloaded official archive + element TSV.
Identifiers/file availability are candidate mappings, never anatomical approval.
"""
import argparse
import csv
import hashlib
import json
import math
import re
import zipfile
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath


def file_hash(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def elements_by_concept(text):
    result = {}
    for row in csv.DictReader(text.splitlines(), delimiter='\t'):
        concept, element = row.get('concept id', ''), row.get('element file id', '')
        if concept and element:
            result.setdefault(concept, set()).add(element)
    return result


def coverage(structures, elements, mesh_ids):
    rows = []
    for structure in structures:
        ids = structure['sourceMeshIds']
        complete = [i for i in ids if elements.get(i) and elements[i] <= mesh_ids]
        partial = [i for i in ids if elements.get(i, set()) & mesh_ids]
        rows.append({'system': structure['system'], 'id': structure['id'], 'name': structure['name'],
                     'groupSourceId': structure.get('sourceId', ''), 'sourceMeshIds': ids,
                     'completeSourceIds': complete, 'partialSourceIds': partial,
                     'unmappedSourceIds': [i for i in ids if i not in complete],
                     'candidateElementFiles': sorted(set().union(*(elements.get(i, set()) & mesh_ids for i in ids))),
                     'allConstituentsMapped': bool(ids) and len(complete) == len(ids),
                     'independentlyReviewed': False})
    summary = {}
    for system in sorted({s['system'] for s in rows}):
        subset = [r for r in rows if r['system'] == system]
        ids = {i for r in subset for i in r['sourceMeshIds']}
        summary[system] = {'selectionGroups': len(subset), 'uniqueConstituentIds': len(ids),
                           'constituentIdsWithAllFiles': sum(bool(elements.get(i)) and elements[i] <= mesh_ids for i in ids),
                           'fullyMappedGroups': sum(r['allConstituentsMapped'] for r in subset),
                           'groupsWithAnyMapping': sum(bool(r['partialSourceIds']) for r in subset)}
    return rows, summary


def geometry_metrics(text):
    vertices, faces, invalid, nonfinite, degenerate = [], 0, 0, 0, 0
    for line in text.splitlines():
        fields = line.split()
        if not fields:
            continue
        if fields[0] == 'v':
            try:
                point = tuple(map(float, fields[1:4]))
                if len(point) != 3 or not all(math.isfinite(x) for x in point):
                    nonfinite += 1
                    vertices.append(None)
                else:
                    vertices.append(point)
            except ValueError:
                nonfinite += 1
                vertices.append(None)
        elif fields[0] == 'f':
            faces += 1
            try:
                indices = [int(v.split('/')[0]) for v in fields[1:]]
                indices = [i - 1 if i > 0 else len(vertices) + i if i < 0 else -1 for i in indices]
                if len(indices) < 3 or any(i < 0 or i >= len(vertices) for i in indices):
                    invalid += 1
                elif len(set(indices)) < 3:
                    degenerate += 1
            except ValueError:
                invalid += 1
    finite = [v for v in vertices if v is not None]
    bounds = {'min': [min(v[i] for v in finite) for i in range(3)],
              'max': [max(v[i] for v in finite) for i in range(3)]} if finite else None
    return {'vertices': len(vertices), 'polygonFaces': faces, 'invalidFaces': invalid,
            'nonfiniteVertices': nonfinite, 'repeatedIndexFaces': degenerate, 'boundsInSourceUnits': bounds,
            'limits': 'No anatomical/laterality, surface, self-intersection, watertightness, registration or mobile-performance approval.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', required=True)
    parser.add_argument('--elements', required=True)
    parser.add_argument('--archive-url', required=True)
    parser.add_argument('--elements-url', required=True)
    parser.add_argument('--inventory', default='docs/anatomy-selection-inventory-2026-11-29.json')
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    inventory = json.loads(Path(args.inventory).read_text())
    structures = inventory['structures'] if isinstance(inventory, dict) else inventory
    elements = elements_by_concept(Path(args.elements).read_text())
    with zipfile.ZipFile(args.archive) as archive:
        names = {PurePosixPath(n).stem: n for n in archive.namelist() if n.lower().endswith('.obj')}
        rows, summary = coverage(structures, elements, set(names))
        # Read comments only: grouped concept IDs and constituent IDs differ.
        header_ids = set()
        for name in names.values():
            with archive.open(name) as stream:
                header = stream.read(4096).decode('utf-8', errors='replace')
            header_ids.update(re.findall(r'FMA\d+', header))
        for system, stats in summary.items():
            group_ids = {r.get('sourceId', '') for r in structures if r['system'] == system and re.fullmatch(r'FMA\d+', r.get('sourceId', ''))}
            stats['groupFmaIds'] = len(group_ids)
            stats['groupFmaIdsInObjHeaders'] = len(group_ids & header_ids)
        candidate_ids = sorted({element for row in rows for element in row['candidateElementFiles']})
        mesh_records = []
        for element in candidate_ids:
            raw = archive.read(names[element])
            metrics = geometry_metrics(raw.decode('utf-8'))
            mesh_records.append({'element': element, 'sha256': hashlib.sha256(raw).hexdigest(),
                                 'bytes': len(raw), **metrics})
        aggregate = {key: sum(record[key] for record in mesh_records) for key in
                     ['bytes', 'vertices', 'polygonFaces', 'invalidFaces', 'nonfiniteVertices', 'repeatedIndexFaces']}
        aggregate['uniqueCandidateMeshes'] = len(mesh_records)
        aggregate['limits'] = 'Uncompressed OBJ totals, not browser download size, GLB size or a device benchmark.'
        samples = []
        for system, selected in [('skeleton', ['femur', 'humerus']), ('muscles', ['biceps-brachii', 'deltoid', 'soleus', 'gastrocnemius'])]:
            for target in selected:
                row = next((r for r in rows if r['system'] == system and (r['id'] == target or target in r['name'].lower())), None)
                if row and row['candidateElementFiles']:
                    mesh_id = row['candidateElementFiles'][0]
                    data = archive.read(names[mesh_id])
                    samples.append({'selectionId': row['id'], 'system': system, 'element': mesh_id,
                                    'sha256': hashlib.sha256(data).hexdigest(), 'bytes': len(data),
                                    **geometry_metrics(data.decode('utf-8'))})
    result = {'checkedAt': datetime.now(timezone.utc).isoformat(),
              'scope': 'Candidate mapping and limited structural QC, not anatomical approval or a replacement asset.',
              'attribution': 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International',
              'licenceURL': 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html',
              'inputs': {name: {'url': url, 'sha256': file_hash(path), 'bytes': Path(path).stat().st_size}
                         for name, path, url in [('archive', args.archive, args.archive_url), ('elements', args.elements, args.elements_url)]},
              'inventorySha256': file_hash(args.inventory), 'objMeshes': len(names),
              'uniqueHeaderFmaIds': len(header_ids), 'summary': summary, 'candidateGeometryTotals': aggregate,
              'candidateMeshRecords': mesh_records, 'sampleGeometry': samples, 'mappings': rows}
    Path(args.output).write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps({'objMeshes': len(names), 'summary': summary, 'samples': len(samples)}))


if __name__ == '__main__':
    main()
