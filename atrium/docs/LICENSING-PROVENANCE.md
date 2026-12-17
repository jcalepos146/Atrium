# Edition rights and provenance

Follow [AGENTS rule 1](../../AGENTS.md), [project rules](../../docs/PROJECT-RULES.md), [rights_rule.py](../../tools/rights_rule.py), and [source licences](../../LICENSING.md). Atrium indexes records. The source project hosts any readable bytes. No hosting approval follows from a badge, a link, or a work's age.

## Audited snapshot

[Inventory](../dist/data/inventory.json) and [status](../dist/data/status.json) at 9492442 report 521 works, 588 editions, and 166 hosted editions. Grouping [catalog](../dist/data/catalog.json) editions by rights.basis and rights.hosting gives the following split.

| Basis | hosted | link |
| --- | ---: | ---: |
| pd-date | 159 | 2 |
| pd-nonrenewal | 7 | 0 |
| permission | 0 | 35 |
| link-only | 0 | 385 |
| Total | 166 | 422 |

## Recording and review

1. Keep work and edition IDs, project, source URL, label, language, and translator as supplied. Verify the printing, translation, and additions separately. Preserve the source record, scan reference, exact notices, attribution, and decision history in the originating project. Keep Wikipedia, portrait, text, and software terms separate.
2. Record the edition's basis and evidence in the source project before authorizing distribution. For US public domain by date use pd_last_year() from the rule module at review time. For every other hosting basis require rightsEvidence. For pd-nonrenewal run nonrenewal_problems() over the US first printing, dated Stanford and NYPL searches, Copyright Office searches where required, exact HathiTrust code if available, foreign publication and restoration review, and the matching scan. Secure batch review. Document a notice defect for pd-defect, retain the named licence and its text for open-license, or quote and date the written grant for permission. Obtain owner approval.
3. Preserve rights.basis, hosting, statement, and decidedBy verbatim in the index. Display the statement and status alongside each edition. A link can point to an eligible source without granting a right to mirror it. Even a permission record can be link-only in practice. Never treat translation permission as general redistribution consent.
4. For hosted entries require text.url, text.media, and text.sha256. Keep source and delivery URLs distinct. The planned reader should hash the exact fetched payload before parsing, compare SHA-256 with the approved catalog, and retain all source notices. On mismatch stop display and caching, report the edition ID, and request source review. A digest establishes byte identity only.
5. For restricted, disputed, missing, or uncertain evidence, withhold copies, downloads, and Read. Retain metadata and a link only where permitted. Quarantine inconsistent records at build time. On withdrawal remove access, invalidate cached copies, retain the audit trail, and require fresh review before restoration. No hosted model supplies transcription for hosted books.

The hall implements the catalog hosting gate and statement display. Source review stays upstream. Reader verification and cache withdrawal are integration requirements.
