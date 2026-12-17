# Atrium working contract (two agents in parallel)

Two agents build Atrium at the same time on separate branches. This file fixes what both rely on, so neither has to wait for the other. Change it only by agreement, in its own commit.

## Branches

| Branch | Owner | Base | Merges into |
|---|---|---|---|
| `atrium-phase1` | Claude | `atrium` | `atrium` (PR) |
| `atrium-hall` | GPT | `atrium-phase1` at the commit that adds this file | `atrium-phase1` (PR), or `atrium` after it |

Never force-push either branch. Rebase `atrium-hall` on `atrium-phase1` only when a file you use changed.

## Who edits what

| Path | Owner |
|---|---|
| `atrium/tools/build_catalog.py`, `atrium/schema/`, `atrium/dist/data/` | Claude |
| `atrium/dist/atrium.html`, `atrium/dist/app.js`, `atrium/dist/app/*`, `atrium/dist/style.css`, `atrium/dist/tokens.css` | Claude |
| `atrium/dist/hall/*`, `atrium/dist/vendor/*` | GPT |
| `atrium/tests/hall.smoke.cjs` | GPT |
| `atrium/tests/test_catalog.py`, `atrium/tests/smoke.cjs` | Claude |
| `atrium/docs/ARCHITECTURE.md`, `INVENTORY.md`, `SCHEMA.md` | Claude |
| `atrium/docs/HALL.md`, `DESIGN.md`, `LICENSING-PROVENANCE.md`, `MIGRATION.md`, `BACKLOG.md` | GPT |
| `atrium/tools/features.json` | both: edit only your own features' rows |

Anything else: ask first. The upstream site outside `atrium/` is not touched by either agent.

## Data the hall reads (read-only)

`atrium/dist/data/catalog.json`, schema `atrium-catalog/1`:

- `collections[]`: `{id: "col:A", code: "A", title, count}`, the 26 collections A to Z.
- `works[]`: `{id, source, title, author, kind, authority, year?, collections: ["R", ...], editions: [...], links: {...}, sameAs?}`
  - `editions[]`: `{id, label, language?, translator?, source (https), rights: {basis, hosting: "hosted"|"link", statement, decidedBy}, text?: {url, sha256, media}}`
  - A work has a readable text in Atrium when some edition has `rights.hosting == "hosted"`.
- `persons[]`: `{id, source, name, born?, died?, era?, sameAs?}`.

Identifiers are namespaced (`bc:`, `denz:`, `lect:`, `fig:`, `bossuet:`, `prdl:`) and must never be rewritten.

## App routes the hall links to

Hash routes in `atrium/dist/atrium.html` (the site's home page):

| Route | Opens |
|---|---|
| `#/work/<id>` | a work's record page (`<id>` passed through `encodeURIComponent`) |
| `#/read/<editionId>` | the reader, for a hosted edition |
| `#/collection/<code>` | one collection |
| `#/hall` | the 3D hall |

## The hall module

`atrium/dist/hall/hall.js` is an ES module. The app imports it only when `#/hall` opens (dynamic `import()`), so no 3D code or asset loads anywhere else.

```js
export async function mount(container, api) -> { unmount() }
// api = {
//   catalog,                    // the parsed catalog.json
//   openWork(id),               // navigate to #/work/<id>
//   openReader(editionId),      // navigate to #/read/<editionId>
//   prefs: { quality: 'low'|'medium'|'high', reducedMotion: boolean, sound: false }
// }
```

`unmount()` must release the WebGL context, listeners and animation frames. Three.js goes in `atrium/dist/vendor/` as a pinned file with its licence (MIT) beside it.

## Rules both agents follow (from this repository's AGENTS.md)

- No em dashes or en dashes in our own copy; write ranges as "1873 to 1897". Use the Oxford comma.
- Never invent source facts, rights evidence, or citations. A book on a shelf must resolve to a real catalog record.
- A hosted model never supplies transcription text for a hosted book.
- Atrium hosts no text: readable texts load from the projects that host them, with their notices.
- Keyboard access, visible focus, and contrast in both themes are required.
- Audio defaults to off.
