import * as T from '../vendor/three.module.min.js';
import {room} from './room.js';

export async function mount(container,api) {
  const {catalog,prefs={}}=api;
  const level=({low:0,medium:1,high:2})[prefs.quality]??1;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const reduced=()=>prefs.reducedMotion||motion.matches;
  const abort=new AbortController();
  const on=(o,n,fn)=>o.addEventListener(n,fn,{signal:abort.signal});
  const root=document.createElement('section');
  root.className='atrium-hall';
  root.setAttribute('aria-label','Grand Reading Hall');
  root.innerHTML=`
    <div class="ah-top"><strong>Grand Reading Hall</strong>
      <span>Drag to look. Walk with WASD or the arrows. Tap the floor to move.</span>
    </div>
    <div class="ah-nav">
      <label>Collection <select aria-label="Collection"></select></label>
      <label>Book <select aria-label="Book"></select></label>
      <button type="button">Inspect</button>
      <span>[ and ] change cases. Enter inspects a book. Gold marks a readable edition.</span>
    </div>
    <dialog aria-label="Book details"></dialog>`;
  const sheet=document.createElement('link');
  sheet.rel='stylesheet';sheet.href=new URL('./hall.css',import.meta.url).href;
  root.append(sheet);container.replaceChildren(root);
  const [collections,books]=root.querySelectorAll('select');
  const panel=root.querySelector('dialog'),inspect=root.querySelector('button');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.055,95);
  let renderer;
  try{renderer=new T.WebGLRenderer({antialias:level>0,powerPreference:'default'});}
  catch(err){root.remove();throw err;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,[.8,1.25,2][level]));
  renderer.shadowMap.enabled=level>0;
  renderer.shadowMap.type=level===2?T.PCFSoftShadowMap:T.BasicShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Hall floor. Use brackets to visit cases, then Tab to select books.');
  root.prepend(canvas);
  const css=k=>getComputedStyle(root).getPropertyValue(k).trim();
  scene.background=new T.Color(css('--parchment'));
  scene.fog=new T.FogExp2(0xf6dfbc,.018);
  const hall=room(scene,catalog,level,css);
  const {cases}=hall;
  const pos=camera.position;
  pos.set(0,1.68,-.95);
  camera.rotation.order='YXZ';camera.rotation.x=.13;
  const ray=new T.Raycaster(), ndc=new T.Vector2(),keys=new Set();
  let pointer=null,goal=null,frame=0,last=0,dead=false,dirty=true,shadowZ=Infinity;
  const resize=new ResizeObserver(()=>{
    const w=root.clientWidth,h=root.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;
  });
  resize.observe(root);
  for(const c of cases)collections.add(new Option(c.code+' · '+c.title,c.id));
  function select(c,index=0){
    collections.value=c.id;
    books.replaceChildren(...c.works.map(w=>new Option(w.title,w.id)));
    books.selectedIndex=index;
  }
  if(cases.length)select(cases[0]);
  else collections.disabled=books.disabled=inspect.disabled=true;
  function visit(i){
    if(!cases.length)return;
    const c=cases[(i+cases.length)%cases.length];select(c);
    pos.set(c.side*.74,1.85,c.z);camera.rotation.set(0,-c.side*Math.PI/2,0);
    goal=null;dirty=true;books.focus({preventScroll:true});
  }
  function present(c,i){
    if(!c)return;
    const w=c.works[i];if(!w)return;
    select(c,i);goal=null;keys.clear();
    panel.replaceChildren();
    function line(tag,value,action){
      const el=document.createElement(tag);el.textContent=value;
      if(action)el.onclick=action;
      panel.append(el);return el;
    }
    const close=line('button','Close',()=>panel.close());
    line('h2',w.title);
    line('p','Author: '+(w.author||'Not recorded'));
    line('p','Year: '+(w.year??'Not recorded'));
    line('p','Collection: '+c.title);
    line('p','Source: '+(catalog.sources?.find(s=>s.id===w.source)?.name||w.source));
    line('button','Open record',()=>api.openWork(w.id));
    if(!w.editions.length)line('p','No editions listed.');
    for(const e of w.editions){
      line('h3',e.label);
      line('p',e.rights.hosting+' · '+e.rights.statement);
      if(e.rights.hosting==='hosted')line('button','Read',()=>api.openReader(e.id));
    }
    panel.showModal();panel.scrollTop=0;close.focus();
  }
  const open=()=>present(cases[collections.selectedIndex],books.selectedIndex);
  on(inspect,'click',open);
  on(collections,'change',()=>visit(collections.selectedIndex));
  on(collections,'keydown',e=>{if(e.key==='Enter'){e.preventDefault();visit(collections.selectedIndex);}});
  on(panel,'close',()=>{if(!dead)books.focus({preventScroll:true});});
  function hit(e){
    const r=canvas.getBoundingClientRect();
    ndc.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
    ray.setFromCamera(ndc,camera);
    const h=ray.intersectObjects([...hall.pick,hall.floor],false)[0];
    if(!h)return;
    if(h.object!==hall.floor)present(h.object.userData.case,h.instanceId);
    else {
      goal=h.point;
      if(reduced()){walk(goal.x-pos.x,goal.z-pos.z);goal=null;}
    }
  }
  on(canvas,'pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    pointer={x:e.clientX,y:e.clientY,id:e.pointerId,drag:false};
    goal=null;
  });
  on(canvas,'pointermove',e=>{
    if(!pointer||pointer.id!==e.pointerId)return;
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
    if(!pointer.drag&&Math.hypot(dx,dy)<5)return;
    pointer={x:e.clientX,y:e.clientY,id:e.pointerId,drag:true};
    camera.rotation.y-=dx*.005;
    camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-dy*.005,-1.42,1.42);
    dirty=true;
  });
  on(canvas,'pointerup',e=>{
    if(pointer?.id!==e.pointerId)return;
    const tap=!pointer.drag;pointer=null;if(tap)hit(e);
  });
  on(canvas,'lostpointercapture',()=>{pointer=null;});
  function clear(){keys.clear();goal=null;pointer=null;}
  on(window,'blur',clear);on(canvas,'blur',clear);
  on(root,'keydown',e=>{
    if(panel.open||e.altKey||e.metaKey||e.ctrlKey)return;
    if(['[',']'].includes(e.key)){
      e.preventDefault();visit(collections.selectedIndex+(e.key==='['?-1:1));return;
    }
    if(e.key==='Enter'&&(e.target===books||e.target===canvas)){
      e.preventDefault();open();return;
    }
    if(e.target!==canvas)return;
    const k=e.key.toLowerCase();
    if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
      e.preventDefault();keys.add(k);goal=null;
    }
  });
  on(window,'keyup',e=>keys.delete(e.key.toLowerCase()));
  // Substeps prevent instant floor moves from crossing a desk.
  function walk(dx,dz){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
    const clearAt=(x,z)=>Math.abs(x)<1.48||Math.abs(x)>3.82||Math.abs((-z%5)-2.5)>.71;
    for(let i=0;i<steps;i++){
      const x=T.MathUtils.clamp(pos.x+dx/steps,-4.9,4.9);
      const z=T.MathUtils.clamp(pos.z+dz/steps,-hall.length+.58,-.58);
      if(clearAt(x,pos.z))pos.x=x;
      if(clearAt(pos.x,z))pos.z=z;
    }
    dirty=true;
  }
  function draw(){
    const changed=hall.update(pos);
    if(changed||Math.abs(pos.z-shadowZ)>3){
      shadowZ=pos.z;hall.sun.position.z=shadowZ+4;hall.sun.target.position.z=shadowZ;
      renderer.shadowMap.needsUpdate=true;
    }
    renderer.render(scene,camera);
    if(changed||!canvas.dataset.cases){
      canvas.dataset.cases=hall.pick.map(o=>o.userData.case.code).join(',');
      canvas.dataset.instances=hall.pick.reduce((n,o)=>n+o.count,0);
    }
    dirty=false;
  }
  function tick(now){
    if(dead)return;
    const dt=Math.min(.08,(now-last)/1000);last=now;
    if(keys.size){
      const down=(a,b)=>Number(keys.has(a)||keys.has(b));
      const f=down('w','arrowup')-down('s','arrowdown'),r=down('d','arrowright')-down('a','arrowleft');
      const angle=camera.rotation.y,k=dt*3.6/Math.max(1,Math.hypot(f,r));
      walk((r*Math.cos(angle)-f*Math.sin(angle))*k,(-f*Math.cos(angle)-r*Math.sin(angle))*k);
    }else if(goal){
      const dx=goal.x-pos.x,dz=goal.z-pos.z;
      const t=reduced()?1:Math.min(1,dt*4/Math.max(.001,Math.hypot(dx,dz)));
      const x=pos.x,z=pos.z;walk(dx*t,dz*t);
      if(t===1||(x===pos.x&&z===pos.z))goal=null;
    }
    if(dirty)draw();
    frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  return {unmount(){
    if(dead)return;
    dead=true;cancelAnimationFrame(frame);resize.disconnect();abort.abort();
    panel.close();panel.replaceChildren();hall.dispose();
    renderer.dispose();renderer.forceContextLoss();root.remove();
  }};
}
