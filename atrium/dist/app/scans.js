import {volumes} from './volumes.js';
import {esc, enc} from './data.js';

export function scanLinks(topic) {
  const items=volumes.filter(v=>v.topic===topic);
  if(!items.length)return '';
  return `<h2 class="rule">Historical scans</h2><ul class="editions">${items.map(v=>
    `<li class="edition"><div><b>${esc(v.title)}</b><p>Google Books · ${esc(v.date)} · External edition</p></div>
    <a class="btn" href="#/scan/${enc(v.id)}">View scan options</a></li>`).join('')}</ul>`;
}

export function scan(id,page,notFound) {
  const v=volumes.find(x=>x.id===id);
  if(!v || !/^[\w-]+$/.test(id))return notFound();
  page(v.title,`<article><a href="#/work/${enc(v.topic)}">Return to reading list</a>
    <h1 class="title">${esc(v.title)}</h1><p>${esc(v.author)} · ${esc(v.date)}</p>
    <p>Google Books supplies this edition. Preview availability varies by location.
    Loading the viewer connects your browser to Google.</p>
    <div class="acts"><a class="btn" href="https://books.google.com/books?id=${id}" rel="noreferrer">Open Google Books</a>
      <a class="btn" href="${esc(v.prdl)}" rel="noreferrer">PRDL author record</a>
      <button class="btn primary" id="preview-scan">Check preview</button></div>
    <div id="scan-status" role="status"></div><div id="scan-frame"></div></article>`);
  const status=document.querySelector('#scan-status');
  const button=document.querySelector('#preview-scan');
  button.onclick=async()=>{
    button.disabled=true;
    status.textContent='Checking local availability…';
    try {
      const response=await fetch('https://www.googleapis.com/books/v1/volumes/'+id,
        {signal:AbortSignal.timeout(9000),referrerPolicy:'no-referrer'});
      if(!response.ok)throw Error();
      const result=await response.json();
      if(!button.isConnected)return;
      const access=result.accessInfo;
      if(result.id!==id || !access?.embeddable || !['PARTIAL','ALL_PAGES'].includes(access.viewability)){
        status.textContent='No embedded preview confirmed. Check Google Books directly.';
        return;
      }
      status.textContent=access.viewability==='ALL_PAGES'?'Full view available':'Limited preview';
      const frame=document.createElement('iframe');
      frame.title=v.title;
      frame.sandbox='allow-scripts';
      frame.style.cssText='width:100%;height:68vh;border:0';
      frame.srcdoc=`<!doctype html><meta name="referrer" content="no-referrer">
        <div id="book" style="height:95vh">Loading viewer. If unavailable, open Google Books above.</div>
        <script src="https://www.google.com/books/jsapi.js"></script>
        <script>google.books.load();
          google.books.setOnLoadCallback(function(){
            const book=document.getElementById('book');
            new google.books.DefaultViewer(book).load('https://books.google.com/books?id=${id}&printsec=frontcover',function(){
              book.textContent='Preview unavailable. Use the Google Books link above.';
            });
          });</script>`;
      document.querySelector('#scan-frame').replaceChildren(frame);
    }catch{
      status.textContent='Could not check availability. Retry or open Google Books directly.';
      button.disabled=false;
    }
  };
}

export function facsimileLinks(files = []) {
  const items = files.filter(v => /^[A-Za-z0-9_-]+$/.test(v.id));
  if (!items.length) return '';
  return `<h2 class="rule">Scanned editions</h2>
    <p class="small">These PDFs open from Atrium. Search within the PDF where available. Its automatic text layer may contain errors.</p>
    <ul class="editions">${items.map(v => `<li class="edition"><div>
      <b>${esc(v.title)}</b>
      <p>${esc(v.year)} · ${esc(v.pages)} pages · ${(v.size / 1e6).toFixed(1)} MB · US public domain by date</p>
      <a href="https://archive.org/details/${v.id}" rel="noreferrer">Internet Archive record</a></div>
      <a class="btn primary" href="facsimiles/${v.id}.pdf" target="_blank" rel="noopener" aria-label="Open ${esc(v.title)} PDF in a new tab">Open PDF</a>
      <a class="btn" href="facsimiles/${v.id}.pdf" download aria-label="Download ${esc(v.title)} PDF">Download</a></li>`).join('')}</ul>`;
}
