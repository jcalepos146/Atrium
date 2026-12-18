"""Verify historical reading texts against locally supplied IA OCR witnesses."""
import collections
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
import unicodedata

def words(s):
 s=re.sub(r'-[ \t]*\n\s*','',s.lower()).replace('æ','ae').replace('œ','oe')
 return re.findall('[a-z]+',unicodedata.normalize('NFD',s).encode('ascii','ignore').decode())
def lcs(a,b):
 index=collections.defaultdict(int)
 for i,x in enumerate(a):index[x]|=1<<i
 m=0
 for w in b:
  z=m|index.get(w,0);m=z&~(z-((m<<1)|1))
 return m.bit_count()
def score(a,b,idx):
 starts=collections.Counter()
 for i in range(len(a)-3):
  j=idx.get(tuple(a[i:i+4]))
  if j is not None:starts[(j-i)//300]+=1
 if not starts:return 0
 start=starts.most_common(1)[0][0]*300
 return lcs(a,b[max(0,start-550):start+int(len(a)*1.6)+800])

def index_words(raw):
    tokens = words(raw.decode())
    index = {}
    for j in range(len(tokens)-3):
        key = tuple(tokens[j:j+4])
        index[key] = None if key in index else j
    return tokens, index


def check(folder):
    dist = Path(__file__).resolve().parents[1] / 'dist'
    rows = json.loads((dist/'data/historical.json').read_text())
    for scan in sorted({r['scan'] for r in rows}):
        raw = (folder/(scan+'.txt')).read_bytes()
        primary = index_words(raw)
        for r in rows:
            if r['scan'] != scan:
                continue
            ed = r['edition']
            data = (dist/ed['text']['local']).read_bytes()
            if sha256(raw).hexdigest() != r['ocrSha256'] or sha256(data).hexdigest() != ed['text']['sha256']:
                raise ValueError(ed['id'])
            body = data.decode().split('\n\nSource and attribution\n\n')[0]
            blocks = body.split('\n\n')
            start = 0
            window = 75 if scan == 'selectlibraryofn0004henr' else 150
            matched = total = 0
            sections = set()
            if 'supplement' in r:
                supplement = r['supplement']
                extra = (dist.parent/'tools/witnesses/sardica.ocr').read_bytes()
                if sha256(extra).hexdigest() != supplement['sha256']:
                    raise ValueError('Unexpected supplementary OCR')
                sections = set(supplement['sections'])
                if not sections or not sections <= set(range(1, len(r['paragraphEnds'])+1)):
                    raise ValueError('Invalid supplementary section')
                secondary = index_words(extra)
            for section, end in enumerate(r['paragraphEnds'], 1):
                b, idx = secondary if section in sections else primary
                a = words(' '.join(blocks[start:end]))
                total += len(a)
                matched += sum(score(a[i:i+window], b, idx) for i in range(0, len(a), window))
                start = end
            if start != len(blocks) or total != r['total'] or matched != r['matched'] or matched < total*.95:
                raise ValueError(ed['id'])
            print(ed['id'], matched, total)


if __name__ == '__main__':
    check(Path(sys.argv[1]))
