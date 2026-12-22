"""Mount the reviewed Bibliotheca corpus supplement without merging upstream code.

Only the new public-domain edition bytes and CC0 catalog records are imported.
The upstream source record for each edition is kept verbatim and pinned by hash.
Existing work and edition identifiers are not replaced or removed.
"""
from collections import Counter
import hashlib
import json
import re

HEX = re.compile(r'[0-9a-f]{64}')
SHA = re.compile(r'[0-9a-f]{40}')
EID = re.compile(r'bc:edition/[A-Za-z0-9_-]+')
WID = re.compile(r'bc:work/[a-z0-9-]+')
PROOF = re.compile(r'atrium/tools/witnesses/bibliotheca/[A-Za-z0-9_-]+\.json')
SOURCE = 'https://github.com/BibliothecaCatholica/bibliotheca-catholica'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify(root, out, row, manifest_revision):
    e, ev = row['edition'], row['evidence']
    revision = ev.get('revision', manifest_revision)
    if not SHA.fullmatch(revision):
        raise ValueError('Invalid evidence revision ' + e['id'])
    prefix = SOURCE + '/blob/' + revision + '/'
    if not EID.fullmatch(e['id']) or e['rights']['basis'] != 'pd-date' or e['rights']['hosting'] != 'hosted':
        raise ValueError('Unapproved edition ' + e['id'])
    if not e['rights']['statement'].startswith('Public domain in the USA') or e['rights']['decidedBy'] != 'bc':
        raise ValueError('Missing source rights decision ' + e['id'])
    if not e['source'].startswith('https://') or not PROOF.fullmatch(ev['record']):
        raise ValueError('Invalid source ' + e['id'])
    evidence = root / ev['record']
    if evidence.is_symlink() or not HEX.fullmatch(ev['recordSha256']) or digest(evidence) != ev['recordSha256']:
        raise ValueError('Witness hash mismatch ' + e['id'])
    record = json.loads(evidence.read_bytes())
    if record.get('rightsBasis') != 'pd-date' or record.get('kind') != ev['kind']:
        raise ValueError('Witness does not clear this edition ' + e['id'])
    if not ev['years'] or not all(isinstance(y, int) and 0 < y <= 1930 for y in ev['years']):
        raise ValueError('Unverified printing year ' + e['id'])
    sha = e['text']['sha256']
    if not HEX.fullmatch(sha) or e['text']['local'] != 'texts/' + sha + '.txt':
        raise ValueError('Invalid text identity ' + e['id'])
    if any(not ev[k].startswith(prefix) for k in ('upstreamSource', 'upstreamText')):
        raise ValueError('Unpinned upstream evidence ' + e['id'])
    path = out / e['text']['local']
    if path.is_symlink() or digest(path) != sha:
        raise ValueError('Corrupt text ' + e['id'])
    if ev['kind'] == 'public-domain-latin-source':
        if (e['language'] != 'Latin' or not ev['alignment'].startswith(prefix)
                or not PROOF.fullmatch(ev['alignmentRecord'])
                or not HEX.fullmatch(ev['alignmentSha256']) or '1598' not in record['edition']
                or '1880' not in record['edition'] or 'Public Domain' not in record['sourceNotice']):
            raise ValueError('Missing Latin source evidence ' + e['id'])
        alignment = root / ev['alignmentRecord']
        if alignment.is_symlink() or digest(alignment) != ev['alignmentSha256']:
            raise ValueError('Latin alignment hash mismatch ' + e['id'])
        pair = json.loads(alignment.read_bytes())
        latin = pair['latin']
        if (latin['sha256'] != sha or latin['rightsBasis'] != 'pd-date'
                or 'bc:edition/' + pair['edition'] != ev['englishEdition']
                or latin['record'].rsplit('/',1)[-1] != record['id'] + '.json'):
            raise ValueError('Latin edition not bound to upstream alignment ' + e['id'])
    elif ev['kind'] == 'ocr-transcription':
        if ('bc:edition/' + record['id'] != e['id'] or record.get('sha256') != sha or record.get('readRate', 0) < .995
                or [s['year'] for s in record['volumes']] != ev['years']):
            raise ValueError('OCR read gate not met ' + e['id'])
    elif ev['kind'] == 'public-domain-text':
        c = record['collation']
        if ('bc:edition/' + record['id'] != e['id'] or record.get('sha256') != sha or [record['iaWitness']['year']] != ev['years']
                or max(c.get('agreement') or 0, c.get('agreementHyphensJoined') or 0) < .95):
            raise ValueError('Collation gate not met ' + e['id'])
    else:
        raise ValueError('Unknown witness kind ' + e['id'])
    return e


def apply(root, out, doc):
    folder = out / 'data'
    manifest = json.loads((folder / 'bibliotheca-upstream.json').read_bytes())
    revision = manifest['revision']
    if (manifest['schema'] != 'atrium-bibliotheca-sync/1' or manifest['source'] != SOURCE
            or not SHA.fullmatch(revision) or manifest['catalogLicence'] != 'CC0 1.0'):
        raise ValueError('Invalid Bibliotheca supplement')
    works = {w['id']: w for w in doc['works']}
    ids = {e['id'] for w in doc['works'] for e in w['editions']}
    people = {p['id'] for p in doc['persons']}
    seen = set()
    staged = []
    for row in manifest['works']:
        wid = row['work']
        if not WID.fullmatch(wid) or wid in seen:
            raise ValueError('Duplicate or invalid work ' + wid)
        seen.add(wid)
        if wid in works:
            if 'metadata' in row or works[wid]['source'] != 'bc':
                raise ValueError('Cannot replace existing work ' + wid)
        else:
            w = row['metadata']
            if (w['id'] != wid or w['source'] != 'bc'
                    or not set(w['personIds']) <= people
                    or set(w['collections']) != set(w['placement'])):
                raise ValueError('Invalid new work ' + wid)
        entries = []
        for item in row['editions']:
            e = verify(root, out, item, revision)
            if e['id'] in ids:
                raise ValueError('Cannot replace existing edition ' + e['id'])
            ids.add(e['id'])
            entries.append(e)
        if not entries:
            raise ValueError('Empty supplement work ' + wid)
        staged.append((wid, row, entries))
    # English witness must already exist in the same catalog, including earlier additions.
    for wid, row, entries in staged:
        for item in row['editions']:
            if item['evidence'].get('englishEdition') and item['evidence']['englishEdition'] not in ids:
                raise ValueError('Missing parallel English edition ' + item['edition']['id'])
    for wid, row, entries in staged:
        if wid not in works:
            works[wid] = dict(row['metadata'], editions=[])
            doc['works'].append(works[wid])
        works[wid]['editions'].extend(entries)
    added = sum(len(entries) for _, _, entries in staged)
    for s in doc['sources']:
        if s['id'] == 'bc':
            s['supplementRevision'] = revision
            s['supplementSource'] = SOURCE
    for c in doc['collections']:
        c['count'] = sum(c['code'] in w['collections'] for w in doc['works'])
    editions = [e for w in doc['works'] for e in w['editions']]
    status = json.loads((folder / 'status.json').read_bytes())
    status['metrics'].update(works=len(doc['works']), editions=len(editions),
                             hostedEditions=sum(e['rights']['hosting'] == 'hosted' for e in editions),
                             collectionsWithWorks=sum(c['count'] > 0 for c in doc['collections']),
                             worksWithoutCollection=sum(not w['collections'] for w in doc['works']))
    status['rights'] = Counter(e['rights']['basis'] for e in editions)
    for name, value in [('catalog', doc), ('status', status)]:
        (folder / (name + '.json')).write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    inventory = json.loads((folder / 'inventory.json').read_bytes())
    inventory['totals'] = status['metrics']
    inventory['rights'] = status['rights']
    bc = [w for w in doc['works'] if w['source'] == 'bc']
    bc_editions = [e for w in bc for e in w['editions']]
    inventory['sources']['bc'].update(works=len(bc), editions=len(bc_editions),
                                      hostedEditions=sum(e['rights']['hosting'] == 'hosted' for e in bc_editions),
                                      supplementRevision=revision)
    (folder / 'inventory.json').write_text(json.dumps(inventory, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    print('Bibliotheca supplement:', added, 'new public-domain editions from', revision)
