import {D,esc,enc,store,here} from './data.js';
import {fullText,passages} from './search.js';

export function scientia(page){
  page('Scientia',`<p class="trail"><a href="#/apps">App library</a> / Scientia</p>
  <h1 class="title">Scientia</h1><p class="lede">Find doctrinal passages in the public, locally hosted historical editions.</p>
  <form id="scientia-search"><input type="search" required name="q" aria-label="Doctrinal query" placeholder="e.g. grace, justification"><button class="btn primary">Search texts</button></form>
  <p>Topics: ${['grace','baptism','justification','eucharist','church','trinity','faith','universal jurisdiction'].map(t=>`<button class="btn" data-topic="${esc(t)}">${esc(t)}</button>`).join(' ')}</p>
  <p id="scientia-status" role="status"></p><div id="scientia-results"></div>`);
  const form=document.querySelector('#scientia-search'),status=document.querySelector('#scientia-status'),results=document.querySelector('#scientia-results');
  let rev=0;
  async function search(q){
    const token=++rev;status.textContent='Searching verified public texts…';results.replaceChildren();
    try{
      const r=await fullText(q);if(token!==rev)return;
      status.textContent=r.editions.length+' matching editions ('+r.blocks+' candidate blocks). Showing up to 30.';
      for(const hit of r.editions.slice(0,30)){
        if(token!==rev||!results.isConnected)return;
        const found=hit.found;const ps=await passages(r,hit,3);
        if(token!==rev||!results.isConnected)return;
        const section=document.createElement('section');
        section.innerHTML=`<h2 class="rule"><a href="#/read/${enc(hit.id)}">${esc(found.work.title)}</a></h2><p>${esc(found.work.author)} · ${esc(found.edition.title||found.edition.id)}</p>`;
        for(const p of ps.list){const node=document.createElement('p');node.textContent=p.text||p.p||String(p);section.append(node);}
        results.append(section);
      }
    }catch(e){if(token===rev)status.textContent='Search unavailable: '+e.message;}
  }
  form.onsubmit=e=>{e.preventDefault();search(form.elements.q.value.trim());};
  document.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>{form.elements.q.value=b.dataset.topic;search(b.dataset.topic);});
}

export function scriptorium(page){
  page('Scriptorium / Archivum',`<p class="trail"><a href="#/apps">App library</a> / Scriptorium</p><h1 class="title">Scriptorium / Archivum</h1>
  <p class="lede">Read personal documents and keep research notes on this device. Nothing is uploaded.</p>
  <label>Open a PDF, text or Markdown file <input id="arc-file" type="file" accept=".pdf,.txt,.md,.csv,text/plain,application/pdf"></label>
  <p id="arc-status" role="status">Choose a local document to begin.</p><div id="arc-reader"></div>
  <label>Research notes<textarea id="arc-notes" rows="8" style="width:100%"></textarea></label>
  <button class="btn" id="arc-export">Export notes</button>`);
  const file=document.querySelector('#arc-file'),status=document.querySelector('#arc-status'),reader=document.querySelector('#arc-reader'),notes=document.querySelector('#arc-notes');
  let key='archivum:general',url=null,revision=0;
  notes.value=store.get(key,'');
  notes.oninput=()=>store.set(key,notes.value);
  file.onchange=async()=>{
    const f=file.files[0];if(!f)return;
    const rev=++revision;if(url)URL.revokeObjectURL(url);url=null;reader.replaceChildren();
    if(f.size>100_000_000){status.textContent='Choose a file smaller than 100 MB.';return;}
    key='archivum:'+f.name+':'+f.size+':'+f.lastModified;notes.value=store.get(key,'');status.textContent=f.name+' — local only';
    if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){
      url=URL.createObjectURL(f);const frame=document.createElement('iframe');frame.title=f.name;frame.src=url;frame.style.cssText='width:100%;height:72vh;border:1px solid currentColor';reader.append(frame);
    }else{
      const content=await f.text();if(rev!==revision)return;
      const pre=document.createElement('pre');pre.style.cssText='white-space:pre-wrap;max-height:70vh;overflow:auto';pre.textContent=content;reader.append(pre);
    }
  };
  document.querySelector('#arc-export').onclick=()=>{const a=document.createElement('a');a.download='Atrium-research-notes.md';a.href=URL.createObjectURL(new Blob([notes.value],{type:'text/markdown'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);};
}
