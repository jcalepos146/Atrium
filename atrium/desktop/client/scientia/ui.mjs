import {doctrines,fold,paras,scan} from './match.mjs';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
const labels=['','Direct mention','Related phrase','Selected Scripture'];
const add=(parent,tag,text)=>{const n=document.createElement(tag);n.textContent=text;parent.append(n);return n};
const enc=encodeURIComponent;
function link(parent,label,url){
 const a=add(parent,'a',label);a.href=url;
 if(/^https?:/.test(url)){a.target='_blank';a.rel='noopener noreferrer'}
}
const load=async(path,body)=>{
 const r=await fetch(path,body?{method:'POST',headers:{'X-Atrium':'desktop'},body:JSON.stringify(body)}:{});
 if(!r.ok)throw Error('Could not open '+path);
 return r.json()
};
const unknown='Unclassified';
const century=y=>{const n=Math.ceil(y/100);return n+([11,12,13].includes(n)?'th':({1:'st',2:'nd',3:'rd'})[n%10]||'th')};
function dateInfo(d,p){
 const y=Number(d.year);
 if(Number.isInteger(y)&&y>0&&y<=2200)return [century(y),String(y)+(d.dateKind||' · recorded date')];
 const era=String(d.authorEra||'').match(/^(\d+)(st|nd|rd|th)-century$/);
 if(era)return [era[1]+era[2],'Catalog author era'];
 const span=String(p?.dates||'').match(/^(\d{2,4})\D+(\d{2,4})$/);
 const born=p?.born||span?.[1],died=p?.died||span?.[2];
 if(+born>0&&+died>=+born)return [[...new Set([century(born),century(died)])].join(' to '),'Author lifespan '+born+' to '+died];
 return [unknown,'Date unrecorded']
}
const collections={bc:'Bibliotheca',denz:'Denzinger',prdl:'PRDL',bossuet:'Bossuet',fig:'Scripture',quiz:'Theology Quiz',personal:'Scriptorium'};
function decorate(d,p){
 [d.century,d.date]=dateInfo(d,p);
 d.author=d.author||unknown;
 d.tradition=({'Catholic tradition':'Catholic','Anglican writer':'Anglican'})[d.tradition]||d.tradition||unknown;
 if(!d.collection)d.collection=['dr','cv','kj','rites'].includes(d.chunk)?'Lectionarium':d.chunk==='quiz'?'Theology Quiz':'Denzinger';
 return d
}
const docs=new Map(),extra=Object.fromEntries(Object.keys(doctrines).map(k=>[k,[]]));
let meta,catalog,topic,rows=[],visible=[],page=0,missing=0,imports=0,ticket=0;
const size=24,dimensions=['author','century','tradition','collection'];
function indexExtra(key,text){
 paras(text).forEach((p,i)=>scan(p,(id,level,term,at)=>{
 const start=Math.max(0,at-110);extra[id].push([key,i,level,term,(start?'…':'')+p.slice(start,start+320)+(p.length>start+320?'…':'')])
 }))
}
async function setup(){
 [meta,catalog]=await Promise.all([load('scientia/meta.json'),load('data/catalog.json')]);
 const persons=new Map(catalog.persons.map(p=>[p.id,p]));
 const included=new Set(meta.covered);
 for(const w of catalog.works)for(const e of w.editions){
  const key=e.text?.sha256;if(!key)continue;
  if(docs.has(key)){docs.get(key).also.push(e);continue}
  const p=persons.get(w.personIds?.[0]);
  const year=e.label?.match(/^EEBO-TCP .*?· (\d{4})$/)?.[1];
  const d=decorate({title:e.sourceTitle||w.title,author:w.author,year:w.year||year,dateKind:year?' · edition date':'',authorEra:w.authorEra,tradition:w.tradition||p?.tradition,collection:collections[w.source]||w.source,edition:e.id,url:e.source,also:[]},p);
  docs.set(key,d);
  if(!included.has(key)){
   try{const r=await fetch('/books/'+key);if(!r.ok)throw Error();indexExtra(key,await r.text())}catch{missing++}
  }
 }
 const editions=catalog.works.flatMap(w=>w.editions).filter(e=>e.text).length;
 const files=docs.size;
 for(const [id,source] of Object.entries(meta.docs))docs.set(id,decorate(source));
 try{
  for(const item of await load('/study/list',{})){
   const d=await load('/study/load',{ID:item.ID});
   const key='user'+d.ID;
   const base=docs.get(d.ID);
   docs.set(key,decorate({title:d.Title,author:d.Author,year:d.Year||base?.year,tradition:d.Tradition||base?.tradition,collection:'Scriptorium',personal:d.ID,url:d.URL}));
   indexExtra(key,d.Text);imports++
  }
 }catch{missing++}
 $('coverage').textContent=editions+' readable editions · '+files+' distinct texts · '+imports+' personal copies · Denzinger, Lectionarium, and quiz extracts'+(missing?' · Some files unavailable':'');
 for(const [id,[name]] of Object.entries(doctrines)){
  const button=add($('topics'),'button',name);button.id='pick-'+id;button.onclick=()=>{if(id!==topic){reset();choose(id)}}
 }
 for(const k of [...dimensions,'level','group'])$(k).onchange=()=>filter();
 $('query').oninput=()=>filter();$('clear').onclick=()=>{reset();filter()};
 $('prev').onclick=()=>move(page-1);$('next').onclick=()=>move(page+1);
 $('jump').onchange=()=>{
  const i=visible.findIndex(r=>r.d[$('group').value]===$('jump').value);
  if(i>=0){page=Math.floor(i/size);render();$('hit'+i).scrollIntoView()}
 };
 $('export').onclick=download;
 if(['author','century','tradition'].includes(params.get('group')))$('group').value=params.get('group');
 $('level').value=params.get('level')||'';$('query').value=params.get('query')||'';
 await choose(Object.hasOwn(doctrines,params.get('topic'))?params.get('topic'):'predestination',true)
}
function reset(){for(const k of [...dimensions,'level','query'])$(k).value=''}
const compare=(a,b)=>a===b?0:a===unknown?1:b===unknown?-1:a.localeCompare(b,'en',{numeric:true});
async function choose(id,initial=false){
 const t=++ticket;topic=id;
 for(const k of Object.keys(doctrines))$('pick-'+k).setAttribute('aria-pressed',k===id);
 $('heading').textContent=doctrines[id][0];$('total').textContent='Loading passages…';
 const data=await load('scientia/'+id+'.json');if(t!==ticket)return;
 rows=data.concat(extra[id]).filter(x=>docs.has(x[0])).map(([key,i,level,term,text])=>({key,i,level,term,text,d:docs.get(key)}));
 for(const k of dimensions){
  const sel=$(k);sel.replaceChildren(new Option('All',''));
  for(const v of [...new Set(rows.map(r=>r.d[k]))].sort(compare))sel.add(new Option(v,v));
  if(initial&&params.has(k))sel.value=params.get(k)
 }
 $('terms').textContent='Matched forms include '+[...new Set(rows.filter(r=>r.level!==3).map(r=>r.term))].slice(0,9).join(', ')+'.';
 filter(initial?Number(params.get('page')):0)
}
function filter(n=0){
 const g=$('group').value,search=fold($('query').value);
 visible=rows.filter(r=>(!$('level').value||r.level===+$('level').value)&&dimensions.every(k=>!$(k).value||$(k).value===r.d[k])&&(!search||fold([r.text,r.d.author,r.d.title,r.term].join(' ')).includes(search)));
 visible.sort((a,b)=>compare(a.d[g],b.d[g])||a.level-b.level||compare(a.d.author,b.d.author)||compare(a.d.title,b.d.title)||a.i-b.i);
 const groups=new Map();
 for(const r of visible)groups.set(r.d[g],(groups.get(r.d[g])||0)+1);
 $('jump').replaceChildren(new Option('Jump to group',''));
 for(const [v,count] of groups)$('jump').add(new Option(v+' ('+count+')',v));
 $('total').textContent=visible.length.toLocaleString('en')+' passages in '+new Set(visible.map(r=>r.key)).size+' sources';
 page=Number.isInteger(n)&&n>=0&&n*size<visible.length?n:0;render()
}
function move(n){page=n;render();$('total').scrollIntoView()}
function href(r){
 const d=r.d;
 if(d.edition||d.personal)return 'study.html?'+(d.personal?'id='+d.personal:'book='+enc(d.edition))+'&p='+r.i;
 return 'scientia.html?source='+enc(r.key)+'&p='+r.i
}
function origin(d,i){return d.chunk==='full'?d.url+(i+1):d.url}
function render(){
 const q=new URLSearchParams({topic,page});
 for(const k of [...dimensions,'group','level','query'])if($(k).value)q.set(k,$(k).value);
 history.replaceState(null,'','?'+q);
 const out=$('results');out.replaceChildren();let last;
 const g=$('group').value;
 visible.slice(page*size,page*size+size).forEach((r,j)=>{
  const d=r.d;
  if(last!==d[g]){last=d[g];add(out,'h2',last)}
  const a=add(out,'article','');a.id='hit'+(page*size+j);
  add(a,'small',[d.author,d.century,d.date,d.tradition,d.collection].join(' · '));
  add(a,'h3',d.title);
  add(a,'span',labels[r.level]+' · '+(d.chunk==='ocr'?'OCR page ':'¶ ')+(r.i+1)).className='badge';
  const p=add(a,'p',''),at=r.text.toLowerCase().indexOf(r.term);
  if(at<0)p.textContent=r.text;
  else{
   const end=at+r.term.length+(r.text.slice(at+r.term.length).match(/^[\p{L}]+/u)?.[0].length||0);
   p.append(r.text.slice(0,at));add(p,'mark',r.text.slice(at,end));p.append(r.text.slice(end))
  }
  link(a,'Open passage',href(r)+'&from=scientia');
  const url=origin(d,r.i);
  if(url&&/^(https?:\/\/|\/(?!\/))/.test(url))link(a,d.chunk?'Source record':'Original source',url);
  for(const alt of d.also||[])link(a,alt.label,'study.html?book='+enc(alt.id)+'&p='+r.i);
 });
 if(!visible.length)add(out,'p','No matches. Clear the filters or try another doctrine.');
 $('page').textContent=visible.length?'Page '+(page+1)+' of '+Math.ceil(visible.length/size):'';
 $('prev').disabled=page===0;$('next').disabled=(page+1)*size>=visible.length;$('export').disabled=!visible.length;
 $('jump').value=''
}
function download(){
 const text=visible.map(r=>[r.d.author,r.d.title,r.d.date,r.d.tradition,labels[r.level],'Paragraph '+(r.i+1),r.text,origin(r.d,r.i)||'',new URL(href(r),location.href).href].join('\n')).join('\n\n');
 const a=document.createElement('a');a.download='Scientia-'+topic+'.txt';a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
async function context(){
 $('browser').hidden=true;const out=$('context');out.hidden=false;
 const info=await load('scientia/meta.json'),id=params.get('source'),d=info.docs[id];
 if(!Object.hasOwn(info.docs,id))throw Error('Unknown source');
 const parts=(await load('scientia/source-'+d.chunk+'.json'))[id],i=Number(params.get('p'));
 if(!Number.isInteger(i)||!parts[i])throw Error('Missing passage');
 if(params.get('from')==='scientia'){const back=add(out,'button','‹ Return to results');back.onclick=()=>history.back()}
 add(out,'h1',d.title);link(out,'Open source record',origin(d,i));
 add(out,'small','Bundled source extract · '+(d.author||'Issuer unrecorded')+' · '+(d.year||'Year unrecorded'));
 const body=add(out,'div','');let start=Math.floor(i/30)*30;
 const line=add(out,'div','');line.className='line';
 const prev=add(line,'button','Previous'),next=add(line,'button','Next');
 function draw(){
  body.replaceChildren();prev.disabled=!start;next.disabled=start+30>=parts.length;
  parts.slice(start,start+30).forEach((p,j)=>{const n=add(body,'p','¶ '+(j+start+1)+'   '+p);if(j+start===i)n.className='selected'})
 }
 prev.onclick=()=>{start-=30;draw();scrollTo(0,0)};next.onclick=()=>{start+=30;draw();scrollTo(0,0)};
 draw();body.querySelector('.selected')?.scrollIntoView({block:'center'})
}
(params.has('source')?context():setup()).catch(e=>{add(document.querySelector('main'),'p',e.message);$('coverage').textContent='Index unavailable. Check the installed files.'})
