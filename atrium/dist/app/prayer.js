// Local devotional guides. Only explicit external links contact the parish.
import {esc,here} from './data.js';
import {artwork} from './app-catalog.js';

const parish='https://prayer.ourladyandstjohn.org';
const launcher=parish+'/MassApp/apps';
const mysteries={
  Joyful:['The Annunciation','The Visitation','The Nativity','The Presentation','The Finding in the Temple'],
  Luminous:['The Baptism in the Jordan','The Wedding at Cana','The Proclamation of the Kingdom','The Transfiguration','The Institution of the Eucharist'],
  Sorrowful:['The Agony in the Garden','The Scourging at the Pillar','The Crowning with Thorns','The Carrying of the Cross','The Crucifixion'],
  Glorious:['The Resurrection','The Ascension','The Descent of the Holy Spirit','The Assumption','The Coronation of Mary']
};
const repeat=(n,prayer)=>Array.from({length:n},(_,i)=>prayer+' · '+(i+1)+' of '+n);
function rosary(group){
  return ['Sign of the Cross and Apostles’ Creed','Our Father',...repeat(3,'Hail Mary'),'Glory Be',
    ...mysteries[group].flatMap(title=>['Our Father',...repeat(10,'Hail Mary'),'Glory Be'].map(p=>title+' · '+p)),
    'Hail, Holy Queen and closing prayer'];
}
const guides=[
  {name:'The Daily Office',art:'ben.jpg',path:'/onlineoffice/The%20Daily%20Office.html',
    intro:'Follow the order of Morning or Evening Prayer.',options:{
      Morning:['Opening sentences and confession','Invitatory','Psalms appointed for the morning','First lesson and canticle','Second lesson and canticle','Apostles’ Creed','Prayers and collects','Thanksgiving and conclusion'],
      Evening:['Opening sentences and confession','Psalms appointed for the evening','First lesson and Magnificat','Second lesson and Nunc dimittis','Apostles’ Creed','Prayers and collects','Thanksgiving and conclusion']
    }},
  {name:'Illuminated Missal',art:'lect.webp',
    intro:'Follow the main parts of Mass. The parish launcher currently has no direct missal link.',
    steps:['Introductory rites','Readings and psalm','Gospel and homily','Creed and intercessions when appointed','Preparation of the gifts','Eucharistic Prayer','Communion rite','Blessing and dismissal']},
  {name:'The Holy Rosary',art:'bern.jpg',path:'/MassApp/holy-rosary.html',
    intro:'Choose the mysteries and follow each bead through five decades.',
    options:Object.fromEntries(Object.keys(mysteries).map(key=>[key,rosary(key)]))},
  {name:'Litanies & Chaplets',art:'thom.jpg',path:'/MassApp/litanies-and-chaplets.html',
    intro:'Count the five decades of the Divine Mercy Chaplet or follow a litany.',
    options:{'Divine Mercy':['Sign of the Cross','Our Father','Hail Mary','Apostles’ Creed',
      ...Array.from({length:5},(_,i)=>['Eternal Father',...repeat(10,'For the sake of His sorrowful Passion')].map(p=>'Decade '+(i+1)+' · '+p)).flat(),
      ...repeat(3,'Holy God, Holy Mighty One, Holy Immortal One, have mercy on us and on the whole world.')],
      Litany:['Opening invocations','Respond to each petition in your chosen litany.','Lamb of God','Concluding collect']}},
  {name:'Stations of the Cross',art:'fran.jpg',path:'/MassApp/stations-of-the-cross.html',
    intro:'Pause for reflection at each of the fourteen traditional stations.',
    steps:['Jesus is condemned to death','Jesus takes up his cross','Jesus falls for the first time','Jesus meets his mother','Simon of Cyrene helps carry the cross','Veronica wipes the face of Jesus','Jesus falls a second time','Jesus meets the women of Jerusalem','Jesus falls a third time','Jesus is stripped of his garments','Jesus is nailed to the cross','Jesus dies on the cross','Jesus is taken down from the cross','Jesus is laid in the tomb']},
  {name:'Sacrament of Penance',art:'jes.jpg',path:'/MassApp/Sacrament%20of%20Penance.html',
    intro:'Prepare privately for confession. No answers or progress are recorded.',
    steps:['Ask the Holy Spirit for light.','Consider your duties toward God, your family, and your neighbors.','Recall where your words, actions, or omissions caused harm.','Make an act of contrition and resolve to amend your life.','Bring your confession to a priest.','After absolution, complete the penance and give thanks.']}
];

export function prayer(page){
  const external=(href,label)=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  const cards=guides.map(({name,art,path,intro},i)=>`<article>
    <img alt="" src="${esc(here('app-art/'+art))}">
    <div><h2>${esc(name)}</h2><p>${esc(intro)}</p>
    <button class="btn" data-guide="${i}">Begin ${path?'guide':'Mass outline'}</button>
    ${path?external(parish+path,'Open parish app'):external(launcher,'Parish launcher')}</div>
  </article>`).join('');
  const credits=guides.map(({art})=>{
    const c=artwork[art.split('.')[0]];
    return `<li>${external(c.source,c.title)}, ${esc(c.author)} · ${external(c.licenseUrl,c.license)} (cropped)</li>`;
  }).join('');
  page('Prayer & devotion',`<section class="oratory" data-app="prayer">
    <a href="#/apps">← Applications</a><h1 class="title">Prayer &amp; devotion</h1>
    <p>Use a short guide in Atrium or open the full prayer texts in the Our Lady &amp; St John beta apps. The ${external(launcher,'parish launcher')} manages its own offline downloads.</p>
    <button class="btn" data-plain aria-pressed="false">High contrast</button>
    <div class="oratory-grid">${cards}</div>
    <section class="oratory-reader" hidden><h2 tabindex="-1"></h2><div data-options></div>
      <p aria-live="polite"></p><progress aria-label="Guide progress"></progress>
      <div><button class="btn" data-prev>Previous</button> <button class="btn" data-next>Next</button>
      <button class="btn" data-close>Close guide</button></div></section>
    <details><summary>Artwork credits</summary><ul>${credits}</ul></details>
  </section>`);
  const root=document.querySelector('.oratory'),get=s=>root.querySelector(s);
  const grid=get('.oratory-grid'),reader=get('.oratory-reader'),title=get('.oratory-reader h2');
  const prev=get('[data-prev]'),next=get('[data-next]'),options=get('[data-options]');
  let steps=[],index=0,origin;
  function render(){
    reader.querySelector('p').textContent=(index+1)+' / '+steps.length+' · '+steps[index];
    const progress=get('progress');
    progress.max=steps.length;
    progress.value=index+1;
    prev.disabled=index===0;
    next.textContent=index===steps.length-1?'Finish':'Next';
  }
  function close(){
    steps=[];index=0;
    reader.hidden=true;grid.hidden=false;
    reader.querySelector('p').textContent='';
    origin.focus();
  }
  get('[data-plain]').onclick=event=>event.currentTarget.setAttribute('aria-pressed',String(root.classList.toggle('plain')));
  get('[data-close]').onclick=close;
  prev.onclick=()=>{if(index>0){index--;render();if(!index)next.focus();}};
  next.onclick=()=>{if(index===steps.length-1)close();else{index++;render();}};
  for(const button of grid.querySelectorAll('button'))button.onclick=()=>{
    origin=button;
    const guide=guides[button.dataset.guide];
    grid.hidden=true;reader.hidden=false;title.textContent=guide.name;
    options.replaceChildren();
    if(guide.options){
      const select=document.createElement('select');
      select.setAttribute('aria-label','Choose a prayer sequence');
      for(const key of Object.keys(guide.options))select.add(new Option(key,key));
      select.onchange=()=>{index=0;steps=guide.options[select.value];render();};
      options.append(select);
      select.onchange();
    }else{steps=guide.steps;index=0;render();}
    title.focus();
  };
}
