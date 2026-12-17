"""Build the Atrium catalog from the projects it unites.

    python3 tools/build_catalog.py --bc PATH --denz PATH --lect PATH --fig PATH [--quiz PATH] [--bossuet PATH] [--db]

Each PATH is a git checkout of that project. Nothing in those checkouts is changed. Writes, under dist/data/:

  catalog.json    persons, works (with their editions and rights), collections, apps, sources
  passages.json   addressable passages: Denzinger entries, Bossuet sections, Bible books
  legacy.json     old Atrium addresses and the records they now open
  inventory.json  counts, duplicates, identifier clashes and problems found, per source
  status.json     measured progress for the dashboard (features are read from tools/features.json)

and with --db, build/atrium.db: the same records in the normalized schema of schema/atrium.sql.

Rules kept here, from the projects' own rules:
- An edition is hosted (readable in Atrium) only when its source project records a hosting basis for it
  (Bibliotheca Catholica: a text file, a checksum and a public-domain or recorded rights basis). Everything else
  is a link. Atrium never decides rights; it carries the source's decision and statement.
- Identifiers are namespaced by their source and never renumbered.
- Collection membership is placed by named rules (RULES below), marked basis 'rule' and unreviewed.
"""
import argparse
import collections
import datetime
import hashlib
import json
import os
import re
import sqlite3
import subprocess
import sys
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ATRIUM = os.path.dirname(HERE)
DIST = os.path.join(ATRIUM, 'dist', 'data')
SNAP = os.path.join(ATRIUM, 'dist')


def read(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def rev(path):
    try:
        return subprocess.check_output(['git', '-C', path, 'rev-parse', 'HEAD'], text=True).strip()
    except Exception:
        return None


def fold(s):
    s = unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def slug(s):
    return fold(s).replace(' ', '-')[:80]


def year_of(s):
    m = re.search(r'\b(1[0-9]{3}|[5-9][0-9]{2})\b', str(s or ''))
    return int(m.group(1)) if m else None


# ------------------------------------------------------------------ the 26 collections
COLLECTIONS = [
    ('A', 'Sacred Scripture'), ('B', 'Apostolic Fathers'), ('C', 'Greek and Latin Patristics'), ('D', 'Ecumenical Councils'),
    ('E', 'Medieval Scholasticism'), ('F', 'Renaissance Humanism'), ('G', 'Catholic Reformation'), ('H', 'Lutheran Reformation'),
    ('I', 'Reformed Scholasticism'), ('J', 'Anglican Theology'), ('K', 'Radical Reformation'), ('L', 'Socinianism and Anti-Trinitarianism'),
    ('M', 'Arminianism and Remonstrant Theology'), ('N', 'Augustinianism'), ('O', 'Thomism'), ('P', 'Molinism'),
    ('Q', 'Jansenism and Port-Royal'), ('R', 'Gallicanism and Conciliarism'), ('S', 'Ultramontanism'), ('T', 'Eastern Orthodox Theology'),
    ('U', 'Oriental Orthodox Theology'), ('V', 'Canon Law'), ('W', 'Mystical and Ascetical Theology'), ('X', 'Modern Catholic Theology'),
    ('Y', 'Liturgical Traditions'), ('Z', 'Historical Philosophy'),
]
# named rules: (rule id, collection code, test on the work record). Each placement records its rule.
NAMES = {
    'N': {'augustine-of-hippo', 'prosper-of-aquitaine', 'fulgentius-of-ruspe'},
    'O': {'thomas-aquinas'},
    'Q': {'antoine-arnauld', 'blaise-pascal', 'pierre-nicole', 'pasquier-quesnel', 'cornelius-jansen'},
    'R': {'jean-gerson', 'pierre-d-ailly', 'francesco-zabarella', 'nicholas-of-cusa', 'edmond-richer', 'jacques-benigne-bossuet',
          'pietro-tamburini', 'mattia-ugoni', 'andres-diaz-de-escobar', 'juan-de-palomar', 'giuliano-cesarini', 'thaddaus-von-trautmansdorf'},
    'S': {'joseph-de-maistre', 'federico-maria-zinelli', 'joseph-kleutgen', 'vincenzo-gasser', 'juan-de-torquemada'},
}
PRDL_GROUP = {'Lutheran': 'H', 'Reformed': 'I', 'English traditions': 'J', 'Radical Reformation': 'K',
              'Nontrinitarian debates': 'L', 'Remonstrant debates': 'M', 'Catholic controversies': 'G'}
ERA = {'apostolic': 'B', 'ante-nicene': 'C', 'post-nicene': 'C', 'desert': 'C', 'scholastic': 'E', 'counter-reformation': 'G',
       '19th-century': 'X', '20th-century': 'X'}


# Lectionarium file prefix -> (tradition as described, collections beyond Y)
LECT_TRADITION = {
    'bcp1784': ('Methodist (Wesley)', []), 'bcp': ('Anglican', ['J']), 'dayhours': ('Anglican', ['J']), 'lutheran': ('Lutheran', ['H']),
    'byz': ('Eastern Orthodox', ['T']), 'coptic': ('Coptic Orthodox', ['U']), 'eastsyriac': ('Church of the East (East Syriac)', []),
    'mercersburg': ('German Reformed (Mercersburg)', ['I']), 'rca1882': ('Reformed Church in America', ['I']),
    'ambrosian': ('Catholic, Ambrosian rite', []), 'ordo': ('Catholic, Roman and other Latin uses', []), 'votive': ('Catholic, Roman rite', []),
    'monastic': ('Catholic, monastic office', []),
}


def place(w):
    """Collections for a work, each with the rule that placed it."""
    out = {}
    people = set(w.get('personIds', []))
    names = {p.split('/')[-1] for p in people}
    if w['kind'] == 'scripture' or w.get('category') == 'Scripture':
        out['A'] = 'kind-scripture'
    if w['kind'] == 'conciliar-decree' or 'council' in fold(w.get('collection', '')):
        out['D'] = 'conciliar-text'
    if w['kind'] == 'liturgy' or w.get('category') == 'Liturgy':
        out['Y'] = 'kind-liturgy'
    for code in w.get('lectCollections', []):
        out[code] = 'lect-tradition'
    if w.get('category') == 'Philosophy':
        out['Z'] = 'bc-category-philosophy'
    if w.get('category') == 'Controversy':
        out['G'] = 'category-controversy'
    if w.get('category') in ('Spiritual life', 'Monastic life'):
        out['W'] = 'bc-category-spiritual'
    if w.get('authorEra') in ERA and not (ERA[w['authorEra']] == 'X' and w.get('tradition') not in ('Catholic tradition', 'Catholic')):
        out.setdefault(ERA[w['authorEra']], 'person-era-' + w['authorEra'])
    if w.get('tradition', '').startswith('Anglican'):
        out['J'] = 'bc-tradition-anglican'
    for code, members in NAMES.items():
        if names & members:
            out[code] = 'named-author'
    for c in w.get('cases', []):
        if c in ('D1', 'D2', 'B6'):
            out['R'] = 'continuity-case-' + c
        if c.startswith('A') and c in ('A1', 'A2', 'A3', 'A5'):
            out['Q'] = 'continuity-case-' + c
    if w.get('prdlGroup') in PRDL_GROUP:
        out[PRDL_GROUP[w['prdlGroup']]] = 'prdl-group'
    if 'canonist' in w.get('authorTags', []):
        out['V'] = 'person-tag-canonist'
    return out


# ------------------------------------------------------------------ sources
def from_bc(path, cat, inv):
    lib = read(os.path.join(path, 'data', 'library.json'))
    authors = read(os.path.join(path, 'data', 'open', 'authors.json'))
    base = lib['textArchive']['baseUrl'] if lib.get('textArchive', {}).get('enabled') else None
    by_author = {}
    for a in authors['records']:
        pid = 'bc:person/' + a['id']
        by_author[a['id']] = a
        cat['persons'][pid] = {
            'id': pid, 'source': 'bc', 'name': a['name'], 'born': a.get('born'), 'died': a.get('died'),
            'era': a.get('era_label') or a.get('era'), 'eraKey': a.get('era'), 'tags': a.get('tags', []), 'doctor': bool(a.get('doctor')),
            'summary': a.get('summary'),
            'links': {k: a[k] for k in ('page_url', 'wikipedia_url', 'catholic_encyclopedia_url', 'gutenberg_url', 'ccel_url', 'isidore_index_url') if a.get(k)},
            'wikidata': a.get('wikidata_qid')}
    hosted = 0
    for w in lib['works']:
        wid = 'bc:work/' + w['id']
        aid = w.get('authorId')
        person = 'bc:person/' + aid if aid and 'bc:person/' + aid in cat['persons'] else None
        if aid and not person:
            inv['problems'].append(f'bc work {w["id"]}: author id {aid} has no open author record')
        a = by_author.get(aid, {})
        eds = []
        for e in w['editions']:
            if e.get('retired'):
                continue
            hosting = 'hosted' if e.get('text') and e.get('sha256') and e.get('access') == 'full-text' else 'link'
            hosted += hosting == 'hosted'
            translators = [c['name'] for c in e.get('contributors', []) if c.get('role') == 'translator']
            ed = {'id': 'bc:edition/' + e['id'], 'label': e['label'], 'language': e.get('language'), 'translator': '; '.join(translators) or None,
                  'source': e['source'], 'sourceTitle': e.get('sourceTitle'), 'credit': e.get('editionCredit'), 'checked': e.get('checked'),
                  'rights': {'basis': e.get('rightsBasis') or ('pd-date' if hosting == 'hosted' else 'link-only'), 'hosting': hosting,
                             'statement': e.get('rights', ''), 'decidedBy': 'bc'}}
            if hosting == 'hosted':
                ed['text'] = {'url': (base + e['text'].split('/')[-1]) if base else None, 'path': e['text'], 'sha256': e['sha256'], 'media': 'text/plain'}
            if not str(e.get('source', '')).startswith('https://'):
                inv['problems'].append(f'bc edition {e["id"]}: source is not https')
            eds.append(ed)
        cat['works'][wid] = {'id': wid, 'source': 'bc', 'title': w['title'], 'kind': 'treatise', 'authority': 'magisterial' if w.get('category') == 'Magisterium' else 'none',
                             'personIds': [person] if person else [], 'author': w.get('author'), 'category': w.get('category'), 'tradition': w.get('tradition'),
                             'description': w.get('description'), 'review': w.get('reviewStatus'), 'editions': eds,
                             'authorEra': a.get('era'), 'authorTags': a.get('tags', []), 'year': None,
                             'links': {'bc': f'https://bibliothecacatholica.com/#/work/{w["id"]}'}}
    inv['sources']['bc'] = {'persons': len(authors['records']), 'works': len(lib['works']), 'editions': sum(len(w['editions']) for w in lib['works']),
                            'hostedEditions': hosted, 'textArchive': base}
    # PRDL authors, from the Atrium snapshot of the Bibliotheca Catholica PRDL index
    prdl_path = os.path.join(SNAP, 'authors-prdl.json')
    if os.path.exists(prdl_path):
        prdl = read(prdl_path)
        for x in prdl:
            pid = 'prdl:person/' + x['id']
            cat['persons'][pid] = {'id': pid, 'source': 'prdl', 'name': x['name'], 'dates': x.get('dates'), 'tradition': x.get('group'),
                                   'summary': x.get('topic'), 'links': {'prdl': x['url']}, 'tags': [], 'doctor': False}
            wid = 'prdl:topic/' + x['id']
            cat['works'][wid] = {'id': wid, 'source': 'prdl', 'title': x.get('topic') or x['name'], 'kind': 'reading-list', 'authority': 'none',
                                 'personIds': [pid], 'author': x['name'], 'category': 'PRDL study topic', 'tradition': x.get('group'),
                                 'description': 'A study topic with selected editions at other libraries. Groupings are editorial.',
                                 'prdlGroup': x.get('group'),
                                 'editions': [{'id': f'prdl:edition/{x["id"]}-{k}', 'label': e['label'], 'source': e['source'], 'sourceTitle': e['title'],
                                               'rights': {'basis': 'link-only', 'hosting': 'link', 'statement': 'External edition; its own terms apply.', 'decidedBy': 'atrium'}}
                                              for k, e in enumerate(x.get('editions', []))],
                                 'links': {'prdl': x['url']}}
        inv['sources']['prdl'] = {'persons': len(prdl), 'via': 'atrium/dist/authors-prdl.json snapshot'}


def from_denz(path, cat, inv, passages):
    d = os.path.join(path, 'src', 'data')
    docs = read(os.path.join(d, 'documents.json'))
    entries = read(os.path.join(d, 'entries.json'))
    eras = read(os.path.join(d, 'eras.json'))
    full = set()
    fdir = os.path.join(d, 'fulltexts')
    for f in os.listdir(fdir) if os.path.isdir(fdir) else []:
        t = read(os.path.join(fdir, f))
        full.add((t.get('doc'), t.get('language'), t.get('basis')))
    site = 'https://jcalepos146.github.io/denzinger/'
    for r in docs:
        wid = 'denz:doc/' + r['id']
        genre = (r.get('genre') or '').lower()
        kind = 'conciliar-decree' if 'council' in genre or 'conciliar' in genre or 'synod' in genre else 'papal-document'
        texts = sorted({f'{lang} ({b})' for doc, lang, b in full if doc == r['id']})
        cat['works'][wid] = {'id': wid, 'source': 'denz', 'title': r['title'], 'kind': kind, 'authority': 'magisterial',
                             'personIds': [], 'author': r.get('issuer'), 'category': r.get('genre'), 'collection': r.get('collection'),
                             'year': year_of(r.get('date')), 'description': r.get('summary') or r.get('textVerification'),
                             'coverage': r.get('coverage'), 'fullTexts': texts, 'entryIds': r.get('entryIds', []),
                             'editions': [{'id': f'denz:edition/{r["id"]}-{k}', 'label': l.get('label') or 'Source', 'language': l.get('language'),
                                           'source': l['url'], 'rights': {'basis': 'link-only', 'hosting': 'link', 'statement': r.get('rights', ''), 'decidedBy': 'denz'}}
                                          for k, l in enumerate(r.get('sourceLinks', []))],
                             'links': {'denz': site + 'sources/#/doc/' + r['id']}}
    for e in entries:
        passages.append(['denz:entry/' + e['id'], e.get('topic') or ('Denzinger ' + e['id']), 'denz', eras[e['era']]['name'] if e.get('era') is not None and e['era'] < len(eras) else ''])
    wdir = os.path.join(d, 'works')
    nworks = 0
    if os.path.isdir(wdir):
        for f in sorted(os.listdir(wdir)):
            w = read(os.path.join(wdir, f))
            nworks += 1
            wid = 'denz:work/' + w['id']
            person = 'denz:person/' + slug(w['author'].split(',')[0].split(' and ')[0])
            cat['persons'].setdefault(person, {'id': person, 'source': 'denz', 'name': w['author'].split(',')[0].split(' and ')[0], 'tags': [], 'doctor': False,
                                               'summary': None, 'links': {}})
            words = sum(len(t.split()) for c in w['chapters'] for _, t in c['paragraphs'])
            cat['works'][wid] = {'id': wid, 'source': 'denz', 'title': w['title'], 'kind': 'treatise', 'authority': 'none',
                                 'personIds': [person], 'author': w['author'], 'year': w['original']['year'], 'cases': w.get('cases', []),
                                 'description': w.get('note') or f'English translation of {w["original"]["edition"]}.', 'words': words,
                                 'editions': [{'id': f'denz:edition/{w["id"]}-en', 'label': 'English translation, ' + w['translator']['credit'],
                                               'language': 'English', 'translator': w['translator']['credit'], 'machine': w['translator'].get('machine'),
                                               'source': site + 'sources/#/work/' + w['id'],
                                               'rights': {'basis': 'permission', 'hosting': 'link', 'statement': w['permission']['statement'], 'decidedBy': 'denz'}}]
                                 + ([{'id': f'denz:edition/{w["id"]}-orig', 'label': w['original']['edition'], 'source': w['original']['url'],
                                      'rights': {'basis': 'link-only', 'hosting': 'link', 'statement': 'Original edition, at the library that holds the scan.', 'decidedBy': 'atrium'}}]
                                    if w['original'].get('url') else []),
                                 'links': {'denz': site + 'sources/#/work/' + w['id']}}
    cont = read(os.path.join(d, 'continuity.json'))
    cat['cases'] = [{'id': c['id'], 'title': c['title'], 'verdict': c.get('verdict'), 'sealed': bool(c.get('sealed')),
                     'url': site + '#case-' + c['id']} for c in cont['cases']]
    inv['sources']['denz'] = {'documents': len(docs), 'entries': len(entries), 'translatedWorks': nworks, 'completeTexts': len(full),
                              'continuityCases': len(cont['cases']), 'branch': subprocess.run(['git', '-C', path, 'branch', '--show-current'], capture_output=True, text=True).stdout.strip()}


def from_lect(path, cat, inv):
    trad = read(os.path.join(path, 'data', 'traditions.json'))
    cat['traditions'] = [{'id': 'lect:tradition/' + t['id'], 'name': t['name'], 'family': t.get('family'), 'parent': ('lect:tradition/' + t['parent']) if t.get('parent') else None,
                          'kind': t.get('kind'), 'selfDescription': t.get('self_description'), 'alsoCalled': t.get('also_called', []),
                          'url': 'https://jcalepos146.github.io/LECTIONARIUM/#/t/' + t['id']} for t in trad]
    books, skipped = 0, []
    for f in sorted(os.listdir(os.path.join(path, 'data'))):
        if not f.endswith('.json') or f in ('traditions.json', 'text-sources.json'):
            continue
        try:
            dd = read(os.path.join(path, 'data', f))
        except Exception:
            inv['problems'].append(f'lect data/{f}: not valid JSON')
            continue
        src = dd.get('source') if isinstance(dd, dict) else None
        if not src:
            skipped.append(f)
            continue
        stem = f[:-5]
        if isinstance(src, dict):
            title, url, note = src.get('title') or stem, src.get('url') or src.get('repository'), src.get('note') or src.get('licence') or ''
        else:
            title = re.split(r'\.\s+(?:Public domain|Text|Read|Transcribed)|;\s', src)[0].strip().rstrip('.')
            m = re.search(r'https://\S+', src)
            url, note = dd.get('url') or (m.group(0).rstrip(').,') if m else None), src
        if url and not url.startswith('https://'):
            url = None
        if title.startswith('http'):   # the source record is only a link: name the text by its file and the link's project
            title = stem.replace('-', ' ').capitalize() + ' (data from ' + re.sub(r'^https?://(www\.)?(github\.com/)?', '', title).split('/')[-1] + ')'
        trad, codes = LECT_TRADITION.get(next((k for k in LECT_TRADITION if stem.startswith(k)), ''), ('', []))
        books += 1
        wid = 'lect:book/' + stem
        cat['works'][wid] = {'id': wid, 'source': 'lect', 'title': title[:200], 'kind': 'liturgy', 'authority': 'liturgical', 'personIds': [],
                             'author': None, 'category': 'Liturgy', 'tradition': trad, 'year': year_of(title), 'lectCollections': codes,
                             'description': f'Liturgical text used by Lectionarium ({f}). Its source as Lectionarium records it: {note[:300]}',
                             'editions': [{'id': 'lect:edition/' + stem, 'label': 'Source of the Lectionarium text', 'source': url or 'https://github.com/jcalepos146/LECTIONARIUM/blob/main/data/' + f,
                                           'rights': {'basis': 'link-only', 'hosting': 'link', 'statement': str(dd.get('rights') or 'As recorded in Lectionarium: ' + note[:200]), 'decidedBy': 'lect'}}],
                             'links': {'lect': 'https://jcalepos146.github.io/LECTIONARIUM/'}}
    inv['sources']['lect'] = {'traditions': len(trad), 'liturgicalTexts': books, 'filesWithoutSourceRecord': len(skipped)}


def from_fig(path, cat, inv, passages):
    m = read(os.path.join(path, 'data', 'manifest.json'))
    site = 'https://jcalepos146.github.io/The-Figueiredo-Modernized-Polygot-Bible/'
    dr = 'fig:work/douay-rheims-1899'
    cat['works'][dr] = {'id': dr, 'source': 'fig', 'title': 'The Holy Bible, Douay-Rheims version (Challoner revision), with Challoner\'s annotations', 'kind': 'scripture',
                        'authority': 'scripture', 'personIds': [], 'author': 'Douay-Rheims; annotations by Richard Challoner', 'year': 1899, 'category': 'Scripture',
                        'description': 'The 1899 American edition (John Murphy Company, Baltimore), from Project Gutenberg #8300.',
                        'editions': [{'id': 'fig:edition/dr-1899', 'label': 'Project Gutenberg #8300', 'language': 'English', 'source': 'https://www.gutenberg.org/ebooks/8300',
                                      'rights': {'basis': 'pd-date', 'hosting': 'link', 'statement': 'Public domain text, read in the Figueiredo Bible site.', 'decidedBy': 'fig'}}],
                        'links': {'fig': site}}
    fc = 'fig:work/figueiredo-commentary'
    done = sum(1 for b in m['books'] if b.get('commentary') == 'translated')
    cat['works'][fc] = {'id': fc, 'source': 'fig', 'title': 'Commentary on the Holy Bible', 'kind': 'commentary', 'authority': 'none',
                        'personIds': ['fig:person/antonio-pereira-de-figueiredo'], 'author': 'António Pereira de Figueiredo', 'year': 1791,
                        'description': f'Figueiredo\'s notes, translated into English for the Figueiredo Bible site and marked as such; {done} of {len(m["books"])} books translated so far.',
                        'editions': [{'id': 'fig:edition/testamento-velho', 'label': 'Testamento Velho (Lisbon, 1791 onward), scans', 'language': 'Portuguese',
                                      'source': 'https://archive.org/search?query=creator%3A%22Pereira+de+Figueiredo%2C+Antonio%2C+1725-1797%22',
                                      'rights': {'basis': 'pd-date', 'hosting': 'link', 'statement': 'Scans at the Internet Archive.', 'decidedBy': 'fig'}}],
                        'links': {'fig': site}}
    cat['persons']['fig:person/antonio-pereira-de-figueiredo'] = {'id': 'fig:person/antonio-pereira-de-figueiredo', 'source': 'fig', 'name': 'António Pereira de Figueiredo',
                                                                  'born': 1725, 'died': 1797, 'tags': ['scripture', 'theologian'], 'doctor': False,
                                                                  'summary': 'Portuguese Oratorian, translator and annotator of the Bible, and a regalist writer.', 'links': {}}
    for b in m['books']:
        passages.append(['fig:book/' + b['id'], b['name'], 'fig', b.get('testament')])
    inv['sources']['fig'] = {'books': len(m['books']), 'commentaryTranslated': done}


def from_snapshots(cat, inv, passages, bossuet=None):
    """Bossuet sections and quiz questions, from the Atrium snapshots of those projects (their sources are single HTML files).
    With the Bossuet repository at hand, its translation is also hosted here: the page becomes a text the reader opens
    (tools/import_bossuet.py), and each section passage points at its paragraph."""
    snap = read(os.path.join(SNAP, 'catalog.json'))
    entries, trad, sections = snap
    bw = 'bossuet:work/rule-of-faith-and-grace'
    work = {'id': bw, 'source': 'bossuet', 'title': 'The Rule of Faith and Grace (from the History of the Variations)', 'kind': 'treatise', 'authority': 'none',
            'personIds': ['bc:person/jacques-benigne-bossuet'] if 'bc:person/jacques-benigne-bossuet' in cat['persons'] else [],
            'author': 'Jacques-Bénigne Bossuet', 'year': 1688, 'category': 'Controversy', 'tradition': 'Catholic tradition',
            'description': f'Eight selections, in English, from the History of the Variations of the Protestant Churches (1688): {len(sections)} sections on '
                           'justification, grace, the Eucharist, the rule of faith and the authority of the Church.',
            'editions': [], 'links': {'bossuet': 'https://jcalepos146.github.io/Bossuet-Rule-of-Faith-and-Grace/'}}
    cat['works'][bw] = work
    anchors = {}
    if bossuet:
        sys.path.insert(0, HERE)
        import import_bossuet
        text, heads, anchors = import_bossuet.convert(bossuet)
        raw = text.encode('utf-8')
        os.makedirs(os.path.join(DIST, '..', 'texts'), exist_ok=True)
        open(os.path.join(DIST, '..', import_bossuet.FILE), 'wb').write(raw)
        work['editions'].append({
            'id': 'bossuet:edition/rule-of-faith-and-grace-en', 'label': 'The Rule of Faith and Grace, selected English translation', 'language': 'English',
            'translator': None, 'source': import_bossuet.REPOSITORY, 'sourceTitle': 'The Rule of Faith and Grace: Selected Theological Translations from Bossuet\'s History of the Variations',
            'credit': 'Translated for The Rule of Faith and Grace', 'checked': inv['built'],
            'rights': {'basis': 'permission', 'hosting': 'hosted', 'decidedBy': 'owner',
                       'statement': 'A new English translation, hosted here at the direction of the owner of the project that made it (December 17, 2026). '
                                    'Bossuet\'s French text of 1688 is in the public domain; the translation is not, and keeps the terms of its project.'},
            'text': {'url': None, 'path': import_bossuet.FILE, 'local': import_bossuet.FILE, 'sha256': hashlib.sha256(raw).hexdigest(),
                     'media': 'text/plain', 'heads': heads}})
        inv['sources']['bossuet'] = {'sections': len(sections), 'paragraphs': len(text.split('\n\n')), 'via': 'the project repository (index.html)'}
    else:
        inv['sources']['bossuet'] = {'sections': len(sections), 'via': 'atrium/dist/catalog.json snapshot'}
    ed = work['editions'][0]['id'] if work['editions'] else None
    for s in sections:
        row = ['bossuet:section/' + s[0], s[2], 'bossuet', '§ ' + str(s[1])]
        if ed and s[0] in anchors:
            row.append(f'read/{ed}/g{anchors[s[0]]}')
        passages.append(row)
    qs = read(os.path.join(SNAP, 'questions.json'))
    inv['sources']['quiz'] = {'questions': len(qs), 'via': 'atrium/dist/questions.json snapshot'}
    return entries, trad, sections, qs, anchors, ed


APPS = [
    ('app:denzinger', 'Eodem Sensu', 'Dogmatic theology', 'https://jcalepos146.github.io/denzinger/', 'app0'),
    ('app:lectionarium', 'Lectionarium', 'Liturgy and prayer', 'https://jcalepos146.github.io/LECTIONARIUM/', 'app1'),
    ('app:bibliotheca', 'Bibliotheca Catholica', 'Doctors and authors', 'https://bibliothecacatholica.com/', 'app3'),
    ('app:quiz', 'Theology Quiz', 'Personal assessment', 'https://jcalepos146.github.io/Definitive-Catholic-Theology-Quiz/', 'app4'),
    ('app:figueiredo', 'The Figueiredo Bible', 'Scripture and commentary', 'https://jcalepos146.github.io/The-Figueiredo-Modernized-Polygot-Bible/', None),
]


def reconcile(cat, inv):
    """Persons that appear in more than one source under the same folded name."""
    by = collections.defaultdict(list)
    for p in cat['persons'].values():
        by[fold(p['name'])].append(p['id'])
    dups = {k: v for k, v in by.items() if len(v) > 1}
    for ids in dups.values():
        pref = next((i for i in ids if i.startswith('bc:')), ids[0])
        for i in ids:
            if i != pref:
                cat['persons'][i]['sameAs'] = pref
    inv['duplicates']['persons'] = sorted(dups.values())
    # works by folded title and author
    byw = collections.defaultdict(list)
    for w in cat['works'].values():
        byw[(fold(w['title']), fold(w.get('author') or ''))].append(w['id'])
    inv['duplicates']['works'] = sorted(v for v in byw.values() if len(v) > 1)
    # the same document catalogued by two projects: link them, keep both records
    pairs = {}
    for w in cat['works'].values():
        if w['source'] == 'bc':
            pairs.setdefault(fold(w['title']), []).append(w['id'])
    for w in cat['works'].values():
        if w['source'] == 'denz':
            for other in pairs.get(fold(w['title']), []):
                w.setdefault('sameAs', []).append(other)
                cat['works'][other].setdefault('sameAs', []).append(w['id'])


def legacy(cat, entries, trad, sections, qs, anchors=None, bossuet_edition=None):
    out = {}
    for pid in cat['persons']:
        if pid.startswith('bc:person/'):
            out['a-' + pid.split('/', 1)[1]] = pid
        if pid.startswith('prdl:person/'):
            out['prdl-' + pid.split('/', 1)[1]] = 'prdl:topic/' + pid.split('/', 1)[1]
    for wid in cat['works']:
        if wid.startswith('bc:work/'):
            out['w-' + wid.split('/', 1)[1]] = wid
    for e in entries:
        out['d-' + e[0]] = 'denz:entry/' + e[0]
    for t in trad:
        out['t-' + t[0]] = 'lect:tradition/' + t[0]
    for s in sections:
        out[s[0]] = 'bossuet:section/' + s[0]
    # the Bossuet page's other anchors (parts, books, notes) open the hosted text at that paragraph
    if bossuet_edition:
        for a, g in (anchors or {}).items():
            out.setdefault(a, f'read/{bossuet_edition}/g{g}')
    # the prototype's card for the Rule of Faith and Grace: the work, now in the library
    out['app2'] = 'bossuet:work/rule-of-faith-and-grace'
    for q in qs:
        out['q' + str(q[0])] = 'quiz:question/' + str(q[0])
    for k in range(13):
        out[f'book{k}'] = f'read/bc:edition/pg-3296/{k}'
    for a in APPS:
        if a[4]:
            out[a[4]] = a[0]
    return out


def build(args):
    cat = {'persons': {}, 'works': {}}
    inv = {'sources': {}, 'duplicates': {}, 'problems': [], 'built': datetime.date.today().isoformat()}
    passages = []
    from_bc(args.bc, cat, inv)
    from_denz(args.denz, cat, inv, passages)
    from_lect(args.lect, cat, inv)
    from_fig(args.fig, cat, inv, passages)
    entries, trad, sections, qs, anchors, bed = from_snapshots(cat, inv, passages, args.bossuet)
    reconcile(cat, inv)
    # works inherit person facts for placement, then collections
    members = collections.defaultdict(list)
    for w in cat['works'].values():
        if w['personIds'] and not w.get('authorEra'):
            p = cat['persons'].get(w['personIds'][0], {})
            same = cat['persons'].get(p.get('sameAs'), {})
            w['authorEra'] = p.get('eraKey') or same.get('eraKey')
            w['authorTags'] = p.get('tags') or same.get('tags', [])
        for pid in list(w['personIds']):
            same = cat['persons'].get(pid, {}).get('sameAs')
            if same and same not in w['personIds']:
                w['personIds'].append(same)
        placed = place(w)
        w['collections'] = sorted(placed)
        w['placement'] = placed
        for code in placed:
            members[code].append(w['id'])
    sources = [
        {'id': 'bc', 'name': 'Bibliotheca Catholica', 'repository': 'https://github.com/jcalepos146/bibliotheca-catholica', 'revision': rev(args.bc), 'licence': 'CC0 1.0 (catalog metadata); texts per edition'},
        {'id': 'denz', 'name': 'Eodem Sensu (Denzinger)', 'repository': 'https://github.com/jcalepos146/denzinger', 'revision': rev(args.denz), 'licence': 'No licence stated; metadata linked, texts per record'},
        {'id': 'lect', 'name': 'Lectionarium', 'repository': 'https://github.com/jcalepos146/LECTIONARIUM', 'revision': rev(args.lect), 'licence': 'As stated in that repository'},
        {'id': 'fig', 'name': 'The Figueiredo Bible', 'repository': 'https://github.com/jcalepos146/The-Figueiredo-Modernized-Polygot-Bible', 'revision': rev(args.fig), 'licence': 'As stated in that repository'},
        {'id': 'bossuet', 'name': 'The Rule of Faith and Grace', 'repository': 'https://github.com/jcalepos146/Bossuet-Rule-of-Faith-and-Grace', 'revision': rev(args.bossuet) if args.bossuet else None, 'licence': 'As stated in that repository'},
        {'id': 'quiz', 'name': 'Definitive Catholic Theology Quiz', 'repository': 'https://github.com/jcalepos146/Definitive-Catholic-Theology-Quiz', 'revision': rev(args.quiz) if args.quiz else None, 'licence': 'See its LICENSE file'},
        {'id': 'prdl', 'name': 'Post-Reformation Digital Library (author index)', 'repository': 'https://www.prdl.org/', 'revision': None, 'licence': 'Bibliographic facts and links only'},
    ]
    works = sorted(cat['works'].values(), key=lambda w: (w['source'], fold(w['title'])))
    out = {
        'schema': 'atrium-catalog/1', 'built': inv['built'], 'sources': sources,
        'collections': [{'id': 'col:' + c, 'code': c, 'title': t, 'count': len(members.get(c, []))} for c, t in COLLECTIONS],
        'apps': [{'id': a[0], 'name': a[1], 'sub': a[2], 'url': a[3]} for a in APPS],
        'persons': sorted(cat['persons'].values(), key=lambda p: fold(p['name'])),
        'works': works, 'traditions': cat.get('traditions', []), 'cases': cat.get('cases', []),
    }
    # inventory figures
    eds = [e for w in works for e in w['editions']]
    inv['totals'] = {'persons': len(out['persons']), 'personsAfterReconciliation': sum(1 for p in out['persons'] if not p.get('sameAs')),
                     'works': len(works), 'editions': len(eds), 'hostedEditions': sum(e['rights']['hosting'] == 'hosted' for e in eds),
                     'passages': len(passages), 'traditions': len(out['traditions']), 'collectionsWithWorks': sum(1 for c in out['collections'] if c['count']),
                     'worksWithoutCollection': sum(1 for w in works if not w['collections'])}
    inv['rights'] = dict(collections.Counter(e['rights']['basis'] for e in eds))
    inv['idClashes'] = [k for k, v in collections.Counter(e['id'] for e in eds).items() if v > 1]
    leg = legacy(cat, entries, trad, sections, qs, anchors, bed)
    os.makedirs(DIST, exist_ok=True)
    dump = lambda name, o: open(os.path.join(DIST, name), 'w', encoding='utf-8').write(json.dumps(o, ensure_ascii=False, separators=(',', ':')))
    dump('catalog.json', out)
    dump('passages.json', passages)
    dump('legacy.json', leg)
    dump('inventory.json', inv)
    feats = read(os.path.join(HERE, 'features.json'))
    dump('status.json', {'built': inv['built'], 'metrics': inv['totals'], 'rights': inv['rights'], 'features': feats})
    if args.db:
        build_db(out, passages, leg)
    print(json.dumps(inv['totals'], indent=1))
    print('rights:', inv['rights'])
    print('problems:', len(inv['problems']), '· duplicate persons:', len(inv['duplicates']['persons']), '· duplicate works:', len(inv['duplicates']['works']))


def build_db(cat, passages, leg):
    os.makedirs(os.path.join(ATRIUM, 'build'), exist_ok=True)
    path = os.path.join(ATRIUM, 'build', 'atrium.db')
    if os.path.exists(path):
        os.remove(path)
    db = sqlite3.connect(path)
    db.executescript(open(os.path.join(ATRIUM, 'schema', 'atrium.sql'), encoding='utf-8').read())
    today = cat['built']
    for s in cat['sources']:
        db.execute('INSERT INTO source VALUES (?,?,?,?,?,?)', (s['id'], s['name'], s['repository'], s['revision'], s['licence'], today))
    for p in cat['persons']:
        db.execute('INSERT INTO person (id, source_id, name, born, died, era, tradition, summary, doctor, wikidata) VALUES (?,?,?,?,?,?,?,?,?,?)',
                   (p['id'], p['source'], p['name'], p.get('born'), p.get('died'), p.get('era'), p.get('tradition'), p.get('summary'), int(p.get('doctor') or 0), p.get('wikidata')))
        for k, u in (p.get('links') or {}).items():
            db.execute('INSERT INTO person_link VALUES (?,?,?)', (p['id'], k, u))
    for p in cat['persons']:
        if p.get('sameAs'):
            db.execute('UPDATE person SET same_as=? WHERE id=?', (p['sameAs'], p['id']))
    for c in cat['collections']:
        db.execute('INSERT INTO collection (id, code, title) VALUES (?,?,?)', (c['id'], c['code'], c['title']))
    for w in cat['works']:
        db.execute('INSERT INTO work (id, source_id, title, kind, authority, year, category, tradition, description, review_status) VALUES (?,?,?,?,?,?,?,?,?,?)',
                   (w['id'], w['source'], w['title'], w['kind'], w['authority'], w.get('year'), w.get('category'), w.get('tradition'), w.get('description'), w.get('review')))
        for pid in w['personIds']:
            db.execute('INSERT OR IGNORE INTO work_person VALUES (?,?,?)', (w['id'], pid, 'author'))
        for code, rule in w['placement'].items():
            db.execute('INSERT INTO membership VALUES (?,?,?,?,?)', ('col:' + code, w['id'], 'rule', rule, 'unreviewed'))
        for e in w['editions']:
            xid = e['id'] + '#expr'
            db.execute('INSERT INTO expression VALUES (?,?,?,?,?)', (xid, w['id'], e.get('language') or 'unknown', e.get('translator'), None if e.get('machine') is None else int(bool(e['machine']))))
            db.execute('INSERT INTO edition (id, expression_id, label, source_url, checked) VALUES (?,?,?,?,?)', (e['id'], xid, e['label'], e.get('source') or '', e.get('checked')))
            r = e['rights']
            db.execute('INSERT INTO rights VALUES (?,?,?,?,?,?)', (e['id'], r['basis'], r['hosting'], r['statement'] or '', None, r['decidedBy']))
            if e.get('text'):
                db.execute('INSERT INTO item (id, edition_id, media, url, sha256) VALUES (?,?,?,?,?)', (e['id'] + '#text', e['id'], 'text/plain', e['text']['url'] or e['text']['path'], e['text']['sha256']))
    work_ids = {w['id'] for w in cat['works']}
    for k, (pid, title, src, extra, *_) in enumerate(passages):
        wid = {'denz': None, 'fig': 'fig:work/douay-rheims-1899', 'bossuet': 'bossuet:work/rule-of-faith-and-grace'}[src]
        if wid in work_ids:
            db.execute('INSERT INTO passage (id, work_id, locator, title, ord) VALUES (?,?,?,?,?)', (pid, wid, pid.split('/', 1)[1], title, k))
    for old, new in leg.items():
        db.execute('INSERT INTO legacy_id VALUES (?,?,?)', (old, new, 'atrium-hash'))
    db.commit()
    db.close()
    print('database:', os.path.relpath(path, ATRIUM))


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    for k in ('bc', 'denz', 'lect', 'fig'):
        a.add_argument('--' + k, required=True)
    a.add_argument('--quiz')
    a.add_argument('--bossuet')
    a.add_argument('--db', action='store_true')
    build(a.parse_args())
