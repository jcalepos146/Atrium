import hashlib
from io import BytesIO
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'atrium/desktop'))
import collections_sync as sync


class Collections(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.cache = Path(tmp.name)
        self.payload = b'public text'
        self.sha = hashlib.sha256(self.payload).hexdigest()
        self.target = self.cache / (self.sha + '.txt')
        self.obj = {'path': 'data/texts/a.txt', 'bytes': len(self.payload)}
        self.row = {'editionId': 'e', 'workId': 'w', 'title': 'sample', 'sha256': self.sha,
                    'source': 'bc', 'rights': {'hosting': 'hosted', 'basis': 'pd-date',
                                              'statement': 'test', 'decidedBy': 'bc'}}
        self.doc = {'schema': 'atrium-content/1', 'catalogSha256': '0' * 64,
                    'sources': {'bc': 'BC', 'denz': 'Denzinger'},
                    'objects': {self.sha: self.obj},
                    'editions': [self.row, dict(self.row, editionId='f', source='denz')]}
        self.calls = []

    def read(self, path):
        if path == 'data/content-manifest.json':
            return BytesIO(json.dumps(self.doc).encode())
        self.calls.append(path)
        return BytesIO(self.payload)

    def get(self, *sources):
        return sync.sync(sync.load_manifest(self.read), sources, self.cache, self.read)

    def test_select_and_share(self):
        a = self.get('bc')
        self.assertEqual((a['newTexts'], a['editions']), (1, 1))
        self.assertEqual(self.get('bc'), dict(a, newTexts=0))
        b = self.get('bc', 'denz')
        self.assertEqual((b['newTexts'], b['editions']), (0, 2))
        self.assertEqual(self.calls, ['data/texts/a.txt'])
        self.assertEqual(self.target.read_bytes(), self.payload)
        self.assertEqual(json.loads(Path(a['index']).read_bytes())['editions'][0]['rights'],
                         self.row['rights'])

    def test_bad_bytes(self):
        for data in [b'', b'public tex!', b'public text!']:
            self.payload = data
            with self.assertRaises(ValueError):
                self.get('bc')
            self.assertFalse(list(self.cache.iterdir()))

    def test_preserve_existing(self):
        self.target.write_bytes(b'private')
        with self.assertRaises(ValueError):
            self.get('bc')
        self.assertEqual(self.target.read_bytes(), b'private')
        self.assertEqual(self.calls, [])

    def test_paths(self):
        for path in ['../a.txt', 'texts/../a.txt', 'https://example.org/t.txt', '/texts/t.txt']:
            self.obj['path'] = path
            with self.assertRaises(ValueError):
                self.get('bc')
        self.assertEqual(self.calls, [])

    def test_link_only(self):
        self.row['rights']['hosting'] = 'link'
        with self.assertRaises(ValueError):
            self.get('bc')
        self.assertEqual(self.calls, [])

    def test_unknown_source(self):
        with self.assertRaises(ValueError):
            self.get('missing')
        self.assertEqual(self.calls, [])

    def test_symlink(self):
        try:
            self.target.symlink_to(self.cache / 'private.txt')
        except OSError:
            self.skipTest('Symlink creation unavailable')
        with self.assertRaises(ValueError):
            self.get('bc')
        self.assertFalse((self.cache / 'private.txt').exists())
