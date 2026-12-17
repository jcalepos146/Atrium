// Atrium browser smoke test (library app). Run from atrium/:
//   python3 -m http.server 8766 -d dist &   then   node tests/smoke.cjs
// Needs Playwright (npm install --no-save playwright) and Chrome or Chromium. PW_CHROME=/path/to/chrome to choose one.
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const BASE = process.env.ATRIUM_URL || 'http://localhost:8766/atrium.html';
const fail = m => { console.error('FAIL ' + m); process.exitCode = 1; };
(async () => {
  const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
  const p = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('response', r => { if (r.status() >= 400 && !/\/hall\/hall\.js$/.test(r.url())) errors.push(r.status() + ' ' + r.url()); });
  await p.goto(BASE);
  await p.evaluate(() => { localStorage.clear(); localStorage.shelf = JSON.stringify(['w-confessions', 'a-thomas-aquinas']); });
  await p.goto('about:blank');   // force a fresh load, so the one-time migration runs on the planted prototype data
  // a prototype address still opens its record
  await p.goto(BASE + '#w-confessions'); await p.waitForSelector('h1.title');
  if ((await p.textContent('h1.title')).trim() !== 'Confessions') fail('legacy #w-confessions');
  // prototype bookmarks were carried over
  await p.goto(BASE + '#/mine/kept'); await p.waitForSelector('main h1');
  if ((await p.$$('main .rec')).length !== 2) fail('migrated bookmarks');
  // every main view renders real records
  for (const [hash, sel, min] of [['#/', '.alpha li', 26], ['#/collections', '.alpha li', 26], ['#/collection/R', '.rec', 10],
    ['#/people', '.rec', 50], ['#/works', '.rec', 50], ['#/find/Bossuet', '.rec', 3], ['#/dashboard', 'table.grid tr', 5]]) {
    await p.goto(BASE + hash); await p.waitForSelector(sel);
    const n = (await p.$$(sel)).length;
    if (n < min) fail(`${hash}: ${n} < ${min}`);
  }
  // the reader loads a hosted text and checks its checksum
  await p.goto(BASE + '#/read/' + encodeURIComponent('bc:edition/pg-3296') + '/2'); await p.waitForSelector('.text p', { timeout: 30000 });
  if (!/matches/.test(await p.textContent('.badge'))) fail('checksum badge: ' + await p.textContent('.badge'));
  const cite = await p.textContent('#cite');
  if (!/Augustine/.test(cite) || !/Pusey/.test(cite)) fail('citation names author and translator');
  const prog = await p.evaluate(() => JSON.parse(localStorage.getItem('atrium:progress') || '{}'));
  if (!prog['bc:edition/pg-3296']) fail('reading position kept');

  // full-text search finds passages inside the hosted texts, and a result opens the reader at its paragraph
  await p.goto(BASE + '#/find/' + encodeURIComponent('transubstantiation') + '/texts');
  await p.waitForSelector('.snips a', { timeout: 60000 });
  if (!/texts? holds? every word/.test(await p.textContent('main .lede'))) fail('full-text lede');
  const deep = await p.getAttribute('.snips a', 'href');
  await p.goto(BASE + deep); await p.waitForSelector('.text p.found', { timeout: 60000 });
  if (!/transubstantiation/i.test(await p.textContent('.text p.found'))) fail('deep link lands on the matching paragraph');
  // common content words stay searchable
  await p.goto(BASE + '#/find/' + encodeURIComponent('grace church') + '/texts'); await p.waitForSelector('main .lede', { timeout: 60000 });
  if (/Not searched/.test(await p.textContent('main'))) fail('grace and church must be searched');

  // a corrupted copy is caught: serve altered bytes for one text and refuse display
  const ctx2 = await browser.newContext(); const p2 = await ctx2.newPage();
  await p2.route(/pg-3296\.txt$/, async route => { const r = await route.fetch(); const body = (await r.text()).replace('Carthage', 'Kartago'); await route.fulfill({ response: r, body }); });
  await p2.goto(BASE + '#/read/' + encodeURIComponent('bc:edition/pg-3296') + '/2'); await p2.waitForSelector('#reader .empty', { timeout: 30000 });
  if (!/Checksum mismatch/.test(await p2.textContent('#reader .empty')) || await p2.locator('.text').count()) fail('altered text must be withheld');
  await ctx2.close();

  // a linked (not hosted) edition is never offered as readable
  const linkOnly = await p.evaluate(async () => { const c = await (await fetch('data/catalog.json')).json(); for (const w of c.works) for (const e of w.editions) if (e.rights.hosting === 'link') return e.id; });
  await p.goto(BASE + '#/read/' + encodeURIComponent(linkOnly)); await p.waitForSelector('#reader .empty');
  if (!/not hosted/.test(await p.textContent('#reader'))) fail('link-only edition refused');

  // notes round trip: select words, add a note, see it in My Library, export Markdown and Word
  await p.goto(BASE + '#/read/' + encodeURIComponent('bc:edition/pg-3296') + '/3'); await p.waitForSelector('.text p[data-i="0"]');
  await p.evaluate(() => { const el = document.querySelector('.text p[data-i="0"]'); const r = document.createRange(); r.setStart(el.firstChild, 0); r.setEnd(el.firstChild, 30); const s = getSelection(); s.removeAllRanges(); s.addRange(r); el.closest('article').dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); });
  await p.fill('.notepop input', 'smoke note'); await p.click('.notepop button');
  await p.waitForSelector('.text p.noted');
  await p.goto(BASE + '#/mine/notes'); await p.waitForSelector('.notes .note');
  if (!/smoke note/.test(await p.textContent('.notes'))) fail('note listed in My Library');
  const [md] = await Promise.all([p.waitForEvent('download'), p.click('#exportmd')]);
  const [dx] = await Promise.all([p.waitForEvent('download'), p.click('#exportdocx')]);
  const fs = require('node:fs');
  const mdText = fs.readFileSync(await md.path(), 'utf8'); const dxBytes = fs.readFileSync(await dx.path());
  if (!/smoke note/.test(mdText)) fail('Markdown export holds the note');
  if (dxBytes[0] !== 0x50 || dxBytes[1] !== 0x4b || !dxBytes.includes(Buffer.from('word/document.xml'))) fail('Word export is a .docx package');

  // research desk: two texts, linked, the second follows the first
  await p.evaluate(() => localStorage.setItem('atrium:desk', JSON.stringify({ left: 'bc:edition/pg-3296', right: 'bc:edition/pg-3296', linked: true })));
  await p.goto(BASE + '#/desk'); await p.waitForSelector('#pl .text p'); await p.waitForSelector('#pr .text p');
  await p.goto(BASE + '#/desk/left/4'); await p.waitForFunction(() => document.querySelector('#pr .sec') && document.querySelector('#pr .sec').value === '4', null, { timeout: 30000 }).catch(() => fail('linked desk: right side follows the left'));

  // The Rule of Faith and Grace is a work in the library: hosted here, checked, divided as its project divides it
  const BED = encodeURIComponent('bossuet:edition/rule-of-faith-and-grace-en');
  await p.goto(BASE + '#/work/' + encodeURIComponent('bossuet:work/rule-of-faith-and-grace')); await p.waitForSelector('h1.title');
  if (!(await p.$(`a[href^="#/read/${BED}"]`))) fail('Bossuet work offers the reader');
  await p.goto(BASE + '#/read/' + BED + '/1'); await p.waitForSelector('.text p', { timeout: 30000 });
  if (!/matches/.test(await p.textContent('.badge'))) fail('Bossuet checksum badge: ' + await p.textContent('.badge'));
  if (!/Part I\. Righteousness Imputed/.test(await p.textContent('main'))) fail('Bossuet sections follow the parts');
  // a section passage opens in the reader at its paragraph, and the old page and card addresses still land
  await p.goto(BASE + '#/passage/' + encodeURIComponent('bossuet:section/chunk-i-viii-luther-s-special-faith-and-the-certainty-of-justification'));
  await p.waitForSelector('a.btn.primary');
  await p.click('a.btn.primary'); await p.waitForSelector('.text p.focus, .text p', { timeout: 30000 });
  if (!/Special Faith/.test(await p.textContent('main'))) fail('Bossuet passage opens at its section');
  await p.goto(BASE + '#chunk-viii'); await p.waitForFunction(() => location.hash.startsWith('#/read/'), null, { timeout: 15000 }).catch(() => fail('legacy #chunk-viii'));
  await p.goto(BASE + '#app2'); await p.waitForFunction(() => location.hash.startsWith('#/work/'), null, { timeout: 15000 }).catch(() => fail('legacy #app2'));
  await p.goto(BASE + '#/app/' + encodeURIComponent('app:bossuet')); await p.waitForFunction(() => location.hash.startsWith('#/work/'), null, { timeout: 15000 }).catch(() => fail('#/app/app:bossuet'));

  // the hall route never breaks the app, with or without the module
  await p.goto(BASE + '#/hall'); await p.waitForTimeout(1000);
  if (!(await p.$('#hall'))) fail('hall container');
  if (errors.length) fail('errors: ' + errors.join(' | '));
  await browser.close();
  console.log(process.exitCode ? 'smoke: FAILED' : 'smoke: all checks passed');
})();
