# Sources

Open `atrium.html#/sources`. Search Matthew 16:18, follow an entry to the Bible book, or enter DS 3074. The source filter and query live in the hash. The record type filter applies only to the current view. The search is an index of records and references, not a full text concordance.

The view joins catalog works, passages, tradition metadata, the 1894 East Syrian calendar, and quiz prompts by project and record ID. The assessment loads its portraits locally. See quiz-assets/LICENSE and PORTRAIT_CREDITS.md. External scans, project citations, and linked editions keep their original terms and may require an internet connection.

## Rebuild the reference index

From atrium, place the revisions listed in dist/data/catalog.json in a separate input directory under denz and lect. Run `python3 tools/import_references.py /path/to/inputs`. Check the four input hashes in dist/data/references.json against the pinned versions before committing. The importer uses positional book identities to reconcile historical names. Check Samuel and Kings when updating the book list.

Only the selected reference fields belong in the public build. Never copy the input trees, private index, private study files, or a private deployment marker into dist. The marker enables a reader and does not provide access control.

## Test

Serve with `python3 -m http.server 8766 --bind 127.0.0.1 --directory dist`. Run `node tests/sources.smoke.cjs` with Playwright and Chromium installed. PW_CHROME can specify a browser executable. The test blocks external requests, checks the citation path, opens a calendar day, loads the assessment and portraits, verifies a Bossuet section, and visits all seven projects at mobile width.

## Historical scan pilot

The two manually reviewed Google Books records are [Bunyan, 1820](https://books.google.com/books?id=5AADAAAAQAAJ) and [Milton, 1750, volume 2](https://books.google.com/books?id=j1MCAAAAQAAJ). These are additional scans associated with the titles in PRDL topics 1391 and 1118. Their discovery source was Google Books. The PRDL links identify the authors, without asserting PRDL lists these particular copies. No book bytes or hosting permissions were imported.

From atrium, run `python3 tools/google_books.py --discover prdl:topic/1391 saved.html` for candidate links in an authorized local PRDL author page. This extracts direct links only. Review each bibliographic record, add its source edition ID and volumeInfo fields following tools/volume_candidates.json, and run `python3 tools/google_books.py`. Commit the reviewed input and dist/app/volumes.js together. Names, titles, and year must match before publication. Ambiguous or missing values require manual review. This English-language pilot does not resolve translations automatically.

Use `--live` to check the Google Books Volumes API, optionally with `--refresh`. Responses are cached outside the repository with checksums. A provider error stops generation and keeps the previous output. Do not commit that cache. An availability result applies to the provider's current region. The application asks again only after the visitor chooses Check preview. Always retain direct links. Never treat a preview as redistribution permission.

Run `python3 tests/test_google_books.py` and, with the server above, `node tests/scans.smoke.cjs`. The browser test simulates rate limiting, restricted access, and an eligible preview using a stub viewer. Confirm live embedding independently when the provider quota allows.

## Independence check

This pilot adds two links to the 98 edition records across 83 PRDL topics. The base catalog stays unchanged. The two scan pages require Google for external reading. The public catalog still uses 166 remote text URLs, plus the local Bossuet text. Original project and archive citations still lead offsite. Keep the companion repositories available pending a full dependency audit. Private builds incorporating the new app or hall must also package app/volumes.js and app/scans.js.
