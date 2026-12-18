"""Render a wordless unison schola, bell peals and original organ recessional.
Run from desktop with Node, Python, numpy, scipy and ffmpeg available."""
import numpy as np, json, subprocess
from scipy.signal import fftconvolve, butter, sosfilt
from pathlib import Path
R=22050
root=Path('client/cantus/schola');root.mkdir(exist_ok=True)
rng=np.random.default_rng(1707)
tracks=json.loads(subprocess.check_output(['node','src/solemnis.cjs']))
import sys
partial='--kyrie' in sys.argv
info=json.loads((root/'tracks.json').read_text()) if partial else {}
def export(key,name,x):
 for channel in range(2):
  t=np.arange(3*R)/R
  ir=sosfilt(butter(2,3600,fs=R,output='sos'),rng.normal(size=len(t))*np.exp(-2*t))
  ir[:800]=0;ir/=np.linalg.norm(ir)
  for delay,v in [(0.029,.31),(.047,.22),(.076,.17)]:ir[int(R*delay)+channel*13]+=v
  x[:,channel]+=fftconvolve(x[:,channel],ir)[:len(x)]*.58
 x[-R:]*=np.linspace(1,0,R)[:,None]
 data=(x*25500/np.max(abs(x))).astype('<i2')
 subprocess.run(['ffmpeg','-loglevel','error','-y','-f','s16le','-ar',str(R),'-ac','2','-i','-','-ar','44100','-b:a','144k','-metadata','title='+name,str(root/(key+'.mp3'))],input=data.tobytes(),check=True)
 info[key]=dict(name=name,duration=len(x)/R)
 print(key,name,len(x)/R,flush=True)
for key,piece in tracks.items():
 if partial and key!='1184':continue
 x=np.zeros((int((piece['total']+3)*R),2),np.float32)
 for j,pan in enumerate([.14,.31,.41,.63,.74,.9]):
  last=0;freq=None;phase=0;detune=rng.normal(0,.037)
  for i,e in enumerate(piece['ev']):
   start=e['t']+.12+rng.normal(0,.013)
   end=e['t']+e['d']+.12
   same=i and e['s']==piece['ev'][i-1]['s'] and start-last<.12
   if same:start=last
   last=end
   dur=end-start
   t=np.arange(round(dur*R))/R
   f=440*2**((e['m']-69+detune+rng.normal(0,.025))/12)
   hz=f*(1+.0038*np.sin(2*np.pi*(4.6+j*.119)*(start+t)))
   if same:hz+=(freq-f)*np.exp(-t/.019)
   freq=f
   a=phase+np.cumsum(hz*(2*np.pi/R));phase=a[-1]%(2*np.pi)
   vowel=e['s']%5
   f1=[540,440,720,360,590][vowel]+(j-3)*12
   f2=[960,1650,1180,860,1450][vowel]+j*15
   y=np.zeros_like(t)
   for h in range(1,18):
    amp=(.17+.86*np.exp(-((h*f-f1)/126)**2)+.48*np.exp(-((h*f-f2)/190)**2)+.26*np.exp(-((h*f-2600)/285)**2))/h**.7
    y+=amp*np.sin(h*a)
   linked=i+1<len(piece['ev']) and piece['ev'][i+1]['s']==e['s'] and piece['ev'][i+1]['t']-e['t']-e['d']<.09
   if not same:y*=np.minimum(1,t/.077)
   if not linked:y*=np.minimum(1,(dur-t)/.105)
   y*=.81+.12*np.sin(start*1.7)+.055*np.sin(start*4)
   idx=round(start*R)
   x[idx:idx+len(t)]+=y[:,None]*np.sqrt([1-pan,pan])
 export(key,piece['name'],x)
if partial:
 (root/'tracks.json').write_text(json.dumps(info,indent=2));sys.exit()
for key,starts in [('bells',[0,.86,1.72]),('chime',[0])]:
 x=np.zeros((6*R,2))
 for start in starts:
  for f in [1180,1476,1770]:
   t=np.arange(4*R)/R
   for mul,v in [(1,1),(2.01,.48),(2.73,.27),(3.85,.17)]:
    y=v*np.sin(t*2*np.pi*mul*(f+rng.normal(0,3)))*np.exp(-t*1.5*mul)*np.minimum(t*600,1)
    i=int(R*(start+rng.uniform(0,.04)))
    x[i:i+len(y)]+=y[:,None]*[.4,.66]
 export(key,'Sanctuary bells',x)
x=np.zeros((R*36,2))
for i,(b,m,t,s) in enumerate([(36,55,64,72),(43,59,62,71),(45,60,64,69),(40,59,64,67),(41,57,60,69),(38,57,62,65),(43,55,62,67),(36,55,64,72),(41,60,65,69),(43,59,62,71),(45,60,64,72),(40,59,64,76),(41,60,65,74),(38,57,65,74),(43,59,62,71),(36,55,64,72)]):
 for n,note in enumerate([b,m,t,s]):
  time=np.arange(int(R*(1.88 if i<15 else 3.3)))/R
  f=440*2**((note-69)/12)
  y=sum(np.sin(time*f*h*2*np.pi)*amp for h,amp in [(1,1),(2,.38),(3,.19),(4,.13),(6,.055)])
  y*=np.minimum(1,time/.06)*np.minimum(1,(time[-1]-time)/.14)
  idx=2*i*R
  x[idx:idx+len(y)]+=y[:,None]*[.75-.13*n,.34+.15*n]
export('organ','In luce · original organ voluntary',x)
(root/'tracks.json').write_text(json.dumps(info,indent=2))
