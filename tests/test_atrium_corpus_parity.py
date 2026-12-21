"""End-to-end, read-only parity gate tests using a synthetic public and private kit."""
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

DESKTOP = Path(__file__).resolve().parents[1] / 'atrium/desktop'
sys.path.insert(0, str(DESKTOP))
from corpus_parity import audit
from public_snapshot import refresh


class AtriumCorpusParityTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        self.stage, self.kit = root/'stage', root/'kit'
        (self.stage/'data').mkdir(parents=True)
        (self.stage/'texts').mkdir()
        (self.kit/'client/data').mkdir(parents=True)
        (self.kit/'client/books').mkdir()
        self.desktop_catalog = self.kit/'client/data/catalog.json'
        self.desktop_catalog.write_text('{}')
        self.notes = self.kit/'private-notes.txt'
        self.notes.write_text('private notes')
        self.private_book = self.kit/'client/books/private-notes.txt'
        self.private_book.write_text('private book; never read for audit')
        self.payload = b'Public text with original notice.\n'
        self.sha = hashlib.sha256(self.payload).hexdigest()
        self.path = 'texts/example.txt'
        (self.stage/self.path).write_bytes(self.payload)
        self.book = self.kit/'client/books'/(self.sha + '.txt')
        self.edition = dict(id='denz:edition/1', label='Historical Latin edition',
            language='Latin', source='https://example.org/edition',
            rights=dict(hosting='hosted', basis='pd-date', statement='Historical edition',
                        decidedBy='source'),
            text=dict(local=self.path, sha256=self.sha))
        # Two distinct IDs share exactly one legitimate public payload.
        second = deepcopy(self.edition)
        second['id'] = 'bc:edition/2'
        self.link = dict(id='bc:edition/3', label='Link-only reference',
            rights=dict(hosting='link', basis='unknown', statement='Rights unknown',
                        decidedBy='source'))
        self.doc = dict(schema='atrium-catalog/1', built='2026-12-21',
            sources=[dict(id='denz'), dict(id='bc')],
            works=[dict(id='denz:work/1', title='Example 1', source='denz',
                        editions=[self.edition]),
                   dict(id='bc:work/2', title='Example 2', source='bc',
                        editions=[second, self.link])])
        (self.stage/'data/catalog.json').write_text(json.dumps(self.doc))
        (self.stage/'checksums.json').write_text(json.dumps({self.path: self.sha}))
        refresh(self.stage, self.kit)

    def set_desktop(self, doc):
        self.desktop_catalog.write_text(json.dumps(doc))

    def test_verified_parity_with_deduplication_and_private_files_untouched(self):
        before = self.desktop_catalog.read_bytes()
        report = audit(self.stage, self.kit)
        self.assertTrue(report['parity'])
        self.assertEqual((report['works'], report['editions']), (2, 3))
        self.assertEqual(report['distinct_public_texts'], 1)
        self.assertEqual(report['verified_desktop_texts'], 1)
        self.assertEqual(report['by_source']['bc']['link_only'], 1)
        self.assertEqual(report['by_source']['denz']['verified_hosted'], 1)
        self.assertEqual(report['by_source']['bc']['verified_hosted'], 1)
        self.assertEqual(self.private_book.read_text(), 'private book; never read for audit')
        self.assertEqual(self.notes.read_text(), 'private notes')
        self.assertEqual(self.desktop_catalog.read_bytes(), before)

    def test_missing_public_editions_are_reported_by_stable_id(self):
        local = deepcopy(self.doc)
        local['works'][1]['editions'].pop(0)
        self.set_desktop(local)
        report = audit(self.stage, self.kit)
        self.assertFalse(report['parity'])
        self.assertEqual(report['differences']['missing_edition_ids'], ['bc:edition/2'])
        self.assertEqual(report['by_source']['bc']['matched_editions'], 1)
        self.assertEqual(report['by_source']['bc']['verified_hosted'], 0)

    def test_rights_and_source_drift_fail_without_exposing_desktop_only_values(self):
        local = deepcopy(self.doc)
        local['works'][0]['source'] = 'private-value'
        local['works'][0]['editions'][0]['rights']['statement'] = 'private-value'
        local['works'].append(dict(id='private-value', title='private-value',
            editions=[dict(id='private-edition')]))
        self.set_desktop(local)
        report = audit(self.stage, self.kit)
        self.assertFalse(report['parity'])
        self.assertEqual(report['differences']['changed_work_ids'], ['denz:work/1'])
        self.assertEqual(report['differences']['changed_edition_ids'], ['denz:edition/1'])
        self.assertEqual(report['differences']['extra_works'], 1)
        self.assertEqual(report['differences']['extra_editions'], 1)
        self.assertNotIn('private-value', json.dumps(report))
        self.assertNotIn('private-edition', json.dumps(report))

    def test_missing_corrupt_and_symlink_public_book_fail(self):
        self.book.unlink()
        report = audit(self.stage, self.kit)
        self.assertFalse(report['parity'])
        self.assertEqual(report['differences']['missing_text_hashes'], [self.sha])
        self.book.write_bytes(b'wrong bytes')
        report = audit(self.stage, self.kit)
        self.assertEqual(report['differences']['invalid_text_hashes'], [self.sha])
        self.assertEqual(report['verified_desktop_texts'], 0)
        self.book.unlink()
        probe = self.kit/'private-copy.txt'
        probe.write_bytes(self.payload)
        self.book.symlink_to(probe)
        self.assertEqual(audit(self.stage, self.kit)['differences']['invalid_text_hashes'],
                         [self.sha])

    def test_web_integrity_failure_is_not_a_parity_result(self):
        (self.stage/self.path).write_bytes(b'changed')
        with self.assertRaises(ValueError):
            audit(self.stage, self.kit)

    def test_duplicate_desktop_id_and_extra_catalog_field_are_not_silent(self):
        local = deepcopy(self.doc)
        local['works'][0]['editions'].append(deepcopy(self.edition))
        self.set_desktop(local)
        with self.assertRaises(ValueError):
            audit(self.stage, self.kit)
        local = deepcopy(self.doc)
        local['private-key'] = 'private-value'
        self.set_desktop(local)
        report = audit(self.stage, self.kit)
        self.assertEqual(report['differences']['extra_catalog_fields'], 1)
        self.assertNotIn('private-key', json.dumps(report))
        self.assertNotIn('private-value', json.dumps(report))

    def test_order_changes_do_not_create_false_positive(self):
        local = deepcopy(self.doc)
        local['works'].reverse()
        local['works'][0]['editions'].reverse()
        self.set_desktop(local)
        self.assertTrue(audit(self.stage, self.kit)['parity'])

    def test_cli_exit_codes(self):
        command = [sys.executable, str(DESKTOP/'corpus_parity.py'), str(self.stage), str(self.kit)]
        passed = subprocess.run(command, capture_output=True, text=True)
        self.assertEqual(passed.returncode, 0, passed.stderr)
        self.assertTrue(json.loads(passed.stdout)['parity'])
        self.book.unlink()
        failed = subprocess.run(command, capture_output=True, text=True)
        self.assertEqual(failed.returncode, 1, failed.stderr)
        self.assertFalse(json.loads(failed.stdout)['parity'])
        self.desktop_catalog.write_text('bad json')
        invalid = subprocess.run(command, capture_output=True, text=True)
        self.assertEqual(invalid.returncode, 2)


if __name__ == '__main__':
    unittest.main()
