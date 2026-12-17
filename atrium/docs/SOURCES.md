# Sources

Open `atrium.html#/sources`. Search Matthew 16:18, follow an entry to the Bible book, or enter DS 3074. The source filter and query live in the hash. The record type filter applies only to the current view. The search is an index of records and references, not a full text concordance.

The view joins catalog works, passages, tradition metadata, the 1894 East Syrian calendar, and quiz prompts by project and record ID. The assessment loads its portraits locally. See quiz-assets/LICENSE and PORTRAIT_CREDITS.md. External scans, project citations, and linked editions keep their original terms and may require an internet connection.

## Rebuild the reference index

From atrium, place the revisions listed in dist/data/catalog.json in a separate input directory under denz and lect. Run `python3 tools/import_references.py /path/to/inputs`. Check the four input hashes in dist/data/references.json against the pinned versions before committing. The importer uses positional book identities to reconcile historical names. Check Samuel and Kings when updating the book list.

Only the selected reference fields belong in the public build. Never copy the input trees, private index, private study files, or a private deployment marker into dist. The marker enables a reader and does not provide access control.

## Test

Serve with `python3 -m http.server 8766 --bind 127.0.0.1 --directory /tmp/atrium-site`. Run `node tests/sources.smoke.cjs` with Playwright and Chromium installed. PW_CHROME can specify a browser executable. The test blocks external requests, checks the citation path, opens a calendar day, loads the assessment and portraits, verifies a Bossuet section, and visits all seven projects at mobile width.

## Historical scan pilot

The two manually reviewed Google Books records are [Bunyan, 1820](https://books.google.com/books?id=5AADAAAAQAAJ) and [Milton, 1750, volume 2](https://books.google.com/books?id=j1MCAAAAQAAJ). These are additional scans associated with the titles in PRDL topics 1391 and 1118. Their discovery source was Google Books. The PRDL links identify the authors, without asserting PRDL lists these particular copies. No book bytes or hosting permissions were imported.

From atrium, run `python3 tools/google_books.py --discover prdl:topic/1391 saved.html` for candidate links in an authorized local PRDL author page. This extracts direct links only. Review each bibliographic record, add its source edition ID and volumeInfo fields following tools/volume_candidates.json, and run `python3 tools/google_books.py`. Commit the reviewed input and dist/app/volumes.js together. Names, titles, and year must match before publication. Ambiguous or missing values require manual review. This English-language pilot does not resolve translations automatically.

Use `--live` to check the Google Books Volumes API, optionally with `--refresh`. Responses are cached outside the repository with checksums. A provider error stops generation and keeps the previous output. Do not commit that cache. An availability result applies to the provider's current region. The application asks again only after the visitor chooses Check preview. Always retain direct links. Never treat a preview as redistribution permission.

Run `python3 tests/test_google_books.py` and, with the server above, `node tests/scans.smoke.cjs`. The browser test simulates rate limiting, restricted access, and an eligible preview using a stub viewer. Confirm live embedding independently when the provider quota allows.

## Independence check

Run `python3 tools/stage_public.py /tmp/atrium-site` from atrium into a new directory. This uses the maintained public distribution, root notices, and 166 original texts under data/texts in this repository. The local Bossuet edition brings the total to 167. The stage checks each SHA-256 before publishing. Reader loads, citations, and downloads use the packaged files. A missing or altered payload fails closed. The standalone Pages job uses the same stage.

Start the local server above, then run `node tests/independent.cjs`. The browser blocks cross-origin requests and verifies every hosted file against its catalog digest. It visits work, tradition, case, passage, app, and credit views and checks for links to retired projects. The quiz and 3D hall must load locally. Run the other Playwright suites in .github/workflows/standalone.yml for notes, legacy addresses, search, saved state, the research desk, and simulated external scans.

Original project URLs remain in source metadata as provenance. The public catalog contains 445 link-only editions. This includes translations with publication permission limited to their originating site. The case summaries and Bible index do not convey rights to publish complete source texts. The private archive preserves the original code and files separately. Neither a saved source tree nor the study reader reproduces every specialist interface. Keep companion sites available if readers still need those public features.

PRDL and Google Books are external research providers. Their scans are outside the offline package. The catalog and linked edition notices work without either provider. Rebuilding the source catalog requires the recorded source checkouts. Publishing the staged library does not.
