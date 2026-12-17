# Atrium schema

Two forms of one model: the normalized SQLite schema in [`schema/atrium.sql`](../schema/atrium.sql), built to `build/atrium.db` by `tools/build_catalog.py --db`; and the denormalized JSON catalog (`dist/data/catalog.json`, schema `atrium-catalog/1`) that the static app reads. Both come from the same build and cannot disagree.

## Entities

| Table | One row is | Key fields |
|---|---|---|
| `source` | a contributing project at a revision | repository, git revision, licence of its metadata |
| `person` | an author or issuer as one project records them | name, born, died, era (source vocabulary), tradition (as the source describes it), `same_as` |
| `work` | an intellectual work | kind, authority (magisterial, liturgical, scripture, none), year, category, tradition |
| `expression` | a work in one language or translation | language, translator (as credited), machine (1 when credited to a machine or AI model) |
| `edition` | a published form of an expression | label, imprint, source URL, checked date, retired |
| `rights` | the hosting decision for an edition | basis, hosting (hosted or link), statement, decided_by |
| `item` | a file or scan | media type, URL, SHA-256, bytes, OCR quality (measured, never estimated) |
| `passage` | an addressable unit | locator in the edition's own citation form |
| `collection`, `membership` | the 26 collections and their works | basis (source, rule, editorial), rule, review |
| `relation` | a graph edge | predicate, evidence, basis (source, editorial, machine), review |
| `legacy_id` | an old address | old id, new id, context |

## Vocabularies

- `work.kind`: treatise, conciliar-decree, papal-document, scripture, liturgy, commentary, reading-list, assessment.
- `work.authority`: a fact about what the text is, not a judgment on any reading of it.
- `rights.basis`: pd-date (public domain in the US by date, per `tools/rights_rule.py` upstream), pd-nonrenewal, open-licence, permission, link-only, unknown. Unknown never hosts.
- `relation.predicate`: quotes, responds-to, criticizes, defends, develops, interprets, condemns-proposition, distinguishes, translates, influences, agrees-on, disputes, part-of, same-as.
- `membership.rule`: the named rules in `place()` of `build_catalog.py`, for example `named-author`, `person-era-scholastic`, `prdl-group`, `continuity-case-D1`, `bc-category-philosophy`.

## The JSON catalog (`atrium-catalog/1`)

```
{ schema, built, sources[], collections[{id, code, title, count}], apps[], traditions[], cases[],
  persons[{id, source, name, born?, died?, era?, eraKey?, tags[], doctor, summary?, links{}, sameAs?}],
  works[{id, source, title, kind, authority, author, personIds[], year?, category?, tradition?, description?,
         collections[], placement{code: rule}, sameAs[]?, cases[]?, entryIds[]?, links{},
         editions[{id, label, language?, translator?, machine?, source, credit?, checked?,
                   rights{basis, hosting, statement, decidedBy}, text?{url, path, sha256, media}}]}] }
```

`passages.json` is `[[id, title, source, context]]`. `legacy.json` maps every prototype address to a record id or a reader position (`read/<edition>/<section>`).

## Collection packages (designed for phase IV)

A downloadable collection is a manifest:

```
{ "package": "col:R", "version": "2026.12.16", "catalog": "atrium-catalog/1",
  "works": [ids], "files": [{ "edition": id, "url": https, "sha256": hex, "bytes": n }],
  "bytes": total, "requires": [] }
```

The client downloads only files whose checksum it does not already hold, verifies each, and records the package version, so updates are incremental. Only editions with `rights.hosting == "hosted"` are ever in `files`.

## Rules the build enforces (tested in `tests/test_catalog.py`)

Unique, namespaced identifiers; 26 collections in order, every placement naming its rule; a hosted edition has an https text URL, a 64-character SHA-256 and a hosting basis; every source link is https; every person reference resolves; every legacy address resolves; the SQLite load passes `PRAGMA foreign_key_check`.
