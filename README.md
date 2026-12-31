# Atrium

**Open-source Catholic research software for reading, prayer and study.** Browse ten built-in applications, follow a council citation to its source, compare editions and keep personal reading lists.

[Open the web edition](https://jcalepos146.github.io/Atrium/) · [App library](https://jcalepos146.github.io/Atrium/#/apps) · [Lounge](https://jcalepos146.github.io/Atrium/#/lounge) · [Run locally](#run-atrium) · [Submit an app](atrium/docs/CONTRIBUTING-APPS.md) · [Verify this update](atrium/docs/VERIFY.md)

## Reasoning tools preview

[Start Atrium Logica](atrium/logica/README.md) to test arguments, search a verified public library and connect a local AI agent. This optional Python tool runs separately from the Windows reader.

## Windows x64

Download [install.ps1](https://github.com/jcalepos146/Atrium/releases/latest/download/install.ps1) from the [latest stable release](https://github.com/jcalepos146/Atrium/releases/latest). Review the unsigned script and follow your local PowerShell policy. In its download directory, run:

```powershell
.\install.ps1
& "$env:LOCALAPPDATA\Atrium\Atrium.cmd" launch
```

This per-user edition serves the bundled public library at http://127.0.0.1:8765/ in your browser. Keep the terminal open during use. Press Ctrl+C to stop. Browser notes are tied to that address and profile. No personal kit, Python, Git or administrator access is required to run the app.

Use `update` instead of `launch` for a manual update. Use `auto-on` to check at launch up to once daily, `auto-off` to stop, `rollback` to switch to the previous installed version, or `uninstall` with the app closed to remove managed files. Reopen after updating. Updates keep prior versions on disk. For offline installation, save the ZIP, its .sha256 file and the installer together, then run `.\install.ps1 -ArchivePath .\Atrium-Windows-x64.zip`.

The [collection downloader](atrium/desktop/collections_sync.py) is an optional Python 3.10+ tool included in the ZIP under `tools/`. Use `python tools/collections_sync.py --list` and `python tools/collections_sync.py --source denz --cache ../AtriumBooks` from an extracted ZIP. This creates a separate cache on a volume supporting hard links. The full installation already includes the public texts.

## Choose an edition

| Edition | How to use it | Where data lives |
| --- | --- | --- |
| Web | Open GitHub Pages or serve the standalone build. Search applications, save favorites and export filtered records. | Approved editions ship with the site. Your notes, progress and optional external indexes stay in browser storage. |
| Windows public | Install the tested ZIP using PowerShell. | Public books are bundled. Notes stay in your browser profile. |
| [Personal Windows software](atrium/desktop/README.md) | Build the launcher with your personal kit. Find installed tools, import snapshots and manage trusted packages. | Your private collections and installed projects stay on your device. |

## Community library

Open **Applications → Community apps and repository sync**. Choose **Sync catalog** beside Bibliotheca Catholica. Search by author or title, open a result on the source site, or export the index to the desktop launcher. The saved index identifies the Git revision used. Synced works are separate from the bundled [catalog inventory](atrium/docs/INVENTORY.md). Sync downloads metadata only.

Creators can [submit a listing by pull request](atrium/docs/CONTRIBUTING-APPS.md). Keep your app on your own site. Add a public JSON feed if you want Atrium users to search it locally. Donations are inactive.

## Programming framework

| Component | Responsibility |
| --- | --- |
| [Web shell](atrium/dist/app.js) and [app library](atrium/dist/app/apps.js) | Native JavaScript modules, hash routes, accessible HTML controls and CSS. No package install is needed to serve the app library. |
| [Built-in catalog](atrium/dist/app/app-catalog.js) and [community module](atrium/dist/community.mjs) | Built-in navigation, historical art credits, directory validation, revision-pinned imports and snapshot exchange. |
| [Desktop](atrium/desktop/) | Go local server, HTML launcher and Python packager. Existing trusted ZIP updates remain separate. |
| [Tools](atrium/tools/) | Python stages approved books and collects [Commons art candidates](atrium/docs/CONTRIBUTING-APPS.md#prepare-a-commons-art-archive). Node can export a partner snapshot. |
| [Reading Hall](atrium/docs/HALL.md) | Optional 3D browsing alongside the standard catalog and reader. |

![Atrium's Grand Reading Hall, with shelves for the collections along a vaulted central aisle](atrium/dist/hall/qa/medium.jpg)

## Start a research session

1. Search for **grace** in the catalog. Switch to full-text search to find the word inside readable editions. Use quotation marks for phrases.
2. Open a result at its paragraph. Check the source, translator, and rights statement before citing the edition.
3. Open the **Research Desk** to compare two texts side by side. Keep passages in **My Library** and export notes to Word.
4. For a different way to browse, enter the optional **Grand Reading Hall**. Gilt marks identify books with a readable edition. The ordinary catalog also includes works without a shelf assignment.

The [December 17, 2026 catalog snapshot](atrium/dist/data/status.json) records **544 works**, **612 editions**, **167 hosted editions**, and **3,871 passages**. The standalone release applies [445 accession decisions](atrium/dist/data/accessions.json) to this baseline. It serves **288 hosted editions** from 270 distinct files. The other 324 records remain linked or have provenance only.

## What the library brings together

Links marked local require the [Atrium server](#run-atrium).

| Project | What you can explore |
| --- | --- |
| [Bibliotheca Catholica](https://bibliothecacatholica.com/) | The source reading room, authors, works, and editions |
| [Eodem Sensu](https://jcalepos146.github.io/Atrium/#/sources/denz) | Denzinger entries, councils, and doctrinal documents |
| [Lectionarium](https://jcalepos146.github.io/Atrium/#/sources/lect) | Liturgical traditions, books, and prayers |
| [The Figueiredo Bible](https://jcalepos146.github.io/Atrium/#/sources/fig) | Bible book index and citation links |
| [Bibliotheca Authorum](https://jcalepos146.github.io/Atrium/#/apps/authors) | Collected works by author, including [Bossuet](https://jcalepos146.github.io/Atrium/#/apps/bossuet) |
| [Theology Quiz](https://jcalepos146.github.io/Atrium/#/assessment) | A personal theology assessment |
| [Post-Reformation Digital Library](https://www.prdl.org/) | An author index with links to further research |

## Solemnis and Atrium Desktop

[Open Solemnis](https://jcalepos146.github.io/Atrium/solemnis/) for a guided, 34-scene study of the third Mass on Christmas Day. Choose a pew, follow the chant, or save the chapel for offline playback. The browser app keeps personal missal files in the current tab.

[Build the web archive or update a personal Windows kit](atrium/desktop/README.md). The public repository contains the desktop source. Private projects and personal indexes remain outside Pages.

## Run Atrium

From the repository root with Python 3 installed, run the following command.

```sh
python3 atrium/tools/stage_public.py /tmp/atrium-site
python3 -m http.server 8000 --bind 127.0.0.1 --directory /tmp/atrium-site
```

Open [Atrium locally](http://127.0.0.1:8000/atrium.html). Try [the catalog](http://127.0.0.1:8000/atrium.html#/works), [Bossuet](http://127.0.0.1:8000/atrium.html#/work/bossuet%3Awork%2Frule-of-faith-and-grace), or [the hall](http://127.0.0.1:8000/atrium.html#/hall). These links require the local server. Some editions load from an external archive. Bookmarks, reading positions, and notes stay in this browser.

The [site assembler](tools/assemble_dist.py) puts Atrium at `/` and the original reading room at `/bibliotheca/` in the full build. Use a new output directory each time. The standalone Pages build packages all approved texts from this checkout. The public Bibliotheca Catholica website is maintained separately from this fork.

## Contribute

See the [Atrium development guide](atrium/README.md) for catalog rebuilds and tests. Read [AGENTS.md](AGENTS.md), [CENTRAL.md](CENTRAL.md), and the [working contract](atrium/docs/CONTRACT.md) before editing. Follow the [validation procedure](docs/OPERATIONS.md#validation) for the full repository. Report security concerns through [SECURITY.md](SECURITY.md).

## Sources and rights

Atrium preserves each source project's notices and edition decisions. The Bibliotheca Catholica collection contributes 221 individual work records, including 166 hosted reading editions. The 166 hosted text editions in that collection are delivered locally with the original notices. The standalone build adds two more Bibliotheca editions for a total of 168. Bossuet's translation has its own permission record. The reader checks downloaded text against the edition's SHA-256 digest.

## License

The [MIT license](LICENSE) covers code. Texts, images, and data carry separate terms. See [licensing and credits](LICENSING.md), [edition provenance](atrium/docs/LICENSING-PROVENANCE.md), and the [original reading room guide](https://github.com/jcalepos146/Atrium/blob/43c755f259a3341cd2af4f02ae0e9461b4d145c8/README.md).
