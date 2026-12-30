import {D,esc,enc,fold} from './data.js';
import {verifiedBytes} from './reader.js';

export function eligible(e){
  return e.rights?.hosting==='hosted' && e.rights.basis==='pd-date' &&
    !!e.rights.statement && !!e.source && /^[a-f0-9]{64}$/.test(e.text?.sha256);
}

function save(blob,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}

function record({w,e}){
  return {work:w.id,title:w.title,author:w.author,edition:e.id,label:e.label,
    language:e.language,translator:e.translator,source:e.source,credit:e.credit,
    rights:e.rights.statement,basis:e.rights.basis,sha256:e.text.sha256};
}

// A script-free reader with exact original bytes available independently of HTML rendering.
export async function volume(items){
  if(!items.length||items.length>12||items.some(({e})=>!eligible(e)))throw Error('Invalid selection');
  const parts=[`<!doctype html><html lang="en"><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Atrium | Offline readings</title>
    <style>body{background:#fcf6e8;color:#302017;max-width:42em;padding:5%;margin:auto;font:1.2em/1.6 Georgia,serif;overflow-wrap:anywhere}
    a,h1,h2{color:#80272b}pre{white-space:pre-wrap;font:inherit}small{display:block}article{border-top:3px double #976b37;margin-top:3em}</style>
    <h1 id="top">Atrium</h1><ol>${items.map(({w,e},i)=>`<li><a href="#v${i}">${esc(w.title)}</a> · ${esc(e.label)}</li>`).join('')}</ol>`];
  let size=0;
  for(const [i,item] of items.entries()){
    const {e,w}=item;
    const bytes=await verifiedBytes(e);
    size+=bytes.byteLength;
    if(size>12*1024*1024)throw Error('Over 12 MiB. Choose fewer editions.');
    const raw=new Uint8Array(bytes);
    let encoded='';
    for(let j=0;j<raw.length;j+=24576)encoded+=btoa(String.fromCharCode(...raw.subarray(j,j+24576)));
    parts.push(`<article id="v${i}"><a href="#top">Contents</a><h2>${esc(w.title)}</h2>
      <p>${esc(w.author)} · ${esc(e.label)}</p><small>${esc(e.credit)} ${esc(e.rights.statement)}
      <br>${esc(e.source)}<br>${esc(e.id)}<br>SHA-256 ${e.text.sha256}</small>
      <a download="${e.text.sha256}.txt" href="data:application/octet-stream;base64,${encoded}">Save original text</a>
      <pre>${esc(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}</pre><a href="#top">Contents</a></article>`);
  }
  parts.push('</html>');
  return new Blob(parts,{type:'text/html;charset=utf-8'});
}

export function archive(page){
  const rows=D.cat.works.flatMap(w=>w.editions.filter(eligible).map(e=>({w,e})));
  const selected=new Set();
  page('Offline archive',`<section class="app-room reliquary" data-app="archive">
    <a href="#/apps">Applications</a> · <a href="#/lounge">Lounge</a>
    <h1 class="title">Offline archive</h1>
    <p>Choose up to 12 editions (12 MiB) for a self-contained HTML reader. Only hosted US public-domain-by-date texts with source records are included. Check local rights outside the US.</p>
    <div class="acts"><input type="search" aria-label="Search editions" placeholder="Title, author, language">
    <label><input type="checkbox" id="chosen"> Selected only</label>
    <button class="btn primary" id="build">Save reader</button><button class="btn" id="manifest">Save manifest</button></div>
    <p role="status"></p><ul class="records"></ul></section>`);
  const root=document.querySelector('.reliquary');
  const get=s=>root.querySelector(s);
  const search=get('[type=search]'),chosen=get('#chosen'),list=get('ul'),status=get('[role=status]');
  const build=get('#build'),manifest=get('#manifest');
  function update(){
    build.disabled=manifest.disabled=!selected.size;
    status.textContent=selected.size+' selected · '+list.children.length+' matching editions';
    for(const input of list.querySelectorAll('input'))input.disabled=!input.checked&&selected.size>=12;
  }
  function render(){
    const query=fold(search.value.trim());
    list.innerHTML=rows.map(({w,e},i)=>{
      if(chosen.checked&&!selected.has(i)||!fold([w.title,w.author,e.label,e.language,e.id].join(' ')).includes(query))return '';
      return `<li><label><input type="checkbox" value="${i}" ${selected.has(i)?'checked':''}> <b>${esc(w.title)}</b> · ${esc(w.author)}</label>
        <small>${esc(e.label)} · ${esc(e.language)}</small>
        <a href="#/read/${enc(e.id)}">Read</a> · <a href="#/work/${enc(w.id)}">Source and rights</a></li>`;
    }).join('');
    update();
  }
  list.onchange=({target})=>{
    if(target.checked)selected.add(+target.value);
    else selected.delete(+target.value);
    if(chosen.checked)render();else update();
  };
  chosen.onchange=search.oninput=render;
  const items=()=>[...selected].map(i=>rows[i]);
  manifest.onclick=()=>save(new Blob([JSON.stringify({schema:'atrium-reading-list/1',editions:items().map(record)},null,2)],{type:'application/json'}),'atrium-manifest.json');
  build.onclick=async()=>{
    root.inert=true;
    status.textContent='Checking each original against its catalog hash…';
    try{
      const blob=await volume(items());
      if(!root.isConnected)return;
      save(blob,'atrium-readings.html');
      status.textContent=selected.size+' verified · reader download requested';
    }catch(error){status.textContent='Reader refused. '+error.message;}
    finally{root.inert=false;}
  };
  render();
}
