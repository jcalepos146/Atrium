import {build} from './temple.js';
import {company} from './procession.js';
import {order,selection} from './nativity.js';
const $=id=>document.getElementById(id), put=(id,str)=>$(id).textContent=str;
const canvas=document.querySelector('canvas');
let scene;
try{scene=build(canvas,company)}catch{$('stage').prepend('WebGL unavailable. The missal and music remain available.');$('view').disabled=true}
const start=[0];order.forEach(([title,,,seconds],i)=>{
 $('chapters').add(new Option((i+1)+' · '+title,i));start.push(start[i]+seconds);
});
const end=start.at(-1),clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const json=async url=>{const r=await fetch(url);if(!r.ok)throw Error(url);return r.json()};
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let time=0,k=-1,running=false,last=0,proper,ordo,tracks,latin;
const cues=[[0,72],[4,1184],[5,961],[8,1163],[9,1489],[12,749],[13,1786],[19,1384],[26,2760],[29,1139],[31,832],[33,'organ'],[19,'chime'],[21,'bells',6.14],[22,'bells',6.14]].map(([s,id,offset=0])=>({id,at:start[s]+offset,bell:['bells','chime'].includes(id)}));
function sound(){
 const mode=$('sound').value,now=[];let phrase="";
 for(const q of cues){
  const t=time-q.at,track=tracks[q.id];
  const active=t>=0&&t<track.duration&&(mode==='all'||mode==='bell'&&q.bell||mode==='choir'&&!q.bell&&q.id!=='organ');
  if(!active||!running)q.audio?.pause();
  if(!active)continue;
  now.push(track.name);
  if(latin[q.id])phrase=latin[q.id].findLast(line=>line[0]<=t)?.[1]||"";
  if(!running)continue;
  if(!q.audio){
   q.audio=new Audio('schola/'+q.id+'.mp3');
   q.audio.onerror=()=>q.failed=true;
  }
  const a=q.audio;
  a.volume=+$('volume').value/100*(q.bell?.49:.88);
  a.playbackRate=+$('speed').value;
  if(q.failed){now.push('Audio unavailable');continue}
  if(a.paused||a.readyState>=2&&Math.abs(a.currentTime-t)>.45)a.currentTime=t;
  if(a.paused&&!a.ended)a.play().catch(err=>{if(err.name!=='AbortError')q.failed=true});
 }
 const caption=phrase||order[k][0];
 if($('caption').textContent!==caption)put('caption',caption);
 const msg=mode==='off'?'Muted':now.join(' · ')||'Quiet interval';
 if($('music').textContent!==msg)put('music',msg);
}
function update(){
 const i=Math.min(order.length-1,start.findLastIndex(v=>v<=time));
 if(i!==k){
  k=i;const [title,description,key]=order[i];
  $('chapters').value=i;put('number','SECTION '+(i+1)+' OF '+order.length);
  put('title',title);put('caption',title);put('action',description);
  $('prev').disabled=!i;$('next').disabled=i===order.length-1;
  put('folio','IN NATIVITATE DOMINI · '+(i+1));put('part',title);
  const cue=cues.find(q=>latin[q.id]&&q.at<start[k+1]&&q.at+tracks[q.id].duration>start[k]);
  put('left',ordo?'LATINE':cue?'LATIN CHANT':'SECTION');
  put('right',ordo?'ENGLISH':'CEREMONY');
  put('latin',ordo?selection(ordo.Latin,proper,i):cue?latin[cue.id].map(x=>x[1]).join(' '):title);
  put('english',ordo?selection(ordo.English,proper,i)||description:description);
  $('leaf').scrollTop=0;
  const topic=i===1?'sin':i===5||i===11||i===12||i===32?'trinity':i>=13&&i<=30?'eucharist':'grace';
  const a=document.createElement('a');a.href='../#/find/'+topic+'/texts';a.target='_blank';a.rel='noopener';a.onclick=()=>run(false);
  a.textContent='Search Atrium · '+topic[0].toUpperCase()+topic.slice(1)+' ↗';$('study').replaceChildren(a);
 }
 $('seek').value=time/end*1000;
 put('elapsed',clock(time)+' / '+clock(end));
 sound();
}
const phase=()=>reduce.matches?.5:(time-start[k])/order[k][3];
function run(flag){
 if(flag&&time>=end)time=0;
 running=flag;last=performance.now();put('play',flag?'Pause':'Play');update();scene?.draw(k,phase(),true);
}
function jump(i){time=start[Math.max(0,Math.min(i,order.length-1))];run(running)}
function frame(ms){
 if(running&&ms-last>=33){
  const boundary=start[k+1];
  time=Math.min(end,time+(ms-last)*$('speed').value/1000);last=ms;
  if(time>=boundary&&$('holdPage').checked){time=boundary;run(false)}
  else if(time===end)run(false);
  else{update();scene?.draw(k,phase(),true)}
 }else scene?.draw(k,phase(),false);
 requestAnimationFrame(frame)
}
async function init(){
 const [files,lyrics]=await Promise.all([json('schola/tracks.json'),json('schola/latin.json')]);
 tracks=files;latin=lyrics;
 $('play').disabled=false;$('play').onclick=()=>run(!running);
 $('chapters').onchange=e=>jump(+e.target.value);
 $('prev').onclick=()=>jump(k-1);$('next').onclick=()=>jump(k+1);
 $('seek').oninput=e=>{time=end*e.target.value/1000;run(running)};
 $('volume').oninput=$('speed').onchange=$('sound').onchange=sound;
 $('book').onclick=()=>{
  const open=document.body.classList.toggle('read');
  $('book').setAttribute('aria-pressed',open);$('leaf').hidden=!open;put('book',open?'Close guide':'Study guide')
 };
 $('identify').onchange=e=>{$('names').hidden=!e.target.checked;scene?.draw(k,phase(),true)};
 $('view').onchange=e=>scene?.setView(e.target.selectedIndex);
 for(const id of ['speed','view','sound']){
  const el=$(id),key='atrium:chapel:'+id;
  try{
   const value=localStorage.getItem(key);
   if([...el.options].some(o=>o.value===value)){el.value=value;el.dispatchEvent(new Event('change'));}
  }catch{}
  el.addEventListener('change',()=>{try{localStorage.setItem(key,el.value)}catch{}});
 }
 $('all').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{put('all','Use browser full screen')}};
 document.onvisibilitychange=()=>{if(document.hidden)run(false)};
 document.onkeydown=e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,select'))return;
  if(e.key==='['||e.key===']')jump(k+(e.key==='['?-1:1));
  if(e.target!==canvas)return;
  if(e.key.startsWith('Arrow')){e.preventDefault();scene?.look(({ArrowLeft:.09,ArrowRight:-.09})[e.key]||0,({ArrowUp:.07,ArrowDown:-.07})[e.key]||0)}
  if(e.key===' '){e.preventDefault();run(!running)}
 };
 run(false);requestAnimationFrame(frame);
}
init().catch(e=>{put('title','Unable to load Solemnis');put('action','Check the public chapel files. '+e.message)});

$('files').onchange=async e=>{
 try{
  const read=async name=>{
   const file=Array.from(e.target.files).find(f=>f.name===name);
   if(!file||file.size>16000000)throw Error();
   return JSON.parse(await file.text());
  };
  const o=await read('ordo.json'),p=await read('propers-1962.json');
  const mass=p.data[p.map['1962|Sancti/12-25m3|0']];
  o.Latin.lang=0;o.English.lang=1;
  for(const [i,item] of order.entries())if(item[2]&&(!selection(o.Latin,mass,i)||!selection(o.English,mass,i)))throw Error();
  proper=mass;ordo=o;k=-1;run(false);
  put('credit','Personal Lectionarium · selected Latin and English passages');
  put('notice','Local missal loaded. Reload to clear it.');
  if($('leaf').hidden)$('book').click();
 }catch{put('notice','Select both original Lectionarium JSON files together.')}
 e.target.value='';
};
$('save').onclick=async()=>{
 $('save').disabled=true;put('status','Saving music and scenes…');
 try{
  const reg=await navigator.serviceWorker.register('./offline.js');
  const worker=reg.installing||reg.waiting||reg.active;
  await new Promise((resolve,reject)=>{
   function check(){
    if(worker.state==='activated')resolve();
    if(worker.state==='installed'&&reg.active){put('status','Close other chapel windows to update.');resolve()}
    if(worker.state==='redundant')reject();
   }
   worker.addEventListener('statechange',check);check()
  });
  if(worker.state==='activated')put('status','Saved on this device. Open this address offline.');
 }catch{put('status','Offline saving needs HTTPS or localhost and enough storage.')}
 $('save').disabled=false;
};
