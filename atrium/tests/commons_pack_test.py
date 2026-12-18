import hashlib
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from commons_pack import collect, candidate

data = b'fixture bytes'

def item(license_name='Public domain', artist='Memling'):
    meta = dict(LicenseShortName=dict(value=license_name), Artist=dict(value=artist))
    return dict(title='File:Portrait.jpg', imageinfo=[dict(
        extmetadata=meta, mime='image/jpeg', descriptionurl='https://commons.wikimedia.org/wiki/File:Portrait.jpg',
        url='https://upload.wikimedia.org/portrait.jpg', size=len(data), sha1=hashlib.sha1(data).hexdigest())])

class ArchiveTests(unittest.TestCase):
    def test_metadata(self):
        for entry in [item('Unknown'), item(artist=''), item(artist='Midjourney')]:
            self.assertIsNone(candidate(entry, 'portrait'))

    def test_resume_and_integrity(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)/'portraits'
            def run(reader, budget=100):
                return collect(folder, ['portrait'], 2, budget, lambda term:[item(),item()], reader)
            with self.assertRaises(SystemExit):
                run(lambda *_: b'x'*len(data))
            with self.assertRaises(SystemExit):
                run(self.fail, 1)
            run(lambda *_: data)
            with zipfile.ZipFile(run(self.fail)) as z:
                rows = json.loads(z.read('manifest.json'))
                self.assertEqual(len(rows), 1)
                self.assertEqual(rows[0]['review'], 'pending')
                self.assertEqual(z.read(rows[0]['file']), data)
            (folder/rows[0]['file']).write_bytes(b'changed')
            with self.assertRaises(ValueError):
                run(self.fail)

if __name__ == '__main__':
    unittest.main()
