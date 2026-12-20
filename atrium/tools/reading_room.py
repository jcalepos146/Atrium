"""Mount the original Bibliotheca public build in the Atrium subdirectory."""
import os
import re
import sys
from pathlib import Path
import shutil

def install(root, out):
    sys.path.insert(0,str(root/'tools'))
    from assemble_dist import collect_paths
    dest=out/'bibliotheca'
    prefix=os.environ.get('ATRIUM_SITE_PREFIX','/')+'bibliotheca/'
    if not re.fullmatch(r'/[A-Za-z0-9_/-]*/?',prefix):raise ValueError('Invalid site prefix')
    # The upstream build's own publication allowlist; exclude host-level settings and unpublished drafts.
    files=[p for p in collect_paths() if (len(p.parts)>1 and p.parts[0] not in ('.well-known','drafts','atrium')) or (len(p.parts)==1 and p.name in ('index.html','404.html','app.js','styles.css','build.json'))]
    files=[p for p in files if str(p)!='data/substack-drafts.json']
    if not any(str(p)=='index.html' for p in files):raise ValueError('Build Bibliotheca before staging')
    dirs=sorted({p.parts[0] for p in files if len(p.parts)>1})
    local=re.compile(r'(?<=[\x22\x27\x60(=\s])/(?=(?:'+ '|'.join(map(re.escape,dirs))+r')/|(?:app\.js|styles\.css|build\.json)(?:[\x22\x27?]|$)|#/)') 
    for rel in files:
        src=root/rel
        if src.is_symlink():raise ValueError(str(src))
        dst=dest/rel;dst.parent.mkdir(parents=True,exist_ok=True)
        if rel.suffix in ('.html','.js','.mjs','.css','.json','.webmanifest'):
            s=src.read_text(encoding='utf-8')
            s=local.sub(prefix,s)
            if rel.suffix=='.html':
                s=re.sub(r'<base href="[^"]*">','<base href="'+prefix+'">',s)
                if '<base ' not in s: s=s.replace('<head>','<head><base href="'+prefix+'">',1)
                s=re.sub(r'<link\b[^>]*(?:fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>','',s)
                # Fragment-only navigation should stay in the reading room's shell.
                s=s.replace('href="/"','href="'+prefix+'"')
            if str(rel)=='index.html':
                # The legacy renderer and current native corpus are separate. Link the latter explicitly.
                native=prefix.removesuffix('bibliotheca/')+'#/apps/bc'
                banner='<p style="padding:0.8rem;text-align:center"><a href="'+native+'">Browse the refreshed Bibliotheca corpus in Atrium</a> · <a href="'+prefix.removesuffix('bibliotheca/')+'reading-tools/">English and Latin reading tools</a></p>'
                s,n=re.subn(r'(<body(?:\s[^>]*)?>)',lambda m:m.group(1)+banner,s,count=1)
                if n!=1:raise ValueError('Missing reading-room body')
            if rel.name=='app.js' and len(rel.parts)==1:
                s=s.replace("var p=u.pathname.replace(",f"var p=(u.pathname.startsWith('{prefix}')?u.pathname.slice({len(prefix)}):u.pathname).replace(")
                s=s.replace("location.pathname!=='/'",f"location.pathname!=='{prefix}'")
            dst.write_text(s,encoding='utf-8')
        else:shutil.copyfile(src,dst)
    print('Restored original Bibliotheca reading room',len(files),'public files')
