"""Build a public web ZIP or refresh a personal Windows kit in a new directory."""
import argparse
from pathlib import Path
import os
import shutil
import subprocess
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
DIST = HERE.parent / 'dist'
SHARED = ('nativity.js', 'temple.js', 'procession.js', 'missal.css')


def web(target):
    # Explicit public inputs only. Never walk the personal kit.
    with zipfile.ZipFile(target, 'x', zipfile.ZIP_DEFLATED) as archive:
        for path in (DIST/'solemnis').rglob('*'):
            if path.is_symlink():
                raise ValueError(path)
            if path.is_file():
                archive.write(path, path.relative_to(DIST))
        for name in ('art.webp', 'vendor/three.module.min.js', 'vendor/three.LICENSE'):
            archive.write(DIST/name, name)
        for name in ('LICENSE', 'LICENSING.md'):
            archive.write(HERE.parents[1]/name, name)
        archive.writestr('index.html', """<!doctype html><meta charset="utf-8"><title>Atrium</title>
<a href="solemnis/">Open Solemnis</a>
<script>location.replace(location.hash ? "https://jcalepos146.github.io/Atrium/"+location.hash : "./solemnis/")</script>""")
        archive.writestr('Readme.txt', """Extract into a new directory. From that directory run
python -m http.server 8000 --bind 127.0.0.1
Visit http://127.0.0.1:8000/solemnis/ in a modern browser.
Use Save chapel offline before disconnecting. Library links open the public Atrium site.
Close the terminal or press Ctrl+C to stop the local server.
""")


def personal(kit, target, public_snapshot=None):
    if kit in target.parents or target.is_relative_to(HERE.parents[1]):
        raise ValueError('Choose a new folder outside the kit and the repository')
    for name in ('projects/LECTIONARIUM-main/ordo.json', 'client/archivum/pdf.min.mjs',
                 'client/cantus/music.js', 'client/scientia/meta.json', 'client/data/catalog.json'):
        if not (kit/name).is_file():
            raise ValueError('Expected the extracted personal 0.7 kit, missing '+name)
    with tempfile.TemporaryDirectory() as tmp:
        exe = Path(tmp)/'Atrium.exe'
        subprocess.run(['go', 'build', '-buildvcs=false', '-trimpath', '-ldflags=-s -w -H windowsgui',
                        '-o', str(exe), '.'], cwd=HERE/'src', check=True,
                       env=dict(os.environ, GOOS='windows', GOARCH='amd64', CGO_ENABLED='0'))
        shutil.copytree(kit, target)
        for name in ('client', 'src'):
            shutil.copytree(HERE/name, target/name, dirs_exist_ok=True)
        for name in SHARED:
            shutil.copy2(DIST/'solemnis'/name, target/'client/cantus'/name)
        for name in ('community.json','community.mjs','community.css','app/app-catalog.js'):
            dest = target/'client'/name
            dest.parent.mkdir(exist_ok=True, parents=True)
            shutil.copy2(DIST/name, dest)
        shutil.copytree(DIST/'app-art', target/'client/app-art', dirs_exist_ok=True)
        shutil.copytree(DIST/'Bossuet-Rule-of-Faith-and-Grace', target/'client/Bossuet-Rule-of-Faith-and-Grace', dirs_exist_ok=True)
        shutil.copy2(HERE/'Install.cmd', target)
        shutil.copy2(exe, target/'Atrium.exe')
        if public_snapshot is not None:
            from public_snapshot import refresh
            total, added = refresh(public_snapshot, target)
            print(f'Synchronized {total} verified distinct texts; {added} new files.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--personal-kit', type=Path)
    parser.add_argument('--public-snapshot', type=Path,
                        help='Normal verified Pages staging directory for a personal kit')
    args = parser.parse_args()
    if args.public_snapshot and not args.personal_kit:
        parser.error('--public-snapshot requires --personal-kit')
    if args.personal_kit:
        personal(args.personal_kit.resolve(), args.output.resolve(), args.public_snapshot)
    else:
        web(args.output)
