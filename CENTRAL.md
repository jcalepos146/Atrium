# Shared project handoff

Read AGENTS.md and this file at session start. Read detailed references only for the task at hand. Update this file in place at handoff. Cap (owner rule change, November 14, 2026): handoff entries of at most 5 lines, the 3 newest only, and under 80 lines in all (`tests/test_central.py`). No separate dated report files for handoffs. No secrets, reader notes, or private account records here.

Updated December 11, 2026 (America/Chicago). This is the shared site implementation handoff; the rules are in AGENTS.md (including what to do when an instruction file and the code disagree). Cross-channel routing, editorial coordination, and approval records are kept privately outside this repository.

## Project and authority

Free Catholic reading room and curated resource index: https://bibliothecacatholica.com. Static HTML/CSS/JS with Python generators and pinned npm Study desk dependencies. Catalog/provenance authority lives here; `BibliothecaCatholica/bibliotheca-texts` is the separate delivery copy. Zimit and personal offline archives are separate projects. Owner: Micah Watson. Responsibility follows the assigned task, not the AI provider:

| Responsibility | Deliverable | Boundary |
|---|---|---|
| Owner | Editorial and operational decisions | Approves scope listed in OPERATIONS |
| Research | Exact edition/source evidence and uncertainty | Cannot turn a lead into hosting permission |
| Implementation | Source changes plus generated output | Must preserve rules and other branches |
| QA | Reproducible checks tied to a commit | Reports failures; does not infer approval; never reviews a change it wrote |
| Business / publishing | Owner-authorized account and publication work | No account changes or outreach from a role name alone |
| Local processing | Allow-listed, checkable jobs on the owner's machine (scan fetches, OCR and read-gate measurement, link crawls) | Results go to a branch or report; never merges, publishes, or decides rights |

Any tool can perform an assigned responsibility; roles are not identities or access grants. Who commits, which automation exists, and how agents label their work: [OPERATIONS](docs/OPERATIONS.md#agents-and-automation). Approvals come only from the owner and are kept outside the repository: entries record what was done and decided, never quotes or names of approvers.

## Hosting and data flow

GitHub `main` is the source of truth. Cloudflare Pages deploys it automatically to https://bibliothecacatholica.com (every PR gets a preview check); confirm a deploy by comparing the live `/build.json` `id` with `git show origin/main:build.json`. The `CNAME` file stays. texts.bibliothecacatholica.com is served from `bibliotheca-texts`. DNS and the Cloudflare zone belong to Business. GitHub Pages for this repo was turned off on November 15, 2026, so Cloudflare is the only host (Pages project `bibliotheca-catholica`, GitHub-connected to `main`; account checked December 10, 2026). The texts repo is served by the `bibliotheca-texts` Cloudflare Pages project (custom domain set there, so the export writes no `CNAME`).

Three repositories: (1) `bibliotheca-catholica` (this one) holds the catalogue, provenance, and the original TXT files in `data/texts/`. (2) `bibliotheca-texts` is a delivery copy exported from here by `tools/build_text_archive.py` (texts, `manifest.json`, `provenance/`) and served by Cloudflare Pages at texts.bibliothecacatholica.com; the reader fetches `textArchive.baseUrl` first and falls back to the local copy. Never edit texts there by hand. (3) `aquinas` (new, November 14 and 15) is a separate local study tool: SQLite search over Summa I and I-II (Project Gutenberg 17611 and 17897) plus an experimental LFM3-1.7B model, the "Aquinas Neuron", released as GitHub prereleases for Ollama. It has no website or domain and does not feed this site; the site's `/summa/` pages are built here by `tools/build_summa.py`.

## Verified snapshot

As of December 10, 2026: `main` at `3af1557e83` (after #222):

- 221 work records; 166 hosted editions of 161 works in `data/library.json` (230 editions in all, 5 retired); 67 structured editions with openers and EPUBs (`python3 tools/hosted_counts.py`).
- 6,251 sitemap URLs (recounted December 10, 2026); 9,185 tracked files (November 29), most generated (`linguist-generated` in `.gitattributes`); build-on-deploy: Phase 1 merged (#135) and the switch runbook merged (#176, `docs/CLOUDFLARE-SWITCH-RUNBOOK.md`); PR prepared December 12 (generated pages, `pagefind/`, `sitemap.xml`, `build.json` leave git; ignored, built by `tools/deploy_build.sh`). Production is unchanged until the owner sets the Cloudflare build command after December 26; merging this PR before then would deploy an empty site, so it merges only at the switch. Tests (November 23): 127 Node and 337 Python.

## Standing decisions

- **Notice rules (November 14, 2026):** the Gutenberg notice is the licence's own 1.E.1 sentence, verbatim, once per page after the text; quality labels in edition details only; one-line affiliate disclosure; rights badges only on a record's own page; one-line Wikipedia credit and a Credits toggle for public-domain portraits; this file's cap. Details: `docs/PROJECT-RULES.md` rules 2, 7, 10, 11, 14, and 15.
- **Hosting rule (November 15, 2026):** no fixed date cutoff. Host a full text only with a recorded, edition-specific basis: US public domain by date (stated once in `tools/rights_rule.py`; in 2026, 1930 or earlier, moving each January 1), or written evidence of no renewal, a defective notice, an open license, or permission. Texts may come from any source. Unknown or in-copyright without permission is link only, never hosted in part. Details: PROJECT-RULES rule 1.
- **Non-renewal basis (November 17, 2026):** `pd-nonrenewal` approved as built in PR #53, with the B. Herder "Printed in U.S.A." reading (US publication at least simultaneous with London; no URAA restoration). Each `pd-nonrenewal` batch still waits for the owner's review. Schroeder's Disciplinary Decrees (B. Herder, 1937; councils 8 to 18) approved as pd-nonrenewal on November 20, 2026 (#87); its hosting batch still goes to the owner's review.
- **Standing approval:** presentation, docs, tests, and tooling may merge on green CI when the documented scope, current holds, and task-specific owner instructions allow it, as may hosted texts public domain by date (November 15, 2026); the owner's review is still required for new hosted texts on any other basis (each `pd-nonrenewal` batch), rights-rule changes, hosted-text wording, rights or licence statements, affiliate placements, analytics, hosting or DNS, takedown identity, and outreach ([OPERATIONS](docs/OPERATIONS.md#owner-decisions)).
- **Settled (November 15, 2026):** Story of a Soul matching rule; EPUBs published for structured editions; hero engraving; takedown contact email; covers design C; Summa Design A.
- **Donations (November 19, 2026):** Buy Me a Coffee was removed. PayPal is the only donation option.
- **Kindle help links (November 22, 2026):** the EPUB guide may link Amazon's generic Kindle help pages; no Amazon product or affiliate links anywhere (PROJECT-RULES rule 7).
- **Magisterium AI (November 19, 2026):** the placements as built in #73 (PROJECT-RULES rule 7, `PAGES` in `tools/study_partner.py`), and counting its /study/ clicks as the existing affiliate kind (#75).

## Handoff log

Newest first, 3 entries of at most 5 lines. Older entries: `git log -p -- CENTRAL.md`.

### 2026-12-17, Claude (Claude Code): Atrium is the home page (branch `unified-site`)

- `tools/assemble_dist.py` writes Atrium (`atrium/dist/atrium.html`, files at `/atrium/`) as `/`, and the reading room's built home as `/bibliotheca/` (base `/`, its own canonical, the one Google tag kept). Atrium's page sends old `/#/...` reading room addresses to `/bibliotheca/` with the same hash; its own routes avoid those names. The reading room logo goes to `/bibliotheca/`; the menu and footer link to Atrium.
- Bossuet's Rule of Faith and Grace is hosted in Atrium on the owner's permission. The footer now says hosted texts are public domain in the US except those marked as hosted with permission. Open: Atrium's page sends no page views (new analytics is an owner decision).

### 2026-12-14, Claude (Claude Code): second pass, 10 more own editions (branch `claude/strip-gutenberg-pass2`)

- Same tool on 10 editions with no structure, EPUB or PDF (pg-70790, 1004, 78085, 45304, 46947, 45604, 48395, 22112, 7165, 70690), so no redirects or R2 work. Left: Summa Part I (pg-17611, wired into Summa tooling and tests), Orthodoxy (scan-bound formatting), pg-18482 (body names Gutenberg), the Confessions.

### 2026-12-14, Claude (Claude Code): our own editions of 25 Gutenberg texts (branch `claude/strip-gutenberg-editions`)

- `tools/strip_gutenberg.py` makes `pg-N-r2`: our preamble, the original body (a credit or closing line naming Gutenberg is dropped and logged), no Gutenberg header or licence, a new notice kind (`BC_NOTICE`), the printing from the home-PC run record. The old edition is retired and kept. EPUBs (R2 and `/downloads`), covers, redirects and 13 PDFs rebuilt. Not done: the 13 HTML-mode and scan-formatted Gutenberg editions (Orthodoxy, Summa, Newman volumes), the Confessions (its Latin pairing is built from the Gutenberg text), and 18 with no named printing.
## Open items

- Parked items, owners, and next steps: [HOLDS.md](HOLDS.md).
- Owner: the takedown agent's name and postal address, and DMCA agent registration (the page shows only the contact email).
- Hosted texts: further editions batches; manual proofread of Orthodoxy Chapter IV; Supplement Q1 scan review.
- Advent launches November 29: data and local UI verified (#72); live-site checks and the publishing steps remain ([checklist](docs/ADVENT-LAUNCH.md), HOLDS row). Social readiness for Advent is owned by Publishing (private ops roster), not tracked here.
- Libraries research candidates need rights and provenance review before import. The enforced CSP and security headers are live in `_headers` (#83, merged). Low-priority npm audit findings are paused. Page-audit decisions: the publish allowlist. `/study/` is indexed, canonical, and in the sitemap (November 20). CI's Study drift check names the missing `study/passages` (harmless).
- Recover the evidence listed in the [repository audit](docs/REPOSITORY-AUDIT-2026-11-09.md); confirm backups and account responsibilities ([OPERATIONS](docs/OPERATIONS.md)).

## Reference map

- Repos: this one (source of truth); `BibliothecaCatholica/bibliotheca-texts` (exported delivery copy, see PROJECT-RULES "Document archive"); `BibliothecaCatholica/aquinas` (separate tool; read its own README and AGENTS.md).
- Rules: `docs/PROJECT-RULES.md` and `docs/ANALYTICS.md`. Technical reference: `docs/IMPLEMENTATION-NOTES.md`; history in `docs/archive/`; map in `docs/README.md`. Operations and approvals: `docs/OPERATIONS.md`.

When resuming: fetch `main`, inspect open PRs, record the task here, and reconcile conflicts before editing. End with changed paths, the commit or PR, checks run, known failures, and the next action.
