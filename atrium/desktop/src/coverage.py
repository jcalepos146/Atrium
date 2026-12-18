from pathlib import Path
import json,datetime
root=Path('projects/LECTIONARIUM-main')
days={}
for path in sorted((root/'days').glob('*.json')):
 data=json.loads(path.read_text())
 assert not (days.keys()&data.keys())
 days.update(data)
start=datetime.date.fromisoformat(min(days))
assert all((start+datetime.timedelta(days=i)).isoformat() in days for i in range(len(days)))
music=json.loads((root/'chant.json').read_text())
for mapping in music['map'].values():
 for items in mapping.values():
  for track in items:assert str(track) in music['chants']
stats={}
for rite in 'nmophb':
 missed=[];propers=0
 for day,row in sorted(days.items()):
  data=row.get(rite) or {}
  if not data.get('r'):missed.append(day)
  if rite in ('m','p'):
   key='|'.join(['1962' if rite=='m' else 'pre55',data.get('path',''),str(int(bool(data.get('feria'))))])
   if music['map'].get(key):propers+=1
 stats[rite]=dict(missing=missed,assigned=propers,available=len(days)-len(missed))
Path('client/cantus/coverage.json').write_text(json.dumps(dict(start=min(days),end=max(days),count=len(days),stats=stats)))
