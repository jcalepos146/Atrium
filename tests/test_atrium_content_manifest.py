import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'atrium/tools'))
import content_manifest as manifest


class Manifest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.stage = Path(tmp.name)
        (self.stage / 'data/texts').mkdir(parents=True)
        self.out = self.stage / 'data/content-manifest.json'
        self.raw = self.stage / 'data/catalog.json'
        self.text = self.stage / 'data/texts/a.txt'
        self.text.write_bytes(b'example')
        self.sha = hashlib.sha256(self.text.read_bytes()).hexdigest()
        path = 'data/texts/a.txt'
        (self.stage / 'checksums.json').write_text(json.dumps({path: self.sha}))
        self.ed = {'id': 'e', 'label': 'example', 'source': 'https://example.org',
                   'rights': {'hosting': 'hosted', 'basis': 'pd-date',
                              'statement': 'test', 'decidedBy': 'bc'},
                   'text': {'path': path, 'media': 'text/plain', 'sha256': self.sha}}
        self.editions = [self.ed, dict(self.ed, id='e2'),
                         {'id': 'linked', 'rights': {'hosting': 'link'}}]
        self.catalog = {'schema': 'atrium-catalog/1', 'sources': [{'id': 'bc', 'name': 'BC'}],
                        'works': [{'id': 'work', 'title': 'w', 'source': 'bc',
                                   'editions': self.editions}]}
        self.save()

    def save(self):
        self.raw.write_text(json.dumps(self.catalog))

    def test_deterministic_and_deduplicated(self):
        self.assertEqual(manifest.write(self.stage), (2, 1))
        first = self.out.read_bytes()
        doc = json.loads(first)
        self.assertEqual(doc['catalogSha256'], hashlib.sha256(self.raw.read_bytes()).hexdigest())
        self.assertEqual(doc['objects'][self.sha], {'path': 'data/texts/a.txt', 'bytes': 7})
        self.assertEqual([e['editionId'] for e in doc['editions']], ['e', 'e2'])
        self.assertEqual(doc['editions'][0]['rights'], self.ed['rights'])
        manifest.write(self.stage)
        self.assertEqual(first, self.out.read_bytes())

    def test_failed_verification_keeps_previous_manifest(self):
        manifest.write(self.stage)
        first = self.out.read_bytes()
        self.text.write_bytes(b'changed')
        with self.assertRaises(ValueError):
            manifest.write(self.stage)
        self.assertEqual(first, self.out.read_bytes())

    def test_unknown_basis(self):
        self.ed['rights']['basis'] = 'unknown'
        self.save()
        with self.assertRaises(ValueError):
            manifest.write(self.stage)

    def test_unknown_source(self):
        self.catalog['works'][0]['source'] = 'other'
        self.save()
        with self.assertRaises(ValueError):
            manifest.write(self.stage)

    def test_linked_payload(self):
        self.editions[-1]['text'] = self.ed['text']
        self.save()
        with self.assertRaises(ValueError):
            manifest.write(self.stage)
