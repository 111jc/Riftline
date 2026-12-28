
"""Standalone event audition samples. None of these cues are loaded by the game."""
import wave,numpy as np
from scipy.signal import butter,sosfilt,resample_poly,fftconvolve
from pathlib import Path
sr=32000
t=np.arange(sr*6//5)/sr
def read(key):
 with wave.open(str(next(Path('assets').glob('music-4.2s-'+key+'.wav')))) as w:
  return resample_poly(np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).mean(axis=1)/32768,2,3)
def save(p,x):
 with wave.open(p,'wb') as w:
  w.setparams((1,2,sr,0,'NONE',''));w.writeframes(np.rint(32766*x).astype('<i2').tobytes())
def bp(y,lo,hi):
 return sosfilt(butter(2,[lo,hi],fs=sr,btype='bandpass',output='sos'),y)
body,glass,ping=map(read,['01c6fd589bfc','1edb331232a6','64476b5edff8'])
with wave.open('assets/music-4.5s-04d1eebec8e8.wav') as w:bolt=resample_poly(np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).mean(axis=1)/32768,2,3)
def sound(event,style,scale):
 rng=np.random.default_rng(403+event*31+style)
 y=np.zeros_like(t)
 def env(start,attack,decay):
  u=np.maximum(0,t-start)
  return (1-np.exp(-(u/attack)**1.8))*np.exp(-u/(decay*scale))
 def raw(a,start,d,attack,rate,amp,lag,low,high,decay):
  z=resample_poly(a[round(start*sr):round((start+d)*sr)],100,round(rate*100))
  z=bp(z,low,high)
  z=z[max(0,np.where(abs(z)>max(abs(z))*.03)[0][0]-round(attack*sr*.55)):]
  end=min(len(z)//4,round(.04*sr));z[-end:]*=np.linspace(1,0,end)
  pos=round(lag*sr);q=np.zeros_like(t)
  q[pos:pos+len(z)]=z/max(abs(z));y[:]+=q*amp*env(lag,attack,decay)
 def ring(hz,amp,dec,lag=.003,a=.0025,end=1,tau=.02):
  u=np.maximum(0,t-lag)
  y[:]+=amp*env(lag,a,dec)*np.sin(np.pi*2*hz*(u*end+(1-end)*tau*(1-np.exp(-u/tau))))
 def dust(lo,hi,amp,lag,dec,a=.0028):
  z=bp(rng.standard_normal(len(t)),lo,hi)
  y[:]+=amp*z/z.std()*env(lag,a,dec)
 def hit(weight):
  if style==0:
   raw(body,.454,.211,.0015,1.09,.92*weight,.001,73,6300,.108)
   raw(body,2.208,.204,.002,.92,.39*weight,.013,720,3900,.085)
   dust(280,1300,.024*weight,.006,.035)
   dust(2800,4200,.021*weight,.004,.017)
   dust(700,2150,.015*weight,.024,.035)
   return
  raw(body,[.449,2.207,.449][style],.26,.0019,[1.01,.86,1.17][style],.57*weight,.001,54,[5500,3550,6450][style],.087)
  dust(340,850,.046*weight,.004,.035)
  dust(120,330,.041*weight,.012,.061,.009)
  dust(960,2640,.045*weight,.003,.018)
  dust(2220,5030,.028*weight,.011,.015)
  raw(body,2.218,.145,.002,1.22,.2*weight,.019,240,4180,.049)
  ring([147,121,173][style],.061*weight,.042,.006,.004,.82)
 def plate():
  raw(ping,[.306,.942,1.727][style],.146,.0012,[.95,.81,.93][style],.38,0,328,8400,.056)
  f=[1810,1490,2030][style]
  for partial,amp,dec in [(1,.14,.083),(1.009,.038,.072),(1.53,.041,.044),(2.22,.043,.038),(3.14,.019,.03)]:
   ring(f*partial,amp,dec,.003,.0019)
  dust(690,2100,.039,.001,.032)
  ring(490,.099,.029,.003,.003,.89)
 def crack():
  # First break and several independently damped bands of smaller fragments.
  raw(glass,.306,.71,.003,[.8,.69,.99][style],.41,.008,550,[5600,4500,6000][style],.318)
  raw(glass,.19,.145,.004,.8,.22,.001,540,4320,.046)
  raw(glass,1.695,.29,.004,.74,.22,.001,305,4250,.144)
  dust(415,940,.07,.002,.044)
  for i in range([13,8,16][style]):
   start=.042+rng.uniform(0,.25)*scale
   freq=rng.uniform(1180,3180)
   ring(freq,.053*np.exp(-start/.21),.031,start,.0016,.996)
  dust(1370,3660,.019,.049,.104,.01)
 def headshot(level=1):
  f=[1260,986,1570][style]
  # A single focused bell with a lower fundamental than the armour and a fast body.
  ring(f,.185*level,.122,.002,.002,1.002)
  ring(f*1.995,.084*level,.056,.003,.003,1.001)
  raw(ping,.309,.145,.0016,.84,.42*level,0,1050,6250,.068)
  ring(f*2.871,.049*level,.045,.002)
  ring(260,.15*level,.037,.003,.002,.7)
  dust(1200,5300,.074*level,.002,.029)
  dust(430,820,.034*level,.005,.052)
 def confirm():
  # One settling impact, damped resonances and a soft latch, never a melody.
  f=[860,420,1130][style]
  if style==2:
   hit(.32)
   start=.074 if event==5 else .028
   dust(96,295,.054,start,.091,.012)
   ring(680,.113,.145,start,.012,.998)
   ring(1357,.041,.092,start,.014,1)
   ring(170,.174,.071,start,.008,.62)
   raw(ping,.942,.147,.004,.82,.21,start,740,3480,.074)
   return
  hit(.52)
  start=.043 if event==4 else .087
  ring(150,.28,.089,start,.007,.55,.049)
  ring(f,[.069,.032,.088][style],.099,start,.007,[.988,.96,1][style],.076)
  ring(f*2.005,.031,.13,start+.003,.008,.995,.062)
  dust(430,1620,.046,start,.058,.006)
  dust(175,340,.069,start,.078,.009)
  raw(ping,1.718,.148,.0019,.69,.39,start-.012,680,5100,.12)
  dust(1100,2440,.021,start+.035,.095,.014)
  raw(ping,2.56,.133,.004,.83,.31,start+.037,360,4450,.075)
  if style==1:
   dust(92,248,.067,start+.039,.098,.016)
   raw(bolt,2.507,.218,.002,.91,.48,start+.019,180,4200,.132)
  if style==2:ring(1440,.042,.153,start+.005,.012)
 if event==0:hit(1)
 if event==1:plate()
 if event==2:crack()
 if event==3:headshot()
 if event==4:confirm()
 if event==5:headshot(.72);confirm()
 ir=bp(rng.normal(size=len(t)),180,3700 if event else 1540)*env(.011,.014,.087 if event<2 else .129)
 y+=fftconvolve(y,ir/np.linalg.norm(ir))[:len(t)]*[.085,.12,.175,.179,.225,.204][event]
 y=bp(y,46,[4100,7900,5380,6160,4800,5170][event])
 y*=np.minimum(1,(t[-1]-t)/.174)**2
 y=.79*np.tanh(y*[.084,.060,.054,.076,.084,.084][event]/(.79*np.sqrt(np.mean(y[:sr//8]**2))))
 assert max(abs(y[-240:]))<.0002
 return y
audio=[]
for scale in [.71,1,1.43]:
 for event in range(6):
  for style in range(3):audio.append(sound(event,style,scale))
save('lab/events.wav',np.concatenate(audio))
save('tests/preview/c3.wav',np.concatenate(audio[18:36:3]))
save('tests/preview/c3b.wav',np.concatenate(audio[19:36:3]))
save('tests/preview/c3c.wav',np.concatenate(audio[20:36:3]))


preview=np.zeros(int(sr*8.8))
for event,at in [(0,.15),(1,1.05),(1,1.24),(1,1.44),(2,2.19),(3,3.47),(4,4.65),(5,5.78),(0,7.16),(1,7.31),(2,7.47),(4,7.71)]:
 i=round(at*sr);z=audio[18+event*3];m=min(len(preview)-i,len(z));preview[i:i+m]+=z[:m]
save('lab/第三轮试听.wav',.91*preview/max(abs(preview)))
