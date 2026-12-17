# Atrium

A research library of Christian theology that unites independent projects (Bibliotheca Catholica, Eodem Sensu, Lectionarium, the Figueiredo Bible, the Rule of Faith and Grace, the Theology Quiz, and PRDL's author index) into one catalog, without taking over their rules, texts or rights decisions. This branch keeps the upstream site unchanged; everything Atrium adds is in `atrium/`.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first, and [docs/CONTRACT.md](docs/CONTRACT.md) before working alongside the second agent.

## Run it

```sh
python3 -m http.server 8000 --directory dist     # then open http://localhost:8000
```

No installation or account. Bookmarks, notes, reading lists, positions and the research desk stay in this browser. Addresses and bookmarks from the earlier Atrium carry over.

## Rebuild the catalog

Each argument is a git checkout of that project; none is changed.

```sh
python3 tools/build_catalog.py --bc ../bc-main --denz ../denzinger --lect ../lectionarium \
  --fig ../the-figueiredo-modernized-polygot-bible --quiz ../definitive-catholic-theology-quiz \
  --bossuet ../bossuet-rule-of-faith-and-grace --db
python3 tools/inventory_md.py
python3 tools/build_search.py --bc ../bc-main     # the full-text index; only when the hosted texts change
```

`--db` also builds `build/atrium.db` (SQLite, from `schema/atrium.sql`; not committed). Review the diff of `dist/data/` before committing.

## Test

```sh
python3 -m unittest discover -s tests                       # catalog promises
python3 -m http.server 8766 -d dist & node tests/smoke.cjs   # the app in a browser (needs Playwright)
```

## Layout

| Path | What |
|---|---|
| `dist/` | the site: `index.html`, `app.js`, `app/` (data layer, reader, search, Word export), `style.css`, `tokens.css`, `data/` (built catalog and search index) |
| `dist/hall/`, `dist/vendor/` | the 3D Grand Reading Hall (second agent, branch `atrium-hall`) |
| `tools/` | `build_catalog.py`, `build_search.py` (full-text index in `dist/data/search/`), `inventory_md.py`, `features.json` (dashboard status) |
| `schema/atrium.sql` | the unified schema |
| `docs/` | architecture, inventory (generated), schema, contract, and the second agent's design, licensing, migration and backlog documents |
| `tests/` | `test_catalog.py`, `smoke.cjs` |

The earlier prototype's snapshot files (`dist/catalog.json`, `library.json`, `authors-prdl.json`, `questions.json`, `quiz.html`, `pg-3296.txt`) stay: the build reads the Bossuet, quiz and PRDL snapshots from them, the quiz runs from `quiz.html`, and `pg-3296.txt` is the reader's local fallback. `sync.py` is superseded by `tools/build_catalog.py`.

## Rights

Atrium hosts no text. Hosted texts load from Bibliotheca Catholica's text archive with their notices, which govern, and are checked against their SHA-256. Every edition shows the rights statement of the project that decided it. Author and work metadata from Bibliotheca Catholica is CC0 1.0. See https://bibliothecacatholica.com/licensing/.

## On the site, and the works hosted here

The deploy (`tools/assemble_dist.py`) publishes `atrium/dist` at `/atrium/`; tools, tests, schema, docs and the hall's QA screenshots stay in the repository. The site's Explore menu and footer link to it.

The Rule of Faith and Grace, Bossuet's selections from the *History of the Variations* in a new English translation, is a work in this library, not a separate application. `tools/import_bossuet.py` turns the project's page into `dist/texts/bossuet-rule-of-faith-and-grace.txt` without rewriting it, and the edition record carries its own sections (the parts and numbered sections as the project divides them) and its checksum. It is hosted on permission (the owner's direction, December 17, 2026); the translation keeps its project's terms. Old addresses still land: the page's anchors open the reader at that paragraph, each section passage has a Read it here button, and the old application card opens the work.
