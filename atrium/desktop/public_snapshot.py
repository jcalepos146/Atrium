"""Refresh the bundled desktop catalog from a verified normal Pages staging tree.

Only writes a copy of the public catalog and content-addressed TXT files into
the *new* kit. Private projects, imports, notes and out-of-band files are not
read or modified. Do not use a compact (gzip) staging tree.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import tempfile

HASH = re.compile(r'[0-9a-f]{64}')
PATH = re.compile(r'(?:data/)?texts/[A-Za-z0-9_.-]+\.txt')


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def regular(root, relative):
    path = root / relative
    if not path.is_file() or path.is_symlink() or path.resolve() != path:
        raise ValueError(f'Not a regular local file: {relative}')
    return path


def inventory(staged):
    staged = staged.resolve()
    raw = regular(staged, 'data/catalog.json').read_bytes()
    catalog = json.loads(raw)
    checksums = json.loads(regular(staged, 'checksums.json').read_bytes())
    if catalog.get('schema') != 'atrium-catalog/1' or not catalog.get('works'):
        raise ValueError('Invalid public catalog')
    seen, texts, paths = set(), {}, {}
    for work in catalog['works']:
        if not work.get('id') or not work.get('title') or work['id'] in seen:
            raise ValueError('Missing or duplicate work ID')
        seen.add(work['id'])
        for ed in work['editions']:
            if not ed.get('id') or ed['id'] in seen:
                raise ValueError('Missing or duplicate edition ID')
            seen.add(ed['id'])
            rights = ed['rights']
            text = ed.get('text')
            if rights['hosting'] != 'hosted':
                if text is not None:
                    raise ValueError('Unexpected linked payload: ' + ed['id'])
                continue
            if not text or not rights.get('basis') or not rights.get('statement') or not rights.get('decidedBy'):
                raise ValueError('Incomplete hosted edition: ' + ed['id'])
            relative = text.get('local') or text.get('path')
            sha = text.get('sha256', '')
            if not isinstance(relative, str) or not PATH.fullmatch(relative) or not HASH.fullmatch(sha):
                raise ValueError('Invalid hosted path or digest: ' + ed['id'])
            if checksums.get(relative) != sha:
                raise ValueError('Catalog/checksum inventory mismatch: ' + ed['id'])
            source = regular(staged, relative)
            if relative not in paths and digest(source) != sha:
                raise ValueError('Staged text digest mismatch: ' + ed['id'])
            paths[relative] = sha
            texts[sha] = source
    if not texts or paths != checksums:
        raise ValueError('Incomplete or unexpected staged checksum inventory')
    return raw, texts


def refresh(staged, kit):
    """Validate every input before changing the kit; activate catalog last."""
    staged, kit = staged.resolve(), kit.resolve()
    if kit == staged or kit.is_relative_to(staged) or staged.is_relative_to(kit):
        raise ValueError('Use separate staging and new-kit directories')
    raw, texts = inventory(staged)
    catalog = regular(kit, 'client/data/catalog.json')
    books = kit / 'client/books'
    if books.exists() and (not books.is_dir() or books.resolve() != books):
        raise ValueError('Invalid books directory')
    # Never overwrite differing bytes or follow a link in the private kit.
    pending = {}
    for sha, source in texts.items():
        dest = books / (sha + '.txt')
        if dest.exists() or dest.is_symlink():
            if digest(regular(kit, dest.relative_to(kit))) != sha:
                raise ValueError('Existing book differs; repair separately: ' + sha)
        else:
            pending[sha] = source
    books.mkdir(exist_ok=True)
    for sha, source in pending.items():
        with tempfile.NamedTemporaryFile(dir=books, delete=False) as f:
            tmp = Path(f.name)
        try:
            shutil.copyfile(source, tmp)
            if digest(tmp) != sha:
                raise ValueError('Source changed during sync: ' + sha)
            tmp.replace(books / (sha + '.txt'))
        finally:
            tmp.unlink(missing_ok=True)
    with tempfile.NamedTemporaryFile(dir=catalog.parent, delete=False) as f:
        tmp = Path(f.name)
        f.write(raw)
    try:
        tmp.replace(catalog)
    finally:
        tmp.unlink(missing_ok=True)
    return len(texts), len(pending)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('staged', type=Path, help='verified normal public staging tree')
    parser.add_argument('new_kit', type=Path, help='separate copy of the extracted personal kit')
    args = parser.parse_args()
    total, added = refresh(args.staged, args.new_kit)
    print(f'Synchronized {total} verified distinct texts; {added} new files.')
