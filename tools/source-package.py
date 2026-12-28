"""Create a source handoff without browser profiles, recordings or credentials."""
from pathlib import Path
import json, zipfile
root=Path(__file__).resolve().parent.parent
version=json.loads((root/'package.json').read_text(encoding='utf8'))['version']
paths=['tools/foley/bake.py','LICENSE','THIRD_PARTY.md','third-party/three.txt','third-party/lucide.txt','third-party/ws.txt','tests/field-yard-reference.json','third-party/retrofleshed.txt','package-lock.json','package.json','README.md','UPDATE.md','SOURCE.md','MULTIPLAYER.md','FIELD-CREDITS.md','WEAPON-CREDITS.md','PERFORMANCE.md','assets/ART.md','assets/score.mp3']
paths+=['lab/'+name for name in ['app.js','palettes.js','build.mjs','index.html','bench.jpg','test.mjs','pack.py','events.py','tails.py']]
paths+=['assets/'+name+'.wav' for name in ['light','rifle','blast','reload','impacts']]
paths+=['tools/'+name for name in ['build.mjs','bake-collisions.mjs','silhouettes.mjs','GameHost.cs','ReleaseChannel.cs','package-windows.ps1','source-package.py']]
for pattern in ['docs/gameplay/*.gif','tools/toy-local/*.js','tools/toy-local/*.mjs','tools/toy-local/*.md','tools/toy-local/*.css','tools/toy-local/*.html','tools/toy-local/*.py','src/*.js','src/net/*.js','src/*.css','server/*.mjs','server/maps/*.br','assets/*.webp','assets/*.hdr','tests/*.mjs','tests/*.js','tests/*.py','桌面版/*.dll','桌面版/*.txt']:
    paths.extend(sorted(p.relative_to(root).as_posix() for p in root.glob(pattern)))
filename=root/('Riftline-v'+version+'-source.zip')
with zipfile.ZipFile(filename,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
    for rel in paths:
        if rel.startswith(('tests/operator-film','tests/operator-menu-')): continue
        if rel=='桌面版/GitHub.txt':
            z.writestr(rel,'# GitHub repository owner/name. Leave empty for offline mode.\n')
        else:
            z.write(root/rel,rel)
    z.write(root/'.gitignore','.gitignore')
with zipfile.ZipFile(filename) as z:
    assert not z.testzip()
    print(filename.name,len(z.namelist()),filename.stat().st_size)

