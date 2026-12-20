import { enc, esc, here } from './data.js';

// These are links to already-authenticated Source Library members, not
// new central-catalog editions. Keep the source's own coverage note visible.
export function magisterialSources(works) {
  return works.map(w => {
    const texts = (w.sourceLibrary || []).filter(t =>
      /^denz:doc\/[a-z0-9-]+$/.test(w.id) &&
      t.file === w.id.split('/')[1] + '.' + t.language &&
      ['en','la'].includes(t.language) && /^https:\/\//.test(t.source) && /^[a-f0-9]{64}$/.test(t.sha256));
    const candidates = (w.sourceCandidates || []).filter(c =>
      c.rights === 'link-only' && /^https:\/\//.test(c.source));
    if (!texts.length && !candidates.length) return '';
    const year = w.sourceDate;
    const date = year ? (year.exact ? '' : 'c. ') + year.year : '';
    const records = texts.map(t => {
      const url = here('denzinger/sources/#/full/' + enc(w.id.split('/')[1]) + '/' + enc(t.file));
      return `<li><p><a class="btn" href="${esc(url)}">Read source edition (${esc(t.language === 'la' ? 'Latin' : 'English')})</a></p>
        <p>${esc(t.edition)}</p><p class="small">${esc(t.rights)} ${esc(t.coverage)}</p>
        <p class="small">${esc(t.transcription)} <a href="${esc(t.source)}" rel="noopener">Source witness</a>. Source file SHA-256: <code>${esc(t.sha256)}</code></p></li>`;
    }).join('');
    const holds = candidates.map(c => `<li><p><a class="btn" href="${esc(c.source)}" rel="noopener">External source (link only)</a></p>
        <p>${esc(c.edition)}</p><p class="small">${esc(c.coverage)} ${esc(c.hold)}</p>
        ${c.witness && /^https:\/\//.test(c.witness) ? `<p><a href="${esc(c.witness)}" rel="noopener">Print witness</a></p>` : ''}</li>`).join('');
    return `<section class="magisterial-source"><h2 class="rule">Source edition: ${esc(w.title)}${date ? ' ('+esc(date)+')' : ''}</h2><ul class="recs">${records}${holds}</ul></section>`;
  }).join('');
}
