# Atrium Desktop and Solemnis 0.7

## Public browser edition

Open **Apps > Lectionarium > Solemnis** or visit `solemnis/` under the Atrium site.
The 34 scenes cover the third Mass of Christmas Day. Drag to look, scroll to zoom,
and select a pew or camera. Use **Save chapel offline** to store just the chapel
and its music on this device. Browser storage can be cleared or evicted.
Library links still need Atrium. Chrome and Edge can install the standalone app
from an HTTPS origin. Offline saving also works on localhost.

The study guide pairs the current chant with a description of the action.
For the bilingual selection, choose both original Lectionarium files under
**Personal missal**. They are read in memory, never uploaded or added to the
offline cache. Reload to clear them.

From the repository root, create a standalone web archive with Python 3.10 or later.

```sh
python3 atrium/desktop/build.py Solemnis-Web.zip
```

For development, serve the staged site and run the smoke test with Node and
Playwright Chromium. Set CHROME to override the executable or MISSAL to test
optional local JSON import. Use an empty output directory name.

```sh
python3 atrium/tools/stage_public.py public
python3 -m http.server 8000 --bind 127.0.0.1 --directory public
# In another terminal
node atrium/tests/solemnis.cjs http://127.0.0.1:8000/solemnis/
```

Bump the cache version in offline.js whenever the offline assets change.

## Personal desktop edition

The Go launcher, client code, and build tools here update an extracted personal
0.7 kit. The kit supplies the private projects, existing data, search indexes,
vendor libraries, artwork, and high bitrate audio. These are intentionally
excluded from this source directory. Keep the kit and the output outside Git.
Use a new output directory. This command never publishes a package.

```sh
cd atrium/desktop/src
go test ./...
cd ../../..
python3 atrium/desktop/build.py ../Atrium-new --personal-kit ../Atrium
```

To include the current rights-cleared public catalog in the new offline kit,
first stage the normal public site from a validated checkout, then add
`--public-snapshot ../AtriumPublic` to the personal build command. The same
refresh can be run against a **separate copy** of the extracted kit:

```sh
python3 atrium/tools/stage_public.py ../AtriumPublic
python3 atrium/desktop/public_snapshot.py ../AtriumPublic ../Atrium-new
```

The refresh verifies catalog paths, the staging checksum inventory, and all
plain text bytes. It installs only missing content-addressed TXT files and
replaces the bundled public catalog last. Existing private projects, imports,
notes, and other books are not modified. A conflicting local book stops the
refresh rather than being overwritten. Use normal staging, not a compact
gzip tree. The desktop online sync remains available.

To audit central public corpus parity after staging or a packaging refresh,
run the read-only verifier from the repository root:

```sh
python3 atrium/desktop/corpus_parity.py ../AtriumPublic ../Atrium-new
```

It validates the web staging checksum inventory, matches stable work and
edition IDs and their metadata (including source, rights, and text hashes),
and verifies the corresponding content-addressed desktop books. The JSON
report shows source-level coverage and discrepancies by public ID or hash.
Extra desktop-only records are reported by count, not ID; unrelated private
books and files are not scanned. Exit 0 means central public corpus parity,
exit 1 means a mismatch, and exit 2 means validation could not complete.
This is not a check of desktop service interfaces, native Windows launch,
live Pages deployment, or new hosting rights. No files are changed.

Go 1.24.5 or newer is required. On Windows, exit the earlier launcher and run
Atrium.exe in the new folder. The unsigned loopback launcher uses port 8711.
Only use trusted local app packages. They run in the same origin as the client.
Public Pages never receives the desktop server, import endpoints, or private data.

## Sources

The original stage directions and procedural models illustrate selected actions
from the [1962 Roman Missal](https://media.churchmusicassociation.org/pdf/missale62.pdf#page=57),
Ritus servandus II to XII and General Rubrics 510 b and 518 b. The setting
compresses the ceremony. Gestures, spoken texts, repetitions, and chant
abbreviations are incomplete. Mass VIII and Credo III are editorial choices.

Public Latin phrase cues and wordless audio derive from
[GregoBase CC0 transcriptions](https://gregobase.selapa.net/page.php?p=about)
via the personal Lectionarium export. The track filenames preserve the GregoBase
IDs. Propers use 72, 1163, 1489, 1786, and 1139. The Ordinary uses 1184, 961,
1384, 2760, 832, and 749. Bells and the closing organ voluntary are original.
No recording of a third-party performance is included. The chapel reuses
Atrium artwork and its MIT-licensed Three.js distribution.

To regenerate the sound in a personal kit, run
python src/solemnis.py from the kit root.
It requires Node, FFmpeg, NumPy, and SciPy. Public MP3 files are transcoded
to 24 kHz, 56 kbps. Only the listed music, phrase timings, and track metadata
belong in the public schola directory. Retain the licensing files in both builds.
