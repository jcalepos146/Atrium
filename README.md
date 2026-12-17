# Atrium

**A research library of Christian theology.** Search across books, councils, biblical commentary, and liturgical texts. Follow a passage back to its edition, compare it with another source, and keep your notes alongside the text.

[Open Atrium](https://jcalepos146.github.io/Atrium/) · [Run locally](#run-atrium) · [Project guide](atrium/README.md) · [Catalog inventory](atrium/docs/INVENTORY.md) · [Reading Hall](atrium/docs/HALL.md) · [Pull requests](https://github.com/jcalepos146/Atrium/pulls)

![Atrium's Grand Reading Hall, with shelves for the collections along a vaulted central aisle](atrium/dist/hall/qa/medium.jpg)

## Start a research session

1. Search for **grace** in the catalog. Switch to full-text search to find the word inside readable editions. Use quotation marks for phrases.
2. Open a result at its paragraph. Check the source, translator, and rights statement before citing the edition.
3. Open the **Research Desk** to compare two texts side by side. Keep passages in **My Library** and export notes to Word.
4. For a different way to browse, enter the optional **Grand Reading Hall**. Gilt marks identify books with a readable edition. The ordinary catalog also includes works without a shelf assignment.

The [December 17, 2026 catalog snapshot](atrium/dist/data/status.json) records **544 works**, **612 editions**, **167 hosted editions**, and **3,871 passages**. A work can have multiple editions. Some records link to an external source.

## What the library brings together

Links marked local require the [Atrium server](#run-atrium).

| Project | What you can explore |
| --- | --- |
| [Bibliotheca Catholica](https://bibliothecacatholica.com/) | The source reading room, authors, works, and editions |
| [Eodem Sensu](https://github.com/jcalepos146/denzinger) | Denzinger entries, councils, and doctrinal documents |
| [Lectionarium](https://github.com/jcalepos146/LECTIONARIUM) | Liturgical traditions, books, and prayers |
| The Figueiredo Bible | Scripture and commentary in the [local reader catalog](http://127.0.0.1:8000/atrium.html#/work/fig%3Awork%2Ffigueiredo-commentary) |
| [The Rule of Faith and Grace](https://github.com/jcalepos146/Bossuet-Rule-of-Faith-and-Grace) | Bossuet selections available in the Atrium reader |
| [Theology Quiz](https://github.com/jcalepos146/Definitive-Catholic-Theology-Quiz) | A personal theology assessment |
| [Post-Reformation Digital Library](https://www.prdl.org/) | An author index with links to further research |

## Run Atrium

From the repository root with Python 3 installed, run the following command.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory atrium/dist
```

Open [Atrium locally](http://127.0.0.1:8000/atrium.html). Try [the catalog](http://127.0.0.1:8000/atrium.html#/works), [Bossuet](http://127.0.0.1:8000/atrium.html#/work/bossuet%3Awork%2Frule-of-faith-and-grace), or [the hall](http://127.0.0.1:8000/atrium.html#/hall). These links require the local server. Some editions load from an external archive. Bookmarks, reading positions, and notes stay in this browser.

The [site assembler](tools/assemble_dist.py) puts Atrium at `/` and the original reading room at `/bibliotheca/` in the full build. Serving only `atrium/dist` runs the research app. The public Bibliotheca Catholica website is maintained separately from this fork.

## Contribute

See the [Atrium development guide](atrium/README.md) for catalog rebuilds and tests. Read [AGENTS.md](AGENTS.md), [CENTRAL.md](CENTRAL.md), and the [working contract](atrium/docs/CONTRACT.md) before editing. Follow the [validation procedure](docs/OPERATIONS.md#validation) for the full repository. Report security concerns through [SECURITY.md](SECURITY.md).

## Sources and rights

Atrium preserves each source project's notices and edition decisions. The Bibliotheca Catholica collection contributes 221 individual work records, including 166 hosted reading editions. The 166 hosted text editions in that collection are delivered through the [text archive](https://texts.bibliothecacatholica.com/). Bossuet's translation has its own permission record. The reader checks downloaded text against the edition's SHA-256 digest.

## License

The [MIT license](LICENSE) covers code. Texts, images, and data carry separate terms. See [licensing and credits](LICENSING.md), [edition provenance](atrium/docs/LICENSING-PROVENANCE.md), and the [original reading room guide](https://github.com/jcalepos146/Atrium/blob/43c755f259a3341cd2af4f02ae0e9461b4d145c8/README.md).
