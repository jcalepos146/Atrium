"""Join reviewed Google Books candidates to existing PRDL reading lists."""
import argparse
from html.parser import HTMLParser
import hashlib
import json
import re
import time
import unicodedata
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "dist/data"


def volume_id(url):
    u = urlsplit(url)
    ids = parse_qs(u.query).get("id", [])
    if (u.scheme not in ("http", "https") or u.hostname not in
            {"books.google.com", "books.google.co.uk", "books.google.fr", "books.google.de"}
            or not re.match(r"^/books(/|$)", u.path)
            or len(ids) != 1 or not re.fullmatch(r"[\w-]{5,30}", ids[0], re.ASCII)):
        raise ValueError("Invalid Google Books link")
    return ids[0]


class AuthorPage(HTMLParser):
    """Extract direct volume links from a locally supplied PRDL author page."""
    def __init__(self):
        super().__init__()
        self.links = {}

    def handle_starttag(self, tag, attrs):
        href = dict(attrs).get("href") or ""
        if tag != "a":
            return
        if href.startswith("//"):
            href = "https:" + href
        try:
            key = volume_id(href)
        except ValueError:
            return
        self.links[key] = "https://books.google.com/books?id=" + key


def discover(catalog, topic, html):
    work = next(w for w in catalog["works"] if w["id"] == topic and w["source"] == "prdl")
    parser = AuthorPage()
    parser.feed(html)
    parser.close()
    return [dict(topic=topic, prdl=work["links"]["prdl"], id=k, url=v)
            for k, v in parser.links.items()]


def normalized(value):
    return " ".join(re.findall("[a-z0-9]+", unicodedata.normalize("NFKD", value.casefold().replace("’", chr(39)))
                               .encode("ascii", "ignore").decode()))


def retrieve(key, cache, refresh=False):
    cache.mkdir(parents=True, exist_ok=True)
    path = cache / (key + ".json")
    if path.exists() and not refresh:
        saved = json.loads(path.read_text())
        raw = saved["payload"]
        if hashlib.sha256(raw.encode()).hexdigest() != saved["sha256"]:
            raise ValueError("Cached volume checksum mismatch")
        return json.loads(raw)
    for attempt in range(3):
        time.sleep(0.25 * 4**attempt)
        try:
            with urlopen("https://www.googleapis.com/books/v1/volumes/" + key, timeout=15) as r:
                raw = r.read().decode()
            obj = json.loads(raw)
            if obj.get("id") != key or not obj.get("volumeInfo", {}).get("title"):
                raise ValueError("Incomplete API response")
            tmp = path.with_suffix(".tmp")
            tmp.write_text(json.dumps(dict(payload=raw, sha256=hashlib.sha256(raw.encode()).hexdigest())))
            tmp.replace(path)
            return obj
        except HTTPError as err:
            if err.code != 429 and err.code < 500:
                raise
            if attempt == 2:
                raise
        except OSError:
            if attempt == 2:
                raise


def availability(access):
    view = access.get("viewability")
    if view == "ALL_PAGES":
        return "full"
    if view == "PARTIAL":
        return "preview"
    if view == "NO_PAGES":
        return "restricted"
    return "unknown"


def compile_links(catalog, rows, fetch=None):
    topics = {w["id"]: w for w in catalog["works"] if w["source"] == "prdl"}
    output = {}
    for row in rows:
        key = volume_id(row["url"])
        topic = topics[row["topic"]]
        if topic["links"]["prdl"] != row["prdl"]:
            raise ValueError("PRDL author mismatch")
        source = next(e for e in topic["editions"] if e["id"] == row["edition"])
        obj = fetch(key) if fetch else row
        info = obj["volumeInfo"]
        title = normalized(info["title"].split(":")[0])
        if (obj.get("id") != key or not title or title != normalized(source["sourceTitle"])
                or normalized(topic["author"]) not in [normalized(a) for a in info["authors"]]
                or info["publishedDate"][:4] != row["volumeInfo"]["publishedDate"][:4]):
            raise ValueError("Needs review: " + key)
        access = obj.get("accessInfo", {})
        record = dict(id=key, topic=topic["id"], edition=source["id"], prdl=row["prdl"],
                      title=info["title"], author=topic["author"], date=info["publishedDate"],
                      access=availability(access), country=access.get("country"),
                      embeddable=access.get("embeddable"), publicDomain=access.get("publicDomain"),
                      formats={k:access.get(k, {}).get("isAvailable") for k in ("pdf","epub")},
                      hosting="link", evidence="API" if fetch else "Google Books catalog")
        if output.setdefault(key, record) != record:
            raise ValueError("Conflicting volume matches")
    return list(output.values())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--discover", nargs=2, metavar=("TOPIC", "SAVED_HTML"))
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--cache", type=Path, default=Path.home()/".cache/atrium-volumes")
    parser.add_argument("--input", type=Path, default=ROOT/"tools/volume_candidates.json")
    args = parser.parse_args()
    rows = json.loads(args.input.read_text())
    catalog = json.loads((DATA/"catalog.json").read_text())
    if args.discover:
        topic, html = args.discover
        print(json.dumps(discover(catalog, topic, Path(html).read_text()), indent=2))
        raise SystemExit(0)
    fetch = (lambda k: retrieve(k, args.cache, args.refresh)) if args.live else None
    records = compile_links(catalog, rows, fetch)
    target = ROOT/"dist/app/volumes.js"
    target.write_text("// Generated by tools/google_books.py\nexport const volumes = "
                      + json.dumps(records, indent=2, ensure_ascii=False) + ";\n")
    print(len(records), "reviewed links, zero local scans")
