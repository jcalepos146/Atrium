import {finder} from './archivum/finder.js';
const $=s=>document.querySelector(s),main=$('main'),q=new URLSearchParams(location.search);
function el(tag,text='',parent=main){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
function link(label,url,parent){const a=el('a',label,parent);a.href=url;return a}
function status(t){$('#status').textContent=t}
function button(t,fn,parent){const b=el('button',t,parent);b.onclick=fn;return b}
function row(parent){const r=el('div','',parent);r.className='row';return r}
window.onunhandledrejection=e=>{status(e.reason.message);scrollTo(0,0)};
async function post(action,d={}){
 const r=await fetch('/study/'+action,{method:'POST',headers:{'X-Atrium':'desktop'},body:JSON.stringify(d)});
 if(!r.ok)throw Error(await r.text());return r.json()
}
function bytes(raw){return Uint8Array.from(atob(raw),c=>c.charCodeAt(0))}
function encode(data){let t='';for(let i=0;i<data.length;i+=16384)t+=String.fromCharCode(...data.subarray(i,i+16384));return btoa(t)}
function paragraphs(t){return t.replace(/\r\n?/g,'\n').split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean)}
const fold=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
function convert(d){
 const buf=bytes(d.Raw);let text=new TextDecoder().decode(buf);
 if(/html/.test(d.Kind)){
  const enc=text.slice(0,3000).match(/charset=["']?([\w-]+)/i)?.[1];
  if(enc)try{text=new TextDecoder(enc).decode(buf)}catch{}
  const doc=document.implementation.createHTMLDocument('');
  const tmp=doc.createElement('template');tmp.innerHTML=text;
  const body=tmp.content;
  d.Title||=body.querySelector('h1, title')?.textContent.trim()||'';
  d.Author||=body.querySelector('meta[name=author]')?.content||'';
  for(const n of body.querySelectorAll('script,style,noscript,nav,form,svg,iframe,object,template,button,head,title,[hidden]'))n.remove();
  for(const n of body.querySelectorAll('h1,h2,h3,h4,h5,h6'))n.prepend('#'.repeat(Number(n.tagName[1]))+' ');
  for(const n of body.querySelectorAll('p,div,li,blockquote,section,h1,h2,h3,h4,h5,h6,article,tr,pre,footer,header')){n.before('\n\n');n.after('\n\n')}
  for(const n of body.querySelectorAll('br,td,th'))n.after('\n');
  text=paragraphs(body.textContent).map(p=>p.replace(/\s+/g,' ')).join('\n\n');
 }
 if(!text.trim()||text.includes('\0'))throw Error('No readable text. Try a static UTF-8 document.');
 d.Text=text.trim()
}
const {works,persons}=await (await fetch('/data/catalog.json')).json();
const editions=works.flatMap(w=>w.editions.map(e=>({Title:w.title,Author:w.author||'',URL:e.source||'',Edition:e.id,Rights:e.rights.statement,sha:e.text?.sha256})));
const saved=await post('list');
const route=d=>d.ID?'?id='+d.ID:'?book='+encodeURIComponent(d.Edition);
async function open(d){
 if(d.ID)return post('load',{ID:d.ID});
 const r=await fetch('/books/'+d.sha);if(!r.ok)throw Error('Missing local text. Sync from the launcher.');
 const raw=new Uint8Array(await r.arrayBuffer());
 return {...d,Kind:'text/plain',Raw:encode(raw),Text:new TextDecoder().decode(raw)}
}
function edit(d){
 main.replaceChildren($('#editor').content.cloneNode(true));
 finder(persons);
 const keys=['Title','Author','Tags','Year','Tradition','Text','Rights','URL'];
 function fill(){for(const k of keys)$('#'+k).value=d[k]||''}
 function capture(){for(const k of keys)d[k]=$('#'+k).value.trim()}
 function preview(data){
  capture();Object.assign(d,{Raw:data.Raw,Kind:data.Kind,Resolved:data.Resolved||''});
  convert(d);fill();$('#save').disabled=false;$('#comparison').querySelector('div')?.remove();$('#comparison').classList.remove('split');status('Review the conversion and retain all notices. The original is stored separately.')
 }
 fill();
 if(d.ID){$('#acquire').hidden=true;$('h1').textContent='Edit reading copy'}
 $('#fetch').onclick=async()=>{
  status('Fetching public source…');
  const url=$('#URL').value;const data=await post('fetch',{URL:url});if($('#URL').value===url)preview(data)
 };
 let queue=[],busy=false,cancel=false;

 async function showScan(){
  const area=$('#comparison');
  area.querySelector('div')?.remove();area.classList.remove('split');
  if(d.Kind==='application/pdf'||d.Kind?.startsWith('image/')){
   area.classList.add('split');
   const {compare}=await import('./archivum/import.js');
   await compare(bytes(d.Raw),d.Kind,area)
  }
 }
 async function next(clear){
  if(busy)return;
  if(clear){d={};fill()}
  const f=queue.shift();if(!f){status('Queue finished.');return}
  busy=true;cancel=false;
  for(const k of ['save','file','fetch','convert','skip','queue'])$('#'+k).disabled=true;
  $('#stopImport').hidden=false;
  function report(t){$('#importState').textContent=f.name+' · '+t+' · '+queue.length+' remaining'}
  report('Reading file');
  try{
   if(f.url){
    const data=await post('fetch',{URL:f.url});
    if(cancel)throw Error('Import stopped.');
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(data.Raw))),b=>b.toString(16).padStart(2,'0')).join('');
    if(saved.some(item=>item.ID===digest))throw Error('Exact duplicate. Open the existing copy.');
    $('#URL').value=f.url;preview(data);report('Check source and rights');return
   }
   if(f.size>48*1024*1024)throw Error('Source exceeds 48 MiB.');
   const buf=new Uint8Array(await f.arrayBuffer());
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),b=>b.toString(16).padStart(2,'0')).join('');
   if(saved.some(item=>item.ID===digest))throw Error('This exact source is already in My sources. Open its saved copy.');
   const raw=encode(buf);
   if(/\.(pdf|epub|jpg|jpeg|png)$/i.test(f.name)){
    const {extract}=await import('./archivum/import.js');
    const result=await extract(f,buf,$('#language').value,report,()=>cancel);
    if(cancel)throw Error('Conversion stopped.');
    capture();Object.assign(d,{Raw:raw,Kind:result.Kind,Text:result.Text,Resolved:''});
    d.Title||=result.Title||f.name;d.Author||=result.Author||'';fill();
    report(result.report||'EPUB spine extracted. Check chapter order.');
   }else{
    preview({Raw:raw,Kind:/\.html?$/i.test(f.name)?'text/html':'text/plain'});
    if(!$('#Title').value)$('#Title').value=f.name;
    report('Ready to review')
   }
   await showScan();$('#save').disabled=false
  }catch(e){report(e.message);status(e.message)}
  finally{
   busy=false;$('#stopImport').hidden=true;
   for(const k of ['file','fetch','convert','skip','queue'])$('#'+k).disabled=false;
   $('#skip').hidden=!queue.length;$('#save').textContent=queue.length?'Save and review next':'Save to my library'
  }
 }
 $('#queue').onclick=()=>{
  const urls=[...new Set($('#urls').value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean))];
  if(!urls.length)return;
  queue=urls.map(url=>({name:url,url}));next(!!d.Raw)
 };
 $('#file').onchange=async e=>{queue=Array.from(e.target.files);if(queue.length)await next(!!d.Raw)};
 $('#stopImport').onclick=()=>{cancel=true;$('#importState').textContent='Stopping after the current page…'};
 $('#skip').onclick=()=>next(true);
 if(d.ID)showScan();
 $('#convert').onclick=()=>preview({Raw:encode(new TextEncoder().encode($('#paste').value)),Kind:'text/plain'});
 $('#save').onclick=async()=>{
  capture();if(!d.Raw)throw Error('Fetch, select, or convert a source first.');
  const result=await post('save',d);if(queue.length){saved.push(result);await next(true);return}location.href='?id='+result.ID
 };
}
function download(data,name){
 const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
const citation=/\b(?:Genesis|Exodus|Psalms?|Isaiah|Matthew|Mark|Luke|John|Acts|Romans|[12] Corinthians|Galatians|Ephesians|Philippians|Hebrews|James|[12] Peter|[123] John|Revelation|Matt?\.?|Rom\.?|Jn\.?|Eph\.?)\s+\d{1,3}:\d{1,3}(?:-\d+)?\b/gi;
let bible;
async function lookup(ref,parent){
 const box=el('blockquote','Opening the local Bible…',parent);
 const close=button('Close',()=>box.remove(),box);
 try{
  const [,name,c,v]=ref.match(/^(.+?)\s+(\d+):(\d+)/);
  const key=fold(name).replaceAll('.','');
  const book=({psalm:'psalms',isaiah:'isaias',revelation:'apocalypse',mat:'matthew',matt:'matthew',rom:'romans',jn:'john',eph:'ephesians'})[key]||key;
  const edition=editions.find(d=>d.Edition==='fig:edition/dr-1899');
  if(!bible){
   const source=await open(edition);bible=new Map();
   let current='';
   paragraphs(source.Text).forEach((p,i)=>{
    const h=p.match(/^(.+?) Chapter (\d+)$/i);
    if(h)current=fold(h[1])+' '+h[2];
    const verse=p.match(/^(\d+):(\d+)\.\s/);
    if(verse&&current.endsWith(' '+verse[1]))bible.set(current+':'+verse[2],{p,i});
   })
  }
  const hit=bible.get(book+' '+c+':'+v);
  box.replaceChildren();
  if(hit){
   el('small','Douay-Rheims · '+name+' '+c+':'+v+' · Verify numbering against the cited edition.',box);
   el('p',hit.p,box);link('Read in context',route(edition)+'&p='+hit.i,box)
  }else el('p','No matching verse under this numbering.',box);
  const line=row(box);
  link('Find citations in other books','?find='+encodeURIComponent(ref),line);line.append(close)
 }catch{box.replaceChildren('Bible lookup unavailable. ',close)}
}

async function read(d){
 if(q.get('from')==='scientia')button('‹ Return to results',()=>history.back(),document.querySelector('header'));
 const parts=paragraphs(d.Text),key='study.page.'+(d.ID||d.sha);
 const requested=Math.min(parts.length-1,Math.max(0,parseInt(q.get('p'),10)||0));
 let page=Math.max(0,Math.min(Math.floor((parts.length-1)/24),q.has('p')?Math.floor(requested/24):Number(localStorage.getItem(key))||0));
 el('h1',d.Title);el('p',[d.Author,d.Tags].filter(Boolean).join(' · '));
 const meta=el('details');el('summary','Source and provenance',meta);
 for(const t of [d.URL,d.Resolved,d.Rights,d.Created,d.Edition,'SHA-256 '+(d.ID||d.sha)])if(t)el('small',t,meta).style.overflowWrap='anywhere';
 const actions=row();
 button('Original file',()=>download(bytes(d.Raw),'source-'+(d.ID||d.sha).slice(0,10)+(({'application/pdf':'.pdf','application/epub+zip':'.epub','image/png':'.png','image/jpeg':'.jpg'})[d.Kind]||(/html/.test(d.Kind)?'.html.txt':'.txt'))),actions);
 button('Edit copy',()=>edit(d),actions);
 button('Export Markdown',()=>download(['# '+d.Title,d.Author,d.URL,d.Resolved,d.Rights,d.Created,d.Tags,'SHA-256 '+(d.ID||d.sha),d.Text,'## Study notes',...Object.entries(d.Notes||{}).map(([p,t])=>'> '+p+'\n\n'+t)].filter(Boolean).join('\n\n'),'reading-copy.md'),actions);
 if(d.ID)button('Remove',async()=>{if(confirm('Remove this local copy, its original file, and its notes?')){await post('delete',{ID:d.ID});location.href='study.html'}},actions);
 const index=el('details');el('summary','Headings and possible Scripture references',index);
 let count=0;
 for(const [i,p] of parts.entries()){
  if(count<250&&p.length<180&&/^(#{1,6} |chapter |book |part |section |tractate |sermon )/i.test(p)){button(p,()=>go(i),index);count++}
 }
 const refs=[...new Set(d.Text.match(citation)||[])];
 for(const ref of refs.slice(0,120))link(ref+' · ','?find='+encodeURIComponent(ref),index);
 el('small',count+' headings shown · '+refs.length+' distinct reference strings detected. Verify against the text.',index);
 const notes=el('details');el('summary','My annotations',notes);
 for(const [quote,note] of Object.entries(d.Notes||{})){
  const i=parts.indexOf(quote);el('blockquote',quote,notes);el('p',note,notes);
  if(i>=0)button('Go to passage',()=>go(i),notes)
 }
 const tools=row();tools.id='tools';
 const prev=button('Previous',()=>go((page-1)*24),tools),label=el('small','',tools),next=button('Next',()=>go((page+1)*24),tools);
 const search=el('input','',tools);search.type='search';search.placeholder='Find in this book';
 let cursor=-1;
 search.oninput=()=>cursor=-1;
 function find(){const term=fold(search.value);if(!term)return;
 for(let j=1;j<=parts.length;j++){let i=(cursor+j)%parts.length;if(fold(parts[i]).includes(term)){cursor=i;go(i);return}}
 status('No matching passage.');scrollTo(0,0)}
 button('Find next',find,tools);search.onkeydown=e=>{if(e.key==='Enter')find()};
 const article=el('article');
 function go(i){
  page=Math.floor(i/24);draw();const target=document.getElementById('p'+i);
  if(target){target.style.background='#fae8b5';target.scrollIntoView({block:'center'})}
 }
 function draw(){
  localStorage.setItem(key,page);article.replaceChildren();
  label.textContent=(page+1)+' / '+Math.ceil(parts.length/24);prev.disabled=!page;next.disabled=(page+1)*24>=parts.length;
  parts.slice(page*24,page*24+24).forEach((p,j)=>{
   const i=page*24+j;
   const para=el(/^#+ /.test(p)?'h2':'p',p,article);para.id='p'+i;
   if(d.Notes?.[p])el('blockquote',d.Notes[p],article);
   const line=row(article);
   button('¶ '+(i+1)+' · Note',async()=>{
    const note=prompt('Annotation for this quotation. Matching quotations share a note.',d.Notes?.[p]||'');if(note===null)return;
    d.Notes||={};if(note.trim())d.Notes[p]=note;else delete d.Notes[p];
    const result=await post('save',d);location.href='?id='+result.ID+'&p='+i;
   },line);
   const refs=p.match(citation)||[];
   for(const ref of refs.slice(0,4))button(ref,()=>lookup(ref,line),line)
  })
 }
 draw();if(q.has('p'))go(requested)
}
async function shelf(){
 el('h1','My sources');link('Archivum · Import books and scans','?new');
 const form=row(),s=el('input','',form);s.type='search';s.placeholder='Passage, title, topic, or author';s.value=q.get('find')||'';
 const go=button('Search all books',search,form);go.className='primary';
 const info=el('small'),out=el('div');let run=0;
 function home(){
  run++;out.replaceChildren();info.textContent=saved.length+' personal copies · '+new Set(editions.filter(e=>e.sha).map(e=>e.sha)).size+' bundled or synced texts';
  link('Import a source','?new',out);
  for(const d of saved){const b=el('section','',out);link(d.Title,route(d),b);el('small',[d.Author,d.Tags,d.Created].filter(Boolean).join(' · '),b)}
 }
 async function search(){
  const term=fold(s.value);if(!term)return home();
  const id=++run;out.replaceChildren();const seen=new Set();let hits=0,missing=0;
  const items=[...saved,...editions.filter(e=>e.sha)];
  for(const [i,d] of items.entries()){
   if(id!==run)return;
   if(!d.ID&&seen.has(d.sha))continue;
   if(!d.ID)seen.add(d.sha);
   info.textContent='Searching '+(i+1)+' / '+items.length+' …';
   let text,notes;
   try{
    if(d.ID){const data=await open(d);text=data.Text;notes=data.Notes}
    else{const r=await fetch('/books/'+d.sha);if(!r.ok)throw Error();text=await r.text()}
   }catch{missing++;continue}
   if(id!==run)return;
   const parts=paragraphs(text),pos=parts.findIndex(p=>fold(p+' '+(notes?.[p]||'')).includes(term));
   if(pos<0&&!fold([d.Title,d.Author,d.Tags].join(' ')).includes(term))continue;
   const block=el('section','',out);hits++;
   link(d.Title,route(d)+(pos<0?'':'&p='+pos),block);el('small',d.Author||'',block);
   if(pos>=0){const p=parts[pos];if(notes?.[p])el('blockquote',notes[p],block);const at=Math.max(0,fold(p).indexOf(term)-90);el('p','¶ '+(pos+1)+' · '+p.slice(at,at+300),block)}
  }
  if(id===run)info.textContent=hits+' matching books · First matching passage per copy · '+missing+' unavailable';
 }
 s.onkeydown=e=>{if(e.key==='Enter')search()};s.oninput=()=>{if(!s.value)home()};
 if(s.value)await search();else home()
}
if(q.has('new')||q.has('edition'))edit(editions.find(e=>e.Edition===q.get('edition'))||{});
else if(q.has('id')||q.has('book'))await read(await open(q.has('id')?{ID:q.get('id')}:editions.find(e=>e.Edition===q.get('book'))));
else await shelf()
