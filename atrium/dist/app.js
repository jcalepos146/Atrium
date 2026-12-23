import {library} from './app/apps.js';
import {lounge,controls} from './app/lounge.js';
const loungeControls=controls();
let fromLounge=false;
import {archived} from './app/data.js';
import {scan, scanLinks, facsimileLinks} from './app/scans.js';
// Atrium: the library app. Hash routes (see docs/CONTRACT.md):
//   #/  #/mine  #/collections  #/collection/<code>  #/people  #/person/<id>  #/works  #/work/<id>
//   #/read/<editionId>[/<section>]  #/desk  #/find/<q>  #/passage/<id>  #/tradition/<id>  #/app/<id>
//   #/shelves  #/volume/<editionId>[/<section>[/<paragraph>]]  #/hall  #/dashboard  #/credits  #/assessment
// Old prototype addresses (#w-confessions, #a-thomas-aquinas, #d-1839, #app0 …) are redirected through data/legacy.json.
import { sources } from './app/sources.js';
import { magisterialSources } from './app/magisterial.js';
import { D, esc, enc, fold, here, load, loadLegacy, loadStatus, mine, personGroup, resolveLegacy, search, store, worksOfPerson } from './app/data.js';
import { downloadText, citation, findEdition, notesBlocks, notesMarkdown, renderReader } from './app/reader.js';
import { docx } from './app/docx.js';
import { fullText, passages } from './app/search.js';
import { libraryModes, renderBookshelf } from './app/bookshelf.js';

const main = document.getElementById('main');
const q = document.getElementById('q');
let hall = null;

const SOURCE = { bc: 'Bibliotheca Catholica', denz: 'Eodem Sensu', lect: 'Lectionarium', fig: 'Figueiredo Bible', bossuet: 'Rule of Faith and Grace', prdl: 'PRDL', quiz: 'Theology Quiz' };
const KIND = { treatise: 'Treatise', 'conciliar-decree': 'Conciliar text', 'papal-document': 'Papal document', scripture: 'Scripture', liturgy: 'Liturgy', commentary: 'Commentary', 'reading-list': 'Study topic' };
const BASIS = { 'cc0':'CC0 1.0', 'pd-us':'Public domain in the US', 'pd-date': 'Public domain in the US by date', 'pd-nonrenewal': 'Public domain in the US (copyright not renewed)', permission: 'Published with the translator\'s permission', 'open-licence': 'Open licence', 'link-only': 'Linked, not hosted' };

// ---------------------------------------------------------------- small pieces
const mark = id => `<button class="mark ${mine.bookmarks().includes(id) ? 'on' : ''}" data-mark="${esc(id)}" aria-pressed="${mine.bookmarks().includes(id)}" title="Keep in My Library">${mine.bookmarks().includes(id) ? 'Kept' : 'Keep'}</button>`;
const years = p => p.born || p.died ? `${p.born ?? '?'} to ${p.died ?? '?'}` : (p.dates || '');
function workRow(w) {
  return `<li class="rec"><a href="#/work/${enc(w.id)}"><span class="t">${esc(w.title)}</span>
    <span class="m">${esc(w.author || '')}${w.year ? ' · ' + w.year : ''} · ${esc(SOURCE[w.source] || w.source)}${w.hosted.length ? ' · <b class="gilt">Read here</b>' : w.facsimiles?.length ? ' · <b class="gilt">Read scan</b>' : ''}</span></a>${mark(w.id)}</li>`;
}
function personRow(p) {
  const n = worksOfPerson(p.id).length;
  return `<li class="rec"><a href="#/person/${enc(p.id)}"><span class="t">${esc(p.name)}</span>
    <span class="m">${esc(years(p))}${p.era ? ' · ' + esc(p.era) : ''}${p.doctor ? ' · Doctor of the Church' : ''} · ${n} ${n === 1 ? 'work' : 'works'}</span></a>${mark(p.id)}</li>`;
}
function more(list, render, n = 60) {
  const id = 'm' + Math.random().toString(36).slice(2, 8);
  const button = (rest, at) => rest > 0 ? `<li class="more"><button class="btn" data-more="${id}" data-at="${at}">Show ${Math.min(200, rest)} more of ${rest}</button></li>` : '';
  setTimeout(() => {
    const ul = document.getElementById(id);
    if (!ul) return;
    ul.addEventListener('click', ev => {
      const b = ev.target.closest('[data-more]');
      if (!b) return;
      const at = Number(b.dataset.at);
      b.parentElement.outerHTML = list.slice(at, at + 200).map(render).join('') + button(list.length - at - 200, at + 200);
    });
  });
  return `<ul class="recs" id="${id}">${list.slice(0, n).map(render).join('')}${button(list.length - n, n)}</ul>`;
}
function page(title, html, crumbs = '') {
  main.innerHTML = `${crumbs ? `<p class="trail">${crumbs}</p>` : ''}${html}`;
  document.title = (title ? title + ' · ' : '') + 'Atrium';
}
const crumb = (href, label) => `<a href="${href}">${esc(label)}</a>`;
function navOn(name) { document.querySelectorAll('.nav a').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === name)); }

// ---------------------------------------------------------------- views
function viewHome() {
  navOn('discover');
  const prog = Object.entries(mine.progress()).sort((a, b) => b[1].at - a[1].at).slice(0, 4);
  const readable = D.cat.works.filter(w => w.hosted.length || w.facsimiles?.length);
  const pick = (code, n) => (D.byCollection.get(code) || []).slice(0, n);
  const recent = D.cat.works.filter(w => w.source === 'denz' && w.id.startsWith('denz:work/')).sort((a, b) => a.year - b.year).slice(0, 8);
  page('', `
    <section class="front">
      <p class="eyebrow">A research library of Christian theology</p>
      <h1 class="display">Atrium</h1>
      <p class="lede">${D.cat.works.length.toLocaleString('en')} works and ${D.cat.persons.filter(p => !p.sameAs).length.toLocaleString('en')} authors in this catalog, with ${readable.length} texts you can read here, checked against their checksums, and ${D.passages.length.toLocaleString('en')} citable passages. Catholic theology is the centre; other traditions speak in their own sources and terms.</p>
      <form class="bigsearch" id="bigsearch" role="search"><input type="search" id="bq" placeholder="Search works, authors, Denzinger numbers, books of the Bible" aria-label="Search the library"><button class="btn primary">Search</button></form>
    </section>
    ${prog.length ? `<section><h2 class="rule">Continue reading</h2><ul class="recs">${prog.map(([ed, p]) => { const f = findEdition(ed); return f ? `<li class="rec"><a href="#/read/${enc(ed)}/${p.section}"><span class="t">${esc(f.work.title)}</span><span class="m">${esc(f.edition.label)} · section ${p.section + 1} of ${p.of}</span></a></li>` : ''; }).join('')}</ul></section>` : ''}
    <section class="source-invite"><div><p class="eyebrow">Source explorer</p><h2>Where is Scripture cited?</h2><p>Follow a verse from the Bible to a council, or look up a Denzinger number.</p></div><div><a href="#/sources/denz/Matthew%2016%3A18">Matthew 16:18</a><a href="#/sources">Browse sources →</a></div></section>
    <section><h2 class="rule">Browse the library</h2>${libraryModes('')}</section>
    <section><h2 class="rule">Projects</h2><ul class="apps">${D.cat.apps.map(a => `<li><a href="#/apps/${projectCode(a.id)}"><b>${esc(a.name)}</b><span>${esc(a.sub)}</span></a></li>`).join('')}<li><a href="#/apps/authors"><b>Bibliotheca Authorum</b><span>Bossuet in Bibliotheca Authorum</span></a></li><li><a href="#/hall"><b>Grand Reading Hall</b><span>The library in three dimensions</span></a></li></ul></section>
    <section><h2 class="rule">Collections</h2><ol class="alpha">${D.cat.collections.map(c => `<li class="${c.count ? '' : 'empty'}"><a href="#/collection/${c.code}"><span class="code">${c.code}</span><span class="t">${esc(c.title)}</span><span class="n">${c.count}</span></a></li>`).join('')}</ol>
      <p class="small">Works are placed by named rules (an author's era, a named school, a project's own category) and the placements are not yet reviewed by hand. Each work's page says which rule placed it.</p></section>
    <section class="two">
      <div><h2 class="rule">Gallicanism and conciliarism</h2>${more(pick('R', 200), workRow, 8)}</div>
      <div><h2 class="rule">Jansenism and Port-Royal</h2>${more(pick('Q', 200), workRow, 8)}</div>
    </section>
    <section><h2 class="rule">Recently added</h2>${more(recent, workRow, 8)}<p class="small">English translations of conciliar and Gallican theologians, from Eodem Sensu.</p></section>
    <section><h2 class="rule">Read here</h2>${more(readable.slice().sort((a, b) => fold(a.title) < fold(b.title) ? -1 : 1), workRow, 12)}</section>`);
  document.getElementById('bigsearch').addEventListener('submit', ev => { ev.preventDefault(); const v = document.getElementById('bq').value.trim(); if (v) location.hash = '#/find/' + enc(v); });
}

function viewCollections() {
  navOn('collections');
  page('Collections', `<h1 class="title">Collections</h1><p class="lede">Twenty-six intellectual collections. They overlap: a work can stand in several. Heterodox and controverted authors are included for historical study; inclusion is not endorsement.</p>
    <ol class="alpha big">${D.cat.collections.map(c => `<li class="${c.count ? '' : 'empty'}"><a href="#/collection/${c.code}"><span class="code">${c.code}</span><span class="t">${esc(c.title)}</span><span class="n">${c.count} ${c.count === 1 ? 'work' : 'works'}</span></a></li>`).join('')}</ol>`);
}

function viewCollection(code) {
  navOn('collections');
  const c = D.cat.collections.find(x => x.code === code);
  if (!c) return notFound();
  const works = (D.byCollection.get(code) || []).slice().sort((a, b) => (a.year || 9999) - (b.year || 9999) || fold(a.title).localeCompare(fold(b.title)));
  const rules = [...new Set(works.map(w => w.placement[code]))];
  page(c.title, `<h1 class="title"><span class="code big">${c.code}</span> ${esc(c.title)}</h1>
    <p class="lede">${works.length} ${works.length === 1 ? 'work' : 'works'}. Placed by: ${rules.map(esc).join(', ') || 'no rule yet'}. Not yet reviewed by hand.</p>
    ${works.length ? more(works, workRow) : '<p class="empty">No work in the catalog is placed here yet. The backlog lists the sources this collection needs.</p>'}`, crumb('#/collections', 'Collections'));
}

function viewAuthors() {
  navOn('people');
  const saved = store.get('authorFilter', '');
  page('Authors', `<h1 class="title">Authors</h1><p class="lede">${D.cat.persons.filter(p => !p.sameAs).length} authors after reconciliation across the projects. Names are given as each source gives them; an author's tradition is described in that source's words.</p>
    <div class="filter"><input type="search" id="af" value="${esc(saved)}" placeholder="Filter by name, era or tradition" aria-label="Filter authors"><label><input type="checkbox" id="ad"> Doctors of the Church</label><span class="count" id="ac" role="status"></span></div><div id="al"></div>`);
  const f = document.getElementById('af'), d = document.getElementById('ad');
  const draw = () => {
    store.set('authorFilter', f.value);
    const words = fold(f.value).split(/\s+/).filter(Boolean);
    const list = D.cat.persons.filter(p => !p.sameAs && (!d.checked || p.doctor) && words.every(w => fold([p.name, p.era, p.tradition].join(' ')).includes(w)));
    document.getElementById('al').innerHTML = more(list, personRow, 80);
    document.getElementById('ac').textContent = list.length + ' shown';
  };
  f.addEventListener('input', draw); d.addEventListener('change', draw); draw();
}

function viewPerson(id) {
  navOn('people');
  const group = personGroup(id);
  const p = group.find(x => !x.sameAs) || D.persons.get(id);
  if (!p) return notFound();
  mine.visit(p.id);
  const works = worksOfPerson(p.id);
  const links = group.flatMap(x => Object.entries(x.links || {}).filter(([,u])=>!archived(u)).map(([k, u]) => [k, u, x.source]));
  page(p.name, `<h1 class="title">${esc(p.name)}</h1>
    <p class="byline">${esc(years(p))}${p.era ? ' · ' + esc(p.era) : ''}${p.doctor ? ' · Doctor of the Church' : ''} ${mark(p.id)}</p>
    ${p.summary ? `<p class="lede">${esc(p.summary)}</p>` : ''}
    <dl class="facts">
      <dt>Records</dt><dd>${group.map(x => `${esc(SOURCE[x.source] || x.source)} <code>${esc(x.id)}</code>`).join('<br>')}</dd>
      ${p.tradition ? `<dt>Tradition</dt><dd>${esc(p.tradition)} <span class="small">(as the source describes it)</span></dd>` : ''}
      ${links.length ? `<dt>Elsewhere</dt><dd>${links.map(([k, u]) => `<a href="${esc(u)}" rel="noopener">${esc(k.replace(/_url$/, '').replace(/_/g, ' '))}</a>`).join(' · ')}</dd>` : ''}
    </dl>
    <h2 class="rule">Works in the catalog</h2>${works.length ? more(works, workRow) : '<p class="empty">No work by this author is catalogued yet.</p>'}`, crumb('#/people', 'Authors'));
}

function viewWorks() {
  navOn('works');
  const st = store.get('workFilter', { q: '', src: '', kind: '', read: false });
  page('Works', `<h1 class="title">Works</h1>${libraryModes('works')}<p class="lede">Intellectual works, kept apart from their editions, translations and files. A conciliar or papal text is marked as such; its authority is a fact about the text, not a judgment on any reading of it.</p>
    <div class="filter"><input type="search" id="wf" value="${esc(st.q)}" placeholder="Filter by title, author or subject" aria-label="Filter works">
      <select id="ws" aria-label="Project"><option value="">All projects</option>${Object.entries(SOURCE).filter(([k]) => D.cat.works.some(w => w.source === k)).map(([k, v]) => `<option value="${k}" ${st.src === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
      <select id="wk" aria-label="Kind"><option value="">All kinds</option>${Object.entries(KIND).map(([k, v]) => `<option value="${k}" ${st.kind === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
      <label><input type="checkbox" id="wr" ${st.read ? 'checked' : ''}> Readable here</label><span class="count" id="wc" role="status"></span></div><div id="wl"></div>`);
  const els = ['wf', 'ws', 'wk', 'wr'].map(i => document.getElementById(i));
  const draw = () => {
    const s = { q: els[0].value, src: els[1].value, kind: els[2].value, read: els[3].checked };
    store.set('workFilter', s);
    const words = fold(s.q).split(/\s+/).filter(Boolean);
    const list = D.cat.works.filter(w => (!s.src || w.source === s.src) && (!s.kind || w.kind === s.kind) && (!s.read || w.hosted.length || w.facsimiles?.length) && words.every(x => w._index.includes(x)));
    document.getElementById('wl').innerHTML = more(list, workRow, 80);
    document.getElementById('wc').textContent = list.length + ' shown';
  };
  els.forEach(e => e.addEventListener(e.tagName === 'INPUT' && e.type === 'search' ? 'input' : 'change', draw)); draw();
}

function viewWork(id) {
  navOn('works');
  const w = D.works.get(id);
  if (!w) return notFound();
  mine.visit(w.id);
  const people = w.personIds.map(pid => D.persons.get(pid)).filter(p => p && !p.sameAs);
  const sameAuthor = people.length ? worksOfPerson(people[0].id).filter(x => x.id !== w.id).slice(0, 12) : [];
  const same = (w.sameAs || []).map(x => D.works.get(x)).filter(Boolean);
  const entries = (w.entryIds || []).map(e => D.passageById.get('denz:entry/' + e)).filter(Boolean);
  const cases = (w.cases || []).map(c => D.cat.cases.find(x => x.id === c)).filter(Boolean);
  const not = '<span class="small">not recorded</span>';
  const ed = e => `<li class="edition"><div><b>${esc(e.label)}</b>${e.language ? ' · ' + esc(e.language) : ''}${e.translator ? ' · translated by ' + esc(e.translator) : ''}${e.machine ? ' <span class="badge warn">machine translation</span>' : ''}
      <p class="small">${esc(BASIS[e.rights.basis] || e.rights.basis)}. ${esc(e.rights.statement)} <span class="small">(rights decided by ${esc(SOURCE[e.rights.decidedBy] || e.rights.decidedBy)})</span></p>
      ${e.credit ? `<p class="small">${esc(e.credit)}</p>` : ''}${e.text ? `<p class="small">File SHA-256 <code>${esc(e.text.sha256.slice(0, 16))}…</code></p>` : ''}</div>
      <div class="acts">${e.rights.hosting === 'hosted' && e.text ? `<a class="btn primary" href="#/read/${enc(e.id)}">Read</a><a class="btn" href="#/volume/${enc(e.id)}">Open volume</a><button class="btn" data-original="${esc(e.id)}">Download text</button><span role="status"></span>` : ''}${e.source && !archived(e.source) ? `<a class="btn" href="${esc(e.source)}" rel="noopener">Source</a>` : ''}</div></li>`;
  page(w.title, `<p class="eyebrow">${esc(KIND[w.kind] || w.kind)}${w.authority !== 'none' ? ' · ' + esc(w.authority) + ' text' : ''}</p>
    <h1 class="title">${esc(w.title)}</h1>
    <p class="byline">${people.length ? people.map(p => `<a href="#/person/${enc(p.id)}">${esc(p.name)}</a>`).join(', ') : esc(w.author || '')}${w.year ? ' · ' + w.year : ''} ${mark(w.id)}</p>
    <p><a href="#/reference/${enc(w.id)}">Explore this source →</a></p>
    ${w.description ? `<p class="lede">${esc(w.description)}</p>` : ''}
    <dl class="facts">
      <dt>Project</dt><dd>${esc(SOURCE[w.source] || w.source)} <code>${esc(w.id)}</code>${Object.entries(w.links || {}).filter(([,u])=>!archived(u)).map(([k, u]) => ` · <a href="${esc(u)}" rel="noopener">open in ${esc(SOURCE[k] || k)}</a>`).join('')}</dd>
      <dt>Date</dt><dd>${w.year || not}</dd>
      <dt>Period</dt><dd>${esc(people[0]?.era || '') || not}</dd>
      <dt>Tradition</dt><dd>${esc(w.tradition || people[0]?.tradition || '') || not}</dd>
      <dt>Subject</dt><dd>${esc(w.category || '') || not}</dd>
      <dt>Collections</dt><dd>${w.collections.length ? w.collections.map(c => `<a href="#/collection/${c}">${c}. ${esc(D.cat.collections.find(x => x.code === c).title)}</a> <span class="small">(rule: ${esc(w.placement[c])}, unreviewed)</span>`).join('<br>') : not}</dd>
      <dt>Original language</dt><dd>${not}</dd><dt>OCR quality</dt><dd>${not}</dd>
      ${w.fullTexts && w.fullTexts.length ? `<dt>Complete texts</dt><dd>${w.fullTexts.map(esc).join(', ')} in the Source Library</dd>` : ''}
    </dl>
    ${facsimileLinks(w.facsimiles)}
    ${scanLinks(w.id)}
    <h2 class="rule">Editions and translations</h2>${w.editions.length ? `<ul class="editions">${w.editions.map(ed).join('')}</ul>` : '<p class="empty">No edition is recorded for this work yet.</p>'}
    ${magisterialSources([w])}
    ${entries.length ? `<h2 class="rule">Denzinger passages</h2><ul class="recs">${entries.map(p => `<li class="rec"><a href="#/passage/${enc(p[0])}"><span class="t">${esc(p[1])}</span><span class="m">${esc(p[0].split('/')[1])}</span></a></li>`).join('')}</ul>` : ''}
    ${cases.length ? `<h2 class="rule">Continuity research</h2><ul class="recs">${cases.map(c => `<li class="rec"><a href="#/case/${enc(c.id)}"><span class="t">${esc(c.id)}. ${esc(c.title)}</span><span class="m">${c.sealed ? 'sealed research' : esc((c.verdict || '').replace(/_/g, ' '))}</span></a></li>`).join('')}</ul>` : ''}
    ${same.length ? `<h2 class="rule">The same text in another project</h2><ul class="recs">${same.map(workRow).join('')}</ul>` : ''}
    ${sameAuthor.length ? `<h2 class="rule">More by this author</h2><ul class="recs">${sameAuthor.map(workRow).join('')}</ul>` : ''}
    <p class="small">Works responding to this one, and works it cites, are not recorded yet: the knowledge graph is phase V of the plan.</p>
    <h2 class="rule">Add to a reading list</h2>${listPicker(w.id)}`, crumb('#/works', 'Works'));
  bindLists();
}

function listPicker(id) {
  const lists = mine.lists();
  return `<div class="filter"><select id="lp" aria-label="Reading list">${lists.map(l => `<option value="${esc(l.id)}">${esc(l.name)}${l.items.includes(id) ? ' (has it)' : ''}</option>`).join('')}<option value="">New list…</option></select><button class="btn" id="la" data-id="${esc(id)}">Add</button></div>`;
}
function bindLists() {
  const b = document.getElementById('la');
  if (!b) return;
  b.addEventListener('click', () => {
    const sel = document.getElementById('lp').value;
    const lists = mine.lists();
    let l = lists.find(x => x.id === sel);
    if (!l) { const name = prompt('Name of the new reading list'); if (!name) return; l = { id: 'l' + Date.now().toString(36), name, items: [] }; lists.push(l); }
    if (!l.items.includes(b.dataset.id)) l.items.push(b.dataset.id);
    mine.saveLists(lists);
    b.textContent = 'Added to ' + l.name;
  });
}

function viewLibrary(tab) {
  navOn('mine');
  tab = tab || 'kept';
  const tabs = [['kept', 'Kept'], ['progress', 'Reading progress'], ['notes', 'Notes'], ['lists', 'Reading lists'], ['history', 'History']];
  let body = '';
  const rec = id => D.works.get(id) ? workRow(D.works.get(id)) : D.persons.get(id) ? personRow(D.persons.get(id)) : D.passageById.get(id) ? `<li class="rec"><a href="#/passage/${enc(id)}"><span class="t">${esc(D.passageById.get(id)[1])}</span><span class="m">${esc(id)}</span></a>${mark(id)}</li>` : '';
  if (tab === 'kept') body = mine.bookmarks().length ? `<ul class="recs">${mine.bookmarks().map(rec).join('')}</ul>` : '<p class="empty">Choose Keep beside any work, author or passage to keep it here. Bookmarks from the earlier Atrium were carried over.</p>';
  if (tab === 'progress') {
    const p = Object.entries(mine.progress()).sort((a, b) => b[1].at - a[1].at);
    body = p.length ? `<ul class="recs">${p.map(([ed, x]) => { const f = findEdition(ed); return f ? `<li class="rec"><a href="#/read/${enc(ed)}/${x.section}"><span class="t">${esc(f.work.title)}</span><span class="m">${esc(f.edition.label)} · section ${x.section + 1} of ${x.of} · ${new Date(x.at).toLocaleDateString()}</span></a></li>` : ''; }).join('')}</ul>` : '<p class="empty">Nothing read yet on this device.</p>';
  }
  if (tab === 'notes') {
    const n = mine.notes();
    body = n.length ? `<p><button class="btn" id="exportmd">Export as Markdown</button> <button class="btn" id="exportdocx">Export as Word (.docx)</button></p><ul class="notes">${n.map(x => { const f = findEdition(x.edition); return `<li class="note"><blockquote>${esc(x.quote)}</blockquote>${x.note ? `<p>${esc(x.note)}</p>` : ''}<p class="small">${f ? `<a href="#/read/${enc(x.edition)}/${x.section}">${esc(f.work.title)}, section ${x.section + 1}</a>` : esc(x.edition)} · ${new Date(x.at).toLocaleDateString()}</p></li>`; }).join('')}</ul>` : '<p class="empty">Select words in any text you are reading and choose Note.</p>';
  }
  if (tab === 'lists') {
    const L = mine.lists();
    body = L.length ? L.map(l => `<h3>${esc(l.name)} <button class="link" data-dl="${esc(l.id)}">Delete list</button></h3><ul class="recs">${l.items.map(rec).join('')}</ul>`).join('') : '<p class="empty">Add works to a reading list from their pages.</p>';
  }
  if (tab === 'history') {
    const h = mine.history();
    body = h.length ? `<p><button class="link" id="clearh">Clear history</button></p><ul class="recs">${h.map(x => rec(x.id)).join('')}</ul>` : '<p class="empty">Nothing opened yet on this device.</p>';
  }
  page('My Library', `<h1 class="title">My Library</h1><p><a href="#/shelves">Browse the bookshelves</a></p><p class="lede">Kept on this device only. Nothing is sent anywhere.</p>
    <nav class="tabs">${tabs.map(([k, v]) => `<a class="tab ${k === tab ? 'on' : ''}" href="#/mine/${k}">${v}</a>`).join('')}</nav>${body}`);
  const ex = document.getElementById('exportmd');
  if (ex) ex.addEventListener('click', () => download('atrium-notes.md', notesMarkdown(), 'text/markdown'));
  const exd = document.getElementById('exportdocx');
  if (exd) exd.addEventListener('click', () => downloadBlob('atrium-notes.docx', docx(notesBlocks(), 'Notes from Atrium')));
  const ch = document.getElementById('clearh');
  if (ch) ch.addEventListener('click', () => { store.set('history', []); viewLibrary('history'); });
  document.querySelectorAll('[data-dl]').forEach(b => b.addEventListener('click', () => { mine.saveLists(mine.lists().filter(l => l.id !== b.dataset.dl)); viewLibrary('lists'); }));
}

function download(name, text, type) { downloadBlob(name, new Blob([text], { type })); }
function downloadBlob(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function viewRead(edId, section, focus) {
  navOn('works');
  const f = findEdition(edId);
  document.title = (f ? f.work.title : 'Reader') + ' · Atrium';
  main.innerHTML = '<div id="reader"></div>';
  await renderReader(document.getElementById('reader'), edId, section, {}, focus);
}

async function viewVolume(edId, section, focus) {
  navOn('shelves');
  const found = findEdition(edId);
  page(found ? found.work.title : 'Reading desk', `<div class="volume-top">${libraryModes('shelves')}</div><div id="reader" class="volume-reader"></div>`);
  const el = document.getElementById('reader');
  await renderReader(el, edId, section, {immersive: true, base: '#/volume/' + enc(edId) + '/'}, focus);
}

async function viewDesk() {
  navOn('desk');
  const hosted = D.cat.works.flatMap(w => w.hosted.map(e => [e.id, w.title + ' · ' + e.label])).sort((a, b) => fold(a[1]).localeCompare(fold(b[1])));
  const d = mine.desk();
  const opts = sel => `<option value="">Choose a text…</option>` + hosted.map(([id, t]) => `<option value="${esc(id)}" ${sel === id ? 'selected' : ''}>${esc(t)}</option>`).join('');
  page('Research Desk', `<h1 class="title">Research Desk</h1><p class="lede">Two texts side by side, each keeping its own place. The desk is saved on this device and reopens as you left it.</p>
    <p class="filter"><label><input type="checkbox" id="dlink" ${d.linked ? 'checked' : ''}> Keep the two texts at the same place</label><span class="small">Moving one text moves the other to the matching section: the same section when both texts have the same number, otherwise the same proportion of the way through.</span></p>
    <div class="desk"><section><select id="dl" aria-label="Left text">${opts(d.left)}</select><div id="pl"></div></section>
    <section><select id="dr" aria-label="Right text">${opts(d.right)}</select><div id="pr"></div></section></div>`);
  const open = async (side, id, sec) => {
    const el = document.getElementById(side === 'left' ? 'pl' : 'pr');
    if (!id) { el.innerHTML = '<p class="empty">Choose a text above.</p>'; return; }
    await renderReader(el, id, sec, { compact: true, base: '#/desk/' + side + '/' });
  };
  for (const side of ['left', 'right']) {
    document.getElementById(side === 'left' ? 'dl' : 'dr').addEventListener('change', ev => { const x = mine.desk(); x[side] = ev.target.value || null; mine.saveDesk(x); open(side, x[side]); });
  }
  document.getElementById('dlink').addEventListener('change', ev => { const x = mine.desk(); x.linked = ev.target.checked; mine.saveDesk(x); });
  const pos = deskPos;
  if (d.linked && pos.moved && d.left && d.right) {
    const other = pos.moved === 'left' ? 'right' : 'left';
    const pr = mine.progress(), a = pr[d[pos.moved]], b = pr[d[other]];
    const k = Number(pos[pos.moved] ?? (a ? a.section : 0));
    if (a && b) pos[other] = a.of === b.of ? k : Math.round(k * (b.of - 1) / Math.max(1, a.of - 1));
  }
  pos.moved = null;
  await Promise.all([open('left', d.left, pos.left), open('right', d.right, pos.right)]);
}
const deskPos = { left: undefined, right: undefined, moved: null };

function viewSearch(qs, tab) {
  const r = search(qs);
  q.value = qs;
  tab = tab || 'catalog';
  const tabs = `<nav class="tabs"><a class="tab ${tab === 'catalog' ? 'on' : ''}" href="#/find/${enc(qs)}">In the catalog</a><a class="tab ${tab === 'texts' ? 'on' : ''}" href="#/find/${enc(qs)}/texts">Inside the texts</a></nav>`;
  if (tab === 'texts') return viewSearchTexts(qs, tabs);
  page('Search', `<h1 class="title">Search</h1>${tabs}<p class="lede">${r.works.length} works, ${r.persons.length} authors and ${r.passages.length} passages for “${esc(qs)}”. <a href="#/find/${enc(qs)}/texts">Search inside the ${D.cat.works.filter(w => w.hosted.length).length} texts</a> as well.</p>
    ${r.works.length ? `<h2 class="rule">Works</h2>${more(r.works, workRow, 20)}` : ''}
    ${r.persons.length ? `<h2 class="rule">Authors</h2>${more(r.persons, personRow, 20)}` : ''}
    ${r.passages.length ? `<h2 class="rule">Passages</h2>${more(r.passages, p => `<li class="rec"><a href="#/passage/${enc(p[0])}"><span class="t">${esc(p[1])}</span><span class="m">${esc(p[0])}${p[3] ? ' · ' + esc(p[3]) : ''}</span></a>${mark(p[0])}</li>`, 30)}` : ''}
    ${!r.works.length && !r.persons.length && !r.passages.length ? '<p class="empty">Nothing matches in the catalog. Try fewer words, or search inside the texts.</p>' : ''}`);
}

function hilite(text, words) {
  const stems = words.map(w => w.replace('*', '')).filter(Boolean);
  const re = stems.length ? new RegExp('\\b(' + stems.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')[a-z]*', 'gi') : null;
  // a window of about 600 characters around the first match, so long paragraphs show where the words are
  let s = text;
  if (text.length > 700 && re) {
    const m = text.search(re);
    const at = Math.max(0, (m < 0 ? 0 : m) - 200);
    s = (at ? '…' : '') + text.slice(at, at + 600) + (at + 600 < text.length ? '…' : '');
  }
  const h = esc(s);
  return re ? h.replace(re, '<mark>$&</mark>') : h;
}

async function viewSearchTexts(qs, tabs) {
  page('Search inside the texts', `<h1 class="title">Search</h1>${tabs}<p class="loading">Searching the index…</p>`);
  let res;
  try { res = await fullText(qs); }
  catch (e) { main.insertAdjacentHTML('beforeend', `<p class="empty">${esc(e.message)}</p>`); return; }
  const n = res.editions.length;
  const note = [res.ignored.length ? `Not searched (too common to help): ${res.ignored.map(esc).join(', ')}.` : '', 'Words of three letters or more; end a word with * to match its beginning; put a phrase in quotes.'].filter(Boolean).join(' ');
  main.innerHTML = `<h1 class="title">Search</h1>${tabs}
    <p class="lede">${n ? `${n} ${n === 1 ? 'text holds' : 'texts hold'} ${res.ignored.length ? 'every searched word' : 'every word'} of “${esc(qs)}”, in ${res.blocks} ${res.blocks === 1 ? 'place' : 'places'}.` : `No hosted text holds ${res.ignored.length ? 'every searched word' : 'every word'} of “${esc(qs)}”.`}</p>
    <p class="small">${note} Passages are read from the texts themselves, each checked against its checksum.</p>
    <ol class="hits">${res.editions.map((e, i) => `<li class="hit" data-ed="${esc(e.id)}"><h3><a href="#/work/${enc(e.found.work.id)}">${esc(e.found.work.title)}</a></h3>
      <p class="m">${esc(e.found.work.author || '')} · ${esc(e.found.edition.label)} · ${e.firsts.length} ${e.firsts.length === 1 ? 'block' : 'blocks'} of ${res.block} paragraphs</p>
      <div class="found">${i < 5 ? '<p class="loading">Finding the passages…</p>' : '<button class="btn" data-find>Show the passages</button>'}</div></li>`).join('')}</ol>`;
  const show = async li => {
    const e = res.editions.find(x => x.id === li.dataset.ed);
    const box = li.querySelector('.found');
    box.innerHTML = '<p class="loading">Finding the passages…</p>';
    try {
      const p = await passages(res, e);
      box.innerHTML = p.list.length ? `<ul class="snips">${p.list.map(x => `<li><a href="#/read/${enc(e.id)}/0/g${x.g}">${hilite(x.text, res.used)}</a><span class="small"> paragraph ${x.g + 1}</span></li>`).join('')}</ul>${p.verified ? '' : '<p class="small">This copy did not match the catalog checksum.</p>'}`
        : '<p class="small">The words are in this text, but not together in one paragraph.</p>';
    } catch (err) { box.innerHTML = `<p class="small">The text could not be loaded (${esc(err.message)}).</p>`; }
  };
  main.querySelectorAll('.hit').forEach((li, i) => { if (i < 5) show(li); });
  main.addEventListener('click', ev => { const b = ev.target.closest('[data-find]'); if (b) show(b.closest('.hit')); });
}

function viewCase(id) {
  const item=D.cat.cases.find(c=>c.id===id);
  if(!item)return notFound();
  const related=D.cat.works.filter(w=>w.cases?.includes(id));
  page(item.title,`<p class="eyebrow">Continuity research · ${esc(id)}</p>
    <h1 class="title">${esc(item.title)}</h1>
    <p>${item.sealed?'Sealed research':esc((item.verdict||'').replace(/_/g,' '))}</p>
    <p>Catalog summary. The original case analysis is not included in this record.</p>
    ${related.length?more(related,workRow):'<a href="#/sources/denz">Explore Denzinger</a>'}`);
}

function viewPassage(id) {
  const p = D.passageById.get(id);
  if (!p) return notFound();
  mine.visit(id);
  const [, title, src, extra, here] = p;

  // a passage whose text is hosted in this library opens in the reader, at its paragraph
  const read = here ? '#/read/' + enc(here.slice(5, here.lastIndexOf('/'))) + '/0/' + here.slice(here.lastIndexOf('/') + 1) : null;
  page(title, `<p class="eyebrow">${esc(SOURCE[src])} passage</p><h1 class="title">${esc(title)}</h1>
    <p class="byline"><code>${esc(id)}</code>${extra ? ' · ' + esc(extra) : ''} ${mark(id)}</p>
    <p>${read ? `<a class="btn primary" href="${read}">Read it here</a>` : `<a class="btn primary" href="#/reference/${enc(id)}">Explore references</a>`}</p>
    ${src === 'denz' ? magisterialSources(D.cat.works.filter(w => w.entryIds?.includes(id.split('/')[1]))) : ''}`);
}

function viewTradition(id) {
  const t = D.traditions.get(id);
  if (!t) return notFound();
  const kids = D.cat.traditions.filter(x => x.parent === id);
  page(t.name, `<p class="eyebrow">Liturgical tradition · ${esc(t.family || '')}</p><h1 class="title">${esc(t.name)}</h1>
    ${t.selfDescription ? `<p class="lede">${esc(t.selfDescription)} <span class="small">(the tradition's own description, as Lectionarium records it)</span></p>` : ''}
    ${t.parent && D.traditions.get(t.parent) ? `<p>Within <a href="#/tradition/${enc(t.parent)}">${esc(D.traditions.get(t.parent).name)}</a></p>` : ''}
    ${kids.length ? `<h2 class="rule">Within this tradition</h2><ul class="recs">${kids.map(k => `<li class="rec"><a href="#/tradition/${enc(k.id)}"><span class="t">${esc(k.name)}</span></a></li>`).join('')}</ul>` : ''}
    <p><a class="btn" href="#/reference/${enc(t.id)}">Sources and regions</a> <a class="btn" href="#/sources/lect">Explore Lectionarium</a></p>`);
}

function projectCode(id) {
  return ({'app:bibliotheca':'bc','app:denzinger':'denz','app:lectionarium':'lect','app:quiz':'quiz','app:figueiredo':'fig'})[id] || 'all';
}
function viewApp(id) {
  // The Rule of Faith and Grace was an application here; it is now a work in the library, read in the reader.
  if (id === 'app:bossuet') { location.replace('#/work/' + enc('bossuet:work/rule-of-faith-and-grace')); return; }
  const a = D.cat.apps.find(x => x.id === id);
  if (!a) return notFound();
  const n = { 'app:denzinger': `${D.inventory ? '' : ''}${D.passages.filter(p => p[2] === 'denz').length.toLocaleString('en')} Denzinger passages and ${D.cat.works.filter(w => w.source === 'denz').length} documents and works are in this catalog.`,
    'app:lectionarium': `${D.cat.traditions.length} liturgical traditions are in this catalog.`, 'app:figueiredo': 'The Douay-Rheims Bible with Challoner\'s notes and Figueiredo\'s commentary.',
    'app:bibliotheca': `${D.cat.works.filter(w => w.source === 'bc').length} works and their editions are in this catalog.`, 'app:quiz': '' }[id] || '';
  page(a.name, `<p class="eyebrow">Application</p><h1 class="title">${esc(a.name)}</h1><p class="lede">${esc(a.sub)}. ${esc(n)}</p>
    <p><a class="btn primary" href="#/sources/${projectCode(id)}">Explore in Atrium</a>${id === 'app:quiz' ? ' <a class="btn" href="#/assessment">Open the assessment here</a>' : ''}</p>
    <p class="small">Each collection retains its original sources, terms, and notices.</p>`);
}

async function viewHall(mode) {
  navOn('hall');
  page('Grand Reading Hall', `${libraryModes('hall')}<div id="hall" class="hall" role="application" aria-label="Grand Reading Hall"><p class="loading">Opening the hall…</p></div>
    <p class="small"><a href="#/hall/ultra">Ultra light</a> · <a href="#/hall/retro">Retro mode</a> · <a href="#/hall">Standard hall</a> · R changes rendering, H hides controls. ${fromLounge?'Sticks walk and look · Bumpers visit cases · A shelf · X catalog · Y view · B back':''} <a href="#/">Return to the library</a>.</p>`);
  try {
    const mod = await import('./hall/hall.js');
    const prefs = { quality: ['ultra','retro','medium','high'].includes(mode) ? mode : store.get('quality', 'medium'), reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, sound: false };
    hall = await mod.mount(document.getElementById('hall'), {
      catalog: D.cat, prefs, lounge:fromLounge,
      openWork: id => { location.hash = '#/work/' + enc(id); },
      openReader: id => { location.hash = '#/read/' + enc(id); },
    });
  } catch (e) {
    document.getElementById('hall').innerHTML = `<p class="empty">The 3D hall could not open. Try enabling WebGL or browse the <a href="#/collections">collections</a>.</p>`;
  }
}

async function viewDashboard() {
  navOn('dashboard');
  const s = await loadStatus(), inv = D.inventory;
  const order = ['planned', 'designed', 'implemented', 'tested', 'verified'];
  page('Progress', `<h1 class="title">Progress</h1><p class="lede">Measured from the catalog build of ${esc(s.built)}. A feature is tested only when its named test passes, and verified only when someone other than its author has checked it.</p>
    <h2 class="rule">The catalog</h2><dl class="facts metrics">${Object.entries(s.metrics).map(([k, v]) => `<dt>${esc(k.replace(/([A-Z])/g, ' $1').toLowerCase())}</dt><dd>${Number(v).toLocaleString('en')}</dd>`).join('')}</dl>
    <h2 class="rule">Rights basis of editions</h2><dl class="facts">${Object.entries(s.rights).map(([k, v]) => `<dt>${esc(BASIS[k] || k)}</dt><dd>${v}</dd>`).join('')}</dl>
    <h2 class="rule">By source</h2><table class="grid"><thead><tr><th>Source</th><th>Figures</th></tr></thead><tbody>${Object.entries(inv.sources).map(([k, v]) => `<tr><td>${esc(SOURCE[k] || k)}</td><td>${Object.entries(v).map(([a, b]) => `${esc(a.replace(/([A-Z])/g, ' $1').toLowerCase())}: ${esc(b)}`).join(' · ')}</td></tr>`).join('')}</tbody></table>
    <h2 class="rule">Reconciliation</h2><p>${inv.duplicates.persons.length} authors appear in more than one project and were linked; ${inv.duplicates.works.length} works are catalogued twice (linked as the same text, both records kept). ${inv.problems.length} data problems found.</p>
    <h2 class="rule">Features</h2><table class="grid"><thead><tr><th>Phase</th><th>Feature</th><th>Status</th><th>Owner</th><th>Accepted when</th></tr></thead><tbody>
    ${s.features.features.slice().sort((a, b) => a.phase.localeCompare(b.phase)).map(f => `<tr><td>${esc(f.phase)}</td><td>${esc(f.name)}</td><td><span class="st st-${order.indexOf(f.status)}">${esc(f.status)}</span></td><td>${esc(f.owner)}</td><td class="small">${esc(f.acceptance)}${f.test ? ` <code>${esc(f.test)}</code>` : ''}</td></tr>`).join('')}</tbody></table>
    <p class="small">Not yet measured: broken links, storage per collection, accessibility coverage, performance benchmarks, verified citations. They are on the backlog with the tools that will measure them.</p>`);
}

function viewCredits() {
  page('Sources and credits', `<h1 class="title">Sources and credits</h1><p class="lede">Atrium preserves source revisions, rights decisions, and notices. Some records have only bibliographic information.</p>
    <table class="grid"><thead><tr><th>Project</th><th>Revision</th><th>Terms of the metadata</th></tr></thead><tbody>${D.cat.sources.map(s => `<tr><td><a href="#/sources/${enc(s.id)}">${esc(s.name)}</a></td><td><code>${esc((s.revision || 'snapshot').slice(0, 10))}</code></td><td>${esc(s.licence)}</td></tr>`).join('')}</tbody></table>
    <p class="small">Hosted texts load from Atrium with their own notices. Author and work metadata from Bibliotheca Catholica is CC0 1.0. The earlier Atrium's collection illustrations were AI-generated and are no longer shown.</p>`);
}

function notFound() { page('Not found', '<h1 class="title">Not found</h1><p>That record is not in the catalog. <a href="#/">Return to the library</a>.</p>'); }

// ---------------------------------------------------------------- routing
async function route() {
  if (hall) { try { hall.unmount(); } catch (_) {} hall = null; }
  document.querySelectorAll('.notepop').forEach(x => x.remove());
  const raw = location.hash.replace(/^#/, '');
  if (raw && !raw.startsWith('/')) {        // a prototype address
    if (!['home','saved','history','credits','assessment'].includes(raw)) {
      try { await loadLegacy(); }
      catch {
        if (location.hash === '#' + raw) page('Error', '<p class="empty">Could not load the old address list. Reload to retry.</p>');
        return;
      }
      if (location.hash !== '#' + raw) return;
    }
    const to = raw === 'home' ? '#/' : raw === 'saved' ? '#/mine/kept' : raw === 'history' ? '#/mine/history' : raw === 'credits' ? '#/credits' : raw === 'assessment' ? '#/assessment' : resolveLegacy(raw);
    if (to) { location.replace(to); return; }
  }
  const parts = raw.replace(/^\//, '').split('/');
  const [kind, ...rest] = parts;
  const a = decodeURIComponent(rest[0] || ''), b = rest[1];
  window.scrollTo(0, 0);
  try {
    const tv=kind==='lounge'||(!raw && store.get('loungeHome',false));
    if(tv||kind==='apps')fromLounge=true;
    else if(!kind||kind==='discover')fromLounge=false;
    document.body.classList.toggle('tv-open',tv);
    document.onfullscreenchange=null;
    loungeControls(fromLounge);
    if(tv){navOn('lounge');lounge(page);return;}
    if (!kind||kind==='discover') viewHome();
    else if (kind === 'apps') { navOn('apps'); await library(a,page); }
    else if (kind === 'collections') viewCollections();
    else if (kind === 'collection') viewCollection(a);
    else if (kind === 'people') viewAuthors();
    else if (kind === 'person') viewPerson(a);
    else if (kind === 'works') viewWorks();
    else if (kind === 'shelves') { navOn('shelves'); renderBookshelf(page, main); }
    else if (kind === 'volume') await viewVolume(a, b, rest[2]);
    else if (kind === 'scan') { navOn('works'); scan(a,page,notFound); }
    else if (kind === 'case') viewCase(a);
    else if (kind === 'work') viewWork(a);
    else if (kind === 'read') await viewRead(a, b, rest[2]);
    else if (kind === 'desk') { if (a === 'left' || a === 'right') { deskPos[a] = b; deskPos.moved = a; } await viewDesk(); }
    else if (kind === 'mine') viewLibrary(a);
    else if (kind === 'find') { const texts = rest[rest.length - 1] === 'texts'; await viewSearch(decodeURIComponent(texts ? rest.slice(0, -1).join('/') : rest.join('/')), texts ? 'texts' : 'catalog'); }
    else if (kind === 'sources' || kind === 'reference') {
      navOn('sources');
      await sources(a, decodeURIComponent(b || ''), kind === 'reference', page, mark);
    }
    else if (kind === 'passage') viewPassage(a);
    else if (kind === 'tradition') viewTradition(a);
    else if (kind === 'app') viewApp(a);
    else if (kind === 'hall') await viewHall(a);
    else if (kind === 'dashboard') await viewDashboard();
    else if (kind === 'credits') viewCredits();
    else if (kind === 'assessment') page('Assessment', '<iframe class="quiz" title="Theology assessment" src="' + here('quiz.html') + '"></iframe>', crumb('#/app/app%3Aquiz', 'Theology Quiz'));
    else notFound();
  } catch (e) {
    page('Error', `<h1 class="title">Something went wrong</h1><p>${esc(e.message)}</p>`);
  }
  main.focus({ preventScroll: true });
}

document.addEventListener('click', async ev => {
  const original=ev.target.closest('[data-original]');
  if(original){
    original.disabled=true;
    const status=original.nextElementSibling;
    status.textContent='Verifying…';
    try{await downloadText(findEdition(original.dataset.original).edition);status.textContent='Original verified.';}
    catch(error){status.textContent='Download refused: '+error.message;}
    finally{original.disabled=false;}
    return;
  }
  const b = ev.target.closest('[data-mark]');
  if (!b) return;
  const on = mine.toggleBookmark(b.dataset.mark);
  document.querySelectorAll(`[data-mark="${CSS.escape(b.dataset.mark)}"]`).forEach(x => { x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); x.textContent = on ? 'Kept' : 'Keep'; });
});
document.getElementById('find').addEventListener('submit', ev => { ev.preventDefault(); const v = q.value.trim(); if (v) location.hash = '#/find/' + enc(v); });
document.addEventListener('keydown', ev => { if (ev.key === '/' && !document.querySelector('.tv') && !/input|textarea|select/i.test(document.activeElement.tagName)) { ev.preventDefault(); q.focus(); } });
document.getElementById('theme').addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t; store.set('theme', t);
});
const t0 = store.get('theme', null);
if (t0) document.documentElement.dataset.theme = t0;
window.addEventListener('hashchange', route);
load().then(route).catch(e => { main.innerHTML = `<p class="empty">The catalog did not load: ${esc(e.message)}</p>`; });
