"""Attach verified period PDFs to a freshly staged standalone catalog."""

from concurrent.futures import ThreadPoolExecutor
import hashlib
import http.client
import json
from pathlib import Path
import re
import shutil
import sys
import tempfile
import time
import urllib.request

MANIFEST = Path(__file__).with_suffix(".json")
SITE_LIMIT = 965_000_000


def verified(path, row):
    if path.is_symlink() or not path.is_file() or path.stat().st_size != row["size"]:
        return False
    with path.open("rb") as stream:
        if stream.read(5) != b"%PDF-":
            return False
        stream.seek(0)
        digest = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest() == row["sha256"]


def acquire(cache, row, offline):
    path = cache / (row["id"] + ".pdf")
    if verified(path, row):
        return path
    if offline:
        return None
    for suffix in ("", "?download=1"):
        try:
            with tempfile.TemporaryDirectory(dir=cache) as tmp:
                dest = Path(tmp) / "book.pdf"
                start = time.monotonic()
                with urllib.request.urlopen(
                    row["source"] + suffix, timeout=50
                ) as stream, dest.open("wb") as file:
                    for chunk in iter(lambda: stream.read(256 * 1024), b""):
                        if (
                            file.tell() + len(chunk) > row["size"]
                            or time.monotonic() - start > 155
                        ):
                            raise ValueError("Unexpected size or transfer time")
                        file.write(chunk)
                if not verified(dest, row):
                    raise ValueError("Checksum mismatch")
                dest.replace(path)
                return path
        except (OSError, ValueError, http.client.HTTPException) as exc:
            print("Transfer failed", row["id"], type(exc).__name__, flush=True)
    return None


def stage(site, cache, offline=False, manifest=MANIFEST, limit=SITE_LIMIT):
    rows = json.loads(manifest.read_text())
    catalog = site / "data/catalog.json"
    doc = json.loads(catalog.read_text())
    works = {w["id"]: w for w in doc["works"]}
    if len({x["id"] for x in rows}) != len(rows) or any(
        "facsimiles" in w for w in works.values()
    ):
        raise ValueError("Expected unique records and a fresh catalog")
    for r in rows:
        if not (
            re.fullmatch(r"[A-Za-z0-9_-]+", r["id"])
            and re.fullmatch(
                r"https://archive\.org/download/" + r["id"] + r"/[A-Za-z0-9_.-]+\.pdf",
                r["source"],
            )
            and 0 < r["size"] <= 125000000
            and 0 < r["year"] <= 1930
            and r["pages"] > 0
            and re.fullmatch("[0-9a-f]{64}", r["sha256"])
            and r["works"]
            and set(r["works"]) <= works.keys()
        ):
            raise ValueError("Invalid scan record " + r["id"])
    cache.mkdir(exist_ok=True, parents=True)
    dest = site / "facsimiles"
    dest.mkdir()
    total = sum(p.stat().st_size for p in site.rglob("*") if p.is_file())
    ready = []
    with ThreadPoolExecutor(max_workers=5) as pool:
        for row, path in zip(
            rows, pool.map(lambda r: acquire(cache, r, offline), rows)
        ):
            if path:
                ready.append((row, path))
    # Reserve the first volume of each work before adding additional volumes.
    ready.sort(
        key=lambda item: (
            "vol. II" in item[0]["title"]
            or bool(re.search(r"vol\. [2-7]", item[0]["title"])),
            item[0]["title"],
        )
    )
    staged = 0
    for row, path in ready:
        if total + row["size"] + 1_000_000 > limit:
            print("Over site budget", row["id"])
            continue
        shutil.copyfile(path, dest / path.name)
        total += row["size"]
        staged += 1
        for work in row["works"]:
            works[work].setdefault("facsimiles", []).append(
                {k: v for k, v in row.items() if k != "works"}
            )
    for work in works.values():
        if "facsimiles" in work:
            work["facsimiles"].sort(key=lambda x: x["title"])
    catalog.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")))
    print(
        staged,
        "of",
        len(rows),
        "verified PDFs staged. Bytes including site before catalog update",
        total,
    )
    if staged != len(rows):
        print(
            "::warning::Incomplete PDF collection. Missing scans have no local links."
        )
    return staged


if __name__ == "__main__":
    stage(Path(sys.argv[1]), Path(sys.argv[2]), "--offline" in sys.argv)
