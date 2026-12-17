# Atrium

A research library of Christian theology that unites independent projects (Bibliotheca Catholica, Eodem Sensu, Lectionarium, the Figueiredo Bible, the Rule of Faith and Grace, the Theology Quiz, and PRDL's author index) into one catalog, without taking over their rules, texts or rights decisions. The research app lives in `atrium/`. The full site build serves it at the root and keeps the original reading room at `/bibliotheca/`.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first, and [docs/CONTRACT.md](docs/CONTRACT.md) before working alongside the second agent.

## Run it

```sh
python3 tools/stage_public.py /tmp/atrium-site
python3 -m http.server 8000 --bind 127.0.0.1 --directory /tmp/atrium-site     # then open http://localhost:8000/atrium.html
```

Choose a fresh output folder. See [standalone verification](docs/SOURCES.md#independence-check). No account is required. Bookmarks, notes, reading lists, positions and the research desk stay in this browser. Addresses and bookmarks from the earlier Atrium carry over.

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
python3 -m http.server 8766 --bind 127.0.0.1 -d /tmp/atrium-site &
node tests/independent.cjs && node tests/smoke.cjs   # the app in a browser (needs Playwright)
```

## Layout

| Path | What |
|---|---|
| `dist/` | the site: `atrium.html` (the page; index.html files are build output in this repository), `app.js`, `app/` (data layer, reader, search, Word export), `style.css`, `tokens.css`, `data/` (built catalog and search index) |
| `dist/hall/`, `dist/vendor/` | the 3D Grand Reading Hall and pinned Three.js dependency |
| `tools/` | `build_catalog.py`, `build_search.py` (full-text index in `dist/data/search/`), `inventory_md.py`, `features.json` (dashboard status) |
| `schema/atrium.sql` | the unified schema |
| `docs/` | architecture, inventory (generated), schema, contract, and the second agent's design, licensing, migration and backlog documents |
| `tests/` | `test_catalog.py`, `smoke.cjs`, and `hall.smoke.cjs` |

The earlier prototype's snapshot files (`dist/catalog.json`, `library.json`, `authors-prdl.json`, `questions.json`, `quiz.html`, `pg-3296.txt`) stay: the build reads the Bossuet, quiz and PRDL snapshots from them, the quiz runs from `quiz.html`, and the staged reader uses the approved copies from this checkout. `sync.py` is superseded by `tools/build_catalog.py`.

## Rights

The reader checks hosted editions against their SHA-256 digests. The standalone build packages approved editions from the repository’s data/texts directory. Atrium includes the separately authorized Bossuet translation described below. Retain the notices for each edition. Every edition shows the rights statement of the project that decided it. Author and work metadata from Bibliotheca Catholica is CC0 1.0. See https://bibliothecacatholica.com/licensing/.

## On the site, and the works hosted here

Atrium is the site's home page. The deploy (`tools/assemble_dist.py`) writes `atrium/dist/atrium.html` as the site's `index.html`, loading its files from `/atrium/` (the app finds its own files from its module address, so it runs at any path), and moves the reading room's own home page to `/bibliotheca/`. Old addresses of the reading room's views (`/#/work/confessions`, `/#/library`, `/#/isidore/...`) are sent to `/bibliotheca/` with the same hash by a short script at the top of `atrium.html`, so they open what they opened before; Atrium's routes avoid those names (`#/mine`, `#/people`, `#/find`), and its work and reader ids carry a colon. `/atrium/` sends visitors to `/`. Atrium's header and collection card open the local catalog; the reading room's logo goes to its own home and its Explore menu and footer link back to Atrium. Tools, tests, schema, docs and the hall's QA screenshots are not published.

The Rule of Faith and Grace, Bossuet's selections from the *History of the Variations* in a new English translation, is a work in this library, not a separate application. `tools/import_bossuet.py` turns the project's page into `dist/texts/bossuet-rule-of-faith-and-grace.txt` without rewriting it, and the edition record carries its own sections (the parts and numbered sections as the project divides them) and its checksum. It is hosted on permission (the owner's direction, December 17, 2026); the translation keeps its project's terms. Old addresses still land: the page's anchors open the reader at that paragraph, each section passage has a Read it here button, and the old application card opens the work.
