"""Download selected public Atrium texts into an independent offline cache.

Python 3.10+. For the published site:
  python atrium/desktop/collections_sync.py --list
  python atrium/desktop/collections_sync.py --source denz --source bc --cache ../Books

For offline use, add --site /path/to/staged/site (normal uncompressed build
with data/content-manifest.json). The generated collection-*.json file maps
each title and its provenance and rights to its local UTF-8 text. A new
selection or revision creates another index sharing the same verified texts.
No personal kit, reader settings or catalog is changed. Use a dedicated cache.
"""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import tempfile
from urllib.request import build_opener, HTTPRedirectHandler

from public_snapshot import HASH, PATH, digest, regular

BASE = 'https://jcalepos146.github.io/Atrium/'
MAX_TEXT = 128 * 1024 * 1024
MAX_MANIFEST = 16 * 1024 * 1024


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError('Unexpected redirect from public site')


def reader(site):
    if site is not None:
        root = site.resolve(strict=True)
        return lambda path: regular(root, path).open('rb')
    opener = build_opener(NoRedirect)
    return lambda path: opener.open(BASE + path, timeout=45)


def load_manifest(read):
    with read('data/content-manifest.json') as f:
        raw = f.read(MAX_MANIFEST + 1)
    if len(raw) > MAX_MANIFEST:
        raise ValueError('Manifest too large')
    doc = json.loads(raw)
    if doc['schema'] != 'atrium-content/1' or not HASH.fullmatch(doc['catalogSha256']):
        raise ValueError('Unexpected public manifest')
    seen, used = set(), set()
    for row in doc['editions']:
        sha, source, eid = row['sha256'], row['source'], row['editionId']
        rights = row['rights']
        if (not HASH.fullmatch(sha) or not re.fullmatch('[a-z0-9_-]+', source)
                or source not in doc['sources'] or not eid or eid in seen
                or not row['workId'] or not row['title']
                or rights['hosting'] != 'hosted' or not rights['statement']
                or not rights['decidedBy']
                or rights['basis'] not in {'pd-date', 'pd-us', 'pd-nonrenewal', 'cc0', 'permission'}):
            raise ValueError('Invalid publication metadata')
        obj = doc['objects'][sha]
        if (not PATH.fullmatch(obj['path']) or type(obj['bytes']) is not int
                or not 0 < obj['bytes'] <= MAX_TEXT):
            raise ValueError('Invalid public object')
        used.add(sha)
        seen.add(eid)
    if not seen or used != set(doc['objects']):
        raise ValueError('Unreferenced or missing text')
    return doc


def install(cache, name, expected, size, fetch):
    target = cache / name
    if target.exists() or target.is_symlink():
        if digest(regular(cache, name)) != expected or target.stat().st_size != size:
            raise ValueError('Conflicting cached file: ' + name)
        return False
    with tempfile.NamedTemporaryFile(dir=cache, delete=False) as f:
        temp = Path(f.name)
    try:
        with fetch() as src, temp.open('wb') as out:
            remaining = size
            while remaining:
                chunk = src.read(min(remaining, 1024 * 1024))
                if not chunk:
                    raise ValueError('Truncated download')
                out.write(chunk)
                remaining -= len(chunk)
            if src.read(1):
                raise ValueError('Unexpected extra bytes')
        if digest(temp) != expected:
            raise ValueError('Download checksum mismatch')
        # An exclusive hard link cannot replace a preexisting file, even in a race.
        os.link(temp, target)
    finally:
        temp.unlink(missing_ok=True)
    return True


def sync(doc, sources, cache, read):
    from io import BytesIO

    selected = set(sources)
    if not selected or selected - {row['source'] for row in doc['editions']}:
        raise ValueError('Choose available source IDs from --list')
    cache = Path(os.path.abspath(cache))
    cache.mkdir(parents=True, exist_ok=True)
    if cache.resolve() != cache or cache.is_symlink():
        raise ValueError('Use a real cache directory without symlinks')
    rows, seen, added = [], set(), 0
    for row in doc['editions']:
        if row['source'] not in selected:
            continue
        sha = row['sha256']
        name = sha + '.txt'
        rows.append(dict(row, file=name))
        if sha not in seen:
            obj = doc['objects'][sha]
            added += install(cache, name, sha, obj['bytes'], lambda: read(obj['path']))
            seen.add(sha)
    index = {'schema': 'atrium-selection/1', 'catalogSha256': doc['catalogSha256'],
             'sources': {s: doc['sources'][s] for s in selected}, 'editions': rows}
    raw = (json.dumps(index, indent=2, sort_keys=True, ensure_ascii=False) + '\n').encode()
    sha = hashlib.sha256(raw).hexdigest()
    name = 'collection-' + sha + '.json'
    install(cache, name, sha, len(raw), lambda: BytesIO(raw))
    return {'index': str(cache / name), 'editions': len(rows),
            'distinctTexts': len(seen), 'newTexts': added}


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--site', type=Path, help='local public stage instead of GitHub Pages')
    parser.add_argument('--cache', type=Path, help='dedicated output folder on a hard-link capable volume')
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--list', action='store_true')
    group.add_argument('--source', action='append', help='source ID (repeatable)')
    args = parser.parse_args()
    if not args.list and not args.cache:
        parser.error('--cache required for download')
    read = reader(args.site)
    doc = load_manifest(read)
    if args.list:
        counts = Counter(row['source'] for row in doc['editions'])
        for s, n in sorted(counts.items()):
            print(s, n, doc['sources'][s], sep='\t')
    else:
        print(json.dumps(sync(doc, args.source, args.cache, read)))


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError) as error:
        sys.exit(f'Collection sync failed: {error}')
