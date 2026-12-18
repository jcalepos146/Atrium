"""Replace embedded quiz JPEGs in the staged copy with local, content-addressed URLs."""
import base64
import hashlib
import json

ASSIGN = "window.V11_PORTRAITS = "
PREFIX = "data:image/jpeg;base64,"


def read_entries(script):
    value = script.read_text(encoding="utf-8").split(ASSIGN, 1)[1].strip()
    if not value.endswith(";"):
        raise ValueError("Unexpected quiz portrait script")
    return json.loads(value[:-1])


def pack(root):
    script = root / "quiz-assets/portraits.js"
    expected = read_entries(script)
    entries = {code: row.copy() for code, row in expected.items()}
    original = script.stat().st_size
    images = {p.read_bytes(): p for p in sorted((root / "app-art").glob("*.jpg"))}
    folder = script.parent / "portraits"
    folder.mkdir()
    new_bytes = 0
    for row in entries.values():
        src = row["src"]
        if not src.startswith(PREFIX):
            raise ValueError("Unexpected portrait format")
        data = base64.b64decode(src[len(PREFIX):], validate=True)
        if not data.startswith(b"\xff\xd8"):
            raise ValueError("Missing JPEG header")
        if data not in images:
            dest = folder / (hashlib.sha256(data).hexdigest() + ".jpg")
            dest.write_bytes(data)
            images[data] = dest
            new_bytes += len(data)
        row["src"] = images[data].relative_to(root).as_posix()
    script.write_text(ASSIGN + json.dumps(entries, separators=(",", ":"), ensure_ascii=False) + ";\n",
                      encoding="utf-8")
    # Reconstruct every original record from disk, including the credits.
    rebuilt = read_entries(script)
    for row in rebuilt.values():
        data = (root / row["src"]).read_bytes()
        row["src"] = PREFIX + base64.b64encode(data).decode("ascii")
    if rebuilt != expected:
        raise ValueError("Quiz portrait or attribution changed")
    initial = script.stat().st_size
    print(f"{len(entries)} quiz portraits verified. Script {original} -> {initial} bytes. "
          f"Staged bytes saved: {original - initial - new_bytes}")
