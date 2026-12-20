#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Export the numerical alignments for the already cleared, staged text pairs."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import sys
import zipfile

def digest(data):
    return hashlib.sha256(data).hexdigest()

def paragraphs(raw):
    return [p.strip() for p in re.split(r'\n\s*\n', raw.decode('utf-8').replace('\r', '')) if p.strip()]

def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')

def build(root, out):
    catalog = json.loads((out/'data/catalog.json').read_bytes())
    manifest = json.loads((out/'data/bibliotheca-upstream.json').read_bytes())
    editions = {e['id']: e for w in catalog['works'] for e in w['editions']}
    dest = out/'data/reading-alignment'
    dest.mkdir(exist_ok=True)
    index = []
    for work in manifest['works']:
        for entry in work['editions']:
            ev = entry['evidence']
            if ev.get('kind') != 'public-domain-latin-source':
                continue
            latin = editions[entry['edition']['id']]
            english = editions[ev['englishEdition']]
            witness = root/ev['alignmentRecord']
            if witness.is_symlink() or not re.fullmatch(r'atrium/tools/witnesses/bibliotheca/alignment-[a-z0-9-]+\.json',ev['alignmentRecord']):
                raise ValueError('Invalid alignment witness path')
            data = witness.read_bytes()
            if digest(data) != ev['alignmentSha256']:
                raise ValueError('Alignment checksum changed')
            m = json.loads(data)
            if m['v'] != 2 or m['kind'] != 'verse' or m['sha256'] != english['text']['sha256'] or m['latin']['sha256'] != latin['text']['sha256']:
                raise ValueError('Alignment does not match both editions')
            lengths = []
            for edition in (english, latin):
                if edition['rights']['hosting'] != 'hosted':
                    raise ValueError('Alignment points outside hosted corpus')
                path = edition['text'].get('local') or edition['text']['path']
                if not re.fullmatch(r'(?:data/)?texts/[\w.-]+\.txt', path):
                    raise ValueError('Invalid edition path')
                raw = (out/path).read_bytes()
                if digest(raw) != edition['text']['sha256']:
                    raise ValueError('Edition checksum changed')
                lengths.append(len(paragraphs(raw)))
            pairs, refs = m['pairs'], m['refs']
            if len(pairs) != len(refs) or not pairs:
                raise ValueError('Incomplete alignment')
            for pair, ref in zip(pairs, refs):
                if len(ref) != 2 or any(type(n) is not int or n <= 0 for n in ref) or len(pair) != 2:
                    raise ValueError('Invalid alignment reference')
                for indices, limit in zip(pair,lengths):
                    if not indices or any(type(n) is not int or not 0 <= n < limit for n in indices):
                        raise ValueError('Invalid alignment paragraph')
            name = m['edition']+'.json'
            if not re.fullmatch(r'[a-z0-9-]+\.json', name):
                raise ValueError('Invalid alignment name')
            record = dict(english=english['id'], latin=latin['id'], englishSha=m['sha256'], latinSha=m['latin']['sha256'],
                          file=name, chapters=sorted({ref[0] for ref in refs}), witnessSha256=ev['alignmentSha256'])
            if any(r['english']==record['english'] for r in index):
                raise ValueError('Duplicate English pairing')
            write(dest/name, dict(englishSha=record['englishSha'],latinSha=record['latinSha'],pairs=pairs,refs=refs))
            index.append(record)
    if not index:
        raise ValueError('No locally cleared alignments')
    write(dest/'index.json', index)
    source = out/'reading-tools'
    chapters = json.loads((source/'chapter-map.json').read_bytes())
    if not chapters['source'].startswith('https://github.com/BibliothecaCatholica/bibliotheca-catholica/blob/3f653836c45c9f40b4fe837b81e5d805a79f3048/'):
        raise ValueError('Unpinned chapter source')
    seen = set()
    for eid, sha, items in chapters['rows']:
        ed = editions[eid]
        if eid in seen or ed['rights']['hosting'] != 'hosted' or ed['text']['sha256'] != sha:
            raise ValueError('Unverified chapter edition')
        seen.add(eid)
        raw = (out/(ed['text'].get('local') or ed['text']['path'])).read_bytes()
        if digest(raw) != sha:
            raise ValueError('Chapter edition checksum mismatch')
        n = len(paragraphs(raw))
        if not items or any(type(start) is not int or type(end) is not int or not 0 <= start <= end < n or
                            (head is not None and (type(head) is not int or not 0 <= head <= start)) for start,end,head in items):
            raise ValueError('Invalid chapter range')
    print('Reading Tools: checked', len(seen), 'chapter maps')
    shutil.copyfile(source/'reader.html',source/'index.html')
    with zipfile.ZipFile(source/'corresponding-source.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
        for name in ('LICENSE','SOURCE.html','reader.html','styles.css','app.mjs','parallel.mjs','upstream-search.js','build_alignment.py','chapter-map.json'):
            z.write(source/name, name)
    print('Reading Tools: checked',len(index),'aligned editions')

if __name__ == '__main__':
    build(Path(sys.argv[1]),Path(sys.argv[2]))
