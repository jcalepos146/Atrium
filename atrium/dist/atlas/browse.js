import {matchAtlas} from './match.mjs';

const byId = id => document.getElementById(id);
const query = byId('query'), type = byId('type'), availability = byId('availability');
const results = byId('results'), stats = byId('stats'), more = byId('more');
const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

async function json(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(path);
  return response.json();
}

function element(name, text, href) {
  const node = document.createElement(name);
  if (text) node.textContent = text;
  if (href) node.href = href;
  return node;
}

function card(row) {
  const article = element('article');
  article.append(element('h3', row.title), element('small', row.ref), element('br'),
    element('a', type.value === 'entries' ? 'Open graph entry' : 'Open scan record', row.href));
  if (!row.readings.length) article.append(element('p', 'No matching local edition.'));
  else {
    const list = element('ul');
    for (const r of row.readings) {
      const item = element('li');
      item.append(element('a', r.title, r.href), element('br'), element('small', r.basis + ' · ' + r.label));
      list.append(item);
    }
    article.append(list);
  }
  return article;
}

async function start() {
  const index = matchAtlas(...await Promise.all([
    json('../denzinger/research/data.json'), json('../data/catalog.json')
  ]));
  for (const row of [...index.volumes, ...index.entries]) {
    row.search = fold([row.title, row.ref, ...row.readings.flatMap(r => [r.title, r.label])].join(' '));
  }
  let matches = [], shown = 0;
  function next() {
    const batch = matches.slice(shown, shown + 25);
    results.append(...batch.map(card));
    shown += batch.length;
    more.hidden = shown === matches.length;
    stats.textContent = matches.length ? 'Showing ' + shown + ' of ' + matches.length + ' results.' : 'No matching references.';
  }
  function filter() {
    const q = fold(query.value.trim()), mode = availability.value;
    matches = index[type.value].filter(r => r.search.includes(q) &&
      (mode === 'all' || (mode === 'linked') === Boolean(r.readings.length)));
    shown = 0;
    results.replaceChildren();
    next();
  }
  query.oninput = type.onchange = availability.onchange = filter;
  more.onclick = next;
  filter();
}

start().catch(() => {stats.textContent = 'Could not load the local Atlas and catalog. Open the Research Atlas above or retry.';});
