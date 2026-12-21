"""Local PDF intake and searchable OCR review. Never modifies an Atrium catalog."""
import argparse
from contextlib import closing
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import sqlite3
import subprocess
import tempfile
from urllib.parse import urldefrag, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
MAX_BYTES = 1024 ** 3


def candidates():
    result = {}
    for file, key in [('official-acts-candidates.json', 'records'),
                      ('historical-collection-candidates.json', 'candidates')]:
        ledger = json.loads((HERE / file).read_bytes())
        for row in ledger[key]:
            uid = row['id']
            if (uid in result or row['hosted'] is not False
                    or row.get('access', row.get('status')) != 'link-only'):
                raise ValueError('Unexpected intake status or duplicate: ' + uid)
            if 'source' in row:
                links = [row['source']['pdf']]
            else:
                links = [w['url'] for w in row['witnesses']]
            result[uid] = (row, links)
    return result


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch(url):
    target = urlsplit(url)
    if (target.scheme != 'https' or target.netloc not in
            {'www.vatican.va', 'icar.cultura.gov.it'}
            or not target.path.lower().endswith('.pdf')):
        raise ValueError('No direct approved PDF URL. Use a local witness file.')
    return build_opener(NoRedirect).open(urldefrag(url).url, timeout=60)


def copy_scan(stream, destination, expected):
    digest = sha256()
    total = 0
    with destination.open('xb') as out:
        while chunk := stream.read(1024 * 1024):
            if not total and not chunk.startswith(b'%PDF-'):
                raise ValueError('Missing PDF signature')
            total += len(chunk)
            if total > MAX_BYTES:
                raise ValueError('PDF exceeds size limit')
            digest.update(chunk)
            out.write(chunk)
    if not total or (expected and digest.hexdigest() != expected):
        raise ValueError('Empty input or unexpected SHA-256')
    return digest.hexdigest()


def command(*args):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                          env=dict(os.environ, LC_ALL='C'), timeout=180).stdout.decode('utf-8')


def page_count(pdf):
    info = command('pdfinfo', str(pdf))
    match = re.search(r'^Pages:\s+(\d+)\s*$', info, re.MULTILINE)
    if not match:
        raise ValueError('Cannot determine PDF page count')
    return int(match[1])


def recognize(pdf, page, lang):
    with tempfile.TemporaryDirectory() as tmp:
        prefix = Path(tmp) / 'leaf'
        command('pdftoppm', '-f', str(page), '-l', str(page), '-singlefile',
                '-scale-to', '3500', '-gray', str(pdf), str(prefix))
        # Tesseract sends diagnostics to stderr. Only stdout is OCR text.
        result = subprocess.run(['tesseract', str(prefix.with_suffix('.pgm')), 'stdout',
                                 '-l', lang], check=True, capture_output=True, timeout=180)
        return result.stdout.decode('utf-8')


def make_index(folder, record, first, last, lang):
    if not re.fullmatch(r'[a-z]{3}(?:\+[a-z]{3})*', lang):
        raise ValueError('Expected Tesseract language codes such as lat+eng')
    if not 1 <= first <= last <= record['pdfPages']:
        raise ValueError('Requested pages outside the scan')
    available = command('tesseract', '--list-langs').splitlines()
    if set(lang.split('+')).difference(available):
        raise ValueError('Missing Tesseract language data for ' + lang)
    record['ocr'] = dict(first=first, last=last, language=lang, scaleTo=3500,
                         tesseract=command('tesseract', '--version').splitlines()[0],
                         poppler=command('pdftoppm', '-v').splitlines()[0])
    with closing(sqlite3.connect(folder / 'review.sqlite')) as db, db:
        db.execute('CREATE VIRTUAL TABLE pages USING fts5(text, digest UNINDEXED)')
        for page in range(first, last + 1):
            text = recognize(folder / 'scan.pdf', page, lang)
            db.execute('INSERT INTO pages(rowid,text,digest) VALUES (?,?,?)',
                       (page, text, sha256(text.encode()).hexdigest()))


def prepare(uid, destination, *, local=None, witness=1, expected=None, pages=None, lang='lat'):
    row, links = candidates()[uid]
    if row['rightsStatus'] == 'reprint-witness-hold':
        raise ValueError('Reprint witness on hold')
    if not 1 <= witness <= len(links):
        raise ValueError('Invalid witness number')
    if expected is not None and not re.fullmatch('[0-9a-f]{64}', expected):
        raise ValueError('Expected lower-case SHA-256')
    if pages and not expected:
        raise ValueError('OCR requires an independently checked --sha256')
    dest = destination.resolve()
    if dest == ROOT or ROOT in dest.parents or destination.is_symlink() or dest.exists():
        raise ValueError('Choose a new output folder outside this checkout')
    url = links[witness - 1]
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        folder = Path(tmp) / 'review'
        folder.mkdir()
        pdf = folder / 'scan.pdf'
        with (local.open('rb') if local else fetch(url)) as stream:
            digest = copy_scan(stream, pdf, expected)
        count = page_count(pdf)
        known = row.get('source', {}).get('pdfPages')
        if count < 1 or (known and count != known):
            raise ValueError('Unexpected PDF page count')
        record = dict(id=uid, witness=url, input='local' if local else 'fetch',
                      sha256=digest, pinned=expected is not None, pdfPages=count,
                      rightsStatus=row['rightsStatus'], hosted=False, access='link-only',
                      readGate=None, ocr=None)
        if pages:
            make_index(folder, record, *pages, lang)
        (folder / 'review.json').write_text(json.dumps(record, indent=2) + '\n', encoding='utf-8')
        folder.rename(dest)
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='action', required=True)
    commands.add_parser('list')
    ingest = commands.add_parser('prepare')
    ingest.add_argument('id', choices=candidates())
    ingest.add_argument('destination', type=Path)
    source = ingest.add_mutually_exclusive_group(required=True)
    source.add_argument('--pdf', type=Path)
    source.add_argument('--fetch', action='store_true')
    ingest.add_argument('--witness', type=int, default=1)
    ingest.add_argument('--sha256')
    ingest.add_argument('--pages', type=int, nargs=2, metavar=('FIRST', 'LAST'))
    ingest.add_argument('--lang', default='lat')
    search = commands.add_parser('search')
    search.add_argument('folder', type=Path)
    search.add_argument('phrase')
    args = parser.parse_args()
    if args.action == 'list':
        for uid, (row, links) in candidates().items():
            for number, url in enumerate(links, 1):
                print(uid, row['rightsStatus'], number, url)
    elif args.action == 'search':
        uri = (args.folder / 'review.sqlite').resolve().as_uri() + '?mode=ro'
        with closing(sqlite3.connect(uri, uri=True)) as db:
            query = '"' + args.phrase.replace('"', '""') + '"'
            for page, excerpt in db.execute(
                    "SELECT rowid, snippet(pages,0,'[',']','...',16) FROM pages "
                    "WHERE pages MATCH ? ORDER BY rowid LIMIT 100", (query,)):
                print(page, excerpt)
    else:
        print(json.dumps(prepare(args.id, args.destination, local=args.pdf,
                                 witness=args.witness, expected=args.sha256,
                                 pages=args.pages, lang=args.lang), indent=2))


if __name__ == '__main__':
    main()
