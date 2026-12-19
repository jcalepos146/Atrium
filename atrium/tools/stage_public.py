"""Build the self-contained Pages tree from this checkout only."""
import hashlib
import json
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parents[2]


def stage(root, out):
    dist = root / "atrium/dist"
    if (dist/"private").exists() or 'name="atrium-private"' in (dist/"atrium.html").read_text():
        raise ValueError("Private payload in public input")
    if any(p.is_symlink() for p in dist.rglob("*")):
        raise ValueError("Unexpected symlink in public input")
    shutil.copytree(dist, out)
    shutil.rmtree(out/"hall/qa", ignore_errors=True)
    from pack_portraits import pack
    pack(out)
    for name in ("data/search/meta.json","vendor/three.module.min.js","quiz-assets/portraits.js",
                 "app/volumes.js","lounge.webp","hall/portal.html"):
        if not (out/name).is_file():
            raise ValueError(name)
    if (out/"CNAME").exists():
        raise ValueError("Unexpected custom domain")
    doc = json.loads((out/"data/catalog.json").read_text())
    from accessions import apply
    apply(out, doc)
    checked = {}
    for w in doc["works"]:
        for ed in w["editions"]:
            if ed["rights"]["hosting"] != "hosted":
                if ed.get("text"):
                    raise ValueError("Unexpected linked payload " + ed["id"])
                continue
            text = ed["text"]
            path = Path(text.get("local") or text["path"])
            if path.is_absolute() or ".." in path.parts or path.suffix != ".txt":
                raise ValueError(path)
            if text.get("local"):
                if path.parent != Path("texts"):
                    raise ValueError(path)
                source = dist / path
            else:
                if path.parent != Path("data/texts"):
                    raise ValueError(path)
                source = root / path
            if source.is_symlink() or source.resolve().parent != source.parent.resolve():
                raise ValueError(path)
            data = source.read_bytes()
            digest = hashlib.sha256(data).hexdigest()
            if digest != text["sha256"]:
                raise ValueError("Catalog checksum mismatch " + str(path))
            dest = out / path
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(data)
            checked[str(path)] = digest
    for name in ("LICENSE","LICENSING.md"):
        shutil.copy(root/name,out/name)
    (out/"checksums.json").write_text(json.dumps(checked,sort_keys=True,indent=2)+"\n")
    # This standalone distribution has no separate legacy site at /bibliotheca/.
    page = (out/"atrium.html").read_text()
    start = page.index("// On the site, Atrium")
    end = page.index("</script>",start)
    page = (page[:start] + page[end:]).replace('href="/bibliotheca/"','href="#/sources/bc"')
    for name in ("index.html","atrium.html"):
        (out/name).write_text(page)
    from build_search import build
    build(out, out)
    for alias,app in {"denzinger":"denz","LECTIONARIUM":"lect","lectionarium":"lect",

                      "figueiredo":"fig","bibliotheca":"bc","prdl":"prdl","apps":""}.items():
        dest = out / alias
        dest.mkdir(exist_ok=True)
        route = "../#/apps" + ("/"+app if app else "")
        (dest/"index.html").write_text(f'<!doctype html><meta charset="utf-8"><title>Atrium</title>'
            f'<meta http-equiv="refresh" content="0;url={route}"><a href="{route}">Open Atrium</a>')
    # Preserve the full Bossuet page and provide a full-window quiz legacy link.
    if not (out/"Bossuet-Rule-of-Faith-and-Grace/reader.html").is_file():
        raise ValueError("Original Bossuet reader missing")
    shutil.copyfile(out/"Bossuet-Rule-of-Faith-and-Grace/reader.html", out/"Bossuet-Rule-of-Faith-and-Grace/index.html")
    quiz = out/"Definitive-Catholic-Theology-Quiz"
    quiz.mkdir(exist_ok=True)
    (quiz/"index.html").write_text('<!doctype html><meta charset="utf-8"><title>Theology Quiz</title>'
        '<meta http-equiv="refresh" content="0;url=../quiz.html"><a href="../quiz.html">Launch quiz</a>')
    print(len(checked),"distinct catalog texts staged with verified SHA-256")


if __name__ == "__main__":
    stage(ROOT, Path(sys.argv[1]))
