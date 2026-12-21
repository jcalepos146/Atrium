import { archived, D, enc, esc, fold, here } from './data.js';
import { magisterialSources } from './magisterial.js';

const groups = {
  all: 'All sources', denz: 'Denzinger', lect: 'Lectionarium', fig: 'Bible',
  bossuet: 'Bossuet', quiz: 'Quiz', bc: 'Bibliotheca', prdl: 'PRDL'
};
const ref = id => '#/reference/' + enc(id);
const work = id => '#/work/' + enc(id);
const button = (url, label) => `<a class="btn" href="${esc(url)}">${esc(label)}</a>`;
const link = (id, label) => `<a href="${ref(id)}">${esc(label)}</a>`;
const privateBuild = () => document.querySelector('meta[name="atrium-private"]') !== null;
let cache;

async function json(file) {
  const r = await fetch(here(file));
  if (!r.ok) throw new Error('Could not load ' + file);
  return r.json();
}

async function index() {
  const [data, questions, files] = await Promise.all([
    json('data/references.json'), json('questions.json'),
    privateBuild() ? json('private/index.json') : {}
  ]);
  const rows = new Map(), citations = new Map(), parents = new Map();
  function add(id, source, kind, title, extra, terms = '') {
    rows.set(id, {id, source, kind, title, extra, search:fold([id, kind, title, extra, terms].join(' '))});
  }
  for (const w of D.cat.works) {
    add(w.id, w.source, 'Work', w.title, [w.author, w.year, w.tradition].filter(Boolean).join(' · '), w.category);
    for (const num of w.entryIds || []) {
      if (!parents.has(num)) parents.set(num, []);
      parents.get(num).push(w);
    }
  }
  for (const [id, title, source, label] of D.passages) {
    const key = id.split('/')[1];
    if (source === 'denz') {
      const [ds, , weight, refs] = data.entries[key];
      const terms = refs.map(([n,c,v]) => {
        const [slug,name,aliases] = data.books[n];
        if (!citations.has(slug)) citations.set(slug, []);
        citations.get(slug).push({id, title, c, v});
        return [name,...aliases].map(a => `${a} ${c}:${v}`).join(' ');
      });
      add(id, source, 'Entry', title, ['D ' + key, ...ds.map(x=>'DS ' + x), label].filter(Boolean).join(' · '),
        [weight,...terms].join(' '));
    } else if (source === 'fig') {
      const [,name,aliases] = data.books.find(b => b[0] === key);
      add(id, source, 'Bible book', title, [label, name !== title ? name : ''].filter(Boolean).join(' · '), aliases.join(' '));
    } else add(id, source, 'Section', title, label || '');
  }
  for (const t of D.cat.traditions) {
    const [regions] = data.traditions[t.id.split('/')[1]];
    add(t.id, 'lect', 'Tradition', t.name, [t.family,...(regions || [])].join(' · '), (t.alsoCalled || []).join(' '));
  }
  for (const [key, day] of Object.entries(data.calendar.days))
    add('lect:day/'+key, 'lect', 'Lectionary day', day.t, (day.r || data.calendar.days[day.as].r).map(pair=>pair[1]).join(' · '), 'East Syrian 1894');
  questions.forEach(([n,prompt,answers],i) => {
    const id='quiz:prompt/'+n;
    add(id, 'quiz', 'Question', prompt, 'Question ' + (i+1), answers.flat().join(' '));
    rows.get(id).answers = answers;
  });
  return {data, rows, citations, parents, files};
}

function directory(group, initial, db, page) {
  if (!Object.hasOwn(groups, group)) group = 'all';
  const rows = [...db.rows.values()].filter(r => group === 'all' || r.source === group);
  const kinds = [...new Set(rows.map(r=>r.kind))].sort();
  page('Sources', `<section class="source-head">
    <p class="eyebrow">${privateBuild() ? 'Private study copy' : 'Atrium'} · Source explorer</p>
    <h1 class="title">Explore the sources</h1>
    <p>Look up a decree, trace a biblical citation, or browse a liturgical calendar.</p>
    <nav aria-label="Source projects" class="source-tabs">${Object.entries(groups).map(([k,v]) =>
      `<a href="#/sources/${k}" ${k===group?'aria-current="page"':''}>${v}</a>`).join('')}</nav>
    <div class="source-form"><input type="search" aria-label="Filter sources" placeholder="Try Matthew 16:18, DS 3074, or grace" value="${esc(initial)}">
    <select aria-label="Record type"><option value="">All record types</option>${kinds.map(k=>`<option>${k}</option>`).join('')}</select></div>
    <div class="source-examples"><span>Try</span>${[['denz','Matthew 16:18'],['denz','DS 3074'],['lect','Annunciation'],['bossuet','Grace']].map(([g,q])=>`<a href="#/sources/${g}/${enc(q)}">${esc(q)}</a>`).join('')}</div>
    ${group==='quiz'?button('#/assessment','Take the assessment'):''}
    </section><p id="source-count" class="small" role="status"></p><ol class="source-list"></ol>
    <div class="acts"><button class="btn" id="more-sources">Show more</button></div>`);
  const input=document.querySelector('.source-form input'), type=document.querySelector('.source-form select');
  const list=document.querySelector('.source-list'), more=document.querySelector('#more-sources');
  let limit=30;
  function render() {
    const query=fold(input.value.trim());
    const exact=/^(ds? \d+[a-z]?|[\w ]+ \d+:\d+)$/.test(query);
    const results=rows.filter(r=>(!type.value||r.kind===type.value) &&
      (!query || (exact ? (' '+r.search+' ').includes(' '+query+' ') : query.split(/\s+/).every(q=>r.search.includes(q)))));
    document.querySelector('#source-count').textContent = results.length ?
      `Showing ${Math.min(limit, results.length)} of ${results.length.toLocaleString('en')} records` : 'No matches. Clear the filter or choose another project.';
    list.innerHTML=results.slice(0,limit).map(r=>`<li><a href="${ref(r.id)}"><span>${groups[r.source]} · ${esc(r.kind)}</span><b>${esc(r.title)}</b><small>${esc(r.extra)}</small></a></li>`).join('');
    more.hidden=limit>=results.length;
  }
  function change(){
    limit=30;
    history.replaceState(null,'','#/sources/'+group+(input.value?'/'+enc(input.value):''));
    render();
  }
  input.oninput=change;
  type.onchange=()=>{limit=30;render();};
  more.onclick=()=>{limit+=30;render();};
  render();
}

function detail(r, db, page, mark) {
  const {id,title,source,kind,extra}=r, key=id.split('/')[1];
  let html='', actions='', save=mark(id);
  if (kind==='Work') {
    const w=D.works.get(id);
    actions=button(work(id),'Open record')+w.hosted.map(e=>button('#/read/'+enc(e.id),'Read '+e.label)).join('');
    html=`<p>${esc(w.description||'')}</p>`+(w.entryIds||[]).filter(k=>db.rows.has('denz:entry/'+k)).map(k=>link('denz:entry/'+k,'D '+k)).join(' · ');
    html+=magisterialSources([w]);
    if (key==='eastsyriac-1894') actions+=button('#/sources/lect/East%20Syrian%201894','Browse the calendar');
  } else if (kind==='Entry') {
    const [ds,how,weight,refs]=db.data.entries[key];
    html=`<p>Source classification · ${esc(weight || 'Unspecified')}</p>`+
      (ds.length?`<p>DS concordance · ${ds.map(esc).join(', ')} (${esc(how || 'method unspecified')})</p>`:'');
    const parents = db.parents.get(key)||[];
    for (const w of parents) actions+=button(work(w.id), w.title);
    html+=magisterialSources(parents);
    if (refs.length) html+='<h2 class="rule">Scripture references</h2><div class="acts">'+refs.map(([n,c,v])=>{
      const [slug,name]=db.data.books[n];
      return button(ref('fig:book/'+slug),`${name} ${c}:${v}`);
    }).join('')+'</div><p class="small">References retain Denzinger’s numbering. Psalm and verse numbering can differ between editions.</p>';
    actions+=button('#/passage/'+enc(id),'Source record');
  } else if (kind==='Bible book') {
    const refs=(db.citations.get(key)||[]).slice().sort((a,b)=>a.c-b.c||a.v-b.v);
    html='<h2 class="rule">Cited in Denzinger</h2>'+(refs.length?'<ul class="recs">'+refs.map(x=>`<li class="rec">${link(x.id,x.c+':'+x.v+' · D '+x.id.split('/')[1]+' · '+x.title)}</li>`).join('')+'</ul>':'<p>No citations in this index.</p>');
    actions=button(work('fig:work/douay-rheims-1899'),'Bible record')+button(work('fig:work/figueiredo-commentary'),'Commentary');
  } else if (kind==='Tradition') {
    const t=D.traditions.get(id);
    html=`<p>${esc(t.selfDescription || '')}</p>`+(db.data.traditions[key][1]||[]).filter(u=>typeof u==='string'&&!archived(u)&&/^https:\/\//.test(u)).map(u=>`<p><a href="${esc(u)}">${esc(u)}</a></p>`).join('');
    actions=button('#/tradition/'+enc(id),'Related traditions');
    save='';
  } else if (kind==='Lectionary day') {
    const cal=db.data.calendar;
    const day=cal.days[key];
    html=(day.as ? `<p>Readings shared with ${link("lect:day/"+day.as,cal.days[day.as].t)}.</p>` : "")+(day.r || cal.days[day.as].r).map(([k,v])=>`<p><b>${esc(cal.cols[k]||k)}</b> · ${esc(v)}</p>`).join('')+`<p class="small">${esc(cal.source)}</p>`;
    actions=button(work('lect:book/eastsyriac-1894'),'Edition record')+button(cal.url,'View scan');
    save='';
  } else if (kind==='Question') {
    html='<p>Consider each response. The assessment records your choices separately.</p><ol>'+r.answers.map(a=>`<li>${esc(a[0])}</li>`).join('')+'</ol>';
    actions=button('#/assessment','Take the assessment')+button(here('quiz-assets/PORTRAIT_CREDITS.md'),'Portrait credits');
    save='';
  } else {
    const target=D.passageById.get(id)[4];
    if (target) actions=button('#/read/'+enc(target.slice(5,target.lastIndexOf('/')))+'/0/'+target.split('/').pop(),'Read this section');
    actions+=button('#/passage/'+enc(id),'Source record');
  }
  page(title,`<article class="source-record"><p class="eyebrow">${groups[source]} · ${esc(kind)}</p><h1 class="title">${esc(title)}</h1>
    <p class="byline">${esc(extra)} ${save}</p><div class="acts">${actions}</div>
    <section id="source-text"></section>${html}
    <p class="small">${esc(id)} · <a href="#/credits">Sources and rights</a></p></article>`,
    `<a href="#/sources">Sources</a> / <a href="#/sources/${source}">${groups[source]}</a>`);
  if (!db.files[id] && ['Entry','Bible book'].includes(kind)) {
    const linked = kind==='Entry' && (db.parents.get(key)||[]).some(w=>w.sourceLibrary?.length);
    document.getElementById('source-text').textContent=linked ? 'Reference entry. The source edition is available below in the local Source Library.' : 'Reference index only. This build does not include the entry text here.';
  }
  if (db.files[id]) privateReader(document.getElementById('source-text'),db.files[id]);
}

async function privateReader(container, files) {
  try {
    const versions = await Promise.all(files.map(file=>json('private/'+file)));
    if (!container.isConnected) return;
    container.innerHTML='<h2 class="rule">Private study copy</h2><select aria-label="Source file"></select> <select aria-label="Section"></select><p class="small"></p><div class="source-body"></div>';
    const [versionsMenu, sections]=container.querySelectorAll('select');
    versions.forEach((v,i)=>versionsMenu.add(new Option(v.name,i)));
    function display(){
      const v=versions[versionsMenu.selectedIndex];
      container.querySelector('p').textContent=v.notice;
      const parts=v.sections[sections.selectedIndex][1];
      container.querySelector('div').innerHTML=parts.map(t=>`<p>${esc(t)}</p>`).join('');
    }
    versionsMenu.onchange=()=>{
      sections.replaceChildren();
      versions[versionsMenu.selectedIndex].sections.forEach(([name],i)=>sections.add(new Option(name,i)));
      display();
    };
    sections.onchange=display;
    versionsMenu.onchange();
  } catch { container.textContent='The private source file could not be opened.'; }
}

export async function sourceRows() {
  try { return (await (cache ||= index())).rows; }
  catch (err) { cache=null; throw err; }
}

export async function sources(group, value, record, page, mark) {
  const hash=location.hash;
  let db;
  try { db=await (cache ||= index()); }
  catch (err) { cache=null; throw err; }
  if (location.hash!==hash) return;
  if (record) {
    const r=db.rows.get(group);
    if (r) detail(r,db,page,mark);
    else page('Sources','<p>Unknown record. <a href="#/sources">Browse sources</a></p>');
  } else directory(group, value, db, page);
}
