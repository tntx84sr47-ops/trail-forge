import tempfile
import unittest
from pathlib import Path
from prepare_locked_review import make_manifest, sha256, ROLES


class Test(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source = self.root / "stage.blend"
        self.base = self.root / "base.obj"
        self.out = self.root / "manifest.json"
        self.source.write_bytes(b"mock blend")
        self.base.write_bytes(b"mock OBJ")
        for name in ROLES.values():
            (self.root / name).write_bytes(name.encode())
        self.meta = {k: "explicit" for k in ("identity", "provenance", "styleApprovalRef", "sourceApprovalRef", "author", "wardrobeReviewRef")}
        self.meta["wardrobeBindings"] = [{"object": "Garment", "material": "Cloth"}]

    def make(self, **overrides):
        args = dict(source=self.source, base=self.base, maps_dir=self.root, out=self.out,
                    metadata=self.meta, uv_hash="0" * 64, height=1.46)
        return make_manifest(**(args | overrides))

    def test_manifest(self):
        m = self.make()
        self.assertEqual(m["sourceBlendSha256"], sha256(self.source))
        self.assertEqual(m["sourceUvObj"], "base.obj")
        self.assertEqual(m["maps"]["height"]["sha256"], sha256(self.root / ROLES["height"]))
        self.assertEqual(m["maps"]["baseColor"]["colorSpace"], "sRGB")
        self.assertEqual(m["maps"]["height"]["colorSpace"], "Non-Color")
        self.assertNotIn("normalConvention", m)
        self.assertFalse(self.out.exists())

    def test_missing_reference(self):
        with self.assertRaises(ValueError): self.make(metadata=self.meta | {"author": ""})

    def test_empty_wardrobe(self):
        with self.assertRaises(ValueError): self.make(metadata=self.meta | {"wardrobeBindings": []})

    def test_existing_output(self):
        self.out.write_text("sentinel")
        with self.assertRaises(FileExistsError): self.make()
        self.assertEqual(self.out.read_text(), "sentinel")

    def test_wrong_height(self):
        for height in (0, -1, float("nan"), float("inf")):
            with self.assertRaises(ValueError): self.make(height=height)

    def test_wrong_uv(self):
        with self.assertRaises(ValueError): self.make(uv_hash="g" * 64)

    def test_external_input(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "base.obj"; p.write_text("external")
            with self.assertRaises(ValueError): self.make(base=p)

    def test_missing_texture(self):
        (self.root / ROLES["orm"]).unlink()
        with self.assertRaises(FileNotFoundError): self.make()


if __name__ == "__main__": unittest.main()
