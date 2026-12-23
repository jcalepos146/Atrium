// Bibliotheca Personalis: an original catalog view, with no external assets or private uploads.
import { D, esc, enc, fold, mine, store } from './data.js';

const PAGE_SIZE = 24;
const colors = ['burgundy', 'midnight', 'walnut', 'burgundy', 'midnight', 'walnut'];
function seed(value) {
  let n = 2166136261;
  for (const c of value) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
}

export function libraryModes(active) {
  return `<nav class="library-modes" aria-label="Library view">${[
    ['works', 'Catalog'], ['shelves', 'Bookshelves'], ['hall', 'Reading Hall']
  ].map(([route, label]) => `<a href="#/${route}"${active === route ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
}

function entries() {
  return D.cat.works.flatMap(work => {
    const editions = work.editions.filter(e => e.rights.hosting === 'hosted' && e.text);
    return editions.length
      ? editions.map(edition => ({ work, edition, id: edition.id }))
      : [{ work, edition: null, id: work.id }];
  });
}

function spine(item, selected) {
  const { work, edition, id } = item;
  const n = seed(id);
  const title = work.title;
  const subtitle = [work.author, edition?.language].filter(Boolean).join(' · ');
  const label = [title, work.author, edition?.label || 'Catalog record only'].filter(Boolean).join(', ');
  return `<li class="shelf-slot"><button type="button" class="shelf-spine binding-${colors[n % colors.length]} spine-${n % 4}"
    data-spine="${esc(id)}" aria-pressed="${selected === id}" title="${esc(label)}" aria-label="${esc(label)}">
    <span class="spine-band" aria-hidden="true"></span>
    <span class="spine-label"><span class="spine-title">${esc(title)}</span>${subtitle ? `<span class="spine-author">${esc(subtitle)}</span>` : ''}</span>
    <span class="spine-foot">${edition ? 'Text' : 'Record'}</span>
  </button></li>`;
}

export function renderBookshelf(page, root) {
  const items = entries();
  const previous = store.get('shelfView', {});
  const scope = ['readable', 'all', 'kept', 'reading'].includes(previous.scope) ? previous.scope : 'readable';
  page('Bookshelves', `
    <section class="shelf-view">
      <header class="shelf-heading">
        <div><p class="eyebrow">Bibliotheca Personalis</p><h1 class="title">Bookshelves</h1>
        <p class="lede">Choose a volume to open the reading desk, or explore its edition record.</p></div>
        ${libraryModes('shelves')}
      </header>
      <div class="filter shelf-filters">
        <input type="search" id="shelf-query" placeholder="Find a title, author, or edition" aria-label="Find a volume">
        <label class="shelf-field">Show<select id="shelf-scope" aria-label="Shelf contents">
          <option value="readable">Readable volumes</option><option value="all">All records</option><option value="kept">Kept works</option><option value="reading">Reading progress</option>
        </select></label>
        <label class="shelf-field">Collection<select id="shelf-collection" aria-label="Shelf collection">
          <option value="">All collections</option>
          ${D.cat.collections.map(c => `<option value="${esc(c.code)}">${esc(c.title)}</option>`).join('')}
        </select></label>
        <label class="shelf-field">Order<select id="shelf-order" aria-label="Shelf order">
          <option value="title">Title</option><option value="author">Author</option><option value="recent">Recently read</option>
        </select></label>
      </div>
      <div class="shelf-workspace"><div class="shelf-room">
        <div class="shelf-room-top"><h2>Volumes</h2><span id="shelf-count" role="status"></span></div>
        <ul class="shelf-grid" id="shelf-grid" aria-label="Volumes on the shelf"></ul>
        <nav class="shelf-paging" aria-label="Shelf pages"><button type="button" class="btn" id="shelf-prev">Previous shelf</button>
          <span id="shelf-page" aria-live="polite"></span><button type="button" class="btn" id="shelf-next">Next shelf</button></nav>
      </div>
      <section id="shelf-selection" class="shelf-selection" aria-label="Selected volume"></section></div>
      <p class="small">Bindings are original digital illustrations, not reproductions of the printed editions. Link-only records open the catalog instead of a local reader.</p>
    </section>`);
  const get = id => root.querySelector('#' + id);
  const query = get('shelf-query'), contents = get('shelf-scope'), collection = get('shelf-collection'), order = get('shelf-order');
  const grid = get('shelf-grid'), detail = get('shelf-selection'), prev = get('shelf-prev'), next = get('shelf-next');
  contents.value = scope;
  order.value = ['title','author','recent'].includes(previous.order) ? previous.order : 'title';
  if (D.cat.collections.some(c => c.code === previous.collection)) collection.value = previous.collection;
  let selected = null, index = 0, visible = [];
  function inspect(item) {
    selected = item?.id || null;
    for (const button of grid.querySelectorAll('[data-spine]')) button.setAttribute('aria-pressed', String(button.dataset.spine === selected));
    if (!item) { detail.innerHTML = '<p class="small">No volume matches these filters.</p>'; return; }
    const {work, edition} = item;
    const progress = edition && mine.progress()[edition.id];
    detail.innerHTML = `<div class="selected-cover binding-${colors[seed(item.id) % colors.length]}" aria-hidden="true"><span>${esc(work.title)}</span><small>${esc(work.author || '')}</small></div>
      <div class="shelf-details"><h2>${esc(work.title)}</h2><p class="byline">${esc(work.author || '')}${work.year ? ' · ' + esc(work.year) : ''}</p>
        <p>${edition ? esc(edition.label) : 'This work has no locally hosted text. Its catalog record lists available editions and reading options.'}</p>
        ${edition ? `<p class="small">${esc(edition.rights.statement)}${progress ? ` · Section ${progress.section + 1} of ${progress.of}` : ''}</p>` : ''}
        <div class="shelf-actions">${edition ? `<a class="btn primary" href="#/volume/${enc(edition.id)}">${progress ? 'Resume' : 'Open volume'}</a> <a class="btn" href="#/read/${enc(edition.id)}">Standard reader</a>` : ''}
          <a class="btn" href="#/work/${enc(work.id)}">Work record</a></div>
      </div>`;
  }
  function draw(reset = false) {
    if (reset) index = 0;
    const words = fold(query.value).trim().split(/\s+/).filter(Boolean);
    const kept = new Set(mine.bookmarks()), progress = mine.progress();
    const list = items.filter(item => {
      const {work, edition} = item;
      return (contents.value === 'all' || (contents.value === 'readable' && edition)
        || (contents.value === 'kept' && (kept.has(work.id) || kept.has(item.id)))
        || (contents.value === 'reading' && edition && progress[edition.id]))
        && (!collection.value || work.collections.includes(collection.value))
        && words.every(w => fold([work.title, work.author, work.category, edition?.label, edition?.language].join(' ')).includes(w));
    });
    const compare = (a,b) => fold(a.work.title).localeCompare(fold(b.work.title)) || a.id.localeCompare(b.id);
    list.sort((a,b) => order.value === 'author' ? fold(a.work.author).localeCompare(fold(b.work.author)) || compare(a,b)
      : order.value === 'recent' ? (progress[b.id]?.at || 0) - (progress[a.id]?.at || 0) || compare(a,b) : compare(a,b));
    const pages = Math.ceil(list.length / PAGE_SIZE);
    index = Math.max(0, Math.min(index, pages - 1));
    visible = list.slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE);
    const active = visible.find(item => item.id === selected) || visible[0];
    grid.innerHTML = visible.map(item => spine(item, active?.id)).join('');
    get('shelf-count').textContent = list.length.toLocaleString() + (list.length === 1 ? ' volume' : ' volumes');
    get('shelf-page').textContent = pages ? `Shelf ${index + 1} of ${pages}` : 'No matching volumes';
    prev.disabled = index === 0;
    next.disabled = index + 1 >= pages;
    inspect(active);
    store.set('shelfView', {scope: contents.value, collection: collection.value, order: order.value});
  }
  query.addEventListener('input', () => draw(true));
  [contents, collection, order].forEach(el => el.addEventListener('change', () => draw(true)));
  prev.addEventListener('click', () => { index--; draw(); });
  next.addEventListener('click', () => { index++; draw(); });
  grid.addEventListener('click', ev => {
    const button = ev.target.closest('[data-spine]');
    if (button) {
      inspect(visible.find(item => item.id === button.dataset.spine));
      if (matchMedia('(max-width: 800px)').matches) detail.scrollIntoView({block: 'nearest'});
    }
  });
  // Native buttons keep the shelf keyboard accessible. Arrow keys move among visible volumes.
  grid.addEventListener('keydown', ev => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(ev.key)) return;
    const buttons = [...grid.querySelectorAll('[data-spine]')];
    const i = buttons.indexOf(ev.target);
    if (i < 0) return;
    ev.preventDefault();
    const at = ev.key === 'Home' ? 0 : ev.key === 'End' ? buttons.length - 1 : Math.max(0, Math.min(buttons.length - 1, i + (ev.key === 'ArrowLeft' ? -1 : 1)));
    buttons[at]?.focus();
  });
  draw();
}
