// Full-text search over the hosted texts, with the static index built by tools/build_search.py.
// The index says which blocks of 40 paragraphs hold every query word; the passages themselves are then found by
// reading those texts (loaded and checked against their checksums by the reader), so what is shown is the text.
import { findEdition, loadText } from './reader.js';
import { here } from './data.js';

let meta = null;
const shards = new Map();

async function getMeta() {
  if (!meta) { const r = await fetch(here('data/search/meta.json')); if (!r.ok) throw new Error('the search index is not built'); meta = await r.json(); }
  return meta;
}
async function shard(prefix) {
  if (!shards.has(prefix)) shards.set(prefix, fetch(here('data/search/' + prefix + '.json')).then(r => r.ok ? r.json() : {}));
  return shards.get(prefix);
}
const decode = s => { let n = 0; return s.split(',').map(x => (n += parseInt(x, 16))); };
// fold exactly as tools/build_search.py does: NFKD, drop what is not ASCII, lower case
const ascii = s => String(s).normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase();

// "word", word* (prefix), "a phrase"
export function parse(q) {
  const phrases = [...q.matchAll(/"([^"]+)"/g)].map(m => ascii(m[1]).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const words = ascii(q.replace(/"/g, ' ')).match(/[a-z]{3,}\*?/g) || [];
  return { phrases, words: [...new Set(words)] };
}

export async function fullText(q) {
  const m = await getMeta();
  const { phrases, words } = parse(q);
  const stop = new Set(m.stop), dropped = new Set(m.dropped);
  const ignored = words.filter(w => stop.has(w.replace('*', '')) || dropped.has(w.replace('*', '')));
  const used = words.filter(w => !ignored.includes(w));
  if (!used.length) return { ignored, used, editions: [], blocks: 0 };
  let hits = null;
  const terms = [];
  for (const w of used) {
    const prefix = w.slice(0, 2);
    const sh = await shard(prefix);
    let set = new Set();
    if (w.endsWith('*')) {
      const stem = w.slice(0, -1);
      for (const [t, v] of Object.entries(sh)) if (t.startsWith(stem)) { decode(v).forEach(b => set.add(b)); terms.push(t); }
    } else if (sh[w]) { set = new Set(decode(sh[w])); terms.push(w); }
    hits = hits === null ? set : new Set([...hits].filter(b => set.has(b)));
    if (!hits.size) break;
  }
  const byEd = new Map();
  for (const b of [...hits].sort((x, y) => x - y)) {
    const [k, first] = m.blocks[b];
    const id = m.editions[k];
    if (!byEd.has(id)) byEd.set(id, []);
    byEd.get(id).push(first);
  }
  const editions = [...byEd].map(([id, firsts]) => ({ id, firsts, found: findEdition(id) })).filter(e => e.found)
    .sort((a, b) => b.firsts.length - a.firsts.length);
  return { ignored, used, terms, phrases, editions, blocks: hits.size, block: m.block };
}

// the paragraphs in an edition's candidate blocks that hold every word (or prefix) and every phrase
export async function passages(result, ed, limit = 5) {
  const t = await loadText(ed.found.edition);
  const out = [];
  const exact = result.used.filter(w => !w.endsWith('*')), stems = result.used.filter(w => w.endsWith('*')).map(w => w.slice(0, -1));
  for (const first of ed.firsts) {
    for (let g = first; g < Math.min(first + result.block, t.paras.length); g++) {
      const f = ascii(t.paras[g]);
      const toks = new Set(f.match(/[a-z]{3,}/g) || []);
      if (exact.every(w => toks.has(w)) && stems.every(s => [...toks].some(x => x.startsWith(s))) && result.phrases.every(p => f.replace(/\s+/g, ' ').includes(p))) {
        out.push({ g, text: t.paras[g] });
        if (out.length >= limit) return { list: out, verified: t.verified, from: t.from };
      }
    }
  }
  return { list: out, verified: t.verified, from: t.from };
}
