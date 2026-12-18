import gzip
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from compact_site import compact
from text_pipeline import digest, records, review_queue, write
from translation import template, assemble


class Texts(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.src = self.root / 'public'
        self.data = 'Prīmus.\r\n\r\nSecundus.\r\n'.encode()
        self.sha = digest(self.data)
        self.path = 'texts/a.txt'
        self.ed = dict(id='one', language='la', label='Latin', rights=dict(
            hosting='hosted', basis='pd-date', statement='Source notice'),
            text=dict(local=self.path, sha256=self.sha))
        self.doc = dict(works=[dict(title='Test', editions=[self.ed, dict(self.ed, id='two', rights=self.ed['rights'].copy(), text=self.ed['text'].copy())])])
        write(self.src / self.path, self.data)
        write(self.src / 'checksums.json', json.dumps({self.path:self.sha}).encode())
        for name in ['data/catalog.json', 'catalog.json']:
            write(self.src / name, json.dumps(self.doc).encode())
        write(self.src / 'originals' / (self.sha+'.txt'), self.data)

    def test_round_trip(self):
        out = self.root / 'compact'
        compact(self.src, out)
        self.assertEqual((self.src / self.path).read_bytes(), self.data)
        self.assertFalse((out / self.path).exists())
        files = list((out / 'books').glob('*.gz'))
        self.assertEqual(len(files), 1)
        self.assertEqual(gzip.decompress(files[0].read_bytes()), self.data)

    def test_failure(self):
        write(self.src / self.path, b'wrong')
        with self.assertRaises(ValueError):
            compact(self.src, self.root / 'compact')
        self.ed['text']['local'] = '../bad.txt'
        with self.assertRaises(ValueError):
            list(records(self.doc))
        self.ed['rights']['hosting'] = 'link'
        with self.assertRaises(ValueError):
            list(records(self.doc))
        del self.ed['text']
        self.assertEqual(review_queue(self.doc, {'one':dict(source='', hold='verify')})[0]['reason'], 'verify')

    def test_drafts(self):
        draft = template(self.src, 'one')
        draft['translator'] = 'Translator'
        with self.assertRaises(ValueError):
            assemble(self.src, draft)
        for row in draft['segments']:
            row['translation'] = 'Example'
        self.assertIn(b'Source notice', assemble(self.src, draft))
        draft['segments'].reverse()
        with self.assertRaises(ValueError):
            assemble(self.src, draft)


if __name__ == '__main__':
    unittest.main()
