# Reversible prototype migration

Designed for the app owner. No storage migration runs in the hall. At 9492442 [inventory](../dist/data/inventory.json) and [status](../dist/data/status.json) count 581 person records, 565 after reconciliation, 521 works, 588 editions, and 3,871 passages. Keep every source ID intact, including aliases. A merged display name cannot recover the original key.

At d3a3e5f the app already redirects recognized hashes with location.replace and imports mapped shelf and recent values once into bookmarks and history. Original keys remain. The snapshot, journal, history recovery, and rollback flow below are proposed improvements.

## Addresses

Use the 4,868 exact keys in [legacy.json](../dist/data/legacy.json). Preserve the raw hash in history state. Strip one leading #, bypass modern slash routes, try the exact key, then try one guarded decode. Use own properties only. Do not derive an ID from the spelling of a key.

| Old hash | Mapped value | Handling |
| --- | --- | --- |
| #w-confessions | bc:work/confessions | Open #/work/bc%3Awork%2Fconfessions |
| #a-augustine-of-hippo | bc:person/augustine-of-hippo | Resolve the source person before grouping |
| #d-1839 | denz:entry/1839 | Preserve the entry locator |
| #t-catholic | lect:tradition/catholic | Preserve the tradition |
| #prdl-1 | prdl:topic/1 | Resolve as a topic |
| #book12 | read/bc:edition/pg-3296/12 | Keep position 12 with the edition |

Use the [contract](CONTRACT.md) for hall callbacks and the app router for other record types. Encode each complete identifier once. For a read target split the final locator from the right, validate the edition and hosting, and use the app route #/read/<editionId>/<section>. Preserve zero for book0. Do not silently substitute a different edition. If a destination lacks a handler, keep the old address and offer the prototype. Keep malformed, removed, or unknown targets visible with a recovery link. Never evaluate mapped strings as URLs.

Push a modern history entry only after successful resolution. Back must restore the original hash without immediately redirecting it again. Retain the prototype at its existing address until all destinations pass. Disable the resolver to roll back.

## Saved data

1. On the same origin capture the exact strings and presence bits for shelf, recent, and compact. Offer a downloadable JSON backup. On another origin require an explicit export and import. Never send private data to a server.
2. Validate shelf and recent as arrays. Keep each original value, order, duplicates, and unresolved entries alongside translations from the same map. Decode compact only from strings 1 and 0. Preserve absence and unexpected values. Keep malformed data untouched and report it.
3. Stage a new versioned snapshot under a fresh atrium:migration:v1 key with a unique suffix. Record the map revision, old active pointer, and raw backup. Read back and compare item counts, order, and raw values. If originals or the pointer changed during staging, abort. On quota or access failure keep the old view.
4. Switch a single versioned active pointer last. Reuse a completed migration for the same input and map revision. Never overwrite the three prototype keys. Keep subsequent modern edits in a separate journal.
5. To undo, export the journal, restore the previous pointer or its absence, and reopen the prototype with the saved hash. Leave later prototype edits intact. Restore backup strings and original absence only on explicit request after backing up current values.

## Proposed checks

Exercise all map entries, encoded slashes, book0, book12, unknown hashes, and browser Back. Compare raw storage before and after two imports and rollback. Include malformed JSON, duplicate entries, denied storage, quota exhaustion, and a concurrent tab change. The address and storage checks remain pending.
