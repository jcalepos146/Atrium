import {volumes} from '../app/volumes.js';
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[’']/g,'').toLowerCase();
// Atrium house numbers. Leave gaps for later subjects.
const numbers = [100,110,120,200,300,310,400,410,420,430,440,450,460,
  500,510,520,530,600,610,620,630,640,700,710,800,900];
export const divisions = {
  1:'Scripture and the Fathers',2:'Councils',3:'Schools and humanism',
  4:'Reformations',5:'Grace and theological schools',6:'Churches and government',
  7:'Spiritual and modern theology',8:'Liturgy',9:'Philosophy and reserves'
};
export function classify(catalog){
  const cases=catalog.collections.map(c=>({...c,number:numbers[c.code.charCodeAt(0)-65],
    works:catalog.works.filter(w=>w.collections.includes(c.code))})).filter(c=>c.works.length);
  const assigned=new Set(cases.flatMap(c=>c.works));
  const works=catalog.works.filter(w=>!assigned.has(w));
  if(works.length)cases.push({id:'reserve',code:'RES',title:'Unclassified works',number:990,works});
  for(const c of cases){
    c.cols=Math.max(8,Math.ceil(c.works.length/6));
    c.rows=Math.ceil(c.works.length/c.cols);
    c.offset=Math.round((6-c.rows)/2);
  }
  return cases;
}
export const address=(c,i)=>c.number+'.'+(1+Math.floor(i/c.cols))+'.'+String(i%c.cols+1).padStart(2,'0');
export function stations(panel,cases,visit,present){
  const size=6;
  function node(parent,tag,text,click){
    const el=document.createElement(tag);
    el.textContent=text;
    if(click)el.onclick=click;
    parent.append(el);
    return el;
  }
  function start(title){
    panel.replaceChildren();
    panel.setAttribute('aria-label',title);
    node(panel,'button','Close',()=>panel.close());
    node(panel,'h2',title);
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;
  }
  function terminal(){
    start('Library computer');
    node(panel,'p','Atrium decimal guide · Case, row from the bottom, and position from the left. Choose a result to visit its case. Then tap the shelf.');
    const input=node(panel,'input','');
    input.placeholder='Subject, author, title, or shelf number';
    input.setAttribute('aria-label','Search the catalog');
    input.type='search';
    const list=node(panel,'div','');
    list.className='ah-results';
    function search(){
      list.replaceChildren();
      const q=fold(input.value.trim());
      let last;
      for(const [j,c] of cases.entries()){
        const group=Math.floor(c.number/100),label=divisions[group];
        const go=i=>{panel.close();visit(j,i);};
        if(fold(c.number+' '+c.title+' '+label).includes(q)){
          if(last!==group)node(list,'h3',group+'00 · '+label);
          last=group;
          node(list,'button',c.number+' · '+c.title+' ('+c.works.length+')',()=>go(0));
        }else c.works.forEach((w,i)=>{
          const entry=[address(c,i),w.title,w.author].filter(Boolean).join(' · ');
          const scans=volumes.filter(v=>v.topic===w.id);
          const fields=[entry,w.tradition,w.year,w.source,...w.editions.flatMap(e=>[e.language,e.sourceTitle]),
            ...scans.map(v=>v.title+' '+v.date)];
          const terms=fold(fields.join(' '));
          if(q.split(/\s+/).every(t=>terms.includes(t))){
            const detail=scans.map(v=>v.title+' ('+v.date+')').join(', ');
            node(list,'button',detail?entry+' · '+detail:entry,()=>go(i));
          }
        });
      }
      if(!list.childElementCount)node(list,'p','No matches. Try a shorter title.');
    }
    input.oninput=search;search();input.focus();
  }
  function wheel(c,index){
    const row=Math.floor(index/c.cols);
    let active=index;
    const first=row*c.cols,end=Math.min(first+c.cols,c.works.length);
    const lo=first+Math.floor((index-first)/size)*size,hi=Math.min(lo+size,end);
    start(c.number+'.'+(row+1)+' · '+c.title);
    const ring=node(panel,'div','');
    ring.className='ah-ring';
    const name=node(ring,'div','');
    name.setAttribute('aria-live','polite');
    const buttons=[];
    function focus(i){
      active=i;name.textContent=address(c,i)+' · '+c.works[i].title;
      buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i-lo)));
    }
    for(let i=lo;i<hi;i++){
      const a=2*Math.PI*(i-lo)/(hi-lo);
      const b=node(ring,'button',String(i-first+1),()=>present(c,i));
      b.style.left=50+40*Math.sin(a)+'%';b.style.top=50-40*Math.cos(a)+'%';
      b.title=c.works[i].title;b.setAttribute('aria-label',address(c,i)+' '+b.title);
      b.onfocus=b.onmouseenter=()=>focus(i);
      b.onkeydown=e=>{
        const step={ArrowRight:1,ArrowDown:1,ArrowUp:-1,ArrowLeft:-1}[e.key];
        if(step){e.preventDefault();buttons[(i-lo+step+buttons.length)%buttons.length].focus();}
      };
      buttons.push(b);
    }
    const nav=node(panel,'div','');nav.className='ah-turn';
    node(nav,'button','Inspect selection',()=>present(c,active));
    if(lo>first)node(nav,'button','Previous six',()=>wheel(c,lo-size));
    if(hi<end)node(nav,'button','Next six',()=>wheel(c,hi));
    for(let i=lo;i<hi;i++){
      const b=node(panel,'button',(i-first+1)+' · '+c.works[i].title,()=>present(c,i));
      b.className='ah-title';b.onmouseenter=b.onfocus=()=>focus(i);
    }
    buttons[index-lo].focus({preventScroll:true});
  }
  return {wheel,terminal};
}
