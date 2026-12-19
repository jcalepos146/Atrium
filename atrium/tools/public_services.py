"""Restore reviewed original public application runtimes from authenticated archive parts."""
import hashlib
import json
import re
from pathlib import Path, PurePosixPath
import zipfile
import tempfile
import shutil

def digest(b): return hashlib.sha256(b).hexdigest()

def install(root, out):
    base=root/'atrium/tools/public-services'
    for service in ('lectionarium','denzinger'):
        source=base/service
        record=json.loads((source/'manifest.json').read_text())
        if record['service']!=service: raise ValueError(service)
        with tempfile.TemporaryFile() as bundle:
            for i,sha in enumerate(record['parts']):
                part=(source/f'{i:03}.part').read_bytes()
                if digest(part)!=sha: raise ValueError(f'{service} part {i}')
                bundle.write(part)
            if bundle.tell()!=record['bytes']: raise ValueError(service+' size')
            bundle.seek(0)
            if hashlib.file_digest(bundle,'sha256').hexdigest()!=record['sha256']: raise ValueError(service+' archive digest')
            bundle.seek(0)
            with zipfile.ZipFile(bundle) as z:
                files=z.infolist()
                if sum(f.file_size for f in files)>150_000_000 or len(files)>10000:
                    raise ValueError('Unexpected archive size')
                manifest=json.loads(z.read('ATRIUM-PUBLIC-MANIFEST.json'))['files']
                if sorted(f.filename for f in files)!=sorted([*manifest,'ATRIUM-PUBLIC-MANIFEST.json']):
                    raise ValueError('Unexpected archive members')
                target=out/service
                if target.exists(): raise ValueError('Unexpected existing service '+service)
                for f in files:
                    name=PurePosixPath(f.filename)
                    if name.is_absolute() or '..' in name.parts or '\\' in f.filename or any(p in ('private','sealed.json','.git') for p in name.parts) or f.is_dir() or (f.external_attr>>16)&0o170000==0o120000:
                        raise ValueError('Unsafe member '+f.filename)
                    data=z.read(f)
                    if f.filename in manifest and digest(data)!=manifest[f.filename]:raise ValueError('Member digest '+f.filename)
                    path=target.joinpath(*name.parts);path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
        print('Restored',service,len(manifest),'verified runtime files')
