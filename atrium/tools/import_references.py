"""Import reference fields from local source checkouts without publishing source texts."""
import hashlib
import json
import sys
from pathlib import Path

dist = Path(__file__).resolve().parents[1] / 'dist'
catalog = json.loads((dist / 'data/catalog.json').read_text())
passages = json.loads((dist / 'data/passages.json').read_text())
revs = {s['id']: s['revision'] for s in catalog['sources']}
inputs = Path(sys.argv[1])
sources = {}


def read(code, path):
    data = (inputs / code / path).read_bytes()
    sources[code + '/' + path] = {'revision': revs[code], 'sha256': hashlib.sha256(data).hexdigest()}
    return json.loads(data)


books = read('denz', 'src/data/books.json')
entries = read('denz', 'src/data/entries.json')
traditions = read('lect', 'data/traditions.json')
calendar = read('lect', 'data/eastsyriac-1894.json')
# Modern ordering and Douay names differ, especially Samuel, Kings, and Maccabees.
ids = """genesis exodus leviticus numbers deuteronomy josue judges ruth 1kings 2kings
3kings 4kings 1paralipomenon 2paralipomenon 1esdras 2esdras tobias judith esther
1machabees 2machabees job psalms proverbs ecclesiastes canticle wisdom ecclesiasticus
isaias jeremias lamentations baruch ezechiel daniel osee joel amos abdias jonas
micheas nahum habacuc sophonias aggeus zacharias malachias matthew mark luke john
acts romans 1corinthians 2corinthians galatians ephesians philippians colossians
1thessalonians 2thessalonians 1timothy 2timothy titus philemon hebrews james
1peter 2peter 1john 2john 3john jude revelation""".split()
assert len(books) == len(ids) == len(set(ids)) == 73
assert [books[i][0] for i in (8, 10, 19, 22, 46, 72)] == [
    '1 Samuel', '1 Kings', '1 Maccabees', 'Psalms', 'Matthew', 'Revelation']
assert {'fig:book/' + k for k in ids} == {p[0] for p in passages if p[2] == 'fig'}
assert {'denz:entry/' + e['id'] for e in entries} == {p[0] for p in passages if p[2] == 'denz'}
assert {'lect:tradition/' + t['id'] for t in traditions} == {t['id'] for t in catalog['traditions']}
records = {}
for e in entries:
    refs = e.get('scripture', [])
    for b, chapter, verse in refs:
        assert 0 <= b < len(ids) and isinstance(chapter, int) and isinstance(verse, int)
    records[e['id']] = [e.get('ds', []), e.get('dsHow'), e.get('weight'), refs]
assert len(records) == len(entries)
output = {
    'inputs': sources,
    'books': [[ids[i], name, aliases] for i, (name, _, aliases) in enumerate(books)],
    'entries': records,
    'traditions': {t['id']: [t.get('regions', []), t.get('sources', [])] for t in traditions},
    'calendar': {k: calendar[k] for k in ('source', 'url', 'cols', 'days')},
}
(dist / 'data/references.json').write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(records), 'entries,', len(calendar['days']), 'observances,', len(traditions), 'traditions')
