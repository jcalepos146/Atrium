"""Build a second, compact web edition from a fully staged public tree."""
import gzip
import json
from pathlib import Path
import shutil
import sys
from text_pipeline import records, digest, write


def compact(source, dest):
    if dest.exists() or source.resolve() in dest.resolve().parents:
        raise ValueError('Use a fresh output directory outside the staged site')
    if (source / 'private').exists() or any(p.is_symlink() for p in source.rglob('*')):
        raise ValueError('Expected the public staged tree')
    catalog = source / 'data/catalog.json'
    doc = json.loads(catalog.read_bytes())
    checks = json.loads((source / 'checksums.json').read_bytes())
    hosted = list(records(doc))
    if not hosted or checks != {path: sha for _, sha, path in hosted}:
        raise ValueError('Hosted paths differ from the staged checksums')
    original = packed = 0
    hashes = {}
    for path, sha in checks.items():
        raw = (source / path).read_bytes()
        if digest(raw) != sha:
            raise ValueError('Bad original: ' + path)
        original += len(raw)
    shutil.copytree(source, dest)
    for path, sha in checks.items():
        plain = dest / path
        raw = plain.read_bytes()
        name = 'books/' + sha + '.gz'
        if name not in hashes:
            data = gzip.compress(raw, compresslevel=9, mtime=0)
            write(dest / name, data)
            if gzip.decompress((dest / name).read_bytes()) != raw:
                raise ValueError('Round trip failed: ' + path)
            hashes[name] = digest(data)
            packed += len(data)
        plain.unlink()
    for edition, sha, path in hosted:
        edition['text'].update(compression='gzip', originalBytes=(source / path).stat().st_size)
    write(dest / 'data/catalog.json', json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode())
    # Keep original file hashes separately for audits.
    (dest / 'checksums.json').rename(dest / 'original-checksums.json')
    write(dest / 'checksums.json', json.dumps(hashes, sort_keys=True, indent=2).encode())
    print(f'{len(hosted)} editions, {len(hashes)} files. Original {original} bytes, gzip {packed} bytes, '
          f'{100*(1-packed/original):.2f}% smaller.')


if __name__ == '__main__':
    compact(Path(sys.argv[1]), Path(sys.argv[2]))
