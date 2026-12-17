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
    status = json.loads((folder/'status.json').read_text())
    status['metrics']['hostedEditions'] = sum(e['rights']['hosting']=='hosted' for e in editions.values())
    status['rights'] = Counter(e['rights']['basis'] for e in editions.values())
    for name,value in [('catalog',doc),('status',status)]:
        (folder/(name+'.json')).write_text(json.dumps(value,ensure_ascii=False,separators=(',',':')))
