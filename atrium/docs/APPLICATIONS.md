# Full application restoration

The standalone catalog and a specialist application's original interface are different deliverables.
The launcher now identifies which service is a catalog and which has a working application.

| Service | Web availability | Remaining work |
| --- | --- | --- |
| Bossuet | Original eight-selection standalone reader and Authorum index | Preserve source anchors and permission |
| Theology Quiz | Full local assessment and question index | Keep portraits and notices with it |
| Solemnis | Standalone chapel | Maintain local assets |
| Reading Hall | Native Atrium experience | Maintain GPU and accessibility checks |
| Eodem Sensu | Catalog and reference explorer | Export audited public reader, Source Library, Dogmatica, Atlas and Observatory without sealed or origin-restricted material |
| Lectionarium | Calendar and tradition references | Stage a reviewed public runtime, including day data, rites, Bible files and licensed dependencies |
| Bibliotheca | Catalog | Adapt the complete reading room build to an Atrium subpath without enlarging the rights-cleared content set |
| Scripture and PRDL | Reference indexes | Keep source and edition restrictions; no claim to offline third-party service parity |

The Bossuet HTML was retrieved from the owner's project, blob ed2af3610c90d7ac8f033c6df84a25f1fbfe4818.
Its narrative paragraphs match the previously approved local translation; the only addition is a launcher exit link.
The private desktop kit retains the original Eodem Sensu, Lectionarium, and quiz source trees.
Desktop source routes the original Lectionarium separately from Cantus, and personal builds include the authorized Bossuet page.
Do not add the private archive or a source repository checkout to public staging.

For each future web import, inventory the public build's files and publication basis before adding it to the repository.
Review service worker scope, relative URLs, runtime data, and licensing notices; reject private markers and source-only payloads.
Add an actual launch link only after tests of meaningful workflows with the original origins blocked.

## Public restoration wave 2

- `lectionarium/`: original public runtime, all archived calendar/office/day/psalter/rite/service interfaces and rights notices. Original online synchronization and optional external citations are not promised offline. `LECTIONARIUM/` is a compatibility alias.
- `denzinger/`: original Eodem Sensu reader, Source Library (51 rights-recorded pre-1931 full documents and 83 historical OCR records), Dogmatica, Research Atlas and Observatory. The original entry translations and unverified Latin edition are not republished. Sealed records are excluded. Editorial guides and document metadata are not substitutes for withheld text.
- `bibliotheca/`: original Bibliotheca public build under its own mount. Uses the existing production publication allowlist; host configuration, unpublished drafts and build-only data stay outside the distribution.
- `cantus/`: original synthesized chant player and educational chapel. Recorded music and external notation library omitted pending clearance; Solemnis remains independently accessible.
- App library study shelf: original Repetitio, Disputatio and Chronicon, assessment flags and notes; Scientia searches the public full-text index; Scriptorium/Archivum opens local PDF/text files and exports local notes. Browser storage differs from desktop filesystem archives, private index, synchronization, and EPUB/import database. Further parity is not claimed.
- The staged releases unpack reviewed archives from numbered 256 KiB parts, validating complete and per-file hashes. No original private archive is published. Generated HTML is staged, not tracked as standalone index files.
- CI `services.smoke.cjs` tests direct runtime routes while blocking all external origins. Optional third-party sources, live sessions and other remote enhancements cannot be expected to work with the external origin blocked. Do not claim live parity until CI and Pages deployment pass.

## Bibliotheca corpus supplement (December 19, 2026)

The native Atrium Bibliotheca catalog supplements the earlier source snapshot with public-domain texts
from [upstream commit b9de275](https://github.com/BibliothecaCatholica/bibliotheca-catholica/commit/b9de27558585830321b0e7c490b2af88cdb13785).
The supplement contains 79 new work records and 162 readable editions: 71 Douay-Rheims books, 73
Clementine Vulgate reading texts, nine corrected/reissued English editions, and nine scan transcriptions.
The existing IDs and bytes remain unchanged. The native app, search, and offline snapshot share the
staged catalog and checked text files. Latin entries are separate reading editions, not a claim that the
upstream verse-by-verse alignment UI has been ported.

The catalog metadata is CC0. The texts retain original notices and their edition-specific US
public-domain basis. The manifest pins each source record, text SHA-256, original upstream location,
and witness printing; verbatim source records are retained under tools/witnesses/bibliotheca.
Six same-ID checksum changes are recorded but not adopted, to preserve existing text bytes and notes.

The retained Bibliotheca reading-room runtime links to the refreshed native corpus. Do not treat
this as a wholesale upstream code merge: the December 17 AGPL code-license change, newer artwork,
recordings, and the restricted name/look require separate review. This update does not change
upstream hosting, DNS, licenses, private records, or publication workflows.

## Reading Tools, AGPL application

The distinct `reading-tools/` application uses the pinned upstream search algorithm (whole-word ranking
and suggested titles), links authors and works to the native catalog, and offers parallel English/Latin
scripture with chapter selection, paragraph links, and attributed citations. Both texts must match the
catalog digest, and each pair is staged only if its pinned alignment witness and both text hashes match.
It works from normal and compact local files; the native reader still owns notes and saved positions.
The numeric chapter map adds 5,001 section links for 216 hosted editions whose exact hashes match the upstream structure. Printed headings are taken from the checked local text, not imported editorial prose. The app also offers chapter printing and opt-in on-device English speech when supported. No text is added or replaced. The separate app code and complete corresponding source archive are
available from its footer, under AGPL-3.0-or-later; original Atrium/MIT code is not relicensed.
The upstream site branding, art, audio, and newly generated PDFs/EPUBs are not imported. The independent
catalog and full-text search remain available via native links. Further download/audio
parity requires a separate edition-specific review and deployment capacity check.
