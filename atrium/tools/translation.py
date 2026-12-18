"""Prepare aligned English drafts. No API, credentials, or automatic publication."""
import argparse
import json
from pathlib import Path
import re
from text_pipeline import digest, records, write


def template(folder, edition):
    doc = json.loads((folder / 'catalog.json').read_bytes())
    row = next((item for item in records(doc) if item[0]['id'] == edition), None)
    if not row:
        raise ValueError('Unknown or link-only edition')
    ed, sha, _ = row
    if ed['rights']['basis'] not in ('pd-date', 'pd-us', 'pd-nonrenewal', 'cc0'):
        raise ValueError('Review translation rights first')
    raw = (folder / 'originals' / (sha + '.txt')).read_bytes()
    if digest(raw) != sha:
        raise ValueError('Source changed')
    body = raw.decode('utf-8-sig').replace('\r\n', '\n')
    start = '*** START OF THE HOSTED TEXT ***'
    end = '*** END OF THE HOSTED TEXT ***'
    if start in body or end in body:
        if body.count(start) != 1 or body.count(end) != 1 or body.index(end) < body.index(start):
            raise ValueError('Check source notices')
        body = body.split(start)[1].split(end)[0]
    paragraphs = re.split(r'\n[ \t]*\n+', body.strip())
    if not body.strip():
        raise ValueError('No source text')
    return dict(edition=edition, sha256=sha, language=ed.get('language'), target='en',
                source=ed.get('source'), rights=ed['rights'], translator='', status='draft',
                segments=[dict(number=i, source=text, translation='') for i, text in enumerate(paragraphs, 1)])


def assemble(folder, draft):
    expected = template(folder, draft['edition'])
    if not draft['translator'].strip() or draft['status'] != 'draft':
        raise ValueError('Name the translator and retain draft status')
    paragraphs = []
    for row in draft['segments']:
        text = row['translation']
        if not isinstance(text, str) or not text.strip():
            raise ValueError('Missing segment ' + str(row['number']))
        paragraphs.append(text.strip())
    check = dict(draft, translator='', segments=[dict(row, translation='') for row in draft['segments']])
    if check != expected:
        raise ValueError('Source, rights, segment count or order changed')
    return ('English translation draft for review\n' + draft['translator'] + '\nSource edition ' +
            draft['edition'] + '\nSource SHA-256 ' + draft['sha256'] + '\n' +
            draft['rights']['statement'] + '\n\n' + '\n\n'.join(paragraphs) + '\n').encode()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--prepare', metavar='EDITION')
    group.add_argument('--assemble', type=Path, metavar='FILLED_JSON')
    parser.add_argument('output', type=Path)
    a = parser.parse_args()
    if a.output.exists():
        raise SystemExit('Choose a new output file')
    if a.prepare:
        result = json.dumps(template(a.folder, a.prepare), ensure_ascii=False, indent=2).encode()
    else:
        result = assemble(a.folder, json.loads(a.assemble.read_bytes()))
    write(a.output, result)
