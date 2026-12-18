"""Apply reviewed decisions to the standalone release, keeping source IDs stable."""
from collections import Counter
import json


def apply(out, doc):
    folder = out / 'data'
    audit = json.loads((folder/'accessions.json').read_text())
    editions = {e['id']: e for w in doc['works'] for e in w['editions']}
    baseline = {k for k,e in editions.items() if e['rights']['hosting']=='link'}
    if baseline != set(audit):
        raise ValueError('Reconcile accession decisions with changed catalog')
    for key,row in audit.items():
        ed = editions[key]
        if row['source'] != ed.get('source',''):
            raise ValueError('Source changed for '+key)
        if row.get('hold'):
            continue
        if 'reuse' in row:
            old = editions[row['reuse']]
            if row['reuse'] in baseline or old['text']['sha256'] != row['sha256']:
                raise ValueError('Unverified reuse '+key)
            ed.update(text=dict(old['text']),rights=dict(old['rights']))
        else:
            if row['basis'] not in ('pd-date','pd-us','cc0') or not all(
                    row.get(k) for k in ('statement','original','origin','sha256','local')):
                raise ValueError('Incomplete decision '+key)
            ed.update(text=dict(local=row['local'],sha256=row['sha256'],media='text/plain'),
                      rights=dict(hosting='hosted',basis=row['basis'],statement=row['statement'],
                                  decidedBy='atrium'))
    works = {w['id']: w for w in doc['works']}
    readings = json.loads((folder/'readings.json').read_text())
    for row in readings:
        if not 0 < row['year'] <= 1930 or row['method'] not in ('gutenberg','collects','service','body'):
            raise ValueError('Invalid source evidence')
    for row in json.loads((folder/'historical.json').read_text()) + readings:
        ed = row['edition']
        if (ed['id'] in editions or ed['rights']['basis'] != 'pd-date'
                or ed['rights']['hosting'] != 'hosted' or not row['revisions']
                or not row['scan'] or not row['ocrSha256']
                or not 0 < row['total'] * 0.95 <= row['matched'] <= row['total']
                or ed['text']['local'] != 'texts/'+ed['text']['sha256']+'.txt'):
            raise ValueError('Invalid historical edition '+ed['id'])
        works[row['work']]['editions'].append(ed)
        editions[ed['id']] = ed
    status = json.loads((folder/'status.json').read_text())
    status['metrics']['editions'] = len(editions)
    status['metrics']['hostedEditions'] = sum(e['rights']['hosting']=='hosted' for e in editions.values())
    status['rights'] = Counter(e['rights']['basis'] for e in editions.values())
    for name,value in [('catalog',doc),('status',status)]:
        (folder/(name+'.json')).write_text(json.dumps(value,ensure_ascii=False,separators=(',',':')))
