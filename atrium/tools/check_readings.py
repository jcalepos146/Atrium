"""Recheck the added reading texts against dated printed witnesses."""

from pathlib import Path
from hashlib import sha256
import collections
import json
import sys
import re
import unicodedata
from check_witness import lcs


def norm(t):
    t = re.sub(
        r"(?<=\w)-[ \t]*\n\s*",
        "",
        t.lower().replace("ſ", "s").replace("æ", "ae").replace("œ", "oe"),
    )
    return re.findall(
        r"[a-z]+",
        unicodedata.normalize("NFKD", t)
        .encode("ascii", "ignore")
        .decode()
        .replace("'", "")
        .replace("’", ""),
    )


def rate(t, b, size=60, collects=False):
    a = norm(t)
    idx = {}
    for j in range(len(b) - 2):
        k = tuple(b[j : j + 3])
        if k not in idx:
            idx[k] = [j]
        elif len(idx[k]) <= 6:
            idx[k].append(j)
    hit = 0
    chunks = (
        [norm(line) for line in t.splitlines() if line.strip()]
        if collects
        else (a[p : p + size] for p in range(0, len(a), size))
    )
    for z in chunks:
        c = collections.Counter()
        for i in range(len(z) - 2):
            js = idx.get(tuple(z[i : i + 3]), [])
            if len(js) <= 6:
                for j in js:
                    c[(j - i) // 150] += 1
        found = max(
            [
                lcs(z, b[max(0, 150 * k - 250) : 150 * k + 540])
                for k, v in c.most_common(3)
            ]
            or [0]
        )
        hit += found
    return hit, len(a)


def check(folder):
    root = Path(__file__).resolve().parents[1]
    for row in json.loads((root / "dist/data/readings.json").read_text()):
        ed = row["edition"]
        scan = row["scan"]
        path = (
            root / "tools/witnesses" / scan
            if scan.endswith(".ocr")
            else folder / (scan + ".txt")
        )
        raw = path.read_bytes()
        data = (root / "dist" / ed["text"]["local"]).read_bytes()
        if (
            sha256(raw).hexdigest() != row["ocrSha256"]
            or sha256(data).hexdigest() != ed["text"]["sha256"]
        ):
            raise ValueError(ed["id"])
        method = row["method"]
        body = data.decode()
        if method == "gutenberg":
            body = (
                body.split("*** START OF")[1].split("***", 1)[1].split("*** END OF")[0]
            )
        else:
            body = body.split("\n\nSource and attribution\n\n")[0]
            if method in ("service", "collects"):
                body = "\n".join(x for x in body.splitlines() if not x.startswith("§ "))
        hit, total = rate(
            body,
            norm(raw.decode()),
            120 if method == "gutenberg" else 60,
            method == "collects",
        )
        if (hit, total) != (row["matched"], row["total"]) or hit < 0.95 * total:
            raise ValueError(ed["id"])
        print(ed["id"], hit, total)


if __name__ == "__main__":
    check(Path(sys.argv[1]))
