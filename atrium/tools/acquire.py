"""One-time accession. Never run in the site build."""
import concurrent.futures, hashlib, json, re, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

def get(url):
    with urllib.request.urlopen(url, timeout=30) as f:
        return f.read()

def digest(b):
    return hashlib.sha256(b).hexdigest()

def flatten(b):
    root = ET.fromstring(b)
    for node in root.iter():
        node.tag = node.tag.split('}')[-1]
    notice = ' '.join(''.join(root.find('.//availability').itertext()).split())
    assert b'publicdomain/zero/1.0' in b[:6000]
    body = root.find('text')
    for node in body.iter():
        if node.tag in 'head p item l div row byline salute argument titlePart trailer opener closer'.split():
            node.tail = '\n\n' + (node.tail or '')
        if node.tag == 'pb':
            node.text = ' [p. ' + node.get('n','?') + '] '
        if node.tag == 'gap':
            node.text = ' [...] '
        if node.tag in ('lb','cell'):
            node.tail = ' ' + (node.tail or '')
        if node.tag == 'note':
            node.text = ' [' + (node.text or '')
            node.tail = '] ' + (node.tail or '')
    return notice + '\n\n' + '\n\n'.join(' '.join(s.split()) for s in ''.join(body.itertext()).split('\n\n') if s.strip())

plan = json.loads(Path('tools/candidates.json').read_text())
works = json.loads(Path('dist/data/catalog.json').read_text())['works']
existing = {e['text']['sha256']: e for w in works for e in w['editions'] if e.get('text')}
records = {r['source']:r for r in plan['records']}
raw = 'https://raw.githubusercontent.com/'
def review(pair):
    w,e = pair
    key = e['id']
    url = e.get('source','')
    reason = dict(denz='Require matching dated transcription or wider permission',
                  fig='Require specific source volume',bc='Verify exact edition and payload',
                  lect='Separate historical readings from modern editorial material',
                  prdl='Verify rights and payload')[w['source']]
    row = {'source':url, 'hold':reason}
    try:
        r = records.get(url)
        if w['source']=='denz':
            if e['rights']['basis']=='permission':
                row['hold']='Obtain permission extending to Atrium'
                return key,row
            slug = w['id'].split('/')[-1]
            path = 'src/data/fulltexts/'+slug+'.'+e['language']+'.json'
            if path not in plan['files']:
                return key,row
            src = raw+'jcalepos146/denzinger/'+plan['revision']+'/'+path
            b = get(src)
            assert digest(b)==plan['files'][path]
            d = json.loads(b)
            if not (d.get('published',9999)<=1930 and d['doc']==slug and d['language']==e['language']
                    and d.get('url')==url and 'public domain' in d['basisNote'].lower()
                    and 'public domain' in e['rights']['statement'].lower()):
                print('held',key,d.get('published'),d.get('basis'),d.get('url')==url)
                return key,row
            basis,statement = 'pd-date',d['basisNote']
            content = '\n\n'.join([d['edition'],url,statement,d.get('transcription','')]+d['paragraphs']).encode()
        elif r and r['hash'] in existing:
            old = existing[r['hash']]
            return key,dict(source=url, reuse=old['id'],sha256=r['hash'])
        elif r and r['repo'].startswith('textcreationpartnership/'):
            src = raw+r['repo']+'/master/'+r['path']
            b = get(src)
            assert digest(b)==r['hash']
            basis,statement = 'cc0','Text Creation Partnership, Phase I. CC0 1.0. https://creativecommons.org/publicdomain/zero/1.0/'
            content = (statement+'\n'+src+'\n\n'+flatten(b)).encode()
        elif re.fullmatch('https://www.gutenberg.org/ebooks/[0-9]+',url):
            num = url.split('/')[-1]
            src = 'https://www.gutenberg.org/cache/epub/'+num+'/pg'+num+'.txt'
            detail = get(url).decode()
            assert 'Public domain in the USA' in detail
            b = content = get(src)
            assert 'Project Gutenberg' in content[:3000].decode(errors='ignore') and b'FULL PROJECT GUTENBERG LICENSE' in b.upper()
            assert re.search(rb'(?:#|eBook )'+num.encode()+rb'\b',b[:5000],re.I)
            basis,statement = 'pd-us','Project Gutenberg lists this edition as public domain in the USA. Original file and license retained. Check local law elsewhere.'
        else:
            return key,row
        assert len(content)>250
        path = 'texts/'+digest(content)+'.txt'
        Path('dist',path).write_bytes(content)
        row = dict(source=url,origin=src,original=digest(b),local=path,sha256=digest(content),basis=basis,statement=statement)
    except Exception as err:
        print('check',key,type(err).__name__,str(err)[:80])
    return key,row

with concurrent.futures.ThreadPoolExecutor(4) as pool:
    audit = dict(pool.map(review,[(w,e) for w in works for e in w['editions'] if e['rights']['hosting']=='link']))
from collections import Counter
print(Counter((k.split(':')[0],r.get('basis','reuse' if 'reuse' in r else 'hold')) for k,r in audit.items()))
Path('dist/data/accessions.json').write_text(json.dumps(audit,indent=1,sort_keys=True)+'\n')
