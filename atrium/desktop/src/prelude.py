"""Original instrumental meditation. Render with NumPy, SciPy, and ffmpeg."""
import numpy as np
from scipy.signal import fftconvolve,butter,sosfilt
from scipy.io.wavfile import write
import subprocess
R=32000; beat=.77; rng=np.random.default_rng(19)
# Bass, tenor, alto, soprano. The upper voices delay cadences above the bass.
chords=[
(38,57,65,74),(36,57,64,72),(34,58,62,74),(33,57,64,73),
(38,57,65,74),(41,57,60,69),(43,58,62,70),(40,55,61,69),
(41,57,62,69),(36,55,64,67),(38,53,62,65),(33,52,61,64),
(34,53,62,65),(31,55,58,67),(33,52,61,69),(38,53,57,65),
(43,55,62,70),(41,57,60,69),(40,55,58,67),(33,57,61,69),
(38,57,62,65),(34,53,62,70),(31,55,62,70),(33,52,61,69),
(38,57,62,65),(38,57,66,69)]
out=np.zeros((int((len(chords)*4*beat+4)*R),2),np.float32)
def note(start,dur,key,kind,vol,pan):
 t=np.arange(int((dur*beat+.18)*R))/R
 f=440*2**((key-69+rng.normal(0,.019))/12)
 phase=2*np.pi*f*t+.055*np.sin(2*np.pi*(4.9+rng.normal(0,.2))*t)
 spec={'reed':[1,.5,.39,.21,.08,.13,.05],'bow':[1,.67,.4,.26,.19,.14,.1,.06],'bass':[1,.81,.39,.16,.1],'voice':[1,.4,.21,.1,.05]}[kind]
 if kind=='voice':
  form=[(510,115),(1080,130),(2530,250)]
  spec=[(.11+sum(np.exp(-((f*h-c)/w)**2) for c,w in form))/h**.43 for h in range(1,17)]
 y=sum(a*np.sin(phase*h) for h,a in enumerate(spec,1))
 a=.13 if kind=='voice' else .032
 y*=np.minimum(1,t/a)*np.minimum(1,(t[-1]-t)/.22)*vol*(.9+.1*np.sin(t*3))
 k=int((.1+start*beat)*R);out[k:k+len(y),0]+=y*(1-pan);out[k:k+len(y),1]+=y*pan
for i,c in enumerate(chords):
 b,t,a,s=c;start=i*4;v=.76+.17*np.sin(i*.75)
 note(start,4,b,'bass',.41,.49)
 for j in range(4 if i<24 else 1):note(start+j,.78 if i<24 else 4,b+12,'bass',.18,.54)
 for j in range(16 if i<24 else 1):
  note(start+j/4,.22 if i<24 else 4,[t,a,t+12,a][j%4],'bow',.13*v,.23)
 for j,key in enumerate((a,s)):
  prev=chords[i-1][j+2]
  if i and abs(prev-key)<=2 and prev!=key:
   note(start,1.1,prev,'reed',.135,.65+j*.16);note(start+1,3,key,'reed',.14,.65+j*.16)
  else:note(start,4,key,'reed',.14,.65+j*.16)
 if i>=4:
  for j,key in enumerate([b+12,t,a,s]):
   for k in range(3):
    delay=(3-j)*.4 if i in (4,12,16) else 0
    note(start+delay,3.93-delay,key,'voice',.21*v,.14+j*.21+rng.normal(0,.04))
for i in range(2):
 x=rng.normal(size=R*3)*np.exp(-np.arange(R*3)/R*2.1)
 x=sosfilt(butter(2,3800,fs=R,output='sos'),x);x/=np.linalg.norm(x)
 out[:,i]+=fftconvolve(out[:,i],x)[:len(out)]*.41
out[-R*2:]*=np.linspace(1,0,R*2)[:,None]
write('/tmp/vesper.wav',R,(out/np.max(abs(out))*28600).astype('int16'))
subprocess.run(['ffmpeg','-loglevel','error','-y','-i','/tmp/vesper.wav','-ar','44100','-b:a','192k','-metadata','title=Ad Vesperam','client/cantus/Ad-Vesperam.mp3'],check=True)
