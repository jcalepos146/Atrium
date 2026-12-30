import {D,esc,enc,fold,store,here,mine} from './data.js';
import {sourceRows} from './sources.js';
import {downloadText} from './reader.js';
import {apps,artwork,filterApps,searchRecords} from './app-catalog.js';

import {mount} from '../community.mjs';
import {studyShelf,studyApps} from './study-apps.js';
import {scientia,scriptorium} from './public-study.js';
const migrateIds=ids=>[...new Set(ids.map(id=>id==='bossuet'?'authors':id))];
const byId=new Map(apps.map(a=>[a.id,a]));
const categories=[...new Set(apps.map(a=>a.category))];
const saved=()=>migrateIds(store.get('apps:favorites',[]));
const recent=()=>migrateIds(store.get('apps:recent',[]));
const appPath=id=>'#/apps/'+id;
const image=a=>here('app-art/'+a.art+(artwork[a.art].source&&['aug','ben','bern','fran','thom','jes'].includes(a.art)?'.jpg':'.webp'));
const launch=a=>a.launch.startsWith('#')?a.launch:here(a.launch);
const credit=a=>{
  const c=artwork[a.art];
  return `<span class="art-credit"><a href="${esc(c.source)}" target="_blank" rel="noopener noreferrer">${esc(c.title)}</a>, ${esc(c.author)} · <a href="${esc(c.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(c.license)}</a>. Resized and cropped for display.</span>`;
};
const pin=a=>`<button class="app-pin" type="button" data-pin="${a.id}" aria-pressed="${saved().includes(a.id)}" aria-label="Save ${esc(a.name)}">${saved().includes(a.id)?'Saved':'Save'}</button>`;
const recordVisit=id=>store.set('apps:recent',[id,...recent().filter(x=>x!==id)].slice(0,8));
function bindPins(root,changed=()=>{}){
  root.addEventListener('click',e=>{
    const button=e.target.closest('[data-pin]');
    if(!button)return;
    const id=button.dataset.pin,all=saved();
    const next=all.includes(id)?all.filter(x=>x!==id):[id,...all];
    store.set('apps:favorites',next);
    root.querySelectorAll('[data-pin]').forEach(b=>{
      if(b.dataset.pin===id){b.setAttribute('aria-pressed',String(next.includes(id)));b.textContent=next.includes(id)?'Saved':'Save';}
    });
    changed();
  });
}
function card(a){
  return `<article class="app-card">
    <a class="app-card-art" href="${appPath(a.id)}" aria-label="About ${esc(a.name)}"><img src="${esc(image(a))}" alt="" loading="lazy" decoding="async"></a>
    <div class="app-card-body"><span class="app-category">${esc(a.category)}</span><h3><a href="${appPath(a.id)}">${esc(a.name)}</a></h3>
      <p>${esc(a.description)}</p><p class="small">${esc(a.availability)}</p><div class="app-card-actions"><a class="btn primary" href="${esc(launch(a))}">${esc(a.launchLabel)}</a>${a.launch!==appPath(a.id)?`<a class="btn" href="${appPath(a.id)}">Details and records</a>`:""}${pin(a)}</div></div>
    <details class="app-credit"><summary>Artwork credit</summary>${credit(a)}</details>
  </article>`;
}

function storefront(page){
  const initial=store.get('apps:storefront',{});
  page('App library',`<section class="app-store">
    <div class="app-store-head"><div><p class="eyebrow">Atrium software library</p><h1 class="title">Applications</h1><p class="lede">Launch bundled applications or browse their indexed records. Catalog-only entries do not contain the original application.</p></div><div class="acts"><a class="btn" href="#/lounge">Lounge</a><a class="btn" href="https://github.com/jcalepos146/Atrium/blob/main/atrium/docs/CONTRIBUTING-APPS.md">Submit an app</a></div></div>
    <div class="app-feature"><div class="app-feature-copy"><p class="eyebrow">Featured library</p><h2>Bibliotheca</h2><p>Discover the Catholic tradition through its authors, works, and editions.</p><a class="btn primary" href="bibliotheca/">Explore library</a></div><img src="${esc(image({art:'bc'}))}" alt="Historic reading room of the Biblioteca Casanatense, Rome"></div>
    <p class="app-feature-credit">${credit({art:'bc'})}</p>
    <div class="app-toolbar"><label>Find an application<input type="search" id="app-search" placeholder="Search applications"></label><label>Category<select id="app-category" aria-label="Category"><option value="">All categories</option>${categories.map(c=>`<option>${esc(c)}</option>`).join('')}</select></label><label class="app-toggle"><input type="checkbox" id="app-saved"> My applications</label></div>
    <details class="community"><summary>Community apps and repository sync</summary><p>External sites open separately. Sync saves titles and authors on this device.</p><div id="partners"></div></details><section id="recent-apps"></section><div id="app-count" class="small" role="status"></div><div id="app-grid" class="app-grid"></div>
    <p class="small app-edition-note">You are using the public web edition of Atrium. The separate desktop software can include personal offline collections and locally installed projects. Public web applications do not install desktop packages.</p>
  </section>`);
  const root=document.querySelector('.app-store'),q=root.querySelector('#app-search'),cat=root.querySelector('#app-category'),only=root.querySelector('#app-saved');
  mount(root.querySelector('#partners'));
  q.value=initial.query||'';cat.value=categories.includes(initial.category)?initial.category:'';only.checked=!!initial.saved;
  function draw(){
    store.set('apps:storefront',{query:q.value,category:cat.value,saved:only.checked});
    const hits=filterApps(q.value,cat.value,saved(),only.checked);
    root.querySelector('#app-count').textContent=hits.length+' applications';
    root.querySelector('#app-grid').innerHTML=hits.map(card).join('')||'<p class="empty">No applications match. Clear the filters or save an application.</p>';
    const rs=recent().map(id=>byId.get(id)).filter(Boolean);
    root.querySelector('#recent-apps').innerHTML=rs.length&&!q.value&&!cat.value&&!only.checked?`<h2 class="rule">Recently opened</h2><div class="app-recent">${rs.map(a=>`<a href="${appPath(a.id)}">${esc(a.name)}</a>`).join('')}</div>`:'';
  }
  q.oninput=cat.onchange=only.onchange=draw;
  bindPins(root,()=>{if(only.checked)draw();});
  root.addEventListener('click',e=>{
    const a=e.target.closest('a[href]');if(!a)return;
    const hit=apps.find(x=>a.getAttribute('href')===launch(x));if(hit)recordVisit(hit.id);
  });
  draw();
  studyShelf(root);
}

const actions={
  bc:[['English and Latin reading tools','reading-tools/'],['Launch original reading room','bibliotheca/'],['Authors','#/people'],['Collections','#/collections'],['Library search','#/find/'],['My library','#/mine']],
  denz:[['Launch Eodem Sensu','denzinger/'],['Source Library','denzinger/sources/'],['Dogmatica','denzinger/dogmatica/'],['Research Atlas','denzinger/research/'],['Atlas readings','atlas/readings.html'],['Observatory','denzinger/progress/'],['Source explorer','#/sources/denz'],['Scripture','#/apps/fig'],['Research desk','#/desk']],
  fig:[['Bible references','#/sources/fig'],['Doctrinal citations','#/sources/denz'],['Research desk','#/desk']],
  lect:[['Launch Lectionarium','lectionarium/'],['Cantus chant player','cantus/'],['Calendar records','#/sources/lect/East%20Syrian%201894'],['Solemnis chapel','solemnis/'],['Traditions','#/sources/lect']],
  authors:[['Launch original Bossuet reader','Bossuet-Rule-of-Faith-and-Grace/reader.html'],['Bossuet editions','#/work/'+enc('bossuet:work/rule-of-faith-and-grace')],['Bossuet sections','#/sources/bossuet'],['Research desk','#/desk']],
  prdl:[['Collected works','#/apps/authors'],['All authors','#/people'],['Source explorer','#/sources/prdl']],
  quiz:[['Start full assessment','#/assessment'],['Full window','quiz.html'],['Source question index','#/sources/quiz']],
  vault:[['My library','#/mine'],['Rights and credits','#/credits']],
  hall:[['Open Reading Hall','#/hall'],['Ultra light','#/hall/ultra'],['Retro','#/hall/retro'],['High detail','#/hall/high'],['Lounge','#/lounge']],
  solemnis:[['Open chapel','solemnis/'],['Lectionarium','#/apps/lect']]
};
const sourceNames={bc:'Bibliotheca',denz:'Eodem Sensu',lect:'Lectionarium',fig:'Scripture',bossuet:'Bossuet',prdl:'PRDL',quiz:'Quiz'};
const direct=new Set(['hall','solemnis']);
function appHeader(a){
  return `<p class="trail"><a href="#/apps">App library</a> / ${esc(a.name)}</p>
  <div class="app-detail"><img src="${esc(image(a))}" alt=""><div><p class="eyebrow">${esc(a.category)} · Public web edition</p><h1 class="title">${esc(a.name)}</h1><p class="lede">${esc(a.description)}</p><p>${esc(a.hint)}</p><p class="small">${esc(a.availability)}</p>
    <div class="acts">${(actions[a.id]||[]).map(([label,path],i)=>`<a class="btn${!i?' primary':''}" href="${esc(path.startsWith('#')?path:here(path))}">${esc(label)}</a>`).join('')}${pin(a)}</div>
    <details class="app-credit"><summary>Artwork credit</summary>${credit(a)}</details></div></div>`;
}
export async function library(id,page){
  if(id==='academia'){
    const route=location.hash;
    const {academia}=await import('./academia.js');
    if(location.hash===route){recordVisit(id);academia(page);}
    return;
  }
  if(id==='archive'||id==='prayer'){
    const route=location.hash;
    const render=id==='archive'?(await import('./archive.js')).archive:(await import('./prayer.js')).prayer;
    if(location.hash===route){recordVisit(id);render(page);}
    return;
  }
  if(Object.hasOwn(studyApps,id)){studyApps[id](page);return;}
  if(id==='scientia'){scientia(page);return;}
  if(id==='scriptorium'){scriptorium(page);return;}
  const legacy=id==='bossuet';
  if(legacy)id='authors';
  if(!byId.has(id)){storefront(page);return;}
  const app=byId.get(id);recordVisit(id);
  if(direct.has(id)){page(app.name,`<section class="app-room" data-app="${id}">${appHeader(app)}<p class="small">${id==='solemnis'?'The chapel includes a timeline, multiple viewpoints, a study guide, and an optional local missal.':'The hall offers keyboard and touch navigation, multiple quality settings, and a catalog-based route to each book.'}</p></section>`);bindPins(document.querySelector('.app-room'));return;}
  const rows=[],route=location.hash;
  const records=await sourceRows();
  if(location.hash!==route)return;
  function add(group,title,path,sub='',alias='',year=null,work=null,edition=null){
    rows.push({group,title,path,sub,index:fold([title,sub,alias].join(' ')),year:Number(year)||null,work,edition});
  }
  if(id==='quiz')add('Assessment','Start the theology quiz','assessment');
  if(id==='denz')for(const c of D.cat.cases)add('Cases',c.title,'case/'+enc(c.id),c.id);
  for(const r of records.values()){
    if(r.source===id&&['Question','Lectionary day'].includes(r.kind))
      add(r.kind,r.title,'reference/'+enc(r.id),r.extra,r.search);
  }
  if(id==='lect')for(const t of D.cat.traditions)add('Traditions',t.name,'tradition/'+enc(t.id),records.get(t.id)?.extra||t.family,(t.alsoCalled||[]).join(' '));
  if(id==='prdl'||id==='bc')for(const p of D.cat.persons.filter(p=>p.source===id))
    add('Authors',p.name,'person/'+enc(p.id),[p.dates||[p.born,p.died].filter(Boolean).join(' to '),p.era,p.tradition].filter(Boolean).join(' · '),[p.name,p.dates,p.sameAs,p.summary,...(p.tags||[])].join(' '),p.born||String(p.dates||'').match(/\b\d{3,4}\b/)?.[0]);
  for(const [key,title,source,label] of D.passages){
    if(id==='authors'&&source==='bossuet'){
      add('Sections',label+' · '+title,'passage/'+enc(key),'Jacques-Bénigne Bossuet',records.get(key)?.search||'');
      continue;
    }
    if(source!==id)continue;
    const num=key.split('/').pop();
    add({denz:'Entries',fig:'Bible books',bossuet:'Sections'}[id]||'Passages',
      id==='denz'?num+' · '+title:title,(id==='bossuet'?'passage/':'reference/')+enc(key),records.get(key)?.extra||label,records.get(key)?.search||'');
  }
  for(const w of D.cat.works){
    if(id==='authors'){
      if(!w.author)continue;
      const author=w.author.replace('Jacques Bénigne Bossuet','Jacques-Bénigne Bossuet');
      add('Works',w.title,'work/'+enc(w.id),author,w.category,w.year,w.id);
      for(const e of w.hosted)add('Read',w.kind==='reading-list'?e.label:w.title,'read/'+enc(e.id),author,[e.label,w.title].join(' '),w.year,w.id,e);
    }else if(id==='vault'){
      for(const e of w.hosted)add(sourceNames[w.source]||w.source,w.title,'read/'+enc(e.id),[w.author,e.label,e.rights.basis].filter(Boolean).join(' · '),[e.language,e.translator,w.description].join(' '),w.year,w.id,e);
    }else if(w.source===id){
      add('Works',w.title,'work/'+enc(w.id),[w.author,w.year,w.category,w.tradition].filter(Boolean).join(' · '),w.description,w.year,w.id);
      for(const e of w.hosted)add('Read',w.title,'read/'+enc(e.id),[w.author,e.label,e.language,e.rights.basis].filter(Boolean).join(' · '),w.author,w.year,w.id,e);
    }
  }
  const authors=id==='authors'?[...new Set(rows.map(r=>r.sub))].sort((a,b)=>a.localeCompare(b)):[];
  const groups=[...new Set(rows.map(r=>r.group))];
  const centuries=[...new Set(rows.filter(r=>r.year>0).map(r=>Math.floor(r.year/100)*100))].sort((a,b)=>a-b);
  const hosted=rows.filter(r=>r.edition);
  page(app.name,`<section class="app-room" data-app="${id}">${appHeader(app)}
    <h2 class="rule">${id==='vault'?'Verified editions':'Explore records'}</h2>
    <div class="app-directory-tools"><label>Search<input type="search" aria-label="Search ${esc(app.name)}" placeholder="Search ${esc(app.name)}"></label>
    ${authors.length?`<label>Author<select data-author><option value="">All authors</option>${authors.map(x=>'<option>'+esc(x)+'</option>').join('')}</select></label>`:''}
    <label>Type<select aria-label="Filter results" data-group><option value="">All results</option>${groups.map(g=>'<option>'+esc(g)+'</option>').join('')}</select></label>
    ${centuries.length?`<label>Period<select aria-label="Filter period" data-year><option value="">All years</option>${centuries.map(y=>`<option value="${y}">${y} to ${y+99}</option>`).join('')}</select></label>`:''}
    <label>Sort<select aria-label="Sort results" data-sort><option value="relevance">Catalog order</option><option value="title">Title</option><option value="oldest">Oldest first</option><option value="newest">Newest first</option></select></label>
    ${rows.length?'<label class="app-toggle"><input type="checkbox" data-kept> Saved records only</label>':''}</div>
    ${hosted.length?'<div class="app-compare"><button class="btn" data-compare disabled>Compare selected editions</button><span data-selection role="status">Select two editions</span></div>':''}
    <div class="acts"><button class="btn" data-clear>Reset filters</button><button class="btn" data-export>Export results</button></div>
    <p class="small" role="status" data-count></p><p class="small" role="status" data-message></p><ul class="recs"></ul><button class="btn" data-more>Show more</button></section>`);
  const root=document.querySelector('.app-room'),input=root.querySelector('input[type=search]'),filter=root.querySelector('[data-group]'),period=root.querySelector('[data-year]'),sort=root.querySelector('[data-sort]'),kept=root.querySelector('[data-kept]'),list=root.querySelector('ul'),more=root.querySelector('[data-more]'),compare=root.querySelector('[data-compare]'),key='apps/'+id;
  const author=root.querySelector('[data-author]');
  const prefs=legacy?{q:'Bossuet'}:store.get(key,{});
  if(author&&authors.includes(prefs.author))author.value=prefs.author;
  let results=[];
  input.value=prefs.q||'';if(groups.includes(prefs.group))filter.value=prefs.group;
  if(period&&centuries.includes(Number(prefs.year)))period.value=prefs.year;
  if(['relevance','title','oldest','newest'].includes(prefs.sort))sort.value=prefs.sort;
  if(kept)kept.checked=!!prefs.kept;
  let limit=32;const selected=new Set();
  const prior=id==='authors'?store.get('apps/bossuet:saved',[]):[];
  const recordSaved=()=>store.get(key+':saved',prior);
  const isKept=r=>r.work?mine.bookmarks().includes(r.work):recordSaved().includes(r.path);
  function selection(){
    if(!compare)return;
    compare.disabled=selected.size!==2;
    root.querySelector('[data-selection]').textContent=selected.size+' of 2 editions selected';
  }
  function draw(){
    const q=fold(input.value.trim()),group=filter.value,year=period?.value||'';
    const hits=searchRecords(rows,q,group,year,sort.value).filter(r=>(!author?.value||r.sub===author.value)&&(!kept?.checked||isKept(r)));
    results=hits;
    store.set(key,{q:input.value,group,year,author:author?.value,sort:sort.value,kept:!!kept?.checked});
    root.querySelector('[data-count]').textContent=hits.length+' results';
    list.innerHTML=hits.slice(0,limit).map(r=>`<li class="rec app-record"><a href="#/${esc(r.path)}"><b>${esc(r.title)}</b><small>${esc(r.group)} · ${esc(r.sub)}</small></a><div class="app-record-actions">${`<button class="app-pin" data-keep="${esc(r.path)}" aria-pressed="${isKept(r)}">${isKept(r)?'Saved':'Save'}</button>`}${r.edition?`<label><input type="checkbox" data-edition="${esc(r.edition.id)}" ${selected.has(r.edition.id)?'checked':''}> Compare</label><button class="app-pin" data-download="${esc(r.edition.id)}">Download</button>`:''}</div></li>`).join('');
    if(!hits.length)list.innerHTML='<li class="empty">No matching records.</li>';
    more.hidden=limit>=hits.length;selection();
  }
  function reset(){limit=32;draw();}
  input.oninput=filter.onchange=sort.onchange=reset;if(period)period.onchange=reset;if(kept)kept.onchange=reset;
  if(author)author.onchange=reset;
  root.querySelector('[data-clear]').onclick=()=>{
    input.value=filter.value='';sort.value='relevance';
    if(period)period.value='';if(author)author.value='';if(kept)kept.checked=false;
    selected.clear();reset();input.focus();
  };
  root.querySelector('[data-export]').onclick=()=>{
    const data=results.map(({title,sub,path,group,year})=>({title,sub,group,year,url:new URL('#/'+path,location.href).href}));
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=id+'-results.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  };
  more.onclick=()=>{limit+=32;draw();};
  bindPins(root);
  list.addEventListener('change',e=>{
    const box=e.target.closest('[data-edition]');if(!box)return;
    if(box.checked&&selected.size>=2){box.checked=false;root.querySelector('[data-selection]').textContent='Uncheck an edition before choosing another.';return;}
    if(box.checked)selected.add(box.dataset.edition);else selected.delete(box.dataset.edition);selection();
  });
  if(compare)compare.onclick=()=>{if(selected.size!==2)return;const [left,right]=selected;mine.saveDesk({...mine.desk(),left,right});location.hash='#/desk';};
  list.addEventListener('click',async e=>{
    const keep=e.target.closest('[data-keep]');
    if(keep){
      const row=rows.find(r=>r.path===keep.dataset.keep);if(!row)return;
      if(row.work)mine.toggleBookmark(row.work);else {const all=recordSaved();store.set(key+':saved',all.includes(row.path)?all.filter(x=>x!==row.path):[row.path,...all]);}
      draw();const replacement=Array.from(list.querySelectorAll('[data-keep]')).find(b=>b.dataset.keep===row.path);replacement?.focus();
      return;
    }
    const btn=e.target.closest('[data-download]');if(!btn)return;
    const row=hosted.find(r=>r.edition.id===btn.dataset.download),message=root.querySelector('[data-message]');
    if(!row)return;btn.disabled=true;message.textContent='Verifying the edition before download…';
    try{
      await downloadText(row.edition);
      message.textContent='Verified original file sent to your browser. '+(row.edition.rights.statement||'');
    }catch(err){message.textContent='Download refused: '+err.message;}
    finally{btn.disabled=false;}
  });
  draw();
}
