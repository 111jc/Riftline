
"""Build audition-only impacts. Frequency-dependent decays with pressure and room tails."""
import wave, numpy as np
from scipy.signal import butter,sosfilt,resample_poly,fftconvolve
from pathlib import Path
R=24000
def read(p):
 with wave.open(str(p)) as f:
  return resample_poly(np.frombuffer(f.readframes(f.getnframes()),'<i2').reshape(-1,f.getnchannels()).mean(axis=1)/32768,R//1000,f.getframerate()//1000)
def save(p,x):
 with wave.open(p,'wb') as f:
  f.setparams((1,2,R,0,'NONE',''))
  f.writeframes((np.clip(x,-1,1)*32766).astype('<i2').tobytes())
def bp(y,lo,hi):return sosfilt(butter(2,[lo,hi],fs=R,btype='bandpass',output='sos'),y)
bank=read('assets/impacts.wav').reshape(6,3,-1)
# Top and body frequency, tone gain, grit, dry Foley, room gain, tail scale, onset, broad resonance
color=[
(1070,192,.205,.52,.09,.23,1,.0028,1020),
(398,123,.322,.39,.32,.27,1.06,.0048,370),
(1660,222,.165,.48,.25,.21,.84,.002,1820),
(550,204,.265,.59,.045,.165,.82,.0032,1420),
(2190,285,.128,.49,.295,.31,1.02,.0031,2840),
(740,173,.135,.32,.455,.16,.76,.003,660),
(860,146,.233,.49,.16,.235,.96,.0026,730),
(620,249,.142,.33,.28,.27,1.22,.006,540),
(1210,204,.216,.43,.105,.246,1.17,.0026,1350),
(453,105,.292,.53,.27,.37,1.22,.005,320)]
def synth(n,k,length):
 rng=np.random.default_rng(1597+n*13+k)
 top,base,g,h,foley,room,dur,attack,res=color[n]
 kill=k>=4;head=k in [3,5];shield=k in [1,2];broken=k==2
 top*=1.17 if head else 1.39 if shield else 1
 base*=.83 if kill else 1.05 if head else 1
 dur*=length*(1.08 if kill else .88 if broken else .75)
 T=np.arange(R*11//10)/R
 y=np.zeros_like(T)
 def env(d,lag=0,a=attack):
  t=np.maximum(0,T-lag)
  return (1-np.exp(-(t/a)**1.7))*np.exp(-t/(d*dur))
 def ring(f,lo,amp,d,lag=0,tau=.019,rise=attack):
  t=np.maximum(0,T-lag)
  y[:]+=np.sin(2*np.pi*(lo*t+(f-lo)*tau*(1-np.exp(-t/tau))))*amp*env(d,lag,rise)
 def grit(lo,hi,amp,d,lag=0,a=attack):
  z=bp(rng.standard_normal(len(y)),lo,hi)
  y[:]+=z*env(d,lag,a)*amp/z.std()
 def sample(i,rate,level,lag=0,hz=7000):
  z=bp(resample_poly(bank[i,n%3],100,round(rate*100)),95,hz)
  u=np.zeros_like(T);s=round(lag*R)
  u[s:s+len(z)]=z
  y[:]+=u*level*env(.089,lag,.0033)
 ring(base*1.32,base*.61,g,.053)
 ring(top,top*(.67 if n not in [0,8] else .56),g*.63,.026,0,.017)
 grit(290,820,h*.26,.041)
 grit(1580,5400,h*.244,.022,.004)
 grit(res*.74,res*1.28,.033,.089,.007,.012)
 sample(1 if shield else 3 if head else 0,1 if n!=1 else .84,foley)
 if n in (0,8):
  ring(1850 if shield else 1060,665,.102,.04,.008,.032)
  grit(1900,2720,.054,.047,.009)
 if n==1:grit(77,281,.094,.073,.012)
 if n==2:sample(3,1.13,.26,.022)
 if n==3:grit(3480,5200,.056,.032,.006)
 if n==4:sample(2,.92,.19,.027)
 if n==5:grit(1300,3000,.089,.025,.006)
 if n==6:ring(592,275,.124,.045,.049)
 if n==7:grit(540,1320,.043,.102,.006,.01)
 if n==8:ring(682,840,.041,.055,.023,.026)
 if n==9:grit(75,550,.073,.067,.016)
 if n in (2,4,7):y*=.62
 if n==2:grit(4100,7100,.055,.063,.012,.006)
 if n==4:grit(3100,7400,.071,.074,.015,.007)
 if n==7:
  ring(390,251,.14,.056,.008,.065)
  grit(900,2400,.012,.135,.032,.028)
 if shield:
  ring(2040,1510,.071,.049,.009)
  grit(2400,6950,.075,.037)
 if head:
  ring(2370,1890,.073,.041,.009)
  grit(4500,8700,.075,.034)
 if broken:
  sample(2,1.07,.32,.027)
  for i in range(3):grit(1720+i*690,5200+i*790,.052-i*.008,.041,.053+.026*i)
 if kill:
  common=np.copy(y);y*=0
  ring(140,67,.25,.083,.033,.026,.008)
  grit(140,660,.088,.076,.043,.008)
  grit(1600,3020,.082,.048,.058,.005)
  ring(top*.83,top*.75,.074,.058,.063,.046)
  if n in (0,8):ring(1280,1700,.111,.061,.072,.074)
  if n in (2,5,6,9):sample(4,1.06,.38,.025)
  if n==6:grit(900,2200,.08,.044,.112)
  if head:grit(2850,5650,.063,.077,.037,.013)
  y*= [1,.68,.42,.5,.47,.53,.88,.24,.78,1.18][n]
  y+=common
  if n==2:ring(2170,1960,.072,.095,.051,.008,.003)
  if n==3:ring(1210,765,.115,.057,.053,.047,.004)
  if n==4:grit(3320,6200,.076,.093,.06,.005)
  if n==5:sample(0,.85,.41,.044)
  if n==6:ring(880,700,.104,.079,.122,.021,.006)
  if n==7:ring(533,332,.065,.094,.071,.049,.006)
  if n==8:ring(1840,2120,.067,.054,.11,.028,.007)
  if n==9:grit(65,210,.14,.137,.054,.024)
 # Dense early reflections decay faster at high frequencies. No cut at a fixed gate.
 ir=bp(rng.standard_normal(len(y)),140,2300)*env(.149,.012,.016)
 ir+=bp(rng.standard_normal(len(y)),2450,5900)*env(.044,.013,.008)*.32
 y+=fftconvolve(y,ir/np.linalg.norm(ir))[:len(y)]*room*.75
 y+=bp(rng.standard_normal(len(y)),155,1950)*env(.153,.029,.046)*.068
 y=bp(y,45,10300)
 y*=np.minimum(1,(T[-1]-T)/.17)**2
 target=(.079 if kill else .073)*(.74 if n==7 else 1)
 y=.8*np.tanh(y*target/(.8*(np.mean(y[:3600]**2)**.5)))
 assert np.max(abs(y[-120:]))<.00015 and np.max(abs(y[2500:4100]))>.004
 return y
allcues=[];review=[]
for t in [.72,1,1.44]:
 for s in range(10):
  for k in range(6):
   y=synth(s,k,t)
   allcues.append(y)
   if t==1 and k==5:review.append(y)
save('lab/tails.wav',np.concatenate(allcues))
save('tests/preview/tails-check.wav',np.concatenate(review))

