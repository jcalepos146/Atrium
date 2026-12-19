"""Test the bundled offline text sync without any private kit or network."""
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'desktop'))
from public_snapshot import refresh


class DesktopSnapshotTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        self.stage, self.kit = root/'stage', root/'kit'
        (self.stage/'data').mkdir(parents=True)
        (self.stage/'texts').mkdir()
        (self.kit/'client/data').mkdir(parents=True)
        self.catalog = self.kit/'client/data/catalog.json'
        self.catalog.write_text('previous catalog')
        self.notes = self.kit/'private-notes.txt'
        self.notes.write_text('never modify')
        self.payload = b'Original public edition and notice.\n'
        self.sha = hashlib.sha256(self.payload).hexdigest()
        self.path = 'texts/book.txt'
        (self.stage/self.path).write_bytes(self.payload)
        self.ed = dict(id='edition:1', rights=dict(hosting='hosted', basis='pd-date',
            statement='Public domain historical edition', decidedBy='atrium'),
            text=dict(local=self.path, sha256=self.sha))
        self.doc = dict(schema='atrium-catalog/1', works=[dict(id='work:1',
            title='Book', editions=[self.ed])])
        self.save()

    def save(self):
        (self.stage/'data/catalog.json').write_text(json.dumps(self.doc))
        (self.stage/'checksums.json').write_text(json.dumps({self.path:self.sha}))

    def test_refresh_and_repeat(self):
        self.assertEqual(refresh(self.stage, self.kit), (1, 1))
        self.assertEqual(json.loads(self.catalog.read_text()), self.doc)
        self.assertEqual((self.kit/'client/books'/(self.sha+'.txt')).read_bytes(), self.payload)
        self.assertEqual(refresh(self.stage, self.kit), (1, 0))
        self.assertEqual(self.notes.read_text(), 'never modify')

    def test_hash_failure_keeps_old_catalog(self):
        (self.stage/self.path).write_bytes(b'wrong content')
        with self.assertRaises(ValueError):
            refresh(self.stage, self.kit)
        self.assertEqual(self.catalog.read_text(), 'previous catalog')
        self.assertFalse((self.kit/'client/books').exists())

    def test_link_only_payload_rejected(self):
        self.ed['rights']['hosting'] = 'link'
        self.save()
        with self.assertRaises(ValueError):
            refresh(self.stage, self.kit)
        self.assertEqual(self.catalog.read_text(), 'previous catalog')

    def test_existing_different_bytes_not_overwritten(self):
        books = self.kit/'client/books'
        books.mkdir()
        path = books/(self.sha+'.txt')
        path.write_bytes(b'existing local file')
        with self.assertRaises(ValueError):
            refresh(self.stage, self.kit)
        self.assertEqual(path.read_bytes(), b'existing local file')
        self.assertEqual(self.catalog.read_text(), 'previous catalog')

    def test_path_escape_rejected(self):
        self.ed['text']['local'] = '../book.txt'
        self.save()
        with self.assertRaises(ValueError):
            refresh(self.stage, self.kit)
        self.assertEqual(self.catalog.read_text(), 'previous catalog')


if __name__ == '__main__':
    unittest.main()
