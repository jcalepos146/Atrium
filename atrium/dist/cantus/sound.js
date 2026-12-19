// Web Audio synthesis for the local GABC and ABC scores.
const mix=Object.assign({tone:'auto',speed:1,level:.55,space:.24,pitch:0},JSON.parse(localStorage.getItem('atrium.cantus')||'{}'));
let master,wet,impulse;
function configure(o){
 Object.assign(mix,o);
 localStorage.setItem('atrium.cantus',JSON.stringify(mix));
 if(master)master.gain.setTargetAtTime(mix.level,AC.currentTime,.025);
 if(wet)wet.gain.setTargetAtTime(mix.space,AC.currentTime,.025);
}
function cathedral(ac){
 const input=ac.createGain(),comp=ac.createDynamicsCompressor();
 comp.threshold.value=-16;comp.ratio.value=4;
 master=ac.createGain();master.gain.value=mix.level;wet=ac.createGain();wet.gain.value=mix.space;
 const reverb=ac.createConvolver();
 if(!impulse){
  const size=Math.floor(ac.sampleRate*2.7);impulse=ac.createBuffer(2,size,ac.sampleRate);
  for(let c=0;c<2;c++){const b=impulse.getChannelData(c);let smooth=0;
   for(let i=Math.floor(.025*ac.sampleRate);i<size;i++){
    smooth=.72*smooth+.28*(Math.random()*2-1);b[i]=smooth*Math.pow(1-i/size,3);
   }
  }
 }
 reverb.buffer=impulse;
 input.connect(comp);input.connect(reverb).connect(wet).connect(comp);
 comp.connect(master).connect(ac.destination);
 return {input,output:master}
}
const waves=new Map();
function voice(ac,out,t,dur,midi,kind,vel,live){
 const mode=mix.tone==='auto'?(kind==='organ'?'organ':'choir'):mix.tone;
 const freq=mtof(midi+mix.pitch);
 const layers=mode==='choir'?[-5,0,5]:mode==='organ'?[-1.8,1.8]:[0];
 const harmonics=mode==='organ'?[1,.53,.24,.13,.06,.03]:mode==='choir'?[1,.5,.28,.35,.14,.07,.035]:[1,.16,.05];
 if(!waves.has(mode))waves.set(mode,ac.createPeriodicWave(new Float32Array(harmonics.length+1),Float32Array.from([0,...harmonics])));
 const env=ac.createGain(),attack=Math.min(dur*.36,mode==='choir'?.085:.036),release=mode==='choir'?.18:.105;
 env.connect(out);const v=.32*(vel||.8)/layers.length;
 env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(v,t+attack);
 env.gain.linearRampToValueAtTime(v*.84,t+dur);env.gain.exponentialRampToValueAtTime(.0001,t+dur+release);
 for(const cents of layers){
  const o=ac.createOscillator();o.setPeriodicWave(waves.get(mode));o.frequency.value=freq;
  o.detune.setValueAtTime(cents+(mode==='choir'?-4:0),t);o.detune.linearRampToValueAtTime(cents,t+attack);
  if(mode==='choir'){
   const vibrato=ac.createOscillator(),amt=ac.createGain();vibrato.frequency.value=4.7+cents*.046;
   amt.gain.value=4;vibrato.connect(amt).connect(o.detune);vibrato.start(t);vibrato.stop(t+dur+release);
  }
  const pan=ac.createStereoPanner();pan.pan.value=cents*.063;o.connect(pan).connect(env);
  live.add(o);o.onended=()=>live.delete(o);o.start(t);o.stop(t+dur+release+.02)
 }
}
function playEvents(events,kind,onStep,onEnd){
 const ac=ctx();if(!ac||!events.length){alertNoAudio();return null}
 stopAll();const bus=cathedral(ac),speed=mix.speed,live=new Set(),start=ac.currentTime+.09;
 const notes=[...events].sort((a,b)=>a.t-b.t);
 const end=Math.max(...notes.map(e=>e.t+e.d));let pos=0,done=false,timer;
 const ctl={stop(natural=false){
  if(done)return;done=true;clearInterval(timer);
  const now=ac.currentTime;bus.output.gain.cancelScheduledValues(now);bus.output.gain.setTargetAtTime(0,now,.02);
  for(const node of live)node.stop(now+.09);
  setTimeout(()=>bus.output.disconnect(),150);
  if(current===ctl){current=null;master=null;wet=null}
  if(onEnd)onEnd(natural)
 }};
 function tick(){
  const now=ac.currentTime-start;
  while(pos<notes.length&&notes[pos].t/speed<now+.45){
   const e=notes[pos++];voice(ac,bus.input,start+e.t/speed,e.d/speed,e.m,kind,e.v,live)
  }
  if(onStep)onStep(now*speed);
  if(now>end/speed+1.1)ctl.stop(true);
 }
 current=ctl;timer=setInterval(tick,45);tick();return ctl
}
