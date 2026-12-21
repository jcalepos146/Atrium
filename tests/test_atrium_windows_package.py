import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import zipfile

from atrium.portable.package import package


class PublicWindowsPackage(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.site = self.root / 'public'
        for file in ['Atrium.exe', 'install.ps1', 'atrium/portable/update.ps1',
                     'atrium/desktop/public_snapshot.py', 'atrium/desktop/collections_sync.py',
                     'private/notes.txt', 'public/index.html', 'public/data/catalog.json',
                     'public/lectionarium/index.html']:
            p = self.root / file
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(b'fixture')
        (self.site/'data/content-manifest.json').write_text(json.dumps({
            'objects': {'fixture': {}}, 'catalogSha256': hashlib.sha256(b'fixture').hexdigest()}))

    def test_public_only(self):
        archive = self.root/'release/Atrium-Windows-x64.zip'
        package(self.root)
        with zipfile.ZipFile(archive) as z:
            self.assertIn('site/lectionarium/index.html', z.namelist())
            self.assertNotIn('private/notes.txt', z.namelist())
            self.assertIn('tools/collections_sync.py', z.namelist())
            self.assertIn('update.ps1', z.namelist())
        self.assertEqual(archive.with_suffix('.zip.sha256').read_text().split()[0],
                         hashlib.sha256(archive.read_bytes()).hexdigest())

    def test_reject_private_stage(self):
        (self.site/'private').mkdir()
        with self.assertRaises(ValueError):
            package(self.root)

    def test_reject_changed_catalog(self):
        (self.site/'data/catalog.json').write_text('changed')
        with self.assertRaises(ValueError):
            package(self.root)

    def test_reject_collision(self):
        other = self.site/'INDEX.html'
        if other.exists():
            self.skipTest('Case insensitive filesystem')
        other.write_text('conflict')
        with self.assertRaises(ValueError):
            package(self.root)
