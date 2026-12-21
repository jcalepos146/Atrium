"""Audit central public corpus parity between normal Pages staging and a desktop kit.

Read only the staged catalog and its checked texts, the kit's bundled public
catalog, and the corresponding content-addressed books. No network or writes.
This does not test native launch, private collections, or service UI parity.
"""
import argparse
import json
from pathlib import Path

from public_snapshot import digest, inventory, regular


def index(catalog):
    """Index stable IDs independently of display order; reject ambiguous IDs."""
    if catalog.get('schema') != 'atrium-catalog/1' or not isinstance(catalog.get('works'), list):
        raise ValueError('Invalid catalog schema')
    seen, works, editions = set(), {}, {}

    def claim(record):
        if not isinstance(record, dict):
            raise ValueError('Invalid catalog record')
        ident = record.get('id')
        if not isinstance(ident, str) or not ident or ident in seen:
            raise ValueError('Missing or duplicate catalog ID')
        seen.add(ident)
        return ident

    for work in catalog['works']:
        wid = claim(work)
        if not isinstance(work.get('editions'), list):
            raise ValueError('Missing edition list')
        works[wid] = {k: v for k, v in work.items() if k != 'editions'}
        for ed in work['editions']:
            editions[claim(ed)] = (wid, ed)
    return works, editions


def audit(staged, kit):
    """Return a deterministic report; only a verified exact public match passes."""
    staged, kit = staged.resolve(), kit.resolve()
    if kit == staged or kit.is_relative_to(staged) or staged.is_relative_to(kit):
        raise ValueError('Use separate staging and kit directories')

    raw, texts = inventory(staged)
    web = json.loads(raw)
    desktop = json.loads(regular(kit, 'client/data/catalog.json').read_bytes())
    ww, we = index(web)
    dw, de = index(desktop)

    missing_works = sorted(ww.keys() - dw.keys())
    changed_works = sorted(wid for wid in ww.keys() & dw.keys() if ww[wid] != dw[wid])
    missing_editions = sorted(we.keys() - de.keys())
    changed_editions = sorted(eid for eid in we.keys() & de.keys() if we[eid] != de[eid])
    # Extra records may belong to a private collection: report counts, not IDs.
    extra_works = len(dw.keys() - ww.keys())
    extra_editions = len(de.keys() - we.keys())
    changed_meta = sorted(k for k in web.keys() - {'works'}
                          if k not in desktop or web[k] != desktop[k])
    extra_meta = len(desktop.keys() - web.keys())

    missing_texts, invalid_texts = [], []
    for sha in sorted(texts):
        relative = Path('client/books') / (sha + '.txt')
        path = kit / relative
        if not path.exists() and not path.is_symlink():
            missing_texts.append(sha)
            continue
        try:
            if digest(regular(kit, relative)) != sha:
                invalid_texts.append(sha)
        except (OSError, ValueError):
            invalid_texts.append(sha)
    bad_texts = set(missing_texts) | set(invalid_texts)

    # Coverage is attributed to the public work's source, never a desktop-only ID.
    by_source = {}
    for wid, work in ww.items():
        source = work.get('source')
        if not isinstance(source, str) or not source:
            raise ValueError('Missing public work source: ' + wid)
        row = by_source.setdefault(source, dict(works=0, matched_works=0,
            editions=0, matched_editions=0, hosted=0, link_only=0,
            verified_hosted=0))
        row['works'] += 1
        row['matched_works'] += int(wid in dw and dw[wid] == work)
    for eid, (wid, ed) in we.items():
        row = by_source[ww[wid]['source']]
        row['editions'] += 1
        matched = eid in de and de[eid] == (wid, ed)
        row['matched_editions'] += int(matched)
        if ed['rights']['hosting'] == 'hosted':
            row['hosted'] += 1
            work_matched = wid in dw and dw[wid] == ww[wid]
            row['verified_hosted'] += int(matched and work_matched
                                          and ed['text']['sha256'] not in bad_texts)
        elif ed['rights']['hosting'] == 'link':
            row['link_only'] += 1
        else:
            raise ValueError('Invalid public hosting mode: ' + eid)

    differences = dict(missing_work_ids=missing_works, changed_work_ids=changed_works,
        extra_works=extra_works, missing_edition_ids=missing_editions,
        changed_edition_ids=changed_editions, extra_editions=extra_editions,
        changed_catalog_fields=changed_meta, extra_catalog_fields=extra_meta,
        missing_text_hashes=missing_texts,
        invalid_text_hashes=invalid_texts)
    return dict(schema='atrium-corpus-parity/1', parity=not any(differences.values()),
        works=len(ww), editions=len(we), distinct_public_texts=len(texts),
        verified_desktop_texts=len(texts) - len(bad_texts),
        by_source=dict(sorted(by_source.items())), differences=differences)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('staged', type=Path, help='normal verified public staging tree')
    parser.add_argument('kit', type=Path, help='extracted desktop kit, read only')
    args = parser.parse_args()
    try:
        report = audit(args.staged, args.kit)
    except (AttributeError, KeyError, OSError, TypeError, ValueError) as exc:
        parser.exit(2, f'Unable to verify parity: {exc}\n')
    print(json.dumps(report, indent=2, sort_keys=True))
    return 0 if report['parity'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
