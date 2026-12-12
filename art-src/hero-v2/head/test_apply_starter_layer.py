"""Full-count synthetic controls for the exact H03 helper; not Blender or actual mesh replay."""
import json
import math
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import apply_starter_layer as h03


class FakeMH:
    def __init__(self, root):
        self.root = root
        self.coords = [[0.25, 1.0, -0.125] for _ in range(19158)]
        self.faces = [[(i, 0)] for i in range(13380)]
        self.blends = [(p, (11/15 if '-child' in p else 4/15) /
                        (1 if p.startswith('macrodetails/universal-') else 3))
                       for p in h03.MACRO]
        self.used = [(p, w, 0) for p, w in self.blends]

    def data_dir(self):
        return self.root

    def blend_targets(self, **preset):
        return self.blends

    def load_obj(self, path):
        return self.coords, [], {'body': self.faces}

    def deformed_vertices(self, V, blends):
        return self.coords, self.used


class TestLayer(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.mh = FakeMH(self.root)
        self.base = self.root / '3dobjs' / 'base.obj'
        self.base.parent.mkdir()
        self.base.write_bytes(b'synthetic base')
        self.layer = self.root / 'layer.json'
        self.rows = [[i, .0125, -.001, .002] for i in range(2752)]
        self.rows += [[i, -.01, 0., .001] for i in range(13380, 13646)]
        pins = {}
        for p in h03.MACRO:
            target = self.root / 'targets' / p
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(p.encode())
            pins[p] = h03.git_blob(target.read_bytes())
        self.addCleanup(patch.stopall)
        patch.object(h03, 'BASE', h03.git_blob(self.base.read_bytes())).start()
        patch.object(h03, 'MACRO', pins).start()
        patch.object(h03, 'LAYER', h03.LAYER).start()
        self.write_layer()

    def write_layer(self):
        self.layer.write_text(json.dumps({'name': 'fixture', 'rows': self.rows}))
        h03.LAYER = h03.git_blob(self.layer.read_bytes())

    def run_layer(self, preset=None):
        return h03.build_review_source(self.mh, h03.PRESET if preset is None else preset, self.layer)

    def test_apply_and_preserve_helpers(self):
        before, _, _, after, _, info = self.run_layer()
        self.assertEqual(len(after), 19158)
        self.assertEqual(after[0], [.25 + .0125, 1. - .001, -.125 + .002])
        self.assertEqual(after[13380], [.25 - .01, 1., -.125 + .001])
        self.assertEqual(before[0], [.25, 1., -.125])
        self.assertEqual(after[2752], before[2752])
        self.assertEqual(after[13646], before[13646])
        self.assertEqual(info['helperRows'], 266)
        self.assertEqual(info['bodyRows'], 2752)

    def test_fresh_result_not_double_apply(self):
        a = self.run_layer()[3]
        a[0][0] = 99.
        b = self.run_layer()[3]
        self.assertEqual(b[0][0], .25 + .0125)
        self.assertEqual(self.mh.coords[0][0], .25)

    def test_wrong_preset(self):
        with self.assertRaisesRegex(ValueError, 'exact starter'):
            self.run_layer(dict(h03.PRESET, age=.5))

    def test_wrong_base(self):
        self.base.write_bytes(b'changed')
        with self.assertRaisesRegex(ValueError, 'wrong source base'):
            self.run_layer()

    def test_wrong_layer(self):
        self.layer.write_bytes(self.layer.read_bytes() + b' ')
        with self.assertRaisesRegex(ValueError, 'wrong H03 layer'):
            self.run_layer()

    def test_wrong_macro_pin(self):
        path = next(iter(h03.MACRO))
        (self.root / 'targets' / path).write_bytes(b'changed')
        with self.assertRaisesRegex(ValueError, 'macro pin mismatch'):
            self.run_layer()

    def test_wrong_macro_weight(self):
        p, w = self.mh.blends[0]
        self.mh.blends[0] = (p, w + .01)
        with self.assertRaisesRegex(ValueError, 'macro weights'):
            self.run_layer()

    def test_bad_body_ids(self):
        self.mh.faces.pop()
        with self.assertRaisesRegex(ValueError, 'ID layout'):
            self.run_layer()

    def test_nonfinite_macro(self):
        self.mh.coords[19000][0] = math.nan
        with self.assertRaisesRegex(ValueError, 'invalid macro coordinates'):
            self.run_layer()

    def test_duplicate_id(self):
        self.rows[1][0] = 0
        self.write_layer()
        with self.assertRaisesRegex(ValueError, 'bad/duplicate'):
            self.run_layer()

    def test_nonfinite_delta(self):
        self.rows[0][1] = math.inf
        self.write_layer()
        with self.assertRaisesRegex(ValueError, 'invalid delta'):
            self.run_layer()

    def test_excessive_delta(self):
        self.rows[0][1] = .046
        self.write_layer()
        with self.assertRaisesRegex(ValueError, 'outside reviewed bound'):
            self.run_layer()

    def test_missing_macro(self):
        self.mh.used[0] = (*self.mh.used[0][:2], 'MISSING')
        with self.assertRaisesRegex(ValueError, 'incomplete macro'):
            self.run_layer()


if __name__ == '__main__':
    unittest.main()
