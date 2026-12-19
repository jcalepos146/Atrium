import {D,enc,esc,fold,store,here} from './data.js';

const apps=[
 ['repetitio','Repetitio','Review flagged questions and make your own cards.'],
 ['disputatio','Disputatio','Weigh objections, cite works, and draft a reply.'],
 ['chronicon','Chronicon','Follow the catalog by year, author, and source.']
];
const $=id=>document.getElementById('sa-'+id);
const flags=()=>Object.entries(store.get('quizStudy',{})).filter(([,v])=>v?.flag&&typeof v.prompt==='string');
const workLink=w=>`<a href="#/work/${enc(w.id)}">${esc(w.title)}</a>`;
function styles(){
 if($('css'))return;
 const link=document.createElement('link');
 Object.assign(link,{id:'sa-css',rel:'stylesheet',href:here('app/study-apps.css')});document.head.append(link);
}
function save(key,value){
 try{localStorage.setItem('atrium:'+key,JSON.stringify(value));$('status').textContent='Saved on this device';return true}
 catch{$('status').textContent='Storage unavailable. Export or copy your work before leaving.';return false}
}
function download(name,text){
 const link=document.createElement('a');link.download=name;
 link.href=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}));link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
export function studyShelf(root,id){
 styles();
 const section=document.createElement('section');section.className='sa';
 section.innerHTML=`<h2 class="rule">Study tools</h2><div class="sa-tools">${apps.map(([slug,name,line],i)=>
  `<a href="#/apps/${slug}"><small>${['I · Recall','II · Argument','III · History'][i]}</small><strong>${name}</strong><span>${line}</span></a>`).join('')}</div>`;
 section.insertAdjacentHTML('beforeend','<div class="sa-tools"><a href="#/apps/scientia"><strong>Scientia</strong><span>Search hosted doctrine and primary texts.</span></a><a href="#/apps/scriptorium"><strong>Scriptorium / Archivum</strong><span>Open your own documents locally and keep notes.</span></a></div>');
 if(id)root.querySelector('.app-room .acts')?.after(section);
 else root.append(section);
}
function start(page,index,html){
 styles();
 const [,title,description]=apps[index];
 page(title,`<section class="sa"><p class="eyebrow"><a href="#/apps">App library</a> &nbsp; / &nbsp; Study tools</p>
 <h1 class="title">${title}</h1><p class="lede">${description}</p>${html}
 <p id="sa-status" class="sa-meta" role="status"></p></section>`);
}
function repetitio(page){
 const key='recall.1',state=store.get(key,{cards:[],schedule:{}});
 let preview=false;
 start(page,0,`<div class="sa-bar"><a class="btn" href="#/assessment">Take the quiz</a>
 <button id="sa-mode" class="btn">Browse all</button><button class="btn" id="sa-export">Export cards</button></div>
 <p id="sa-count" class="sa-meta"></p><div id="sa-card" class="sa-sheet"></div>
 <form id="sa-form"><h2 class="rule">Create a card</h2><div class="sa-pair">
 <label>Prompt<textarea required name="prompt" maxlength="1200"></textarea></label>
 <label>Recall notes<textarea required name="back" maxlength="4000"></textarea></label></div>
 <button class="btn primary">Add card</button></form>`);
 let pos=0;
 const cards=()=>[...flags().map(([id,v])=>({id:'q'+id,prompt:v.prompt,back:v.note,qi:id})),...state.cards];
 const schedule=c=>state.schedule[c.id]?.prompt===c.prompt?state.schedule[c.id]:{};
 function draw(){
  const all=cards(),due=all.filter(c=>!(schedule(c).due>Date.now()));
  const list=preview?all:due;pos=Math.min(pos,Math.max(0,list.length-1));
  $('count').textContent=due.length+' due · '+all.length+' cards · '+flags().length+' flagged in the quiz';
  $('mode').textContent=preview?'Show due':'Browse all';
  const card=list[pos];
  if(!card){
   $('card').textContent=all.length?'Review complete. Next card due '+new Date(Math.min(...all.map(c=>schedule(c).due))).toLocaleString()+'.':'Flag a question in the assessment or create a card below.';
   return;
  }
  $('card').innerHTML=`<div class="sa-bar"><small>${card.qi?'Quiz reflection':'Personal card'} · ${pos+1} of ${list.length}</small>
  <button id="sa-next" class="btn" ${list.length<2?'disabled':''}>Next card</button></div>
  <h2>${esc(card.prompt)}</h2><button class="btn primary" id="sa-show">Reveal notes</button>
  <div hidden id="sa-back"><p>${esc(card.back||'Explain your position, then give the strongest objection to it.')}</p>
  ${card.qi?`<p><a href="#/reference/${enc('quiz:prompt/'+card.qi)}">Compare the positions</a> · <a href="#/apps/disputatio">Open Disputatio</a></p>`:''}
  <p>When should this card return?</p><div class="sa-bar">${[[10,'10 minutes'],[1440,'Tomorrow'],[10080,'7 days']].map(([m,t])=>`<button class="btn" data-delay="${m}">${t}</button>`).join('')}
  ${card.qi?'':'<button class="btn" id="sa-delete">Delete card</button>'}</div></div>`;
  $('show').onclick=()=>{$('show').hidden=true;$('back').hidden=false;$('back').querySelector('button').focus()};
  $('next').onclick=()=>{pos=(pos+1)%list.length;draw()};
  $('back').querySelectorAll('[data-delay]').forEach(b=>b.onclick=()=>{
   state.schedule[card.id]={prompt:card.prompt,due:Date.now()+Number(b.dataset.delay)*60000};
   if(save(key,state)){preview=false;pos=0;draw()}
  });
  if($('delete'))$('delete').onclick=()=>{
   if(!confirm('Delete this personal card?'))return;
   state.cards=state.cards.filter(c=>c.id!==card.id);delete state.schedule[card.id];if(save(key,state))draw()
  };
 }
 $('mode').onclick=()=>{preview=!preview;pos=0;draw()};
 $('form').onsubmit=e=>{
  e.preventDefault();const data=new FormData(e.target);
  const prompt=data.get('prompt').trim(),back=data.get('back').trim();if(!prompt||!back)return;
  state.cards.unshift({id:'personal-'+Date.now(),prompt,back});
  if(save(key,state)){e.target.reset();preview=false;pos=0;draw()}else state.cards.shift();
 };
 $('export').onclick=()=>download('Repetitio.md',cards().map(c=>'## '+c.prompt+'\n\n'+(c.back||'')).join('\n\n'));
 draw();
}
function disputatio(page){
 const key='arguments.1',empty=()=>({question:'',objection:'',response:'',reply:'',sources:[]});
 const docs=store.get(key,[]);if(!docs.length)docs.push(empty());
 const prompts=flags();
 let active=0;
 start(page,1,`<div class="sa-bar"><select id="sa-docs" aria-label="Saved drafts"></select><button class="btn" id="sa-new">New draft</button>
 <button class="btn" id="sa-export">Export Markdown</button><button class="btn" id="sa-remove">Delete draft</button></div>
 <p class="sa-meta">Drafts stay on this device. Export a copy before clearing browser storage.</p>
 ${prompts.length?`<label>Start a new draft from a quiz flag<select id="sa-import"><option value="">Choose a question</option>${prompts.map(([,v],i)=>`<option value="${i}">${esc(v.prompt)}</option>`).join('')}</select></label>`:''}
 <div class="sa-sheet"><label>Question<textarea id="sa-question" maxlength="3000"></textarea></label>
 <div class="sa-pair"><label>Strongest objection<textarea id="sa-objection"></textarea></label>
 <label>My position<textarea id="sa-response"></textarea></label></div>
 <label>Reply to the objection<textarea id="sa-reply"></textarea></label></div>
 <h2 class="rule">Sources</h2><div id="sa-sources"></div>
 <label>Find a catalog work<input id="sa-find" type="search" placeholder="Author or title"></label><ul id="sa-hits"></ul>`);
 const fields=['question','objection','response','reply'],doc=()=>docs[active];
 function titles(){
  $('docs').innerHTML=docs.map((d,i)=>`<option value="${i}">${esc(d.question.trim().slice(0,68)||'Draft '+(i+1))}</option>`).join('');
  $('docs').value=active;
 }
 function citations(){
  $('sources').innerHTML=doc().sources.map((s,i)=>{
   const w=D.works.get(s.id);
   return `<div class="sa-source">${w?workLink(w):esc(s.id)}
    <label>Edition, page, or section<input data-loc="${i}" value="${esc(s.loc)}"></label><button class="btn" data-drop="${i}">Remove</button></div>`
  }).join('');
  $('sources').querySelectorAll('[data-loc]').forEach(n=>n.oninput=()=>{doc().sources[n.dataset.loc].loc=n.value;save(key,docs)});
  $('sources').querySelectorAll('[data-drop]').forEach(n=>n.onclick=()=>{doc().sources.splice(+n.dataset.drop,1);save(key,docs);citations();find()});
 }
 function find(){
  const q=fold($('find').value.trim());
  const hits=q?D.cat.works.filter(w=>fold([w.author,w.title].join(' ')).includes(q)).slice(0,10):[];
  $('hits').innerHTML=hits.map((w,i)=>`<li><button class="btn" data-add="${i}" ${doc().sources.some(s=>s.id===w.id)?'disabled':''}>Cite</button> ${esc(w.title)} · ${esc(w.author)}</li>`).join('')||(q?'<li>No work found.</li>':'');
  $('hits').querySelectorAll('button').forEach(b=>b.onclick=()=>{doc().sources.push({id:hits[b.dataset.add].id,loc:''});save(key,docs);citations();find()});
 }
 function display(){
  titles();fields.forEach(f=>$(f).value=doc()[f]);citations();$('find').value='';find();
 }
 function add(question=''){docs.unshift({...empty(),question});active=0;save(key,docs);display();$('question').focus()}
 fields.forEach(f=>$(f).oninput=()=>{doc()[f]=$(f).value;save(key,docs);if(f==='question')titles()});
 $('find').oninput=find;
 $('docs').onchange=e=>{active=Number(e.target.value);display()};
 $('new').onclick=()=>add();
 if($('import'))$('import').onchange=e=>{if(e.target.value!=='')add(prompts[+e.target.value][1].prompt);e.target.value=''};
 $('remove').onclick=()=>{
  if(!confirm('Delete this draft and its citations?'))return;
  docs.splice(active,1);if(!docs.length)docs.push(empty());active=0;save(key,docs);display()
 };
 $('export').onclick=()=>{
  const d=doc();
  const refs=d.sources.map(s=>{
   const w=D.works.get(s.id);
   return '- '+[w?.author,w?.title||s.id,w?.year,s.loc,new URL('#/work/'+enc(s.id),location.href).href].filter(Boolean).join(', ');
  });
  download('Disputatio.md',['# '+d.question,'## Objection',d.objection,'## Position',d.response,'## Reply',d.reply,'## Sources',refs.join('\n')].join('\n\n'))
 };
 display()
}
function chronicon(page){
 const works=D.cat.works.filter(w=>/^\d{3,4}$/.test(w.year)).sort((a,b)=>a.year-b.year||a.title.localeCompare(b.title));
 const sources=new Map(D.cat.sources.map(s=>[s.id,s.name]));
 start(page,2,`<div class="sa-bar"><input type="search" id="sa-query" placeholder="Author or title" aria-label="Author or title">
 <select id="sa-century" aria-label="Century"><option value="">All centuries</option>${[...new Set(works.map(w=>Math.ceil(w.year/100)))].map(c=>`<option value="${c}">${100*c-99} to ${100*c}</option>`).join('')}</select>
 <select id="sa-source" aria-label="Source project"><option value="">All projects</option>${[...new Set(works.map(w=>w.source))].map(s=>`<option value="${esc(s)}">${esc(sources.get(s)||s)}</option>`).join('')}</select>
 <label><input type="checkbox" id="sa-local"> Readable here</label><button class="btn" id="sa-reset">Reset</button></div>
 <p class="sa-meta" id="sa-count" role="status"></p><ol id="sa-years"></ol>`);
 function draw(){
  const q=fold($('query').value.trim()),c=+$('century').value,s=$('source').value;
  const results=works.filter(w=>(!c||Math.ceil(w.year/100)===c)&&(!s||w.source===s)&&(!$('local').checked||w.hosted.length)&&fold([w.author,w.title].join(' ')).includes(q));
  $('count').textContent=results.length+' of '+works.length+' works with a single catalog year. Dates describe catalog records and may reflect later editions.';
  $('years').innerHTML=results.map(w=>`<li><strong>${esc(w.year)}</strong><div>${workLink(w)}<small>${esc([w.author,sources.get(w.source)||w.source].filter(Boolean).join(' · '))}</small></div>${w.hosted.length?`<a class="btn" href="#/read/${enc(w.hosted[0].id)}">Read</a>`:''}</li>`).join('');
 }
 for(const f of ['query','century','source','local'])$(f).oninput=draw;
 $('reset').onclick=()=>{$('query').value=$('century').value=$('source').value='';$('local').checked=false;draw()};
 draw();
}
export const studyApps={repetitio,disputatio,chronicon};
