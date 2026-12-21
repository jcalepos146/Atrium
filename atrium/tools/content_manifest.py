"""Emit data/content-manifest.json from an approved uncompressed public stage.

Run python3 atrium/tools/content_manifest.py public after stage_public.py.
The same file ships inside the public desktop site. Only the catalog subset
with a verified hosted payload is eligible for selective downloads.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'desktop'))
from public_snapshot import inventory

SCHEMA = 'atrium-content/1'
BASES = {'pd-date', 'pd-us', 'pd-nonrenewal', 'cc0', 'permission'}


def build(staged):
    raw, files = inventory(staged)
    catalog = json.loads(raw)
    sources = {s['id']: s['name'] for s in catalog['sources']}
    if len(sources) != len(catalog['sources']):
        raise ValueError('Duplicate catalog source')
    rows, objects = [], {}
    for work in catalog['works']:
        source = work['source']
        if source not in sources or not re.fullmatch('[a-z0-9_-]+', source):
            raise ValueError('Unknown catalog source')
        for ed in work['editions']:
            rights = ed['rights']
            if rights['hosting'] == 'link':
                continue
            if rights['hosting'] != 'hosted' or rights['basis'] not in BASES:
                raise ValueError('Unrecognized hosted rights: ' + ed['id'])
            text = ed['text']
            sha = text['sha256']
            if text.get('media') != 'text/plain' or not files[sha].stat().st_size:
                raise ValueError('Expected a nonempty plain text')
            path = text.get('local') or text['path']
            objects[sha] = {'path': min(path, objects.get(sha, {}).get('path', path)),
                            'bytes': files[sha].stat().st_size}
            rows.append({'workId': work['id'], 'title': work['title'],
                         'editionId': ed['id'], 'label': ed['label'],
                         'source': source, 'provenance': ed.get('source'),
                         'rights': rights, 'language': ed.get('language'),
                         'sha256': sha})
    return {'schema': SCHEMA, 'catalogSha256': hashlib.sha256(raw).hexdigest(),
            'sources': sources, 'objects': objects,
            'editions': sorted(rows, key=lambda row: row['editionId'])}


def write(staged):
    staged = staged.resolve()
    manifest = build(staged)
    dest = staged / 'data/content-manifest.json'
    if dest.is_symlink():
        raise ValueError('Refusing linked output')
    with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as temp:
        path = Path(temp.name)
    try:
        path.write_bytes((json.dumps(manifest, ensure_ascii=False, sort_keys=True,
                                     separators=(',', ':')) + '\n').encode())
        path.chmod(0o644)
        path.replace(dest)
    finally:
        path.unlink(missing_ok=True)
    return len(manifest['editions']), len(manifest['objects'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('staged', type=Path)
    editions, objects = write(parser.parse_args().staged)
    print(f'Indexed {editions} hosted editions in {objects} distinct objects.')
