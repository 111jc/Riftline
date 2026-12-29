"""Read-only image metrics. Run after asset-frames.mjs. Python + OpenCV + NumPy."""
from pathlib import Path
import os, json, csv, sys
import cv2
import numpy as np

cv2.setNumThreads(1)
folder=Path(sys.argv[1] if len(sys.argv)>1 else os.getenv('V4_FRAMES','tests/v4-output/assets/final'))
data=json.loads((folder/'frames.json').read_text(encoding='utf-8'))
def pixels(layer):
    im=cv2.imdecode(np.fromfile(folder/layer['filename'],dtype=np.uint8),cv2.IMREAD_UNCHANGED)
    assert im.ndim==3 and im.shape[2]==4,layer['filename']
    return im[:,:,:3].astype(np.float32),im[:,:,3]>=128

def blur(x):
    return cv2.GaussianBlur(x,(11,11),1.5)
def ssim(x,y,m):
    a=cv2.cvtColor(x,cv2.COLOR_BGR2GRAY)
    b=cv2.cvtColor(y,cv2.COLOR_BGR2GRAY)
    ma=blur(a);mb=blur(b)
    cov=blur(a*b)-ma*mb
    va=blur(a*a)-ma*ma
    vb=blur(b*b)-mb*mb
    f=(2*ma*mb+6.5025)*(2*cov+58.5225)
    g=(ma*ma+mb*mb+6.5025)*(va+vb+58.5225)
    return (f/g)[m].mean()

rows=[]
for entry in data['views'].values():
    layers=entry['layers'];a,mask=pixels(layers['original'])
    for lod,layer in layers.items():
        if lod=='original':continue
        b,mask2=pixels(layer)
        inside=cv2.erode((mask&mask2).astype(np.uint8),np.ones((11,11),np.uint8))>0
        count=inside.sum()
        if count<250:raise ValueError('Invalid framing '+str(entry))
        delta=np.abs(a[inside]-b[inside])
        iou=(mask&mask2).sum()/(mask|mask2).sum()
        rows.append(dict(base=entry['base'],part=entry['view'],lod=lod,
                         width=a.shape[1],height=a.shape[0],pixels=count,iou=round(float(iou),6),
                         mae=round(float(delta.mean()),4),p95=round(float(np.percentile(delta.mean(1),95)),3),
                         ssim=round(float(ssim(a,b,inside)),6)))
with (folder/'metrics.csv').open('w',encoding='utf-8',newline='') as fp:
    writer=csv.DictWriter(fp,fieldnames=rows[0].keys());writer.writeheader();writer.writerows(rows)
for r in rows:
    if r['lod']=='near':print('{base} {part:12} {lod:4}  IoU={iou:.5f}  MAE={mae:.3f}  P95={p95:5.2f}  SSIM={ssim:.5f}'.format(**r))
for lod in ('near','mid','far'):
    for mode in ('full','detail'):
        subset=[r for r in rows if r['lod']==lod and (r['part'] in ('front','side','back','stride','jump','prone','crouch'))==(mode=='full')]
        if not subset:continue
        print(lod,mode,len(subset),{k:round(float(np.mean([r[k] for r in subset])),5) for k in ('iou','mae','p95','ssim')})

