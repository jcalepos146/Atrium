"""Run python3 sync.py PATH_TO_FORK after syncing the main branch."""
import sys, json, pathlib,hashlib,subprocess
p=pathlib.Path(sys.argv[1])
d=p/'data'
rev=subprocess.check_output(['git','-C',str(p),'rev-parse','HEAD'],text=True).strip() if (p/'.git').exists() else sys.exit('Pass a Git checkout')
a=json.loads((d/'open/authors.json').read_text())
b=json.loads((d/'library.json').read_text())['works']
assert a['license']=='CC0-1.0' and a['count']==len(a['records'])
e=next(e for w in b for e in w['editions'] if e['id']=='pg-3296')
s=(p/'data/texts/pg-3296.txt').read_bytes()
if hashlib.sha256(s).hexdigest()!=e['sha256'] or e['sha256']!='ef3fa6267968c875def9091a1882d14b525a85bbf6996a3e2f130a775b2e22d2':raise ValueError('Review changed edition and notices before importing')
for w in b:
 for ed in w['editions']:
  if not ed['source'].startswith('https://'):raise ValueError('Review source URL')
pathlib.Path('dist/pg-3296.txt').write_bytes(s)
pathlib.Path('dist/library.json').write_text(json.dumps(dict(authors=a['records'],works=b,revision=rev)))
