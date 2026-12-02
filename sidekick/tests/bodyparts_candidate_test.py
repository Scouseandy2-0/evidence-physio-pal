import importlib.util
import json
import pathlib
import struct
import unittest
spec=importlib.util.spec_from_file_location('candidate',pathlib.Path('scripts/build-bodyparts3d-candidate.py'))
candidate=importlib.util.module_from_spec(spec)
spec.loader.exec_module(candidate)

class CandidateTests(unittest.TestCase):
    def test_shared_transform_and_self_contained_glb(self):
        source='v 0 0 1000\nv 1000 0 1000\nv 0 1000 1000\nf 1 2 3\n'
        data,metrics=candidate.pack_obj(source,'fixture')
        magic,version,size=struct.unpack('<III',data[:12])
        self.assertEqual((magic,version,size),(0x46546c67,2,len(data)))
        n=struct.unpack('<I',data[12:16])[0]
        gltf=json.loads(data[20:20+n])
        self.assertEqual(gltf['accessors'][0]['min'],[0,1,-1])
        self.assertEqual(gltf['accessors'][0]['max'],[1,1,0])
        self.assertEqual(metrics['triangles'],1)
        self.assertFalse(gltf['nodes'][0]['extras']['independentlyReviewed'])
        self.assertNotIn('uri',gltf['buffers'][0])
        self.assertEqual(data,candidate.pack_obj(source,'fixture')[0])

    def test_rejects_unexamined_polygons_invalid_and_zero_area_geometry(self):
        base='v 0 0 0\nv 1 0 0\nv 2 0 0\n'
        for face in ['f 1 2 3','f 1 2 9','f 1 1 2','f 1 2 3 1']:
            with self.subTest(face=face),self.assertRaises(ValueError):candidate.pack_obj(base+face,'bad')
        with self.assertRaises(ValueError):candidate.pack_obj('v nan 0 0','bad')

    def test_negative_indices_retain_source_face(self):
        _,metrics=candidate.pack_obj('v 0 0 0\nv 1 0 0\nv 0 1 0\nf -3 -2 -1','fixture')
        self.assertEqual(metrics['triangles'],1)
