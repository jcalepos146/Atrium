# Acquire, translate, and package Atrium editions

Use Python 3.10 or newer from the repository root. All commands below use fresh folders outside the checkout.

## Download a verified snapshot

```sh
python3 atrium/tools/text_pipeline.py ../AtriumBooks
```

The downloader reads the published catalog and accession decisions, records every outstanding decision in holds.json, and fetches the approved plain texts from Atrium. It stores each byte-identical copy once by SHA-256. Rerun with the same directory after interruption. A mismatched file stops completion. Inspect a damaged file and move it aside before retrying. Use a new directory to pick up a new catalog revision. The snapshot is for local processing. It is not an input to deployment.

## Obtain a missing edition

Read the hold reason and follow the edition source. Check the printing, translator, front matter, completeness, rights record and any restrictions on derivatives. Review the source against [the hosting rules](../../docs/PROJECT-RULES.md) and [edition procedure](../../docs/HOSTED-EDITIONS.md). A link or private OCR file alone cannot establish public hosting rights. Preserve the untouched source, notices and hash. Use the existing accession review process for an exact edition. A different translation or printing needs a separate stable edition ID. Stage only after review and authorization. Reviewers can compare the source evidence and decision in a pull request.

## Translate into English

```sh
python3 atrium/tools/translation.py ../AtriumBooks --prepare bc:edition/cc-pl24-1845-isaiah-prologue ../Jerome.json
python3 atrium/tools/translation.py ../AtriumBooks --assemble ../Jerome.json ../Jerome-draft.txt
```

Between commands, fill in translator and every translation field. Identify machine assistance. Leave the original segments, their order, edition metadata and draft status unchanged. Where the edition includes hosted-text markers, the template extracts their contents. Otherwise inspect all segments for notices or editorial material before translating. Preserve source notices separately in the original. Permission-only sources need a separate rights review. No outside provider receives the book.

The assembly step rejects missing passages, changed originals, altered source metadata and reordered segments. It checks structure only. A human reviewer should compare wording, theological terminology, proper names, citations and paragraph boundaries with the original. Record corrections and attribution, then submit a new edition. Never replace an original with a draft.

## Build a compact public web edition

```sh
python3 atrium/tools/stage_public.py ../AtriumPublic
python3 atrium/tools/compact_site.py ../AtriumPublic ../AtriumCompact
python3 -m http.server 8767 --bind 127.0.0.1 --directory ../AtriumCompact
```

Start only with a freshly staged public tree. The second command copies it, verifies the original checksum inventory, saves one gzip file per distinct text, checks every decompressed byte and removes only the plain files in the new copy. Rebuild a failed output from scratch. The search index still references original text hashes. The compact site keeps original-checksums.json and a separate checksums.json for the compressed files.

Open http://127.0.0.1:8767/ in a modern browser with DecompressionStream. Search for Augustine, open Confessions, compare two editions and download the TXT. The reader checks original bytes before display or download. Serve gzip files as binary files. Offline processing and public deployment are separate. Existing desktop clients fetch plain TXT paths, so the normal Pages build stays compatible. The Standalone library workflow publishes the compact build as a separate test artifact. Deploy it at a separate site root or upgrade older clients before changing the default.

## Alternate historical editions

The standalone build appends the editions in atrium/dist/data/historical.json after applying source decisions. A new edition never clears a hold on a different transcription. Read the label for scope. These reading editions include selected council documents, transmitted fragments and abridgments. They omit footnote apparatus, normalize spacing and retain attribution and revision links in each download. Use the print witness for scholarly citation.

For each scan identifier in the manifest, obtain the Internet Archive DjVu text for that volume and save it as SCANID.txt in a separate folder. Run `python3 atrium/tools/check_witness.py /path/to/folder` with Python 3.10 or later. The check verifies both SHA-256 digests, then compares normalized English words per source section against the printed volume's OCR. Unique four-word sequences locate windows for ordered comparison of up to 150 words. The two texts in NPNF II.4 use 75 words to accommodate breaks in the scanned columns. At least 95 percent of candidate words must match. This measures correspondence only. It cannot detect missing pages or certify an exact transcription. Raw OCR is never served by this process.

### Sardica

The DjVu transcription of Percival (1900) omits lines of canons V, VIII and IX. For those three sections only, the verifier uses a second OCR pass on pages 419, 423 and 424 of the same scan. The manifest records the leaf URLs and SHA-256 digests. The reading text comes from the linked Wikisource revisions. The file under tools/witnesses is verification input only.

To reproduce the supplement, run Tesseract 5.5.0 on each recorded JPEG with English and `--psm 6`. Join the following line ranges with LF, retaining line breaks and adding one final LF. Use page 419 from line 34 through the end of the Latin version (exclude the blank and signature at the foot), page 423 lines 5 through 24 and 36 through 66, then page 424 lines 2 through 20. The split word across pages is joined by the verifier. OCR engines and language data can vary, so check any differences against the images.

## Dated readings and web facsimiles

The standalone catalog includes the reading editions in atrium/dist/data/readings.json. Labels give the scope. The three Baring-Gould downloads preserve the entire Gutenberg files including their licenses. The Communion orders omit the separate calendars and propers. Hapgood follows the Lectionarium selection with its variable sections marked. All links to original editions remain available.

Run `python3 atrium/tools/check_readings.py /path/to/witnesses` with the matching Internet Archive DjVu texts saved as ITEMID.txt. The two Chesterton witnesses are included under tools/witnesses. Culture.ocr comes from Tesseract 5.5.0, English, page segmentation 6 on the Commons PDF rendered in grayscale at 2150 pixels along the long side. Gilbert.ocr is the DjVu text layer of the Commons scan. Each source file has a SHA-256 identifier. Comparison uses normalized English words, local three-word anchors and ordered subsequences, in 60-word windows or 120 for the longer Gutenberg books. Collects are compared independently because the intervening lessons are separate. Section and speaker cues prefixed with § and the credits are outside the body comparison. The minimum is 95 percent correspondence. This cannot guarantee completeness or identify every OCR error.

Pages additionally runs `python3 atrium/tools/facsimiles.py public .scan-cache` once after staging. For an offline build, populate the cache with the named Internet Archive PDFs as ITEMID.pdf and append `--offline`. Each file is checked for size, signature and SHA-256 before being listed. A missing, changed or oversized file is skipped with a warning. Automatic PDF text layers are excluded from Atrium search. Files shared between works use one local copy. The web build reserves room under the Pages limit and prioritizes coverage across titles before additional volumes. Readers fetch the PDFs only when opened. The portable archives are created before this step and keep their existing plain and compressed text support.
