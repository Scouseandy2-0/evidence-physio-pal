import importlib.util
import unittest
from pathlib import Path
spec = importlib.util.spec_from_file_location('audit', Path(__file__).parents[1] / 'scripts/audit-bodyparts3d.py')
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


class BodyPartsAuditTests(unittest.TestCase):
    def test_compound_crosswalk_requires_every_constituent_file(self):
        elements = audit.elements_by_concept('concept id\tname\telement file id\nFMA1\tA\tFJ1\nFMA1\tA\tFJ2\nFMA2\tB\tFJ3\n')
        structures = [{'system': 'muscles', 'id': 'pair', 'name': 'Pair', 'sourceId': 'FMA99', 'sourceMeshIds': ['FMA1', 'FMA2']}]
        rows, stats = audit.coverage(structures, elements, {'FJ1', 'FJ3'})
        self.assertEqual(rows[0]['completeSourceIds'], ['FMA2'])
        self.assertFalse(rows[0]['allConstituentsMapped'])
        self.assertEqual(stats['muscles']['fullyMappedGroups'], 0)
        rows, stats = audit.coverage(structures, elements, {'FJ1', 'FJ2', 'FJ3'})
        self.assertTrue(rows[0]['allConstituentsMapped'])
        self.assertFalse(rows[0]['independentlyReviewed'])

    def test_missing_mapping_is_never_complete(self):
        row = {'system': 'skeleton', 'id': 'missing', 'name': 'Missing', 'sourceMeshIds': ['BP1']}
        rows, stats = audit.coverage([row], {}, {'BP1'})
        self.assertFalse(rows[0]['allConstituentsMapped'])
        self.assertEqual(stats['skeleton']['groupsWithAnyMapping'], 0)

    def test_geometry_flags_invalid_values_and_face_indices(self):
        metrics = audit.geometry_metrics('v 0 0 0\nv 1 0 0\nv 0 1 0\nv nan 0 0\nf 1 2 3\nf -4 -3 -2\nf 0 2 3\nf 1 1 2\nf 1 2 99\n')
        self.assertEqual(metrics['vertices'], 4)
        self.assertEqual(metrics['polygonFaces'], 5)
        self.assertEqual(metrics['nonfiniteVertices'], 1)
        self.assertEqual(metrics['invalidFaces'], 2)
        self.assertEqual(metrics['repeatedIndexFaces'], 1)
        self.assertEqual(metrics['boundsInSourceUnits']['max'], [1, 1, 0])


if __name__ == '__main__':
    unittest.main()
