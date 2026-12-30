import {esc,here} from './data.js';
import {artwork} from './app-catalog.js';
import {office,missal} from './hours.js';
import {devotions} from './devotions.js';
import {texts} from './liturgical-texts.js';

const guides=[
  {name:'The Daily Office',art:'ben.jpg',intro:'A short devotional office with eight hours, a weekly psalm cycle and three Gospel canticles. For private prayer, independent of the official calendar.',days:Array.from({length:7},(_,day)=>office(day))},
  {name:'Illuminated Missal',art:'lect.webp',intro:'Follow the traditional Roman Mass in Latin and English. Seven selected celebrations for study and prayer.',options:missal()},
  ...devotions
];

// Self-contained so the same controls work in the saved HTML file. No storage or network.
export function mountPrayer(root,books){
  const get=s=>root.querySelector(s);
  const grid=get('.oratory-grid'),reader=get('.oratory-reader'),title=get('.oratory-reader h2');
  const prev=get('[data-prev]'),next=get('[data-next]'),options=get('[data-options]');
  const jump=get('[data-jump]'),content=get('[data-prayer]'),latin=get('[data-latin]');
  let steps=[],index=0,origin,language='English';
  function render(scroll=true){
    const step=steps[index];
    get('[data-count]').textContent=(index+1)+' / '+steps.length;
    jump.selectedIndex=index;
    content.textContent=language==='Latin'?'':step.text;
    latin.textContent=language==='English'?'':step.latin||'';
    content.hidden=!content.textContent;
    latin.hidden=!latin.textContent;
    get('progress').max=steps.length;
    get('progress').value=index+1;
    prev.disabled=index===0;
    next.textContent=index===steps.length-1?'Finish':'Next';
    if(scroll)reader.scrollIntoView({block:'start'});
  }
  function close(){
    steps=[];index=0;reader.hidden=true;grid.hidden=false;
    content.textContent=latin.textContent=get('[data-count]').textContent='';
    jump.replaceChildren();options.replaceChildren();origin.focus();
  }
  function menu(label,values,chosen){
    const select=document.createElement('select');
    select.setAttribute('aria-label',label);
    for(const value of values)select.add(new Option(value,value));
    select.value=chosen||values[0];
    const wrap=document.createElement('label');
    wrap.append(label+' ',select);options.append(wrap);
    return select;
  }
  get('[data-plain]').onclick=e=>e.currentTarget.setAttribute('aria-pressed',String(root.classList.toggle('plain')));
  get('[data-close]').onclick=close;
  prev.onclick=()=>{if(index>0){index--;render();if(!index)next.focus({preventScroll:true});}};
  next.onclick=()=>{if(index===steps.length-1)close();else{index++;render();}};
  jump.onchange=()=>{index=jump.selectedIndex;render(false);};
  for(const button of grid.querySelectorAll('button'))button.onclick=()=>{
    origin=button;language='English';
    const guide=books[Number(button.dataset.guide)];
    grid.hidden=true;reader.hidden=false;title.textContent=guide.name;
    options.replaceChildren();
    const now=new Date();
    let sequences=guide.days?guide.days[now.getDay()]:guide.options;
    const names=Object.keys(sequences);
    const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    const weekday=guide.days?menu('Day',days,days[now.getDay()]):null;
    const hour=now.getHours();
    const selected=guide.days?names[[5,6,9,12,15,18,21].filter(h=>hour>=h).length]:null;
    const select=menu('Choose a prayer sequence',names,selected);
    if(weekday)weekday.onchange=()=>{sequences=guide.days[weekday.selectedIndex];select.onchange();};
    if(sequences[names[0]][0].latin){
      const langs=menu('Language',['English','Latin','Latin and English']);
      langs.onchange=()=>{language=langs.value;render(false);};
    }
    select.onchange=()=>{
      index=0;steps=sequences[select.value];jump.replaceChildren();
      steps.forEach((s,i)=>jump.add(new Option((i+1)+'. '+s.title,String(i))));
      render(false);
    };
    select.onchange();title.focus({preventScroll:true});reader.scrollIntoView({block:'start'});
  };
}

async function saveCopy(root){
  const status=root.querySelector('[role=status]');
  status.textContent='Preparing six apps…';
  try{
    const copy=root.cloneNode(true);
    copy.querySelectorAll('[data-online]').forEach(n=>n.remove());
    copy.querySelector('.oratory-grid').hidden=false;
    copy.querySelector('.oratory-reader').hidden=true;
    copy.querySelectorAll('[data-options],[data-count],[data-jump],[data-prayer],[data-latin],.oratory-reader h2').forEach(n=>n.replaceChildren());
    for(const image of copy.querySelectorAll('img')){
      const response=await fetch(image.src);
      if(!response.ok)throw Error('Missing artwork');
      const bytes=new Uint8Array(await response.arrayBuffer());
      let b64='';
      for(let i=0;i<bytes.length;i+=24576)b64+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
      image.src='data:image/'+(image.src.endsWith('.jpg')?'jpeg':'webp')+';base64,'+b64;
    }
    const data=JSON.stringify(guides).replaceAll('<','\\u003c');
    const script='('+mountPrayer.toString()+')(document.querySelector(".oratory"),'+data+');';
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(script));
    const hash=btoa(String.fromCharCode(...new Uint8Array(digest)));
    const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
    <title>Atrium | Prayer and devotions</title><style>
    *{box-sizing:border-box}body{margin:auto;padding:4%;max-width:58rem;background:#faf4e5;color:#2c1e16;font:1.15rem/1.55 Georgia,serif}
    h1,h2,a{color:#782733}article{border-top:3px double #ad854a;padding:1rem 0;display:flex;gap:1rem}
    img{width:18%;height:10rem;object-fit:cover;border-radius:50% 50% 0 0 / 25% 25% 0 0}
    button,select{font:inherit;max-width:100%;padding:.5rem;margin:.3rem 0;cursor:pointer}label{display:block}
    .oratory-reader{margin:auto;max-width:39rem}.oratory-reader p,pre{white-space:pre-wrap;overflow-wrap:anywhere}
    progress{width:100%}.plain,.plain :is(a,h1,h2){background:white;color:black}.plain img{display:none}
    </style>${copy.outerHTML}<script>${script}</script></html>`;
    if(!root.isConnected)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
    a.download='Atrium-Prayer.html';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    status.textContent='Open Atrium-Prayer.html to pray offline.';
  }catch(e){status.textContent='Unable to save the reader. '+e.message;}
}

export function prayer(page){
  const cards=guides.map(({name,art,intro},i)=>`<article>
    <img alt="" src="${esc(here('app-art/'+art))}">
    <div><h2>${esc(name)}</h2><p>${esc(intro)}</p>
    <button class="btn" data-guide="${i}" aria-label="Open ${esc(name)}">Open</button></div>
  </article>`).join('');
  const credits=guides.map(({art})=>{
    const c=artwork[art.split('.')[0]];
    return `<li><a href="${esc(c.source)}">${esc(c.title)}</a>, ${esc(c.author)} · <a href="${esc(c.licenseUrl)}">${esc(c.license)}</a> (cropped)</li>`;
  }).join('');
  page('Prayer & devotions',`<section class="oratory" data-app="prayer">
    <a data-online href="#/apps">← Applications</a><h1 class="title">Prayer &amp; devotions</h1>
    <div data-online><button class="btn primary" data-save>Save all six for offline use</button> <span role="status"></span></div>
    <button class="btn" data-plain aria-pressed="false">High contrast</button>
    <div class="oratory-grid">${cards}</div>
    <section class="oratory-reader" hidden><h2 tabindex="-1"></h2><div data-options></div>
      <label>Go to <select data-jump></select></label>
      <p data-count></p><progress aria-label="Prayer progress"></progress>
      <div aria-live="polite"><p data-latin lang="la"></p><p data-prayer></p></div>
      <div><button class="btn" data-prev>Previous</button> <button class="btn" data-next>Next</button>
      <button class="btn" data-close>Close guide</button></div></section>
    <details><summary>Sources and artwork</summary><ul>${credits}</ul>
    <p>Traditional prayers and original devotional meditations. Selected psalms, canticles, and Roman Mass texts adapted from <a href="${texts.source}">Divinum Officium</a>, English Psalterium/Psalmorum and Latin and English Ordo, Tempora, and Sancti. Rubrics abbreviated for devotional use.</p><pre>${esc(texts.license)}</pre>
    <p data-online><a href="https://prayer.ourladyandstjohn.org/MassApp/apps" target="_blank" rel="noopener noreferrer">Our Lady &amp; St John parish apps ↗</a></p></details>
  </section>`);
  const root=document.querySelector('.oratory');
  mountPrayer(root,guides);
  root.querySelector('[data-save]').onclick=()=>saveCopy(root);
}
