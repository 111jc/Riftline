
"""Pack left hand from MakeHuman hm08 using its CC0 default rig.
Inputs (not used at run time) in tests/actor-out:
https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/3dobjs/base.obj
https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/rigs/default.mhskel
https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/rigs/default_weights.mhw
"""
from pathlib import Path
import numpy as np, json, base64
root=Path(__file__).resolve().parents[1]
data=root/'tests/actor-out'
def source(f):return (data/f).read_text('utf8')
rig=json.loads(source('default.mhskel'))
weights=json.loads(source('default_weights.mhw'))
assert rig['license']==weights['license']=='CC0'
v=[];faces=[];group=''
for l in source('base.obj').splitlines():
 if l.startswith('v '):v.append(list(map(float,l.split()[1:4])))
 if l.startswith('g '):group=l[2:].strip()
 if l.startswith('f ') and group=='body':faces.append([int(u.split('/')[0])-1 for u in l.split()[1:]])
v=np.array(v)
def P(name,k='head'):return v[rig['joints'][rig['bones'][name+'.L'][k]]].mean(0)
def unit(d):return d/np.linalg.norm(d)
w=P('wrist')
z=unit(np.mean([P('finger%d-1'%k) for k in range(2,6)],0)-w)
y=unit(np.cross(z,P('finger2-1')-P('finger5-1')))
x=np.cross(y,z)
m=np.array([x,y,z]).T
V=(v-w)@m*100
bones=['wrist']+['metacarpal%d'%i for i in range(1,5)]+['finger%d-%d'%(i,j) for i in range(1,6) for j in range(1,4)]
W=np.zeros((len(v),len(bones)))
for j,n in enumerate(bones):
 for i,t in weights['weights'][n+'.L']:W[i,j]=t
for i,t in weights['weights']['lowerarm02.L']:W[i,0]+=t
faces=[f for f in faces if min(V[i,2] for i in f)>-34 and all(W[i].sum()>.5 for i in f)]
ids=sorted(set(i for f in faces for i in f));idx={n:j for j,n in enumerate(ids)}
tris=[[idx[f[0]],idx[f[j]],idx[f[j+1]]] for f in faces for j in range(1,len(f)-1)]
V=V[ids];W=W[ids]
assert np.max(abs(V))<200
A=np.array([[((P(n,k)-w)@m*100) for k in ('head','tail')] for n in bones])
links=[set() for _ in ids]
for tri in tris:
 for i in tri:links[i].update(tri)
# Fill shallow fingernail grooves and leave the arc of the knuckles intact.
for _ in range(2):
 mid=np.array([np.mean(V[list(k)],0) for k in links])
 V+=(mid-V)*np.clip((V[:,2:3]-100)/48,.06,.44)
# Feather the fabric across joint creases.
for _ in range(2):
 W=W*.68+np.array([np.mean(W[list(k)],0) for k in links])*.32
bone=np.argsort(-W,1)[:,:4]
mass=np.take_along_axis(W,bone,1)
mass=np.rint(mass/mass.sum(1)[:,None]*255).astype('i4')
mass[:,0]+=255-mass.sum(1)
def encode(a,ty):return "'"+base64.b64encode(np.asarray(a,dtype=ty).tobytes()).decode()+"'"
out='''// Derived from the CC0 MakeHuman hm08 left hand, skin weights and 20 bones.
// Data Collection AB, Joel Palmius, Jonas Hauquier, Manuel Bastioni.
// Rebuild and exact sources: tests/pack-glove.py
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
'''
out+='export const rest=new Int16Array(decode('+encode(np.rint(V*100),'<i2')+').buffer);\n'
out+='export const bind='+json.dumps(A.round(3).tolist(),separators=(',',':'))+';\n'
out+='export const tri=new Uint16Array(decode('+encode(tris,'<u2')+').buffer);\n'
out+='export const skin=decode('+encode(np.hstack([bone,mass]),'u1')+');\n'
(root/'src/op-glove-data.js').write_text(out,encoding='utf8')
print('glove',len(V),len(tris),len(out),V.min(axis=0),V.max(axis=0))

