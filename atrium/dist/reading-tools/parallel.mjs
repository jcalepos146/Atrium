// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 Atrium contributors.
// Citation punctuation adapted from Bibliotheca Catholica contributors, 2026,
// scripts/cite.js at 3f653836c45c9f40b4fe837b81e5d805a79f3048 (AGPL-3.0-or-later).
export function blocks(raw) {
  return raw.replace(/\r/g, '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
}
export function chapterRows(data, chapter, english, latin) {
  if (!Array.isArray(data.pairs) || !Array.isArray(data.refs) || data.pairs.length !== data.refs.length) throw Error('Invalid alignment');
  const rows = [];
  for (let i = 0; i < data.pairs.length; i++) {
    const ref = data.refs[i], pair = data.pairs[i];
    if (!Array.isArray(ref) || ref.length !== 2 || !ref.every(n => Number.isSafeInteger(n) && n > 0)
      || !Array.isArray(pair) || pair.length !== 2) throw Error('Invalid reference');
    for (const [indices, text] of [[pair[0],english],[pair[1],latin]]) {
      if (!Array.isArray(indices) || !indices.length || !indices.every(n => Number.isSafeInteger(n) && n >= 0 && n < text.length)) throw Error('Invalid paragraph index');
    }
    if (ref[0] === chapter) rows.push({ref, english: pair[0], latin: pair[1]});
  }
  return rows;
}
export async function readEdition(e, base, fetcher=fetch) {
  const t = e.text;
  if (e.rights?.hosting !== 'hosted' || !/^[a-f0-9]{64}$/.test(t?.sha256 || '')) throw Error('Edition is not verified for hosting');
  const path = t.local || t.path;
  if (!/^(?:data\/)?texts\/[\w.-]+\.txt$/.test(path)) throw Error('Invalid text path');
  const r = await fetcher(new URL(t.compression === 'gzip' ? 'books/'+t.sha256+'.gz' : path, base));
  if (!r.ok) throw Error('Text unavailable');
  let data = await r.arrayBuffer();
  if (t.compression === 'gzip' && new Uint8Array(data)[0] === 31) {
    const size = t.originalBytes;
    if (!Number.isSafeInteger(size) || size < 1 || size > 32*1024*1024) throw Error('Invalid decompression size');
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const bytes = new Uint8Array(size); let at=0;
    for (;;) {
      const {done,value}=await reader.read(); if(done)break;
      if(at+value.length>size){await reader.cancel();throw Error('Invalid decompressed text size');}
      bytes.set(value,at);at+=value.length;
    }
    if(at!==size)throw Error('Truncated text');
    data=bytes.buffer;
  }
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!==t.sha256)throw Error('Text checksum mismatch');
  return blocks(new TextDecoder('utf-8',{fatal:true}).decode(data));
}
export function readerLink(base,id,paragraph) {
  return new URL('#/read/'+encodeURIComponent(id)+'/0/g'+paragraph,base).href;
}
function stop(s){s=String(s||'').trim();return !s?'':/[.!?][”"’]?$/.test(s)?s:/”$/.test(s)?s.slice(0,-1)+'.”':s+'.'} // adapted upstream
export function paragraphCitation(work,edition,reference,url) {
  return [stop(work.author),stop(edition.sourceTitle||work.title),edition.translator?stop('Translated by '+edition.translator):'',stop(edition.credit||edition.label),stop(reference),'Atrium.',url].filter(Boolean).join(' ');
}
