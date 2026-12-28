"""Bake dry 48 kHz impact one-shots. The packaged WAV is sufficient to build."""
import wave
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt,resample_poly
root=Path(__file__).resolve().parents[2]
rate=48000
def take(code):
 with wave.open(str(next((root/'assets').glob('*'+code+'.wav')))) as f:
  assert f.getframerate()==rate and f.getsampwidth()==2
  return np.frombuffer(f.readframes(f.getnframes()),'<i2').reshape(-1,f.getnchannels()).mean(1)/32768
def save(p,x):
 with wave.open(str(p),'wb') as f:
  f.setparams((1,2,rate,0,'NONE',''));f.writeframes(np.rint(x*32767).astype('<i2').tobytes())
bag,plate,bolt=map(take,['560c780269f9','74839c18a402','04d1eebec8e8'])
clips=[]
for kind in ('bodyHit','plate','crack','crit','down','finish'):
 for j in range(3):
  y=np.zeros(19200)
  def layer(a,t,d,start,gain,speed,lo=50,hi=12000):
   z=a[round(t*rate):round((t+d)*rate)]
   z=resample_poly(z,100,round(speed*[1,.94,1.065][j]*100))
   z=sosfilt(butter(2,[lo,hi],fs=rate,btype='bandpass',output='sos'),z)
   z=z[max(0,np.nonzero(abs(z)>abs(z).max()*.045)[0][0]-30):]
   z[:30]*=np.linspace(0,1,30);m=min(720,len(z)//3);z[-m:]*=np.linspace(1,0,m)
   n=round(start*rate);z=z[:len(y)-n];y[n:n+len(z)]+=z*gain/max(abs(z))
  kill=kind in ('down','finish')
  head=kind in ('crit','finish')
  hard=kind in ('plate','crack')
  layer(bag,.199 if j!=1 else 2.58,.215,.002,.73 if not hard else .46,.89 if kill else 1.13)
  layer(plate,.46,.084 if not hard else .22,0,.29 if not (hard or head) else .72,1.22 if head else .89,520,5200 if kind=='bodyHit' else 12000)
  if hard:layer(bolt,.754,.058,.012,.52,1.1,310,8200)
  if kind=='crack':
   layer(plate,.47,.23,.036,.56,1.19,900)
   layer(plate,.55,.217,.092,.21,.82,1250)
  if head:
   layer(bolt,2.619,.103,.011,.68,1.18,680,14800)
   layer(plate,.509,.13,.031,.19,1.16,1450)
  if kill:
   layer(bag,2.58,.22,.056,.78,.69,38,1150)
   layer(bolt,2.506,.22,.055,.73,.94 if head else .83,165,8100)
   layer(plate,.47,.117,.058,.37,.68,380,5500)
  y=np.tanh(1.6*y);y*=.91/max(abs(y));clips.append(y)
save(root/'assets/impacts.wav',np.concatenate(clips))
