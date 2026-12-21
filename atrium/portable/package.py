"""Package only the public standalone staging tree, never an existing installation."""
from hashlib import sha256
from pathlib import Path, PureWindowsPath
from zipfile import ZipFile, ZIP_DEFLATED
import json
import shutil


def package(root):
    site = root / 'public'
    dest = root / 'release'
    dest.mkdir()
    manifest = json.loads((site / 'data/content-manifest.json').read_bytes())
    if not manifest['objects'] or manifest['catalogSha256'] != sha256((site/'data/catalog.json').read_bytes()).hexdigest():
        raise ValueError('Empty manifest or mismatched catalog')
    assets = {'Atrium.exe': root/'Atrium.exe', 'install.ps1': root/'install.ps1',
              'update.ps1': root/'atrium/portable/update.ps1'}
    for tool in ('collections_sync.py', 'public_snapshot.py'):
        assets['tools/'+tool] = root/'atrium/desktop'/tool
    seen = set()
    if site.is_symlink() or not (site/'index.html').is_file():
        raise ValueError('Expected a public stage')
    for p in sorted(site.rglob('*')):
        name = p.relative_to(site).as_posix()
        if p.is_symlink() or name.split('/')[0].lower() == 'private':
            raise ValueError(name)
        # The uppercase compatibility redirect aliases the real directory on NTFS.
        if name in ('LECTIONARIUM', 'LECTIONARIUM/index.html'):
            if not (site/'lectionarium/index.html').is_file():
                raise ValueError('Missing Lectionarium')
            continue
        if name.casefold() in seen or any(
                PureWindowsPath(s).is_reserved() or s.endswith((' ', '.')) or
                any(c in s for c in '<>:"\\|?*') for s in name.split('/')):
            raise ValueError('Incompatible Windows path: '+name)
        seen.add(name.casefold())
        if p.is_file():
            assets['site/'+name] = p
    out = dest/'Atrium-Windows-x64.zip'
    with ZipFile(out, 'x', ZIP_DEFLATED, compresslevel=5) as bundle:
        for name, path in assets.items():
            if path.is_symlink():
                raise ValueError(name)
            bundle.write(path, name)
    with ZipFile(out) as bundle:
        broken = bundle.testzip()
        if broken:
            raise ValueError(broken)
    with out.open('rb') as source:
        digest = sha256()
        for block in iter(lambda: source.read(1024*1024), b''):
            digest.update(block)
    (dest/(out.name+'.sha256')).write_text(digest.hexdigest()+'  '+out.name+'\n', encoding='ascii')
    shutil.copyfile(root/'install.ps1', dest/'install.ps1')
    print(len(assets), 'files, SHA-256', digest.hexdigest())


if __name__ == '__main__':
    package(Path.cwd())
