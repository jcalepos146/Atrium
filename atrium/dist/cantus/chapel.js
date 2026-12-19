import {calendar,page} from './missal.js';
import {build} from './temple.js';
const $=id=>document.getElementById(id), audio=document.querySelector('audio');
const order=[
 ['Procession','The celebrant and servers approach the altar along the central aisle.'],
 ['At the foot of the altar','Watch the celebrant bow. The preparatory prayers include the Confiteor, a confession of sins.'],
 ['Introit and Kyrie','The entrance chant introduces the day. The Kyrie asks for mercy. The Gloria, when appointed, and the Collect follow.','Introitus'],
 ['Epistle','The first reading is proclaimed on the Epistle side, to your right from the nave.'],
 ['Between the readings','Listen for the chant between the readings. The texts vary with the season.','Graduale'],
 ['Gospel','The missal has moved across the altar. The congregation stands for the Gospel.'],
 ['Offertory','The bread and wine are offered. Notice the chalice on the altar.','Offertorium'],
 ['Sanctus and Canon','The Sanctus follows the Preface. The celebrant begins the Roman Canon in a low voice.'],
 ['Elevation of the Host','After the consecration of the bread, the priest raises the Host for adoration. Try the altar detail view.'],
 ['Elevation of the chalice','After the consecration of the wine, the celebrant raises the chalice. The Canon continues.'],
 ['Communion','After the Lord’s Prayer and the Agnus Dei comes Communion. The Communion antiphon belongs to this part of the Mass.','Communio'],
 ['Dismissal','Following the Postcommunion, the priest turns toward the people for the customary dismissal.'],
 ['Last Gospel','The celebrant returns to the Gospel side. The usual Last Gospel is the beginning of John.'],
 ['Recessional','The celebrant and servers leave the sanctuary. Return to Lectionarium to explore the readings and complete chants.']
];
order.forEach(([name],i)=>$('chapters').add(new Option((i+1)+' · '+name,i)));
let scene;
try{scene=build(document.querySelector('canvas'))}catch(e){
 $('stage').prepend('3D unavailable. Follow the text and music below.');$('view').disabled=true;
}
const duration=12,end=duration*order.length, reduced=matchMedia('(prefers-reduced-motion: reduce)');
let position=0,k=-1,playing=false,day,chants,assigned={},generation=0,last=performance.now();
const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
function cue(){
 LectMusic.stopAll();
 const mode=$('sound').value,pre=mode==='prelude';
 audio.hidden=true;
 if(!pre||!playing)audio.pause();
 if(pre){
  $('music').textContent='Original study music · synthesized ensemble';
  if(playing&&audio.paused&&audio.getAttribute("src"))audio.play().catch(()=>{$('music').textContent='Use the audio controls to play.'});
  return;
 }
 const slot=order[k][2],piece=chants?.chants[assigned[slot]?.[0]];
 $('music').textContent=mode==='none'?'':piece?'Excerpt · '+piece.i:slot?'No matching chant for this date.':'No chant cue in this section.';
 if(playing&&mode==='proper'&&piece?.g){
  const {ev}=LectMusic.chantEvents(LectMusic.parseGabc(piece.g),1,0);
  LectMusic.playEvents(ev,'chant',null,()=>{});
 }
}
function render(force=false){
 const i=Math.min(order.length-1,Math.floor(position/duration));
 if(k!==i||force){
  k=i;
  const [name,action]=order[k];
  page(k,name,()=>run(false));
  $('chapters').value=k;
  $('number').textContent='SECTION '+(k+1)+' OF '+order.length;
  $('title').textContent=name;$('action').textContent=action;
  $('caption').textContent=name+' · '+$('view').value;
  const readings=day?.r||[];
  $('reference').textContent=k===3?readings.slice(0,-1).map(r=>r[1]).join(' · '):k===5?readings.at(-1)?.[1]||'':k===12?'John 1:1 to 14':'';
  $('prev').disabled=!k;$('next').disabled=k===order.length-1;
  if(force||$('sound').value!=='prelude')cue();
 }
 $('seek').value=1000*position/end;
 $('elapsed').textContent=clock(position)+' / '+clock(end);
 scene?.draw(k,reduced.matches ? .5 : position/duration-k,true);
}
function run(on){
 if(on&&position>=end){position=0;audio.currentTime=0}
 playing=on;last=performance.now();$('play').textContent=on?'Pause':'Play';render(true);
}
function jump(n){position=duration*(Math.max(0,Math.min(order.length-1,n))+(playing?0:.5));render(true)}
$('prev').onclick=()=>jump(k-1);$('next').onclick=()=>jump(k+1);
$('chapters').onchange=e=>jump(+e.target.value);
$('play').onclick=()=>run(!playing);
$('seek').oninput=e=>{position=end*e.target.value/1000;render()};
$('sound').onchange=cue;audio.loop=true;audio.volume=.52;
$('view').onchange=e=>{scene?.setView(e.target.selectedIndex);$('caption').textContent=order[k][0]+' · '+e.target.value};
$('all').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('all').textContent='Use browser full screen'}};
document.onkeydown=e=>{
 if(e.target.matches('select,input,a,button')||e.altKey||e.ctrlKey)return;
 if(e.key===' '){e.preventDefault();run(!playing)}
 if(e.key==='ArrowRight')jump(k+1);if(e.key==='ArrowLeft')jump(k-1);
};
document.onvisibilitychange=()=>{if(document.hidden)run(false)};
const date=$('day'),today=new Date();
date.value=new URLSearchParams(location.search).get('day')||new Date(+today-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
const json=async p=>(await fetch('../lectionarium/'+p+'.json')).json();
async function load(){
 const id=++generation,iso=date.value;
 day=null;assigned={};$('warning').hidden=true;calendar(scene);run(false);
 document.querySelector('header a').href='./?day='+encodeURIComponent(iso);
 if(!iso||!date.validity.valid){$('feast').textContent='Outside the bundled calendar';return}
 $('feast').textContent='Opening calendar…';
 try{
  const [days,c,o,p]=await Promise.all([json('days/'+Math.max(2026,+iso.slice(0,4))),chants||json('chant'),json('ordo').catch(()=>null),json('propers-1962').catch(()=>null)]);
  if(id!==generation)return;
  day=days[iso]?.m;chants=c;
  if(day?.path)assigned=c.map['1962|'+day.path+'|'+Number(!!day.feria)]||{};
  if(/^Tempora\/Quad6-[456]$/.test(day?.path)){
   $('warning').hidden=false;
   $('warning').textContent='Triduum · This generic Mass demonstration does not represent the special rites of this day.';
  }
  const key='1962|'+day?.path+'|'+Number(!!day?.feria);
  calendar(scene,days[iso],o,p?.data[p.map[key]]);
  $('feast').textContent=day?.t||'No Mass recorded for this date';render(true);
 }catch{if(id===generation)$('feast').textContent='Calendar unavailable'}
}
date.onchange=load;load();
function frame(now){
 if(playing&&now-last>=33){
  position=Math.min(end,position+(now-last)*$('speed').value/1000);last=now;
  const boundary=(k+1)*duration;
  if(position>=boundary&&!$('leaf').hidden&&$('stopPage').checked&&boundary<end){
   position=boundary;run(false);
  }else if(position===end)run(false);else render();
 }else scene?.draw(k,reduced.matches ? .5 : position/duration-k,false);
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
