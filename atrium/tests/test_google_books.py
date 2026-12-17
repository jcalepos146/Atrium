import json
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"tools"))
import google_books as books


class Acquisition(unittest.TestCase):
    def setUp(self):
        self.rows = json.loads((books.ROOT/"tools/volume_candidates.json").read_text())
        self.catalog = json.loads((books.DATA/"catalog.json").read_text())

    def test_discovery(self):
        row=self.rows[0]
        tag='<a href="'+row["url"]+'&amp;pg=PA1">Scan</a>'
        hits=books.discover(self.catalog,row["topic"],tag*2+'<a href="/unrelated">Other</a>')
        self.assertEqual([v["url"] for v in hits],[row["url"]])
        self.assertEqual(hits[0]["prdl"],row["prdl"])

    def test_links(self):
        self.assertEqual(books.volume_id(self.rows[0]["url"]+"&pg=PA3"), self.rows[0]["id"])
        for url in ["https://books.google.com.bad/books?id=abcde", "https://books.google.com/books",
                    self.rows[0]["url"]+"&id=another"]:
            with self.assertRaises(ValueError):
                books.volume_id(url)

    def test_join(self):
        self.assertEqual(books.normalized("Pilgrim’s"), books.normalized("Pilgrim's"))
        entries = books.compile_links(self.catalog, self.rows*2)
        self.assertEqual(len(entries), 2)
        self.assertTrue(all(e["hosting"]=="link" and e["access"]=="unknown" for e in entries))
        self.rows[0]["volumeInfo"]["authors"]=[]
        with self.assertRaises(ValueError):
            books.compile_links(self.catalog,self.rows)

    def test_access(self):
        for flag,status in [("NO_PAGES","restricted"),("ALL_PAGES","full"),("PARTIAL","preview")]:
            self.assertEqual(books.availability(dict(viewability=flag)), status)
        self.assertEqual(books.availability({}),"unknown")

    @patch.object(books.time,"sleep")
    @patch.object(books,"urlopen")
    def test_resume_and_integrity(self,request,sleep):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)
            row=self.rows[0]
            key=row["id"]
            request.return_value.__enter__.return_value.read.return_value=json.dumps(row).encode()
            self.assertEqual(books.retrieve(key,path),books.retrieve(key,path))
            self.assertEqual(request.call_count,1)
            file=path/(key+".json")
            file.write_text(file.read_text().replace(key,"corrupted"))
            with self.assertRaises(ValueError):
                books.retrieve(key,path)
            request.side_effect=OSError("offline")
            with self.assertRaises(OSError):
                books.retrieve(key,path,True)
            self.assertEqual(request.call_count,4)


if __name__ == "__main__":
    unittest.main()
