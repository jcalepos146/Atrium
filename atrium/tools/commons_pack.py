"""Collect candidate Commons originals. Review metadata before publishing any artwork."""
import argparse
import hashlib
import html
import json
import re
import time
import zipfile
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

API = 'https://commons.wikimedia.org/w/api.php'
AGENT = 'AtriumArt/1.0 (https://github.com/jcalepos146/Atrium)'
LICENSES = {'Public domain', 'CC0', 'CC0 1.0', 'PDM', 'PDM 1.0'}
MEDIA = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}
DEFAULT = ['Jean Gerson portrait', 'Henri de Lubac portrait', 'Bossuet portrait',
           'Saint Augustine painting', 'medieval illuminated manuscript',
           'saint bishop painting', 'monastic library painting', 'church fathers fresco',
           'Dominican theologian painting', 'Catholic altarpiece', 'medieval missal miniature']

def read(url, maximum):
    if urlsplit(url).scheme != 'https' or urlsplit(url).hostname not in ('commons.wikimedia.org','upload.wikimedia.org'):
        raise ValueError('Unexpected source')
    for attempt in range(2):
        time.sleep(1.2)
        try:
            with urlopen(Request(url, headers={'User-Agent': AGENT}), timeout=35) as response:
                data = response.read(maximum+1)
                if len(data)>maximum:
                    raise ValueError('Size cap')
                return data
        except HTTPError as exc:
            if attempt or exc.code not in (429,503):
                raise
            time.sleep(max(15,int(exc.headers.get('Retry-After','30'))))

def search(term):
    args = dict(action='query',format='json',formatversion=2,generator='search',
                gsrnamespace=6,gsrsearch=term,gsrlimit=25,prop='imageinfo',
                iiprop='url|extmetadata|size|mime|sha1',maxlag=5)
    for _ in range(40):
        doc=json.loads(read(API+'?'+urlencode(args),8000000))
        if 'error' in doc:
            raise ValueError(doc['error'].get('info','API error'))
        yield from doc.get('query',{}).get('pages',[])
        if 'continue' not in doc:
            return
        args.update(doc['continue'])

def candidate(page, term):
    info=page['imageinfo'][0]
    m=info['extmetadata']
    def field(key):
        return html.unescape(re.sub('<[^>]*>', '', m.get(key,{}).get('value',''))).strip()
    license_name=field('LicenseShortName')
    words=' '.join([page['title'],field('Categories'),field('ImageDescription'),field('Artist')])
    if (license_name not in LICENSES or info['mime'] not in MEDIA or
        re.search(r'AI.generated|generative AI|Midjourney|Stable Diffusion|DALL.?E|synthetic media',words,re.I)
        or not field('Artist') or not info.get('sha1')):
        return None
    return dict(title=page['title'],artist=field('Artist'),date=field('DateTimeOriginal'),
                source=info['descriptionurl'],url=info['url'],license=license_name,
                license_url=field('LicenseUrl'),query=term,sha1=info['sha1'],size=info['size'],
                extension=MEDIA[info['mime']],review='pending')

def collect(folder, terms, limit, budget, searcher=search, reader=read):
    folder.mkdir(parents=True,exist_ok=True)
    index=folder/'manifest.json'
    rows=json.loads(index.read_text(encoding='utf8')) if index.exists() else []
    seen=set()
    for row in rows:
        name=row['file']
        if not re.fullmatch(r'[a-f0-9]{64}\.(jpg|png|webp)',name):
            raise ValueError('Unsafe archive entry')
        path=folder/name
        if path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest()!=row['sha256'] or not name.startswith(row['sha256']+'.'):
            raise ValueError('Damaged local file: '+name)
        seen.add(row['sha1'])
    used=sum(r['size'] for r in rows)
    for term in terms:
        if len(rows)>=limit or used>=budget:
            break
        try:
            for page in searcher(term):
                if len(rows)>=limit or used>=budget:
                    break
                try:
                    row=candidate(page,term)
                    if not row or row['sha1'] in seen or not 0<row['size']<=min(25000000,budget-used):
                        continue
                    data=reader(row['url'],row['size'])
                    if len(data)!=row['size'] or hashlib.sha1(data).hexdigest()!=row['sha1']:
                        raise ValueError('Original failed verification')
                    digest=hashlib.sha256(data).hexdigest()
                    name=digest+'.'+row['extension']
                    with (folder/(name+'.part')).open('xb') as stream:
                        stream.write(data)
                    (folder/(name+'.part')).replace(folder/name)
                    rows.append(dict(row,file=name,sha256=digest))
                    tmp=index.with_suffix('.tmp')
                    tmp.write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
                    tmp.replace(index)
                    used+=len(data)
                    seen.add(row['sha1'])
                    print(len(rows),row['title'],flush=True)
                except (KeyError,IndexError,ValueError,URLError,TimeoutError) as exc:
                    print('Skipped file:',exc)
        except (ValueError,URLError,TimeoutError) as exc:
            print('Skipped query:',term,exc)
    if not rows:
        raise SystemExit('No eligible images downloaded')
    target=folder.parent/(folder.name+'.zip')
    with zipfile.ZipFile(target.with_suffix('.zip.tmp'),'w',allowZip64=True) as archive:
        archive.write(index,index.name)
        for row in rows:
            archive.write(folder/row['file'],row['file'])
    target.with_suffix('.zip.tmp').replace(target)
    return target

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    parser.add_argument('--limit',type=int,default=50)
    parser.add_argument('--max-mb',type=int,default=250)
    parser.add_argument('--query',action='append')
    args=parser.parse_args()
    print(collect(args.output,args.query or DEFAULT,args.limit,args.max_mb*1000000))
