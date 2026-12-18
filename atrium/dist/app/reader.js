// Hosted editions are packaged with Atrium and verified before display.
// shown with its notices, divided into sections, with highlights, notes and citations kept on this device.
import { D, esc, enc, mine, here } from './data.js';

const cache = new Map();

export function findEdition(id) {
  for (const w of D.cat.works) for (const e of w.editions) if (e.id === id) return { work: w, edition: e };
  return null;
}

async function sha256(buf) {
  const h = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function textUrl(edition) {
  const path=edition.text?.local || edition.text?.path;
  if(edition.rights.hosting!=='hosted'||! /^(?:data\/)?texts\/[\w.-]+\.txt$/.test(path))
    throw Error('No packaged text for this edition');
  if(edition.text.compression==='gzip'){
    if(!/^[a-f0-9]{64}$/.test(edition.text.sha256))throw Error('Invalid text hash');
    return here('books/'+edition.text.sha256+'.gz');
  }
  return here(path);
}

export async function verifiedBytes(edition) {
  const response=await fetch(textUrl(edition));
  if(!response.ok)throw Error('Local text returned '+response.status);
  if(!crypto.subtle)throw Error('Use HTTPS or localhost to verify the text');
  let buf=await response.arrayBuffer();
  if(edition.text.compression==='gzip'){
    const limit=edition.text.originalBytes;
    if(!Number.isSafeInteger(limit)||limit<=0||limit>32*1024*1024)throw Error('Invalid text size');
    // A host may already have applied Content-Encoding: gzip.
    if(new Uint8Array(buf)[0]===31){
      if(!globalThis.DecompressionStream)throw Error('This compact edition requires a browser with gzip support');
      const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      const raw=new Uint8Array(limit);
      const reader=stream.getReader();
      let offset=0;
      for(;;){
        const {value,done}=await reader.read();
        if(done)break;
        if(offset+value.length>limit){await reader.cancel();throw Error('Unexpected text size');}
        raw.set(value,offset);offset+=value.length;
      }
      if(offset!==limit)throw Error('Incomplete text');
      buf=raw.buffer;
    }
  }
  if(await sha256(buf)!==edition.text.sha256)throw Error('Checksum mismatch for '+edition.id);
  return buf;
}

export async function downloadText(edition){
  const bytes=await verifiedBytes(edition);
  const url=URL.createObjectURL(new Blob([bytes],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url;
  a.download=(edition.text.local||edition.text.path).split('/').pop();
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}

export async function loadText(edition) {
  const url=textUrl(edition);
  if(cache.has(edition.id))return cache.get(edition.id);
  const buf=await verifiedBytes(edition),digest=edition.text.sha256;
  const text=new TextDecoder('utf-8').decode(buf);
  const paras=paragraphs(text);
  const out={text,from:'Atrium library',url,digest,verified:true,paras,sections:split(paras,edition.text.heads)};
  cache.set(edition.id,out);
  return out;
}

const HEAD = /^(?:(?:BOOK|PART|CHAPTER|CHAP\.|LETTER|SERMON|LECTURE|SECTION|ARTICLE|QUESTION|PREFACE|INTRODUCTION|APPENDIX)\b.{0,70}|[IVXLC]{1,7}\.?)$/;
export function paragraphs(text) {
  return text.replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
}
function split(paras, heads) {
  const sections = [];
  // An edition may name its own sections, as the project that made it divides the work: [paragraph, title, own],
  // where own marks a paragraph that is itself the heading (shown as the title, as the headings found below are).
  if (heads && heads.length) {
    const at = new Map(heads.map(h => [h[0], h]));
    let cur = { title: 'Opening and notices', paras: [], gs: [] };
    paras.forEach((p, g) => {
      const h = at.get(g);
      if (h) { if (cur.paras.length) sections.push(cur); cur = { title: h[1], paras: [], gs: [], head: g }; if (h[2]) return; }
      cur.paras.push(p); cur.gs.push(g);
    });
    sections.push(cur);
    return sections.filter(s => s.paras.length);
  }
  let cur = { title: 'Opening and notices', paras: [], gs: [] };
  paras.forEach((p, g) => {
    if (p.length < 80 && HEAD.test(p) && cur.paras.length) {
      sections.push(cur);
      cur = { title: p, paras: [], gs: [], head: g };
    } else { cur.paras.push(p); cur.gs.push(g); }
  });
  sections.push(cur);
  // keep sections a readable length
  const out = [];
  for (const s of sections) {
    if (s.paras.length <= 60) { out.push(s); continue; }
    for (let k = 0; k < s.paras.length; k += 40) out.push({ title: `${s.title} (${Math.floor(k / 40) + 1})`, paras: s.paras.slice(k, k + 40), gs: s.gs.slice(k, k + 40), head: k ? undefined : s.head });
  }
  return out.filter(s => s.paras.length);
}
// the section that holds paragraph g (a heading belongs to the section it opens)
export function sectionOf(t, g) {
  for (let i = 0; i < t.sections.length; i++) {
    const s = t.sections[i];
    if (s.head === g || s.gs.includes(g)) return i;
    if (s.gs[0] > g) return Math.max(0, i - 1);
  }
  return t.sections.length - 1;
}

// ---------------------------------------------------------------- citations
function people(work, edition) {
  return { author: work.author || '', translator: edition.translator || '' };
}
export function citation(work, edition, section, style) {
  const { author, translator } = people(work, edition);
  const title = edition.sourceTitle || work.title;
  const accessed = new Date().toISOString().slice(0, 10);
  const loc = section ? section : '';
  const url = edition.text?.compression ? here('#/read/'+enc(edition.id)) : edition.text ? textUrl(edition) : edition.source;
  const printing = edition.credit || edition.label;
  if (style === 'chicago') {
    return `${author ? author + '. ' : ''}${title}.${translator ? ' Translated by ' + translator.replace(/,\s*\d.*$/, '') + '.' : ''} ${printing}.${loc ? ' ' + loc + '.' : ''} ${url} (accessed ${accessed}).`;
  }
  const key = (author.split(/[ ,]/)[0] || 'anon').toLowerCase().replace(/[^a-z]/g, '') + (work.year || '') + work.id.split('/').pop().slice(0, 12).replace(/[^a-z0-9]/gi, '');
  if (style === 'bibtex') {
    return `@book{${key},\n  author = {${author}},\n  title = {${title}},${translator ? `\n  translator = {${translator}},` : ''}\n  note = {${printing}${loc ? '; ' + loc : ''}},\n  url = {${url}},\n  urldate = {${accessed}}\n}`;
  }
  if (style === 'ris') {
    return ['TY  - BOOK', `AU  - ${author}`, `TI  - ${title}`, translator ? `A4  - ${translator}` : null, `N1  - ${printing}${loc ? '; ' + loc : ''}`, `UR  - ${url}`, `Y2  - ${accessed}`, 'ER  - '].filter(Boolean).join('\n');
  }
  return '';
}

// ---------------------------------------------------------------- the reader view
export async function renderReader(el, editionId, sectionRaw, opts = {}, focus) {
  const found = findEdition(editionId);
  if (!found || !found.edition.text) {
    el.innerHTML = `<p class="empty">This edition is not hosted, so it cannot be read here. Its record lists where it can be read.</p>`;
    return;
  }
  const { work, edition } = found;
  el.innerHTML = '<p class="loading">Loading the text and checking its checksum…</p>';
  let t;
  try { t = await loadText(edition); }
  catch (e) {
    el.innerHTML = `<p class="empty">The text could not be loaded (${esc(e.message)}). Return to the <a href="#/work/${enc(work.id)}">work record</a>.</p>`;
    return;
  }
  const saved = mine.progress()[editionId];
  const g = focus && /^g\d+$/.test(focus) ? Number(focus.slice(1)) : null;
  let k = g !== null ? sectionOf(t, g) : sectionRaw !== undefined && sectionRaw !== '' ? Number(sectionRaw) : (saved ? saved.section : 0);
  k = Math.max(0, Math.min(t.sections.length - 1, k || 0));
  const s = t.sections[k];
  mine.setProgress(editionId, k, t.sections.length);
  const base = opts.base || ('#/read/' + enc(editionId) + '/');
  const check = t.digest == null ? '<span class="badge warn">Checksum not checked in this browser</span>'
    : t.verified ? `<span class="badge ok" title="SHA-256 ${esc(t.digest)}">Checksum matches the catalog</span>`
    : `<span class="badge warn" title="Got ${esc(t.digest)}, expected ${esc(edition.text.sha256)}">Checksum differs from the catalog</span>`;
  const notes = mine.notes().filter(n => n.edition === editionId && n.section === k);
  const noted = new Set(notes.map(n => n.para));
  el.innerHTML = `
    ${opts.compact ? '' : `<p class="trail"><a href="#/work/${enc(work.id)}">${esc(work.title)}</a></p>
    <h1 class="title">${esc(work.title)}</h1>
    <p class="byline">${esc(work.author || '')}${edition.translator ? ' · translated by ' + esc(edition.translator) : ''} · ${esc(edition.label)}</p>`}
    <div class="readbar">
      <select class="sec" aria-label="Section">${t.sections.map((x, i) => `<option value="${i}" ${i === k ? 'selected' : ''}>${esc(x.title.slice(0, 80))}</option>`).join('')}</select>
      ${check}<span class="small">Loaded from the ${esc(t.from)}</span>
    </div>
    <article class="text" data-ed="${esc(editionId)}" data-sec="${k}">
      <h2>${esc(s.title)}</h2>
      ${s.paras.map((p, i) => `<p data-i="${i}" id="g${s.gs[i]}" class="${noted.has(i) ? 'noted' : ''}${s.gs[i] === g ? ' found' : ''}">${esc(p)}</p>`).join('')}
    </article>
    <nav class="pager">${k > 0 ? `<a class="btn" href="${base}${k - 1}">Previous</a>` : '<span></span>'}<span class="small">Section ${k + 1} of ${t.sections.length}</span>${k < t.sections.length - 1 ? `<a class="btn" href="${base}${k + 1}">Next</a>` : '<span></span>'}</nav>
    ${opts.compact ? '' : `<section class="aside">
      <h3>Notes in this section</h3>
      ${notes.length ? notes.map(n => `<div class="note"><blockquote>${esc(n.quote)}</blockquote>${n.note ? `<p>${esc(n.note)}</p>` : ''}<button class="link" data-del="${esc(n.id)}">Remove</button></div>`).join('') : '<p class="small">Select words in the text, then choose Note, to keep a passage with your note.</p>'}
      <h3>Cite this edition</h3>
      <div class="tabs" role="tablist">${['chicago', 'bibtex', 'ris'].map(st => `<button class="tab" data-cite="${st}">${st === 'chicago' ? 'Chicago' : st === 'bibtex' ? 'BibTeX' : 'RIS'}</button>`).join('')}</div>
      <pre class="cite" id="cite">${esc(citation(work, edition, s.title, 'chicago'))}</pre>
      <p class="small">The citation names the printing the edition was prepared from. Check page numbers against that printing before citing a passage.</p>
      <h3>Rights and source</h3><p class="small">${esc(edition.rights.statement)} ${edition.credit ? esc(edition.credit) + '.' : ''} Source notices are kept in the text itself (see the opening section).</p>
    </section>`}`;
  el.querySelector('.sec').addEventListener('change', ev => { location.hash = base + ev.target.value; });
  if (g !== null) { const f = el.querySelector('#g' + g); if (f) f.scrollIntoView({ block: 'center' }); }
  el.querySelectorAll('[data-cite]').forEach(b => b.addEventListener('click', () => {
    el.querySelector('#cite').textContent = citation(work, edition, s.title, b.dataset.cite);
  }));
  el.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { mine.removeNote(b.dataset.del); renderReader(el, editionId, k, opts); }));
  const art = el.querySelector('article.text');
  art.addEventListener('mouseup', () => offerNote(el, art, editionId, k, opts));
  art.addEventListener('keyup', ev => { if (ev.key === 'Shift') offerNote(el, art, editionId, k, opts); });
}

function offerNote(el, art, editionId, k, opts) {
  const sel = window.getSelection();
  const text = sel ? String(sel).trim() : '';
  document.querySelectorAll('.notepop').forEach(x => x.remove());
  if (!text || !sel.anchorNode || !art.contains(sel.anchorNode)) return;
  const p = sel.anchorNode.parentElement.closest('p[data-i]');
  if (!p) return;
  const r = sel.getRangeAt(0).getBoundingClientRect();
  const pop = document.createElement('div');
  pop.className = 'notepop';
  pop.style.top = (window.scrollY + r.bottom + 6) + 'px';
  pop.style.left = (window.scrollX + r.left) + 'px';
  pop.innerHTML = `<input type="text" placeholder="Your note (optional)" aria-label="Note"><button class="btn primary">Note</button>`;
  document.body.appendChild(pop);
  const input = pop.querySelector('input');
  input.focus();
  const save = () => {
    mine.addNote({ edition: editionId, section: k, para: Number(p.dataset.i), quote: text.slice(0, 600), note: input.value.trim() });
    pop.remove();
    renderReader(el, editionId, k, opts);
  };
  pop.querySelector('button').addEventListener('click', save);
  input.addEventListener('keydown', ev => { if (ev.key === 'Enter') save(); if (ev.key === 'Escape') pop.remove(); });
}

export function notesBlocks() {
  const by = new Map();
  for (const n of mine.notes()) { if (!by.has(n.edition)) by.set(n.edition, []); by.get(n.edition).push(n); }
  const out = [{ h: 1, text: 'Notes from Atrium' }, { p: 'Quotations are copied from the hosted editions named below; notes are the reader\'s own.', small: true }];
  for (const [ed, list] of by) {
    const f = findEdition(ed);
    out.push({ h: 2, text: f ? f.work.title + ', ' + f.edition.label : ed });
    if (f) out.push({ p: citation(f.work, f.edition, '', 'chicago'), small: true });
    for (const n of list) { out.push({ quote: n.quote }); out.push({ p: `Section ${n.section + 1}, paragraph ${n.para + 1}.${n.note ? ' ' + n.note : ''}` }); }
  }
  return out;
}

export function notesMarkdown() {
  const by = new Map();
  for (const n of mine.notes()) { if (!by.has(n.edition)) by.set(n.edition, []); by.get(n.edition).push(n); }
  let md = '# Notes from Atrium\n\nQuotations are copied from the hosted editions named below; notes are the reader\'s own.\n';
  for (const [ed, list] of by) {
    const f = findEdition(ed);
    md += `\n## ${f ? f.work.title + ', ' + f.edition.label : ed}\n`;
    for (const n of list) md += `\n> ${n.quote.replace(/\n/g, ' ')}\n\nSection ${n.section + 1}, paragraph ${n.para + 1}.${n.note ? ' ' + n.note : ''}\n`;
  }
  return md;
}
