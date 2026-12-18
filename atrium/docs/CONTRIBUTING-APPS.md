# List a Catholic application in Atrium

An application stays in its creator's repository. To list it, fork Atrium, add one object to the array in [community.json](../dist/community.json) and open a pull request against main. A listing appears under **Applications → Community apps and repository sync** after review and deployment. Desktop builds bundle the directory at build time.

```json
{
  "id": "example-library",
  "name": "Example Library",
  "creator": "Example contributors",
  "repo": "example/library",
  "site": "https://example.org/",
  "feed": "atrium",
  "icon": "ben"
}
```

Use a unique lowercase ID (letters, digits and hyphens, at most 64 characters), a public GitHub owner/repository pair and an HTTPS site. Pick a [credited portrait](../dist/app-art/README.md) from aug, ben, bern, jes or thom. For a new icon submit the Commons source, attribution, rights and manually reviewed crop separately. No payment fields are accepted. Support for creators or Atrium remains a future decision.

## How a feed works

| Feed | File at the root of the default branch | Behavior |
| --- | --- | --- |
| link | None | Open site and repository |
| atrium | atrium-catalog.json | Search titles and authors locally, open the site to read |
| bibliotheca | data/library.json | Bibliotheca Catholica format with links to individual works |

For an Atrium feed publish a JSON document like this one.

```json
{"works":[{"id":"confessions","title":"Confessions","author":"Augustine of Hippo"}]}
```

Use unique stable string IDs (220 characters maximum), titles (600 maximum) and optional author strings (first 300 retained). Supply 1 to 10,000 works and stay below 8 MB. Hidden, flagged, withdrawn by review status, or retired records are excluded. Only ID, title and author survive import. Repositories using another format can publish this file from their own build or choose link.

**Sync catalog** requests the current commit from the GitHub API and reads the file at that SHA on raw.githubusercontent.com. These requests reveal your IP address to GitHub. No tokens or reader state are sent. Network, public API rate limits, invalid data or full storage can interrupt sync. The last saved index survives a failed refresh. Remove it with **Remove local index**. Clearing browser storage also removes local data.

Export a snapshot with **Export for desktop** or use Node 22+ from the repository root with a fresh filename.

```sh
node atrium/tools/sync_catalog.mjs bibliotheca-catholica bibliotheca.json
```

In the personal Windows launcher choose **Community applications → Import snapshot**. This validates the repository name, SHA format and data structure. It cannot authenticate a file someone else edited. Use your own exports. Search works offline. Opening external sources requires a connection. This is one-way metadata sync. Book files, installed code, private notes and upstream updates to the site are outside this process.

## Review a submission

- Explain the app's Catholic purpose, who maintains it, the code license, source rights, privacy practices and two useful test searches. Confirm the creator controls the linked project.
- Review the site, repository and feed manually. Check attribution, mobile readability, keyboard navigation and behavior when offline. A listing grants no permission to redistribute books or install scripts.
- Run the [verification steps](VERIFY.md). Keep a listing PR limited to directory data. Propose changes to executable code or trusted desktop packages separately.

## Prepare a Commons art archive

Use Python 3.10+ with a new output folder outside the checkout. Start small, then increase the total caps on a second run.

```sh
python3 atrium/tools/commons_pack.py ../AtriumArt --limit 10 --query "Jean Gerson portrait" --query "Henri de Lubac portrait"
python3 atrium/tools/commons_pack.py ../AtriumArt --limit 3000 --max-mb 10000
```

The defaults are 50 files and 250 MB. Each query examines up to 1,000 search hits. The tool accepts JPEG, PNG and WebP originals up to 25 MB with an artist and selected public-domain or CC0 labels. It excludes common AI markers. Expect fewer files than the limit. Allow space for the originals and a second copy in AtriumArt.zip. Reruns verify existing hashes and skip duplicates.

The ZIP includes unchanged originals and manifest.json with sources, credits, licenses, hashes, query and review status. Check subject, authorship, image history, license and crop individually. Search results can include unrelated works or mislabeled images. Keep the archive local and copy only approved assets into app-art with credits. Never add the entire archive to the web build.
