"""Check scan integrity, attachment, fallback and the site cap without network access."""

import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from facsimiles import stage


class Scans(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.site = root / "web"
        (self.site / "data").mkdir(parents=True)
        self.catalog = self.site / "data/catalog.json"
        self.catalog.write_text(json.dumps({"works": [{"id": "a"}, {"id": "b"}]}))
        self.sample = b"%PDF-test"
        self.pdf = root / "abc.pdf"
        self.pdf.write_bytes(self.sample)
        self.row = dict(
            id="abc",
            works=["a", "b"],
            title="A book",
            pages=2,
            year=1900,
            sha256=hashlib.sha256(self.sample).hexdigest(),
            size=len(self.sample),
            source="https://archive.org/download/abc/abc.pdf",
        )

    def run_case(self, limit=5000000):
        manifest = self.site.parent / "manifest.json"
        manifest.write_text(json.dumps([self.row]))
        return stage(self.site, self.site.parent, True, manifest, limit)

    def test_shared(self):
        self.assertEqual(self.run_case(), 1)
        self.assertEqual((self.site / "facsimiles/abc.pdf").read_bytes(), self.sample)
        for w in json.loads(self.catalog.read_text())["works"]:
            self.assertEqual(w["facsimiles"][0]["id"], "abc")

    def test_hash(self):
        self.pdf.write_bytes(b"%PDF-fake")
        self.assertEqual(self.run_case(), 0)
        self.assertNotIn("facsimiles", self.catalog.read_text())

    def test_size(self):
        self.assertEqual(self.run_case(100), 0)

    def test_path(self):
        self.row["id"] = "../other"
        with self.assertRaises(ValueError):
            self.run_case()

    def test_later_edition(self):
        self.row["year"] = 1960
        with self.assertRaises(ValueError):
            self.run_case()


if __name__ == "__main__":
    unittest.main()
