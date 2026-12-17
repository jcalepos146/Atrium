"""The Rule of Faith and Grace: from the project's single page (index.html) to a plain text the Atrium reader opens.

The translation is the project's own, published in this library at its owner's direction (December 17, 2026). Nothing is
rewritten: each block of the page (headings, paragraphs, quotations, notes, source-page markers) becomes one paragraph,
in page order, with a blank line between paragraphs, which is how the reader and tools/build_search.py number them.

Returns the text, the reader's sections (paragraph number and title, as the page divides the work), and a map from the
page's own anchors (#chunk-i, #chunk-i-vii-...) to paragraph numbers, so old links can be carried over.

    python3 tools/import_bossuet.py PATH/TO/Bossuet-Rule-of-Faith-and-Grace     (prints a summary)
"""
import os
import re
import sys

from bs4 import BeautifulSoup

REPOSITORY = 'https://github.com/jcalepos146/Bossuet-Rule-of-Faith-and-Grace'
SITE = 'https://jcalepos146.github.io/Bossuet-Rule-of-Faith-and-Grace/'
FILE = 'texts/bossuet-rule-of-faith-and-grace.txt'


def clean(s):
    return re.sub(r'\s+', ' ', s).strip()


def convert(repo):
    soup = BeautifulSoup(open(os.path.join(repo, 'index.html'), encoding='utf-8'), 'html.parser')
    blocks, anchors, heads = [], {}, []
    pending = [None]

    def add(text, anchor=None):
        text = clean(text)
        if not text:
            return None
        if anchor:
            anchors[anchor] = len(blocks)
        blocks.append(text)
        return len(blocks) - 1

    def head(g, title):
        start = pending[0] if pending[0] is not None else g
        heads.append([start, clean(title), start == g])
        pending[0] = None

    add('THE RULE OF FAITH AND GRACE')
    add('Selected theological translations from Jacques-Bénigne Bossuet, Histoire des variations des Églises protestantes, Tome I.')
    add('An English translation made by The Rule of Faith and Grace (' + REPOSITORY.replace('https://', '') + ') and published in this '
        'library at the direction of its owner. It is a selected translation, not a complete one. Bossuet published the French '
        'text in 1688. The project does not name the French printing it translated; the source-page turns it records are kept '
        'in the text below, by the page of its scan and the printed page.')
    for art in soup.select('article.chunk'):
        hero = art.select_one('.chunk-hero')
        title = clean(hero.select_one('h1').get_text(' '))
        g = add(f'PART {art.get("data-chunk")}. {title}', art.get('id'))
        head(g, f'Part {art.get("data-chunk")}. {title}')
        for sel in ('.chunk-subtitle', '.chunk-scope'):
            el = hero.select_one(sel)
            if el:
                add(el.get_text(' '))
        note = art.select_one('aside.editorial-note')
        if note:
            for p in note.select('p'):
                add('Editorial note. ' + p.get_text(' '))
        for el in art.select_one('.chunk-text').children:
            if not getattr(el, 'name', None):
                continue
            cls = el.get('class', [])
            text = el.get_text(' ')
            if 'source-marker' in cls:
                m = re.search(r'PDF\s*(\d+)\s*·\s*PRINTED\s*(\w+)', text, re.I)
                add(f'[Source page: scan {m.group(1)}, printed {m.group(2)}]' if m else '[' + clean(text) + ']')
            elif el.name == 'section' and 'notes-box' in cls:
                h = el.select_one('h3')
                label = clean(h.get_text(' ')).capitalize() if h else 'Notes'
                g = add(label, el.get('id'))
                head(g, f'{label} (Part {art.get("data-chunk")})')
                for p in el.select('p'):
                    add(p.get_text(' '))
            elif 'book-label' in cls:
                g = add(text, el.get('id'))
                if pending[0] is None:
                    pending[0] = g
            elif el.name == 'h3':
                g = add(text, el.get('id'))
                head(g, re.sub(r'^([IVXLC]+(?:-[IVXLC]+)?) ', r'\1. ', clean(text)))
            else:
                add(text, el.get('id'))
    text = '\n\n'.join(blocks) + '\n'
    return text, heads, anchors


if __name__ == '__main__':
    t, h, a = convert(sys.argv[1])
    print(len(t.split('\n\n')), 'paragraphs,', len(h), 'sections,', len(a), 'anchors,', len(t.encode()), 'bytes')
