const $=id=>document.getElementById(id),M=window.LectMusic;
const get=async path=>{const r=await fetch('../lectionarium/'+path);if(!r.ok)throw Error('Unavailable '+path);return r.json()};
const localDate=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const [chants,hymns]=await Promise.all([get('chant.json'),get('hymns.json')]);
const tracks=new Map(),stars=new Set(JSON.parse(localStorage.getItem('cantus.stars')||'[]'));
for(const [k,d] of Object.entries(chants.chants))tracks.set('c'+k,{name:d.i,g:d.g,mode:d.m});
for(const [k,d] of Object.entries(hymns))tracks.set('h'+k,{name:d.t,abc:d.abc,tune:d.tune});
$('credits').textContent=Object.keys(chants.chants).length+' GregoBase chant records (CC0) and '+Object.keys(hymns).length+' hymn records from the Open Hymnal Project. See the bundled Lectionarium credits for edition details.';
let assigned=[],piece=null,playing=false,reader,stamp=0;
function bible(){
 if(!reader)reader=new Promise((resolve,reject)=>{
 const f=document.createElement('iframe');f.hidden=true;f.src='../lectionarium/';f.title='Local scripture engine';
 f.onload=()=>f.contentWindow.LectApp?resolve(f.contentWindow.LectApp):reject(Error('Reader unavailable'));document.body.append(f)
 });
 return reader
}
async function date(){
 const iso=$('date').value,r=$('rite').value,token=++stamp;
 $('simulation').href='chapel.html?day='+encodeURIComponent(iso);
 M.stopAll();assigned=[];$('readings').replaceChildren();$('rank').textContent='';$('coverage').textContent='';
 localStorage.setItem('cantus.rite',r);
 $('subtitle').textContent=$('rite').selectedOptions[0].text+' · '+iso;
 if(!iso||iso<$('date').min||iso>$('date').max){$('feast').textContent='Outside the bundled calendar';$('coverage').textContent='Available from 30 November 2025 to 30 November 2030.';filter();return}
 const year=Math.max(2026,+iso.slice(0,4));
 const day=(await get('days/'+year+'.json'))[iso]?.[r];if(token!==stamp)return;
 $('feast').textContent=day?.t||'No observance recorded';$('rank').textContent=day?.s||'';
 for(const [title,ref,num] of day?.r||[]){
 const item=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('div');
 summary.textContent=title+' · '+ref;item.append(summary,body);$('readings').append(item);
 item.ontoggle=async()=>{if(!item.open||body.textContent)return;body.textContent='Opening reading…';
 try{const result=await (await bible()).passage(ref,num,'dr');body.innerHTML=result.html}
 catch{body.textContent='Open Full Lectionarium for this reading.'}}
 }
 if(day?.path&&['m','p'].includes(r)){
 const key=(r==='m'?'1962':'pre55')+'|'+day.path+'|'+(day.feria?1:0);
 for(const [label,ids] of Object.entries(chants.map[key]||{}))for(const id of ids)if(tracks.has('c'+id))assigned.push(['c'+id,label])
 }
 $('coverage').textContent=(day?.r?.length||0)+' reading references · '+assigned.length+' chant assignments. Bundled calendar '+year+'. Check local observances.';
 $('type').value=assigned.length?'day':'all';$('search').value='';filter()
}
function filter(){
 const kind=$('type').value,s=$('search').value.trim().toLowerCase(),list=$('track');
 list.replaceChildren();
 const items=kind==='day'?assigned:[...tracks.keys()].filter(id=>kind==='saved'?stars.has(id):id.startsWith(kind==='all'?'c':'h')).map(k=>[k,'']);
 for(const [id,slot] of items){
 const name=(slot?slot+' · ':'')+tracks.get(id).name;
 if(name.toLowerCase().includes(s))list.add(new Option(name,id))
 }
 select()
}
function select(){
 M.stopAll();piece=tracks.get($('track').value);$('progress').value=0;
 for(const k of ['play','star','skip'])$(k).disabled=!piece;
 $('title').textContent=piece?.name||'No matching pieces';$('score').replaceChildren();
 $('star').textContent=stars.has($('track').value)?'Unsave':'Save';
 $('now').textContent=piece?(piece.abc?piece.tune:'Gregorian chant · Mode '+(piece.mode||'unlisted')):'Try All chants or Hymns.';
 if(!piece)return;
 if(piece.g){piece.syl=M.parseGabc(piece.g);M.renderChant($('score'),piece.syl,{label:piece.name})}
 else $('score').textContent=piece.abc.split('\n').filter(l=>/^w:/i.test(l)).map(l=>l.slice(2).replace(/-/g,'')).join('\n')
}
function advance(play){
 const list=$('track');if(!list.length)return;
 list.selectedIndex=(list.selectedIndex+1)%list.length;select();if(play)start()
}
function start(){
 if(!piece||playing)return;
 const {ev,sylTimes,total}=piece.g?M.chantEvents(piece.syl,1,0):M.abcEvents(piece.abc);
 if(!ev.length){$('now').textContent='No playable notes in this record.';return}
 let active=-1;
 const ctl=M.playEvents(ev,piece.g?'chant':'organ',now=>{
 $('progress').value=Math.min(1,Math.max(0,now/total));
 if(sylTimes){const n=sylTimes.findIndex(([a,b])=>now>=a&&now<b);if(n!==active){
 $('score').querySelector('.on')?.classList.remove('on');$('score').querySelector('[data-s="'+n+'"]')?.classList.add('on');active=n}}
 },natural=>{playing=false;$('play').textContent='Play';$('score').querySelector('.on')?.classList.remove('on');
 if(natural&&$('sequence').checked&&$('track').selectedIndex+1<$('track').length)advance(true)});
 playing=!!ctl;$('play').textContent=ctl?'Playing…':'Play'
}
for(let n=-5;n<=5;n++)$('pitch').add(new Option(n+' semitones',n));
for(const k of ['tone','speed','pitch','level','space']){
 const control=$(k);control.value=M.mix[k];control.oninput=()=>{M.configure({[k]:k==='tone'?control.value:+control.value});$('speedLabel').textContent=Math.round(M.mix.speed*100)+'%'};
}
$('speedLabel').textContent=Math.round(M.mix.speed*100)+'%';
$('star').onclick=()=>{const id=$('track').value;if(stars.has(id))stars.delete(id);else stars.add(id);
 localStorage.setItem('cantus.stars',JSON.stringify([...stars]));$('star').textContent=stars.has(id)?'Unsave':'Save';if($('type').value==='saved')filter()};
$('play').onclick=start;$('stop').onclick=()=>M.stopAll();$('skip').onclick=()=>advance(playing);
$('type').onchange=$('search').oninput=filter;$('track').onchange=select;
const back=new URLSearchParams(location.search).get('day');$('date').value=back||localDate();$('rite').value=back?'m':localStorage.getItem('cantus.rite')||'m';
$('prev').onclick=()=>{$('date').stepDown();date()};$('next').onclick=()=>{$('date').stepUp();date()};
$('today').onclick=()=>{$('date').value=localDate();date()};$('date').onchange=$('rite').onchange=date;
window.addEventListener('pagehide',M.stopAll);
await date()
const audit=await (await fetch('coverage.json')).json();
const panel=document.createElement('details'),head=document.createElement('summary');
head.textContent='Calendar coverage · '+audit.count.toLocaleString('en')+' days';panel.append(head);
const intro=document.createElement('p');intro.textContent='Bundled calendar from '+audit.start+' to '+audit.end+'. Counts measure recorded references. The full text of every lesson is not guaranteed.';panel.append(intro);
for(const option of $('rite').options){
 const stats=audit.stats[option.value],line=document.createElement('p');
 line.textContent=option.text+': '+stats.available.toLocaleString('en')+' days with readings.'+(stats.assigned?' '+stats.assigned+' days with chant mappings.':'');
 if(stats.missing.length)line.textContent+=' No readings recorded on '+stats.missing.join(', ')+'.';
 panel.append(line)
}
$('coverage').after(panel);
