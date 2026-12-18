"""Download verified Atrium originals into a local workspace outside the repository."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import re
import time
import tempfile
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

SITE = 'https://jcalepos146.github.io/Atrium/'
MAX = 32 * 1024 * 1024


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write(path, data):
    path.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        f.write(data)
    tmp.replace(path)


def fetch(path):
    for attempt in range(2):
        try:
            with urlopen(Request(SITE + path, headers={'User-Agent': 'AtriumLibrary/1.0'}), timeout=45) as r:
                if r.geturl() != SITE + path:
                    raise ValueError('Unexpected redirect')
                data = r.read(MAX + 1)
                if len(data) > MAX:
                    raise ValueError('File too large')
                return data
        except (URLError, TimeoutError) as e:
            if attempt or (isinstance(e, HTTPError) and e.code not in (429, 502, 503, 504)):
                raise
            time.sleep(10)


def records(doc):
    for work in doc['works']:
        for ed in work['editions']:
            if ed['rights']['hosting'] != 'hosted':
                if ed.get('text'):
                    raise ValueError('Unexpected linked payload')
                continue
            text = ed['text']
            sha = text['sha256']
            path = text.get('local') or text['path']
            if not re.fullmatch('[a-f0-9]{64}', sha) or not re.fullmatch(r'(?:data/)?texts/[a-zA-Z0-9_.-]+\.txt', path):
                raise ValueError('Invalid hosted record')
            yield ed, sha, path


def review_queue(doc, audit):
    queue = []
    for work in doc['works']:
        for ed in work['editions']:
            if ed['rights']['hosting'] == 'hosted':
                continue
            decision = audit[ed['id']]
            if decision['source'] != ed.get('source', '') or not decision.get('hold'):
                raise ValueError('Catalog and accessions differ for ' + ed['id'])
            queue.append(dict(work=work['title'], author=work.get('author'), edition=ed['id'],
                              label=ed['label'], source=ed.get('source'), reason=decision['hold']))
    return queue


def collect(folder):
    catalog = folder / 'catalog.json'
    if not catalog.exists():
        write(catalog, fetch('data/catalog.json'))
    doc = json.loads(catalog.read_bytes())
    decisions = folder / 'accessions.json'
    if not decisions.exists():
        write(decisions, fetch('data/accessions.json'))
    queue = review_queue(doc, json.loads(decisions.read_bytes()))
    write(folder / 'holds.json', json.dumps(queue, ensure_ascii=False, indent=2).encode())
    print(len(queue), 'link-only editions queued for review')
    jobs = {sha: path for _, sha, path in records(doc)}
    if not jobs:
        raise ValueError('Empty catalog')

    def get(job):
        sha, path = job
        target = folder / 'originals' / (sha + '.txt')
        try:
            data = target.read_bytes() if target.exists() else fetch(path)
            if digest(data) != sha:
                raise ValueError('Checksum mismatch')
            if not target.exists():
                write(target, data)
        except (OSError, ValueError) as error:
            print(path, error, flush=True)
            return False
        return True

    with ThreadPoolExecutor(max_workers=4) as pool:
        ok = sum(pool.map(get, jobs.items()))
    print(f'{ok}/{len(jobs)} verified originals')
    if ok != len(jobs):
        raise SystemExit('Resolve failures and rerun with the same workspace')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    args = parser.parse_args()
    collect(args.folder)
