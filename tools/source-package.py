"""Create a source handoff without browser profiles, recordings or credentials."""
from pathlib import Path
import json, zipfile
root=Path(__file__).resolve().parent.parent
version=json.loads((root/'package.json').read_text(encoding='utf8'))['version']
paths=['LICENSE','THIRD_PARTY.md','third-party/three.txt','third-party/lucide.txt','package-lock.json','package.json','README.md','UPDATE.md','SOURCE.md','FIELD-CREDITS.md','PERFORMANCE.md','assets/ART.md','assets/score.mp3']
paths+=['assets/'+name+'.wav' for name in ['light','rifle','blast','reload']]
paths+=['tools/'+name for name in ['build.mjs','silhouettes.mjs','GameHost.cs','ReleaseChannel.cs','package-windows.ps1','source-package.py']]
for pattern in ['src/*.js','src/*.css','assets/*.webp','assets/*.hdr','tests/*.mjs','tests/*.js','桌面版/*.dll','桌面版/*.txt']:
    paths.extend(sorted(p.relative_to(root).as_posix() for p in root.glob(pattern)))
filename=root/('Riftline-v'+version+'-source.zip')
with zipfile.ZipFile(filename,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
    for rel in paths:
        if rel=='桌面版/GitHub.txt':
            z.writestr(rel,'# GitHub repository owner/name. Leave empty for offline mode.\n')
        else:
            z.write(root/rel,rel)
    z.writestr('.gitignore','node_modules/\ntests/*/\n*.zip\n*.html\n*.exe\n*.mp4\n*.part\n*.bak\n')
with zipfile.ZipFile(filename) as z:
    assert not z.testzip()
    print(filename.name,len(z.namelist()),filename.stat().st_size)

