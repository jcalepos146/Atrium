# Verify the Atrium community library

Use the [local web build](../../README.md#run-atrium) from this branch. Open #/apps. Check the following on a wide screen and a phone.

- [ ] Ten built-in cards display their launch availability and appear with arched artwork, legible titles and working credit links. Save one and refresh. Test category, search, saved filter and recent list.
- [ ] For each of the eight searchable directories, narrow the list, export results and open a URL from the JSON. The number of exported records should match the total including rows beyond Show more. Reset filters and check the full list returns.
- [ ] Confirm these app-specific behaviors.

| App | What to verify |
| --- | --- |
| Bibliotheca | Open Collections, return, select Authors and export a filtered list. |
| Eodem Sensu | Search D 1, follow the entry, then open the Scripture shortcut. |
| Scripture | Filter Bible books, search an alias and follow Doctrinal citations. |
| Bibliotheca Authorum | Select an author and Read. Open #/apps/bossuet and check the prefilled search. Confirm Bossuet editions and sections open. Launch the original reader, toggle theme, search a passage, and return to the app library. Check a previously saved Bossuet app appears as Authorum. |
| PRDL | Search an author and open Collected works. |
| Lectionarium | Filter Lectionary day, open a record and check the chapel shortcut. |
| Theology Quiz | Filter Question, save one, export saved records and launch the full assessment. |
| Local editions | Select two editions, try a third, then compare. Verify an original download. A changed file should be refused. |
| Grand Reading Hall | Launch Ultra light, Retro and High detail separately. Return to the Lounge and check Collected works. |
| Solemnis | Change speed, view and sound mode. Reload and check each choice. |

## External applications

- [ ] Open Community apps and repository sync. Confirm no requests to GitHub before clicking Sync catalog. Sync Bibliotheca Catholica, search Augustine, open Confessions and check Show more after clearing the search.
- [ ] Export for desktop. Block GitHub and sync again. The previous index must still be searchable. Remove the index and reload.
- [ ] Build the [personal kit](../desktop/README.md), search for a launcher app and open it. Import the snapshot under Community applications. Disconnect and search again. Try a different repository name in a copy of the file and check rejection. Confirm the bundled catalog remains separate.
- [ ] Check a link-only listing in a local copy. It should offer site and source links without a sync button. Donation controls remain inactive.

## Automated checks

Run from the repository root. The browser suite uses a staged site, Playwright and Chromium as configured in [Standalone library](../../.github/workflows/standalone.yml).

```sh
node --test atrium/tests/*.unit.mjs
python3 atrium/tests/commons_pack_test.py
ATRIUM_URL=http://127.0.0.1:8000/index.html node atrium/tests/apps.smoke.cjs
```

For the [art tool](CONTRIBUTING-APPS.md#prepare-a-commons-art-archive), verify a small archive against the manifest, rerun with the same limit and check there are no duplicates. Separate future size work should measure packaged and transferred bytes, compare decoded assets and verify every edition hash before accepting reductions.
