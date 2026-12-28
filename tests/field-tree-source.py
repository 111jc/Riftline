"""Pull only the CC0 source models needed to rebuild offline tree geometry."""
import concurrent.futures, hashlib, json, pathlib, subprocess, sys
root=pathlib.Path('tests/field-tree-source')
models=('island_tree_01','island_tree_02','island_tree_03','tree_small_02','jacaranda_tree','pine_tree_01','fir_tree_01','fern_02')
def get(path,url,meta=None):
    assert url.startswith(('https://api.polyhaven.com/files/','https://dl.polyhaven.org/file/ph-assets/Models/'))
    assert path.resolve().is_relative_to(root.resolve())
    path.parent.mkdir(exist_ok=True,parents=True)
    if not path.exists() or (meta and path.stat().st_size!=meta['size']):
        subprocess.run(['curl.exe','-fsSL','--max-time','142','--connect-timeout','12','--retry','1','-o',str(path),url],check=True)
    if meta: assert hashlib.md5(path.read_bytes()).hexdigest()==meta['md5']
def source(name):
    base=root/name
    path=root/(name+'.json')
    get(path,'https://api.polyhaven.com/files/'+name)
    meta=json.loads(path.read_text())
    data=meta['gltf']['1k']['gltf']
    if '--mask' in sys.argv:
        for key in ('leaves_alpha','twig_alpha'):
            if key in meta:
                a=meta[key]['1k']['jpg']
                get(base/'textures'/(key+'.jpg'),a['url'],a)
    get(base/'asset.gltf',data['url'],data)
    doc=json.loads((base/'asset.gltf').read_text('utf-8'))
    print(name,'MB',round(sum(v['size'] for k,v in data['include'].items())/1048576,2),flush=True)
    for v in doc['meshes']:
        print(' ',v['name'],[(doc['materials'][p['material']]['name'],doc['accessors'][p['indices']]['count']//3) for p in v['primitives']],flush=True)
    if '--geometry' in sys.argv:
        for f,a in data['include'].items():
            if f.endswith('.bin') and name=='fir_tree_01':
                # Only download the third fir. The other LODs and two other
                # full-resolution trees would add another 425 MiB.
                assert a['url'].startswith('https://dl.polyhaven.org/file/ph-assets/Models/')
                p=base/'fir_c.bin'
                first,last=445212268,478462204
                if not p.exists() or p.stat().st_size!=last-first:
                    subprocess.run(['curl.exe','-fsSL','--range',f'{first}-{last-1}','--max-filesize',str(last-first),
                        '--max-time','132','--connect-timeout','12','--retry','1','-o',str(p),a['url']],check=True)
                    assert p.stat().st_size==last-first
            elif name=='fir_tree_01' and 'diff' in f and ('twig' in f or 'bark' in f):get(base/f,a['url'],a)
            elif name!='fir_tree_01' and (f.endswith('.bin') or 'diff' in f or 'nor_gl' in f):get(base/f,a['url'],a)
with concurrent.futures.ThreadPoolExecutor(2) as pool:
    items=[m for m in models if m in sys.argv] or models
    list(pool.map(source,items))
