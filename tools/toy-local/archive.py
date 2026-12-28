"""Build inputs and release validation. No remote connections."""
from pathlib import Path, PurePosixPath
import hashlib, json, stat, sys, zipfile

here=Path(__file__).resolve().parent
root=here.parent.parent
dist=root/'dist'
v='3.2.2'
base='Riftline-v'+v
game=here/'work'/'static'
out=dist/(base+'-Toy.zip')
limits={'index':1_000_000,'total':50_000_000}
assert dist.resolve()==dist and (here/'work').resolve()==here/'work'
def digest(f):
    with f.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()
def verify_zip(z, to):
    names=z.namelist()
    assert z.testzip() is None and len({s.casefold() for s in names})==len(names)
    for a in z.infolist():
        path=PurePosixPath(a.filename)
        assert ':' not in a.filename and '\\' not in a.filename and not path.is_absolute()
        assert '..' not in path.parts and (to/path).resolve().is_relative_to(to)
        assert not stat.S_ISLNK(a.external_attr>>16)
    return names
def previous():
    lines=(dist/'SHA256SUMS.txt').read_text(encoding='utf8').splitlines()
    expected={n:d for d,n in (s.split('  ',1) for s in lines) if n!=out.name}
    assert set(expected)=={base+'-source.zip',base+'-Windows-x64.zip','Riftline.html','实机对比.html'}
    for n,h in expected.items():
        assert digest(dist/n)==h,n
    return expected
def inputs():
    old=previous(); target=here/'work'/'source'
    src=dist/(base+'-source.zip')
    assert old[src.name]=='4bad93f6add34e9d1f434479717f9ba9b74d00d40e65b05871be0dd174a37c87'
    assert not target.is_symlink() and not target.is_junction()
    with zipfile.ZipFile(src) as z:
        names=verify_zip(z,target)
        for name in names:
            if name.startswith(('src/', 'assets/', 'third-party/')) or name in ['tools/silhouettes.mjs','package.json','package-lock.json','LICENSE','WEAPON-CREDITS.md','FIELD-CREDITS.md','THIRD_PARTY.md']:
                if (target/name).exists():
                    assert (target/name).read_bytes()==z.read(name),name
                else:
                    z.extract(name,target)
    print('Verified local 3.2.2 source and four existing dist files')
def pack():
    old=previous()
    sources=json.loads((here/'work'/'build.json').read_text(encoding='utf8'))['files']
    assert 'index.html' in sources and all(n.isascii() for n in sources)
    assert all((game/n).resolve().is_relative_to(game) for n in sources)
    if out.exists():
        prev=here/'work'/'last.sha256'
        assert prev.exists() and prev.read_text().strip()==digest(out),'Refusing to replace a different ZIP'
    stage=here/'work'/out.name
    with zipfile.ZipFile(stage,'w',zipfile.ZIP_DEFLATED,compresslevel=8) as z:
        for n in ['index.html',*sorted(set(sources)-{'index.html'})]:
            raw=(game/n).read_bytes()
            assert hashlib.sha256(raw).hexdigest()==sources[n]['sha256']
            item=zipfile.ZipInfo(n,date_time=(2026,12,27,0,0,0))
            item.external_attr=0o100644<<16
            z.writestr(item,raw,compress_type=zipfile.ZIP_DEFLATED,compresslevel=8)
    with zipfile.ZipFile(stage) as z:
        names=verify_zip(z,here/'work'/'check')
        assert names[0]=='index.html' and set(names)==set(sources)
        total=sum(m.file_size for m in z.infolist())
        index=z.getinfo('index.html').file_size
        print('Index',index,'ZIP',stage.stat().st_size,'total',total,'files',len(names))
        assert index<limits['index'] and total<limits['total'] and stage.stat().st_size<limits['total']
    assert out.resolve()==out and not out.is_symlink()
    stage.replace(out)
    sha=digest(out)
    (here/'work'/'last.sha256').write_text(sha+'\n')
    with zipfile.ZipFile(out) as z:
        target=here/'work'/('extracted-'+sha[:14])
        names=verify_zip(z,target)
        if not target.exists():z.extractall(target)
        for n in names:
            assert digest(target/n)==sources[n]['sha256']
        assert sorted(n.relative_to(target).as_posix()for n in target.rglob('*')if n.is_file())==sorted(names)
    report={'version':v,'sha256':sha,'package':out.name,'extracted':target.name,'files':len(names),
            'indexBytes':index,'uncompressedBytes':total,'zipBytes':out.stat().st_size,'limits':limits}
    (here/'work'/'package.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
    print('ZIP verified',sha)
def hashes():
    sums=previous()
    pkg=json.loads((here/'work'/'package.json').read_text())
    report=json.loads((here/'work'/'smoke.json').read_text(encoding='utf8'))
    assert pkg['sha256']==report['sha256']==digest(out) and report['passed']
    sums[out.name]=pkg['sha256']
    text=''.join(d+'  '+n+'\n' for n,d in sums.items())
    (dist/'SHA256SUMS.txt').write_bytes(text.encode('utf8'))
    print('All five SHA-256 entries verified')
if __name__=='__main__':{'inputs':inputs,'pack':pack,'hashes':hashes}[sys.argv[1]]()
