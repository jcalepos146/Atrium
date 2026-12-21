# Review a historical scan locally

Run from the checkout root with Python 3.12, SQLite FTS5 and Poppler
(pdfinfo and pdftoppm). OCR also needs Tesseract and the selected language
packs. Use only sources you may access and process. Keep scans and OCR on
your own computer, outside the repository, public staging and desktop kit.

List the official acts and historical collection ledgers. Select a numbered
witness after checking its imprint and reuse terms. The ASS reprint hold
blocks processing. Direct fetching is restricted to the listed Vatican
and ICAR PDFs, without redirects, up to 1 GiB. For other witnesses, use
a locally obtained PDF with the matching witness number. A local association
is your assertion. The tool cannot detect a mislabeled edition.

```sh
python3 atrium/tools/historical_intake.py list
python3 atrium/tools/historical_intake.py prepare aas-001 ../aas-check --fetch
```

Check the reported digest independently, confirm the title, page count and
edition, then supply the verified SHA-256 for OCR in a fresh folder.
Set AAS_SHA256 to the lowercase hexadecimal digest in your shell.

```sh
python3 atrium/tools/historical_intake.py prepare aas-001 ../aas-review --pdf ../aas-check/scan.pdf --witness 1 --sha256 "$AAS_SHA256" --pages 5 10 --lang lat
python3 atrium/tools/historical_intake.py search ../aas-review Romae
```

Page ranges are inclusive, starting at PDF leaf 1. Each output has a copy
of the scan and a review.json receipt. OCR adds a local review.sqlite
index keyed by PDF leaf, with raw Tesseract output and per-page hashes.
Search shows the first 100 phrase matches. OCR can misread characters,
omit passages or return empty pages. Check against the scan.

These are link-only research candidates. The index never updates public
or desktop holdings. For publication, follow [project rules](../../docs/PROJECT-RULES.md)
and the existing tools/transcribe_scan.py process where applicable. Verify
the exact rights basis, source notices, all content and applicable collation
or read gates separately. No raw OCR or scans belong in a pull request.
