// Atrium data layer: the catalog, the passages, the legacy addresses, and what this device keeps.
// Nothing here is sent anywhere. Storage keys are namespaced "atrium:"; the prototype's keys
// ("shelf", "recent", "compact") are read once, migrated, and left in place so the move can be undone.

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fold = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/æ/g, 'ae').replace(/œ/g, 'oe');
export const enc = id => encodeURIComponent(id);

export const store = {
  get(k, d) { try { const v = localStorage.getItem('atrium:' + k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem('atrium:' + k, JSON.stringify(v)); } catch (_) { /* private window or full */ } },
};

export const D = {
  cat: null, works: new Map(), persons: new Map(), passages: [], passageById: new Map(), legacy: {},
  byPerson: new Map(), byCollection: new Map(), traditions: new Map(), status: null, inventory: null,
};

// Atrium's own files, wherever the page that loads it sits (the site's home page loads them from /atrium/)
export const BASE = new URL('../', import.meta.url).href;
export const here = path => new URL(path, BASE).href;

async function json(path) {
  const r = await fetch(here(path));
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

export async function load() {
  const [cat, passages] = await Promise.all([json('data/catalog.json'), json('data/passages.json')]);
  D.cat = cat; D.passages = passages;
  for (const p of cat.persons) D.persons.set(p.id, p);
  for (const w of cat.works) {
    D.works.set(w.id, w);
    w.hosted = w.editions.filter(e => e.rights.hosting === 'hosted');
    w._index = fold([w.title, w.author, w.category, w.tradition, w.description].join(' '));
    for (const pid of w.personIds) { if (!D.byPerson.has(pid)) D.byPerson.set(pid, []); D.byPerson.get(pid).push(w); }
    for (const c of w.collections) { if (!D.byCollection.has(c)) D.byCollection.set(c, []); D.byCollection.get(c).push(w); }
  }
  for (const p of passages) D.passageById.set(p[0], p);
  for (const t of cat.traditions) D.traditions.set(t.id, t);
  await migrate();
}

export async function loadStatus() {
  if (!D.status) [D.status, D.inventory] = await Promise.all([json('data/status.json'), json('data/inventory.json')]);
  return D.status;
}

// a person and the records reconciled with it
export function personGroup(id) {
  const p = D.persons.get(id);
  if (!p) return [];
  const root = p.sameAs || p.id;
  return D.cat.persons.filter(x => x.id === root || x.sameAs === root);
}
export function worksOfPerson(id) {
  const seen = new Set(), out = [];
  for (const p of personGroup(id)) for (const w of D.byPerson.get(p.id) || []) if (!seen.has(w.id)) { seen.add(w.id); out.push(w); }
  return out;
}

// the address a legacy id now opens
export function resolveLegacy(old) {
  const n = D.legacy[old];
  if (!n) return null;
  if (n.startsWith('read/')) { const rest = n.slice(5), k = rest.lastIndexOf('/'), last = rest.slice(k + 1); return '#/read/' + enc(rest.slice(0, k)) + (/^g\d+$/.test(last) ? '/0/' : '/') + last; }
  if (D.works.has(n)) return '#/work/' + enc(n);
  if (D.persons.has(n)) return '#/person/' + enc(n);
  if (D.traditions.has(n)) return '#/tradition/' + enc(n);
  if (n.startsWith('app:')) return '#/app/' + enc(n);
  if (n.startsWith('quiz:')) return '#/assessment';
  return '#/passage/' + enc(n);
}

// ---------------------------------------------------------------- what this device keeps
export const mine = {
  bookmarks: () => store.get('bookmarks', []),          // record ids
  toggleBookmark(id) {
    const b = mine.bookmarks(); const k = b.indexOf(id);
    if (k < 0) b.unshift(id); else b.splice(k, 1);
    store.set('bookmarks', b); return k < 0;
  },
  history: () => store.get('history', []),              // [{id, at}]
  visit(id) {
    const h = mine.history().filter(x => x.id !== id); h.unshift({ id, at: Date.now() });
    store.set('history', h.slice(0, 200));
  },
  progress: () => store.get('progress', {}),            // editionId -> {section, of, at}
  setProgress(ed, section, of) { const p = mine.progress(); p[ed] = { section, of, at: Date.now() }; store.set('progress', p); },
  notes: () => store.get('notes', []),                  // [{id, edition, section, para, quote, note, at}]
  addNote(n) { const all = mine.notes(); all.unshift({ ...n, id: 'n' + Date.now().toString(36), at: Date.now() }); store.set('notes', all); },
  removeNote(id) { store.set('notes', mine.notes().filter(n => n.id !== id)); },
  lists: () => store.get('lists', []),                  // [{id, name, items: [workId]}]
  saveLists(l) { store.set('lists', l); },
  desk: () => store.get('desk', { left: null, right: null }),
  saveDesk(d) { store.set('desk', d); },
};

let legacyRequest;
export function loadLegacy() {
  if (!legacyRequest) {
    legacyRequest = json('data/legacy.json').then(data => { D.legacy = data; })
      .catch(error => { legacyRequest = null; throw error; });
  }
  return legacyRequest;
}

async function migrate() {
  if (store.get('migrated', null)) return;
  const take = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
  const shelf = take('shelf') || [], recent = take('recent') || [];
  if (shelf.length || recent.length) await loadLegacy();
  const map = old => D.legacy[old] || null;
  const b = new Set(mine.bookmarks());
  for (const o of shelf) { const n = map(o); if (n) b.add(n); }
  store.set('bookmarks', [...b]);
  const h = mine.history();
  let t = Date.now() - recent.length * 1000;
  for (const o of recent.slice().reverse()) { const n = map(o); if (n && !h.some(x => x.id === n)) h.push({ id: n, at: t += 1000 }); }
  store.set('history', h);
  store.set('migrated', { at: new Date().toISOString(), from: { shelf: shelf.length, recent: recent.length } });
}

// ---------------------------------------------------------------- search across the catalog
export function search(q, limit = 400) {
  const words = fold(q).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { works: [], persons: [], passages: [] };
  const hit = s => words.every(w => s.includes(w));
  const works = D.cat.works.filter(w => hit(w._index)).slice(0, limit);
  const persons = D.cat.persons.filter(p => !p.sameAs && hit(fold([p.name, p.era, p.tradition, p.summary].join(' ')))).slice(0, limit);
  const passages = D.passages.filter(p => hit(fold(p[1] + ' ' + p[0]))).slice(0, limit);
  return { works, persons, passages };
}

// Original addresses remain in catalog metadata for provenance only.
export const archived = url => /^(?:https?:)?\/\/(?:jcalepos146\.github\.io|(?:raw\.githubusercontent\.com|github\.com)\/jcalepos146|(?:texts\.)?bibliothecacatholica\.com)(?:\/|$)/i.test(url);
