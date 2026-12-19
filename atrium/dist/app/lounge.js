import {D,esc,enc,mine,store} from './data.js';
import {findEdition} from './reader.js';

const icons={
  shelf:'M4 6h5v28H4zM11 4h6v30h-6zM21 8l6-2 8 26-6 2zM2 36h36',
  search:'M28 17a11 11 0 1 1-22 0 11 11 0 1 1 22 0M25 25l11 11',
  book:'M20 11Q12 5 3 7v24q9-2 17 3 8-5 17-3V7q-9-2-17 4v23',
  desk:'M7 5h19v8M7 5v31h24V21M14 27l2-6L31 6l4 4-15 15z',
  hall:'M3 34h34M6 31V16a14 14 0 0 1 28 0v15M12 31V16a8 8 0 0 1 16 0v15M20 11v20',
  star:'M20 3l5 11 12 1-9 9 3 12-11-6-11 6 3-12-9-9 12-1z'
};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 40 40"><path d="${icons[k]}"/></svg>`;
const profiles={ultra:'Ultra light',retro:'Retro',medium:'Standard',high:'High detail'};
const tile=([path,name,sub,glyph])=>`<a href="#/${path}" class="tv-tile">${icon(glyph)}
  <strong>${esc(name)}</strong><small>${esc(sub)}</small></a>`;

export function lounge(page){
  const recent=Object.entries(mine.progress()).sort((a,b)=>b[1].at-a[1].at)
    .filter(([id])=>findEdition(id)).slice(0,4).map(([id,p])=>[
      'read/'+enc(id)+'/'+p.section,findEdition(id).work.title,'Resume · Section '+(p.section+1),'book']);
  const collection=[
    ['mine','My library',mine.bookmarks().length+' saved','star'],
    ['sources','Sources','Scripture and citations','search'],
    ['works','Works',D.works.size+' records','book'],
    ['desk','Research desk','Notes and exports','desk'],
    ['collections','Collections','Browse by subject','shelf'],
    ['people','Authors','Find a theologian','search'],
    ['assessment','Assessment','Theology quiz','star'],
    ['dashboard','Progress','Archive and development','hall']
  ];
  const studies=[['denz','Denzinger'],['fig','Scripture'],['lect','Lectionarium'],['authors','Collected works'],
    ['prdl','PRDL'],['bc','Bibliotheca'],['quiz','Quiz prompts']].map(([id,name])=>['apps/'+id,name,'Details and records','book']);
  const row=(name,items)=>`<h2>${name}</h2><div class="tv-row">${items.map(tile).join('')}</div>`;
  page('Lounge',`<section class="tv">
    <div class="tv-head"><b>${icon('hall')} ATRIUM</b>
    <button id="tv-home" aria-pressed="${store.get('loungeHome',false)}">Start here</button>
    <button id="tv-full">Full screen</button><a href="#/discover">Desktop</a></div>
    <div class="tv-feature"><div><small>THE READING HALL</small>
    <h1>Salone Sistino</h1><p>Walk the aisles, find a shelf, and open a book.</p>
    <div class="tv-modes">${Object.entries(profiles).map(([mode,name])=>`<a href="#/hall/${mode}" data-mode="${mode}">${name}</a>`).join('')}</div></div></div>
    ${recent.length?row('Continue reading',recent):''}
    ${row('Apps',[['apps','App library','Browse all','shelf'],...studies,['apps/vault','Local editions','Read now','book']])}${row('Library',collection)}
    <div class="tv-foot">Arrows or stick to move · Enter or A to open · Escape or B to go back</div>
  </section>`);
  const home=document.querySelector('#tv-home');
  function label(){home.textContent=home.getAttribute('aria-pressed')==='true'?'✓ Start here':'Start here';}
  label();
  home.onclick=()=>{
    const next=home.getAttribute('aria-pressed')!=='true';
    store.set('loungeHome',next);home.setAttribute('aria-pressed',String(next));label();
  };
  const full=document.querySelector('#tv-full');
  full.hidden=!document.fullscreenEnabled;
  full.onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{full.textContent='Full screen unavailable';}
  };
  document.onfullscreenchange=()=>{full.textContent=document.fullscreenElement?'Windowed':'Full screen';};
  document.onfullscreenchange();
  const links=[...document.querySelectorAll('.tv a')];
  const first=links.find(a=>a.hash===store.get('lastTile',''))||document.querySelector('[data-mode="ultra"]');
  for(const a of links)a.onclick=()=>store.set('lastTile',a.hash);
  first.focus({preventScroll:true});
  first.scrollIntoView({block:'nearest'});
}

// Spatial navigation follows the rendered layout, including wrapped rows on phones.
function move(direction){
  const scope=document.querySelector('dialog[open]')||document.querySelector('.tv')||document.querySelector('main');
  const nodes=[...scope.querySelectorAll('a[href],button,input,select,textarea,canvas')]
    .filter(n=>!n.disabled&&n.getClientRects().length);
  const from=document.activeElement;
  if(!nodes.includes(from)){nodes[0]?.focus();return;}
  const point=n=>{const r=n.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];};
  const [x,y]=point(from);
  const [dx,dy]=direction;
  let best,score=Infinity;
  for(const n of nodes){
    const [u,v]=point(n);
    const forward=(u-x)*dx+(v-y)*dy;
    const lateral=Math.abs((u-x)*dy-(v-y)*dx);
    const cost=forward+2.5*lateral;
    if(forward>4&&cost<score){best=n;score=cost;}
  }
  best?.focus();
  best?.scrollIntoView({block:'nearest',inline:'nearest'});
}

export function controls(){
  let frame=0,previous='',next=0,started=false;
  const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]};
  const back=()=>{
    const dialog=document.querySelector('dialog[open]');
    if(dialog)dialog.close();
    else location.hash=document.querySelector('.tv')?'#/discover':'#/lounge';
  };
  function keyboard(e){
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Escape'&&!document.querySelector('dialog[open]')){e.preventDefault();back();}
    if(document.querySelector('.tv')&&dirs[e.key]){e.preventDefault();move(dirs[e.key]);}
  }
  function poll(now){
    frame=requestAnimationFrame(poll);
    if(document.hidden||!document.hasFocus())return;
    const pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard');
    const down=i=>pad?.buttons[i]?.pressed;
    const x=pad?.axes[0]||0,y=pad?.axes[1]||0;
    const hall=!document.querySelector('dialog[open]')&&document.querySelector('.atrium-hall');
    const key=down(1)?'Back':down(0)?'Open':hall&&down(2)?'Catalog':hall&&down(3)?'View':
      hall&&down(4)?'Prev':hall&&down(5)?'Next':down(12)||!hall&&y<-.6?'ArrowUp':down(13)||!hall&&y>.6?'ArrowDown':
      down(14)||!hall&&x<-.6?'ArrowLeft':down(15)||!hall&&x>.6?'ArrowRight':'';
    const held=key===previous;previous=key;
    if(!key||held&&(!dirs[key]||now<next))return;
    next=now+(held?145:380);
    if(key==='Back')back();
    else if(hall&&['Open','Catalog','View','Prev','Next'].includes(key)){
      hall.dispatchEvent(new CustomEvent('hall-action',{detail:key}));
    }
    else if(key==='Open'){
      const n=document.activeElement;
      if(n?.matches('canvas'))document.querySelector('.terminal')?.click();
      else n?.click();
    }else if(dirs[key])move(dirs[key]);
  }
  return enabled=>{
    if(enabled===started)return;
    started=enabled;
    if(enabled){
      document.addEventListener('keydown',keyboard);
      frame=requestAnimationFrame(poll);
    }else{
      cancelAnimationFrame(frame);previous='';
      document.removeEventListener('keydown',keyboard);
    }
  };
}
