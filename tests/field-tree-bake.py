"""Generate compact geometry from Poly Haven models. All source assets CC0.
Run tests/field-tree-source.py --geometry --mask island_tree_02 fern_02 fir_tree_01 first."""
import base64, json, pathlib, sys, math
import numpy as np
sys.path.insert(0,'tests/stone/packages')
import fast_simplification as fs
root=pathlib.Path('tests/field-tree-source')
def asset(name,index=-1):
    base=root/name;doc=json.loads((base/'asset.gltf').read_text('utf-8'))
    target=doc['meshes'][index]
    fir=name=='fir_tree_01'
    buf=(base/('fir_c.bin' if fir else name+'.bin')).read_bytes()
    def read(idx):
        a=doc['accessors'][idx];v=doc['bufferViews'][a['bufferView']]
        n={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
        size={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}[a['componentType']]
        start=v.get('byteOffset',0)+a.get('byteOffset',0)-(445212268 if fir else 0)
        return np.frombuffer(buf,dtype=size,count=n*a['count'],offset=start).reshape((-1,n))
    def mesh(p):
        attrs=p['attributes'];pos=read(attrs['POSITION']);uv=attrs.get('TEXCOORD_0')
        return pos,read(attrs['NORMAL']),read(uv) if uv is not None else pos[:,:2],read(p['indices']).reshape((-1,3))
    return [mesh(p) for p in target['primitives']]

def inspect():
    tree=asset('island_tree_02')
    for p,n,u,i in tree:
        print('mesh',len(p),len(i),p.min(0),p.max(0),u.min(0),u.max(0))
    p,n,u,i=tree[1]
    print(p[:7],u[:7],i[:8])
    print('indexed',np.amax(i.reshape((-1,24)),axis=1)[:14],np.amax(i.reshape((-1,24)),axis=1)[-6:])
    for j in range(9):
        p=tree[0][0];section=p[(p[:,1]>=j*.25)&(p[:,1]<j*.25+.11)]
        print(j,section.mean(0),section.std(0))
    if (root/'fir_tree_01'/'fir_c.bin').exists() and (root/'fir_tree_01'/'fir_c.bin').stat().st_size==33249936:
        fir=asset('fir_tree_01')
        for p,n,u,i in fir:print('fir',len(p),len(i),p.min(0),p.max(0),u.min(0),u.max(0))
if __name__=='__main__' and '--inspect' in sys.argv:
    inspect();sys.exit()
rng=np.random.default_rng(6927)
UP=np.array([0.,1.,0.])
def unit(v):
    return v/max(1e-9,np.linalg.norm(v))
def weld(part,n):
    p,_,u,i=part
    pts,match=np.unique(np.round(p,5),axis=0,return_inverse=True)
    p,f=fs.simplify(np.array(pts,dtype=np.float64),np.array(match.reshape(-1)[i],dtype=np.int32),target_count=n)
    return p,f
def enc(arr):
    return base64.b64encode(np.ascontiguousarray(arr).tobytes()).decode()
class Geo:
    def __init__(self):
        self.v=[];self.i=[];self.lods=[]
    def points(self,points,faces,tint,uv=None):
        k=len(self.v)
        C=np.broadcast_to(tint,(len(points),))
        if uv is None:uv=np.full((len(points),2),-1.)
        for v,tex,c in zip(points,uv,C):self.v.append([*v,*tex,c])
        for tri in faces:self.i.extend([k+int(x) for x in tri])
    def rod(self,a,b,r,shade=.85):
        d=b-a
        x=unit(np.cross(d,UP if abs(d[1])<np.linalg.norm(d)*.9 else [1.,0.,0.]))*r
        y=unit(np.cross(d,x))*r
        v=[]
        for p,k in ((a,1),(b,.29)):
            v.extend((p+x*k,p+(-.5*x+.866*y)*k,p-(.5*x+.866*y)*k))
        self.points(v,[[0,1,3],[3,1,4],[1,2,4],[4,2,5],[2,0,5],[5,0,3]],shade)
    def finish(self):
        v=np.asarray(self.v)
        assert np.isfinite(v).all() and len(v)<65534
        data=np.rint(np.clip(v*([16000]*3+[14000]*3),-32767,32767)).astype('<i2')
        i=np.asarray(self.i,dtype='<u2')
        print(len(v),'vertices',len(i)//3,'tris',self.lods,'ranges',v.min(0),v.max(0))
        return {'v':enc(data),'i':enc(i),'lod':self.lods}
def taller(p):
    x,y,z=np.copy(p).T
    f=y/3.39
    lean=np.clip(y/2.15,0,1)
    lean=lean*lean*(3.-2.*lean)
    x=(x+.081*lean)*.216
    z=(z-.919*lean)*.216
    # Lift the crown above the head while retaining the original branch forks.
    y=f+.364*f*(1-f)
    return np.stack((x,y,z),axis=1)
def leafSamples(src):
    p,n,u,i=src
    assert not np.any(i//21!=np.repeat(np.arange(len(p)//21),24)[:,None])
    p=taller(p).reshape((-1,21,3));u=u.reshape((-1,21,2))
    return p,u,p[:,15]
def canopy(small=False):
    tree=asset('island_tree_02')
    coords,uvs,centres=leafSamples(tree[1])
    out=Geo()
    if not small:
        p,f=weld(tree[0],832);p=taller(p)
        out.points(p,f,np.clip(.54+p[:,1]*1.67,.54,1.05))
        cloud=centres
        count=117
    else:
        count=11
        cloud=(centres-[0,.74,0])*[1.33,1.64,1.33]+[0,.578,0]
        p=np.asarray([[0,.03,0],[.043,.212,-.044],[.024,.37,.133],[-.083,.452,.061]])
        out.rod(p[0],p[1],.037)
    # Subsample the measured crown by leaf-density strata; every bundle
    # remains connected to either a surviving limb or a new tapering twig.
    sites=cloud[rng.choice(len(cloud),count,replace=False)].copy()
    subset=cloud[::6]
    for _ in range(8):
        dist=((subset[:,None,:]-sites[None,:,:])**2).sum(2)
        idx=dist.argmin(1)
        for i in range(count):
            if np.any(idx==i):sites[i]=subset[idx==i].mean(0)
    groups=[]
    for j,s in enumerate(sites):
        if not small:s[1]=min(.879,s[1])
        near=p[((p-s)**2).sum(1).argmin()]
        if not small:
            out.rod(near,s,.0073)
        else:
            out.rod(p[j%4],s,.016)
        nearLeaves=np.argpartition(((cloud-s)**2).sum(1),72)[:72]
        rng.shuffle(nearLeaves)
        shade=rng.uniform(.76,1.25)*(.53+s[1]*.621)
        groups.append((s,nearLeaves,shade))
    for k in range(17 if not small else 10):
        for j,(s,ls,shade) in enumerate(groups):
            n=ls[k];source=coords[n];tex=uvs[n][[16,2,15,3,20]]
            angle=j*1.633+k*2.39995
            a=np.array([math.sin(angle),.53-k%7*.181,math.cos(angle)])
            along=unit(.62*a+.62*unit(source[20]-source[16])+.23*UP)
            side=unit(source[3]-source[2]);side=unit(side-along*np.dot(side,along))
            normal=unit(np.cross(along,side))
            length=rng.uniform(.051,.09)*(1.64 if small else 1.)
            full=length*(1.08 if k<6 else .84)
            width=full*rng.uniform(.29,.431)
            mid=s+along*.498*full+UP*full*.167
            tip=s+along*full-UP*.115*full
            left=mid+side*width+normal*full*.094
            right=mid-side*width+normal*full*.093
            col=rng.uniform(.76,1.21)*shade
            uv=tex*1.147-tex[2]*.147
            out.points([s,left,right,tip],[[0,1,2],[1,3,2]],col*np.array([.68,1,.93,1.17]),uv[[0,1,3,4]])
        if k in ([4,6,9] if small else [6,10,16]):out.lods.append(len(out.i))
    return out.finish()

def pine():
    src=asset('fir_tree_01')
    out=Geo()
    def scale(p):
        x,y,z=np.copy(p).T
        f=y/14.43
        return np.stack((x*.082,f-.536*f*(1-f),z*.082),axis=1)
    for ix,n in ((3,286),(2,102)):
        p,f=weld(src[ix],n);out.points(scale(p),f,.96)
    # Real twig extents define the cone asymmetry and the droop of each bough.
    twigs=scale(src[1][0][::37])
    r=np.linalg.norm(twigs[:,::2],axis=1);theta=np.arctan2(twigs[:,0],twigs[:,2])
    tips=[]
    for i in range(74):
        f=i/74.;a=i*2.4
        y=.302+f*.687
        angular=np.abs(np.arctan2(np.sin(a-theta),np.cos(a-theta)))
        candidates=(angular<.33)&(np.abs(twigs[:,1]-y)<.109)
        extent=np.percentile(r[candidates],91) if candidates.any() else .09
        extent=(.52*extent+.48*(1-f)*.258)*rng.uniform(.87,1.17)
        forward=np.array([math.sin(a),0,math.cos(a)])
        side=np.array([forward[2],0,-forward[0]])
        start=UP*y
        end=start+forward*extent-UP*extent*rng.uniform(.164,.45)
        out.rod(start,end,.0044)
        tips.append((start,end,side,extent))
    for i in range(12):
        for j,(a,b,side,L) in enumerate(tips):
            s=1 if i%2 else -1
            n=[.29,.42,.66,.58,.834,.78,.125,.21,.51,.67,.91,.96][i]
            base=a+(b-a)*n
            d=unit(b-a)
            length=L*math.sqrt(1-n)*rng.uniform(.531,.844)
            y=np.cross(d,side)
            if y[1]<0:y=-y
            tip=base+d*length*.62+side*length*.683*s+UP*length*rng.uniform(-.31,.12)
            mid=base+(tip-base)*.54+y*length*.128
            across=unit(np.cross(tip-base,y))*length*rng.uniform(.24,.42)
            c=rng.uniform(.72,1.36)
            pts=[base,mid+across,mid,mid-across,tip]
            uv=[[.795,.842],[.653,.666],[.805,.651],[.972,.651],[.833,.431]]
            out.points(pts,[[0,1,2],[0,2,3],[1,4,2],[2,4,3]],c*np.array([.43,.87,1,.77,1.07]),uv)
            if (i+j)%3==0:
                out.points([mid+UP*.003,tip+UP*.001,mid-across+UP*.003],[[0,1,2]],c,[[1.805,.651],[1.833,.431],[1.972,.651]])
        if i in [5,8,11]:out.lods.append(len(out.i))
    return out.finish()

def fern():
    p,n,uv,i=asset('fern_02',2)[0];out=Geo()
    q,f=fs.simplify(np.array(p,dtype=float),np.array(i,dtype=np.int32),target_count=254)
    nearest=(((q[:,None,:]-p[None,:,:])**2).sum(2)).argmin(1)
    out.points(q/.307,f,np.clip(.76+q[:,1]*.92,.6,1.08),uv[nearest])
    out.lods=[len(out.i)]*3
    return out.finish()

def ridge():
    # Small 3D crown for the unplayable strip beyond the snow boundary.
    out=Geo()
    out.rod(np.zeros(3),UP*.96,.021)
    for j in range(56):
        t=j/56.
        v=j*2.4
        f=np.array([math.sin(v),0.,math.cos(v)])
        side=np.array([f[2],0.,-f[0]])
        h=.21+t*.78;r=(.028+(1-t)*.212)*rng.uniform(.67,1.13)
        root=UP*h
        tip=root+f*r-UP*r*.31
        m=root+f*.61*r
        out.points([root,m+side*r*.328,tip,m-side*r*.317,m+UP*r*.09],
            [[0,1,4],[1,2,4],[2,3,4],[3,0,4]],[.29,.86,.71,.82,1.09],
            [[.07,.03],[.11,.41],[.61,.82],[.19,.37],[1.21,.1]])
    out.lods=[len(out.i)]*3
    return out.finish()

def encoded(name,file):
    src=root/name/'textures'/(name+file+'_diff_1k.jpg')
    data=src.read_bytes()
    typ='png' if data[:4]==b'\x89PNG' else 'jpeg'
    return 'data:image/'+typ+';base64,'+base64.b64encode(data).decode()
def save():
    shapes={'broad':canopy(),'scrub':canopy(True),'fir':pine(),'fern':fern(),'ridge':ridge()}
    scans={'leaf':encoded('island_tree_02','_leaves'),'bark':encoded('island_tree_02',''),
      'fir':encoded('fir_tree_01','_bark'),'fern':encoded('fern_02','')}
    for tree,key in (('fir_tree_01','twig_alpha'),('island_tree_02','leaves_alpha')):
        scans[key]='data:image/jpeg;base64,'+base64.b64encode((root/tree/'textures'/(key+'.jpg')).read_bytes()).decode()
    text='// Geometry and leaf/bark scans adapted from Poly Haven (CC0).\n'
    for a in ('island_tree_02','fir_tree_01','fern_02'):text+='// https://polyhaven.com/a/'+a+'\n'
    text+='// Rebuild with tests/field-tree-bake.py\n'
    text+='export const plants='+json.dumps(shapes,separators=(',',':'))+';\n'
    text+='export const scans='+json.dumps(scans,separators=(',',':'))+';\n'
    pathlib.Path('src/field-tree-data.js').write_text(text,encoding='utf-8')
if __name__=='__main__':save()
