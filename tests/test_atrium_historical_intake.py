"""No external PDF, OCR, or network dependency for unit tests."""
from contextlib import closing, redirect_stdout
from hashlib import sha256
from io import BytesIO, StringIO
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from atrium.tools import historical_intake as intake


class IntakeTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.out = Path(tmp.name) / 'review'
        self.pdf = Path(tmp.name) / 'local.pdf'
        self.pdf.write_bytes(b'%PDF-1.7\nfixture')
        self.digest = sha256(self.pdf.read_bytes()).hexdigest()

    def test_ledgers_and_hold(self):
        self.assertTrue({'aas-001', 'ass-001', 'phase4-mansi-027-1784'}
                        <= intake.candidates().keys())
        with self.assertRaisesRegex(ValueError, 'hold'):
            intake.prepare('ass-001', self.out, local=self.pdf)
        self.assertFalse(self.out.exists())

    def test_fetch_constraints(self):
        for url in ['http://www.vatican.va/a.pdf', 'https://www.vatican.va.example/a.pdf',
                    'https://www.vatican.va/x.html']:
            with self.assertRaises(ValueError):
                intake.fetch(url)
        with patch.object(intake, 'build_opener') as factory:
            factory.return_value.open.return_value = BytesIO(self.pdf.read_bytes())
            with patch.object(intake, 'page_count', return_value=908):
                row = intake.prepare('aas-001', self.out)
            self.assertEqual(row['sha256'], self.digest)
            self.assertFalse(row['pinned'])
            self.assertIsNone(row['ocr'])

    def test_hash_page_count_and_input(self):
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            intake.prepare('aas-001', self.out, local=self.pdf, expected='0' * 64)
        with patch.object(intake, 'page_count', return_value=907):
            with self.assertRaisesRegex(ValueError, 'page count'):
                intake.prepare('aas-001', self.out, local=self.pdf)
        self.pdf.write_bytes(b'<html>')
        with self.assertRaisesRegex(ValueError, 'signature'):
            intake.prepare('aas-001', self.out, local=self.pdf)
        self.assertFalse(self.out.exists())

    def test_ocr_requires_pinning_and_valid_range(self):
        with self.assertRaisesRegex(ValueError, 'sha256'):
            intake.prepare('aas-001', self.out, local=self.pdf, pages=(1, 1))
        with patch.object(intake, 'page_count', return_value=908):
            with self.assertRaisesRegex(ValueError, 'outside'):
                intake.prepare('aas-001', self.out, local=self.pdf, pages=(1, 909),
                               expected=self.digest)
        self.assertFalse(self.out.exists())

    def test_protect_checkout_and_existing_files(self):
        for target in (self.pdf, intake.ROOT / 'unapproved-review'):
            with self.assertRaisesRegex(ValueError, 'new output'):
                intake.prepare('aas-001', target, local=self.pdf)

    def test_pinned_review_and_search(self):
        with (patch.object(intake, 'page_count', return_value=908),
              patch.object(intake, 'command', return_value='lat\n'),
              patch.object(intake, 'recognize', side_effect=['123', '456'])):
            row = intake.prepare('aas-001', self.out, local=self.pdf, pages=(5, 6),
                                 expected=self.digest)
        self.assertIsNone(row['readGate'])
        self.assertFalse(row['hosted'])
        self.assertEqual(row['access'], 'link-only')
        with closing(sqlite3.connect(self.out / 'review.sqlite')) as db:
            self.assertEqual(db.execute('SELECT rowid FROM pages ORDER BY rowid').fetchall(),
                             [(5,), (6,)])
        output = StringIO()
        with patch.object(sys, 'argv', ['intake', 'search', str(self.out), '456']), redirect_stdout(output):
            intake.main()
        self.assertEqual(output.getvalue().strip(), '6 [456]')
