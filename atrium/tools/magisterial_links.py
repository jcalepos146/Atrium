"""Reconcile dated documents and link to existing, authenticated Source Library files.

No text is copied, re-encoded, or granted new redistribution rights here.
"""
import hashlib
import json
import re
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools'))
from rights_rule import pd_by_date


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def reconcile(root, out):
    ledger = load(root / 'atrium/tools/magisterial-candidates.json')
    if ledger['schema'] != 'atrium-magisterial-links/1':
        raise ValueError('Unknown magisterial ledger')
    sources = out / 'denzinger/sources'
    docs = {d['id']: d for d in load(sources / 'data/catalog.json')['docs']}
    file_hashes = load(out / 'denzinger/ATRIUM-PUBLIC-MANIFEST.json')['files']
    path = out / 'data/catalog.json'
    catalog = load(path)
    works = {w['id']: w for w in catalog['works']}
    passage_ids = {p[0] for p in load(out / 'data/passages.json')}
    seen = set()

    def matched(docid):
        if not re.fullmatch(r'[a-z0-9-]+', docid) or docid in seen:
            raise ValueError('Invalid or duplicate magisterial ID: ' + docid)
        seen.add(docid)
        d, w = docs[docid], works['denz:doc/' + docid]
        entries = [e[0] for e in d['entries']]
        if set(entries) != set(w['entryIds']) or any('denz:entry/'+e not in passage_ids for e in entries):
            raise ValueError('Magisterial entry reconciliation failed: ' + docid)
        if not d.get('year'):
            raise ValueError('Missing historical date: ' + docid)
        if w.get('year') is not None and w['year'] != d['year']:
            raise ValueError('Magisterial date mismatch: ' + docid)
        w['sourceDate'] = {'year': d['year'], 'exact': d['yearExact'], 'date': d.get('date')}
        if w.get('year') is None and d['yearExact']:
            w['year'] = d['year']
        return d, w

    for row in ledger['existing']:
        d, w = matched(row['id'])
        file = row['file']
        if not re.fullmatch(re.escape(d['id']) + r'\.(la|en)', file):
            raise ValueError('Unexpected source path: ' + file)
        rel = 'sources/data/full/' + file + '.json'
        raw = (out / 'denzinger' / rel).read_bytes()
        digest = hashlib.sha256(raw).hexdigest()
        if digest != row['sha256'] or digest != file_hashes[rel]:
            raise ValueError('Source Library checksum mismatch: ' + file)
        t = json.loads(raw)
        f = next(f for f in d['full'] if f['file'] == file)
        if (t['doc'] != d['id'] or t['language'] != f['language'] or t['edition'] != f['edition']
                or int(t['published']) != f['published'] or int(t['published']) != row['publication']
                or not pd_by_date(row['publication']) or t['basis'] != 'public-domain'
                or not all(t.get(k) for k in ('basisNote', 'transcription', 'url', 'edition'))
                or not t['url'].startswith('https://')
                or len(t['paragraphs']) != row['paragraphs']
                or not all(isinstance(p, str) and p.strip() for p in t['paragraphs'])):
            raise ValueError('Incomplete or unapproved Source Library edition: ' + file)
        w['sourceLibrary'] = [{
            'file': file, 'language': t['language'], 'edition': t['edition'],
            'publication': row['publication'], 'sha256': digest,
            'rights': t['basisNote'], 'source': t['url'],
            'coverage': d['textVerification'], 'transcription': t['transcription'],
        }]

    for row in ledger['candidates']:
        d, w = matched(row['id'])
        if (row['rights'] != 'link-only' or not row['source'].startswith('https://')
                or not all(row.get(k) for k in ('edition', 'publication', 'coverage', 'hold'))):
            raise ValueError('Invalid candidate record: ' + row['id'])
        # Retain only metadata and links, never an edition payload or a Read/Download entitlement.
        w['sourceCandidates'] = [row]
    path.write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(ledger['existing']), 'existing Source Library texts linked;', len(ledger['candidates']), 'acquisition holds preserved')
