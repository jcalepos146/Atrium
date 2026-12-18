import {bindCovers} from '../covers.js';
import {D,esc,enc,fold,store} from './data.js';

const apps = {
  denz:['Denzinger','Find an entry number, council, or doctrinal case'],
  lect:['Lectionarium','Compare liturgical traditions and source years'],
  fig:['Scripture','Browse biblical books and follow citations'],
  bossuet:['Bossuet','Jump to a section of The Rule of Faith and Grace'],
  prdl:['PRDL','Find a theologian or an early printed work'],
  bc:['Bibliotheca','Browse the reading room by subject'],
  quiz:['Theology Quiz','Start an assessment or explore the question bank'],
  vault:['Local editions','Read across projects and inspect the rights for each text']
};
import {sourceRows} from './sources.js';

export async function library(id,page){
  if(!Object.hasOwn(apps,id)){
    if(!document.querySelector('#covers-css')){
      const link=document.createElement('link');
      link.id='covers-css'; link.rel='stylesheet'; link.href=new URL('../covers.css',import.meta.url);
      document.head.append(link);
    }
    const cards=Object.entries(apps).map(([key,[name,hint]],i)=>
      `<a href="#/apps/${key}" data-id="${key}" title="${hint}"><small>✠ · ${['I','II','III','IV','V','VI','VII','VIII'][i]}</small><b>${name}</b></a>`);
    page('Apps',`<p class="eyebrow">Atrium · <a href="#/lounge">Lounge</a></p><h1>App library</h1>
      <div class="app-deck" style="display:block"><div class="at-covers">${cards.join('')}</div></div>
      <p id="cover-description"></p><p><a class="btn" href="./solemnis/">Solemnis · Enter the Christmas High Mass</a></p>`);
    bindCovers(document.querySelector('.at-covers'),document.querySelector('#cover-description'));
    return;
  }
  const [name,hint]=apps[id], rows=[];
  function add(group,title,path,sub='',alias=''){
    rows.push({group,title,path,sub,index:fold([title,sub,alias].join(' '))});
  }
  const route=location.hash;
  const records=await sourceRows();
  if(location.hash!==route)return;
  if(id==='quiz')add('Assessment','Start the theology quiz','assessment');
  if(id==='denz')for(const c of D.cat.cases)add('Cases',c.title,'case/'+enc(c.id),c.id);
  for(const r of records.values()){
    if(r.source===id&&['Question','Lectionary day'].includes(r.kind))
      add(r.kind,r.title,'reference/'+enc(r.id),r.extra,r.search);
  }
  if(id==='lect')for(const t of D.cat.traditions)add('Traditions',t.name,'tradition/'+enc(t.id),records.get(t.id)?.extra||t.family);
  for(const [key,title,source,label] of D.passages){
    if(source!==id)continue;
    const num=key.split('/').pop();
    add({denz:'Entries',fig:'Bible books',bossuet:'Sections'}[id]||'Passages',
      id==='denz'?num+' · '+title:title,(id==='bossuet'?'passage/':'reference/')+enc(key),records.get(key)?.extra||label,records.get(key)?.search||'');
  }
  for(const w of D.cat.works){
    if(id==='vault'){
      for(const e of w.hosted)add(w.source,w.title,'read/'+enc(e.id),e.label+' · '+e.rights.basis,w.author);
    }else if(w.source===id){
      add('Works',w.title,'work/'+enc(w.id),[w.author,w.year,w.category,w.tradition].filter(Boolean).join(' · '),w.description);
      for(const e of w.hosted)add('Read',w.title,'read/'+enc(e.id),e.label,w.author);
    }
  }
  const groups=[...new Set(rows.map(r=>r.group))];
  page(name,`<section class="app-room" data-app="${id}"><p><a href="#/apps">App library</a> / <a href="#/lounge">Lounge</a></p>
    <h1>${name}</h1><p>${hint}</p>
    <div class="acts">${id==='lect'?'<a class="btn" href="./solemnis/">Solemnis · 3D High Mass</a>':''}${id==='vault'?'<a class="btn" href="#/credits">Credits</a>':
      '<a class="btn" href="#/sources/'+id+'">Source explorer</a>'}
      <a class="btn" href="#/desk">Research desk</a></div>
    <p><input type="search" aria-label="Search ${name}" placeholder="Search ${name}">
    <select aria-label="Filter results"><option value="">All results</option>${groups.map(g=>'<option>'+esc(g)+'</option>').join('')}</select></p>
    <div aria-live="polite"></div><ul class="recs"></ul><button class="btn">Show more</button></section>`);
  const root=document.querySelector('.app-room'),input=root.querySelector('input'),filter=root.querySelector('select');
  const more=root.querySelector('button'),key='apps/'+id;
  const saved=store.get(key,{});
  input.value=saved?.q||'';
  if(groups.includes(saved?.group))filter.value=saved.group;
  let limit=32;
  function draw(){
    const q=fold(input.value.trim()),group=filter.value;
    const hits=rows.filter(r=>(!group||group===r.group)&&r.index.includes(q));
    store.set(key,{q:input.value,group});
    root.querySelector('[aria-live]').textContent=hits.length+' results';
    root.querySelector('ul').innerHTML=hits.slice(0,limit).map(r=>
      `<li class="rec"><a href="#/${esc(r.path)}"><b>${esc(r.title)}</b><br><small>${esc(r.group)} · ${esc(r.sub)}</small></a></li>`).join('');
    more.hidden=limit>=hits.length;
  }
  input.oninput=filter.onchange=()=>{limit=32;draw()};
  more.onclick=()=>{limit+=32;draw()};
  draw();
}
