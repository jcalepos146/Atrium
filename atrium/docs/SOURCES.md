# Sources

Open `atrium.html#/sources`. Search Matthew 16:18, follow an entry to the Bible book, or enter DS 3074. The source filter and query live in the hash. The record type filter applies only to the current view. The search is an index of records and references, not a full text concordance.

The view joins catalog works, passages, tradition metadata, the 1894 East Syrian calendar, and quiz prompts by project and record ID. The assessment loads its portraits locally. See quiz-assets/LICENSE and PORTRAIT_CREDITS.md. External scans, project citations, and linked editions keep their original terms and may require an internet connection.

## Rebuild the reference index

From atrium, place the revisions listed in dist/data/catalog.json in a separate input directory under denz and lect. Run `python3 tools/import_references.py /path/to/inputs`. Check the four input hashes in dist/data/references.json against the pinned versions before committing. The importer uses positional book identities to reconcile historical names. Check Samuel and Kings when updating the book list.

Only the selected reference fields belong in the public build. Never copy the input trees, private index, private study files, or a private deployment marker into dist. The marker enables a reader and does not provide access control.

## Test

Serve with `python3 -m http.server 8766 --bind 127.0.0.1 --directory dist`. Run `node tests/sources.smoke.cjs` with Playwright and Chromium installed. PW_CHROME can specify a browser executable. The test blocks external requests, checks the citation path, opens a calendar day, loads the assessment and portraits, verifies a Bossuet section, and visits all seven projects at mobile width.
