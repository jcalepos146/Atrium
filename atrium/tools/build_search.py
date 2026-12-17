"""Build the full-text search index over the hosted texts.

    python3 tools/build_search.py --bc PATH_TO_BIBLIOTHECA_CATHOLICA_CHECKOUT

Reads every hosted edition in dist/data/catalog.json from the Bibliotheca Catholica checkout, refuses any file
whose SHA-256 differs from the catalog, and writes dist/data/search/:

  meta.json      {built, block, editions: [editionId], sha256: [hex], blocks: [[edition, firstParagraph]], dropped: [terms]}
  <ab>.json      one shard per two-letter prefix: {term: "delta-encoded hex block numbers, comma separated"}

A block is BLOCK consecutive paragraphs of one text. Paragraphs are split exactly as the reader splits them
(app/reader.js): blank lines separate paragraphs, and empty ones are skipped, so a block and a paragraph number
mean the same thing in both. Terms are folded to ASCII lower case, three letters or more, minus a short list of
function words (listed in meta.json as 'stop', so the search page can say which words it ignored). Content words are
kept however common they are. The client loads only the shards its query needs, then finds the exact
passages by reading the candidate texts themselves (checked against their checksums).

Texts are not copied: the index holds only words and block numbers.
"""
import argparse
import collections
import datetime
import hashlib
import json
import os
import re
import unicodedata

ATRIUM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ATRIUM, 'dist', 'data', 'search')
BLOCK = 40
MAX_SHARE = 1.0   # keep every content word, however common: 'grace' and 'church' must be searchable
STOP = set('''the and that for with not but are was his her him this from which they have had their what all were when your will there
been one would who them then she than its into more our may also these such shall upon unto thee thou thy hath very those can did any each
other only most some could should being same because where even own both how through under before after over again about between
able above according account against almost alone already although always among another anything away back become began best better
cannot certain come course does done down either else enough especially ever every except far few find follow forth found further gave
give given going hence here himself however indeed itself just keep kind knew know known last least left less let like little long look
made make makes many mean means might moment much must neither never next none nor nothing now off often once others ought out perhaps
put quite rather really rest said saw say saying says see seem seemed seems seen set since something sometimes still take taken tell
themselves therefore thing things think though thus together told too took towards turned unless use used way ways well went whatever
whether while whom whose why within without yet you'''.split())
TERM = re.compile(r'[a-z]{3,}')


def fold(s):
    return unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()


def paragraphs(text):
    """The reader's paragraphs: text.replace(/\\r\\n?/g,'\\n').split(/\\n\\s*\\n/), whitespace collapsed, empty skipped."""
    t = re.sub(r'\r\n?', '\n', text)
    out = []
    for p in re.split(r'\n\s*\n', t):
        p = re.sub(r'\s*\n\s*', ' ', p).strip()
        if p:
            out.append(p)
    return out


def enc(nums):
    prev, out = 0, []
    for n in nums:
        out.append(format(n - prev, 'x'))
        prev = n
    return ','.join(out)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--bc', required=True)
    args = a.parse_args()
    build(os.path.join(ATRIUM,'dist'), args.bc)


def build(dist, bc):
    OUT = os.path.join(dist, 'data', 'search')
    cat = json.load(open(os.path.join(dist, 'data', 'catalog.json'), encoding='utf-8'))
    hosted = [e for w in cat['works'] for e in w['editions'] if e['rights']['hosting'] == 'hosted' and e.get('text')]
    post = collections.defaultdict(list)
    editions, shas, blocks = [], [], []
    for e in sorted(hosted, key=lambda e: e['id']):
        # texts kept with Atrium itself (texts/...) sit in dist/; the others are read from the Bibliotheca Catholica checkout
        path = os.path.join(dist, e['text']['local']) if e['text'].get('local') else os.path.join(bc, e['text']['path'])
        raw = open(path, 'rb').read()
        digest = hashlib.sha256(raw).hexdigest()
        if digest != e['text']['sha256']:
            raise SystemExit(f'{e["id"]}: {path} does not match the catalog checksum; refusing to index it')
        k = len(editions)
        editions.append(e['id'])
        shas.append(digest)
        ps = paragraphs(raw.decode('utf-8', 'replace'))
        for first in range(0, len(ps), BLOCK):
            b = len(blocks)
            blocks.append([k, first])
            for term in set(TERM.findall(fold(' '.join(ps[first:first + BLOCK])))):
                if term not in STOP:
                    post[term].append(b)
    limit = len(blocks) * MAX_SHARE
    dropped = sorted(t for t, v in post.items() if len(v) > limit)
    shards = collections.defaultdict(dict)
    for term, v in post.items():
        if len(v) <= limit:
            shards[term[:2]][term] = enc(v)
    if os.path.isdir(OUT):
        for f in os.listdir(OUT):
            os.remove(os.path.join(OUT, f))
    os.makedirs(OUT, exist_ok=True)
    for prefix, terms in shards.items():
        with open(os.path.join(OUT, prefix + '.json'), 'w', encoding='utf-8') as f:
            json.dump(terms, f, separators=(',', ':'), sort_keys=True)
    meta = {'built': datetime.date.today().isoformat(), 'block': BLOCK, 'editions': editions, 'sha256': shas,
            'blocks': blocks, 'dropped': dropped, 'stop': sorted(STOP), 'shards': sorted(shards)}
    with open(os.path.join(OUT, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, separators=(',', ':'))
    size = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print(f'{len(editions)} texts, {len(blocks)} blocks, {sum(len(t) for t in shards.values())} terms in {len(shards)} shards, '
          f'{len(dropped)} frequent terms dropped, {size / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
