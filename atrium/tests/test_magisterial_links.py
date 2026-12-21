import hashlib
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'atrium/tools'))
from magisterial_links import reconcile
from public_services import install


class MagisterialLinks(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.out = Path(self.temp.name)
        (self.out / 'data').mkdir()
        for file in ('catalog.json', 'passages.json'):
            shutil.copy(ROOT / 'atrium/dist/data' / file, self.out / 'data' / file)
        install(ROOT, self.out)
        self.catalog = self.out / 'data/catalog.json'
        self.initial = json.loads(self.catalog.read_text())

    def test_actual_archive_and_holds(self):
        reconcile(ROOT, self.out)
        new = json.loads(self.catalog.read_text())
        orig = {w['id']: w for w in self.initial['works']}
        local = [w for w in new['works'] if w.get('sourceLibrary')]
        holds = [w for w in new['works'] if w.get('sourceCandidates')]
        self.assertEqual(len(local), 20)
        self.assertEqual(len(holds), 5)
        for w in new['works']:
            self.assertEqual(w['editions'], orig[w['id']]['editions'])
            self.assertEqual(w.get('entryIds'), orig[w['id']].get('entryIds'))
        for w in local:
            t = w['sourceLibrary'][0]
            member = self.out / 'denzinger/sources/data/full' / (t['file'] + '.json')
            self.assertEqual(hashlib.sha256(member.read_bytes()).hexdigest(), t['sha256'])
            self.assertTrue(w['entryIds'])
        self.assertTrue(all(w['sourceCandidates'][0]['rights'] == 'link-only' for w in holds))
        lateran = next(w for w in holds if w['id'] == 'denz:doc/lateran-649')
        self.assertEqual(lateran['year'], 649)
        self.assertNotIn('sourceLibrary', lateran)

    def test_corrupt_source_fails_closed(self):
        target = self.out / 'denzinger/sources/data/full/elvira.la.json'
        target.write_bytes(target.read_bytes() + b' ')
        with self.assertRaisesRegex(ValueError, 'checksum mismatch'):
            reconcile(ROOT, self.out)
        self.assertEqual(json.loads(self.catalog.read_text()), self.initial)

    def test_mismatched_entry_fails_closed(self):
        next(w for w in self.initial['works'] if w['id'] == 'denz:doc/elvira')['entryIds'] = []
        self.catalog.write_text(json.dumps(self.initial))
        with self.assertRaisesRegex(ValueError, 'entry reconciliation failed'):
            reconcile(ROOT, self.out)


if __name__ == '__main__':
    unittest.main()
