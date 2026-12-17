import {visitor} from './reader.js';
import {stations,address} from './shelves.js';
import * as T from '../vendor/three.module.min.js';
import {room} from './room.js';

export async function mount(container,api) {
  const {catalog,prefs={}}=api;
  const ultra=prefs.quality==='ultra';
  const level=({ultra:0,low:0,medium:1,high:2,retro:0})[prefs.quality]??1;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const reduced=()=>prefs.reducedMotion||motion.matches;
  const abort=new AbortController();
  const on=(o,n,fn)=>o.addEventListener(n,fn,{signal:abort.signal});
  const root=document.createElement('section');
  root.className='atrium-hall';
  root.setAttribute('aria-label','Grand Reading Hall');
  root.innerHTML=`
    <div class="ah-top"><strong>Sistine Hall study</strong>
      <span>Drag to look · WASD to walk · Tap the computer or a spine</span>
    </div>
    <div class="ah-nav">
      <label>Collection <select aria-label="Collection"></select></label>
      <label>Book <select aria-label="Book"></select></label>
      <button type="button">Inspect</button>
      <div class="ah-actions"><button class="terminal">Catalog computer</button>
        <button class="perspective">Third person</button><button class="browse">Shelf wheel</button></div>
      <span>[ ] cases · C catalog · V view · Gold marks a readable edition.</span>
    </div>
    <button class="ah-retro" aria-pressed="false">Retro mode</button>
    <button class="ah-hide" aria-pressed="false">Hide controls</button>
    <dialog aria-label="Book details"></dialog>`;
  const sheet=document.createElement('link');
  sheet.rel='stylesheet';sheet.href=new URL('./hall.css',import.meta.url).href;
  root.append(sheet);container.replaceChildren(root);
  const [collections,books]=root.querySelectorAll('select');
  const panel=root.querySelector('dialog'),inspect=root.querySelector('button');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.055,95);
  let renderer;
  try{renderer=new T.WebGLRenderer({antialias:level>0,powerPreference:'high-performance'});}
  catch(err){root.remove();throw err;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,[.8,1.25,2][level]));
  renderer.shadowMap.enabled=level>0;
  renderer.shadowMap.type=level===2?T.PCFSoftShadowMap:T.BasicShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const fullRatio=renderer.getPixelRatio();
  let slowFrames=0,scaled=false;
  const canvas=renderer.domElement;
  canvas.dataset.profile=prefs.quality||'medium';
  canvas.dataset.power=renderer.getContext().getContextAttributes()?.powerPreference||'default';
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Hall floor. Use brackets to visit cases, then Tab to select books.');
  root.prepend(canvas);
  const css=k=>getComputedStyle(root).getPropertyValue(k).trim();
  scene.background=new T.Color(css('--parchment'));
  scene.fog=new T.FogExp2(0xf6dfbc,.018);
  const hall=room(scene,catalog,level,css,ultra);
  const {cases}=hall;
  const pos=new T.Vector3(),reader=visitor(scene,ultra);
  let third=false,priorPitch=.13,target=null;
  const marker=new T.Mesh(new T.ConeGeometry(.075,.13,8),new T.MeshBasicMaterial({color:0xffcf55}));
  marker.rotation.z=Math.PI;marker.visible=false;scene.add(marker);
  const hide=root.querySelector('.ah-hide');
  function toggleControls(){
    const hidden=root.classList.toggle('ah-immersive');
    hide.textContent=hidden?'Show controls':'Hide controls';
    hide.setAttribute('aria-pressed',String(hidden));
    canvas.focus({preventScroll:true});
  }
  on(hide,'click',toggleControls);
  on(books,'change',()=>{target=cases[collections.selectedIndex];dirty=true;});
  pos.set(-1.28,1.68,-.68);
  camera.rotation.order='YXZ';camera.rotation.x=.13;
  const ray=new T.Raycaster(), ndc=new T.Vector2(),keys=new Set();
  let pointer=null,goal=null,frame=0,last=0,dead=false,dirty=true,shadowZ=Infinity;
  const retroButton=root.querySelector('.ah-retro');
  let retro=false;
  function retroRatio(){
    return Math.min(fullRatio,(ultra?352:560)/Math.max(1,root.clientWidth),(ultra?216:384)/Math.max(1,root.clientHeight));
  }
  function toggleRetro(){
    retro=!retro;
    root.classList.toggle('ah-pixel',retro);
    retroButton.setAttribute('aria-pressed',String(retro));
    retroButton.textContent=retro?'Classic mode':(ultra?'Ultra light':'Retro mode');
    camera.far=retro?(ultra?16:26):95;
    camera.updateProjectionMatrix();
    scene.fog.density=retro ? (ultra ? .113 : .072) : .018;
    scene.fog.color.setHex(retro?0xb9a083:0xf6dfbc);
    scene.background.set(retro?0xb9a083:css('--parchment'));
    renderer.shadowMap.enabled=!retro&&level>0;
    renderer.shadowMap.needsUpdate=true;
    scaled=false;slowFrames=0;
    renderer.setPixelRatio(retro?retroRatio():fullRatio);
    dirty=true;
    canvas.focus({preventScroll:true});
  }
  on(retroButton,'click',toggleRetro);
  if(ultra||prefs.quality==='retro')toggleRetro();
  const resize=new ResizeObserver(()=>{
    const w=root.clientWidth,h=root.clientHeight;
    if(!w||!h)return;
    if(retro)renderer.setPixelRatio(retroRatio());
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;
  });
  resize.observe(root);
  for(const c of cases)collections.add(new Option(c.number+' · '+c.title,c.id));
  function select(c,index=0){
    collections.value=c.id;
    books.replaceChildren(...c.works.map((w,i)=>new Option(address(c,i)+" · "+w.title,w.id)));
    books.selectedIndex=index;
  }
  if(cases.length)select(cases[0]);
  else collections.disabled=books.disabled=inspect.disabled=true;
  function visit(i,index=0){
    if(!cases.length)return;
    const c=cases[(i+cases.length)%cases.length];select(c,index);target=c;
    pos.set(c.side*.96,1.85,c.z);camera.rotation.set(0,-c.side*Math.PI/2,0);
    goal=null;dirty=true;books.focus({preventScroll:true});
  }
  function present(c,i){
    if(!c)return;
    const w=c.works[i];if(!w)return;
    select(c,i);goal=null;keys.clear();
    panel.replaceChildren();panel.setAttribute("aria-label","Book details");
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
    if(!panel.open)panel.showModal();panel.scrollTop=0;close.focus();
  }
  const {terminal,wheel}=stations(panel,cases,visit,present);
  const view=root.querySelector('.perspective');
  function toggle(){
    third=!third;dirty=true;
    if(third)priorPitch=camera.rotation.x;
    camera.rotation.x=third?Math.min(-.19,priorPitch):priorPitch;
    if(third && pos.z> -1.5 && Math.abs(pos.x)<1.48)pos.z=-2.55;
    view.textContent=third?'First person':'Third person';
    canvas.focus({preventScroll:true});
  }
  on(view,'click',toggle);
  on(root.querySelector('.terminal'),'click',terminal);
  on(root.querySelector('.browse'),'click',()=>{
    if(books.selectedIndex>=0)wheel(cases[collections.selectedIndex],books.selectedIndex);
  });
  const open=()=>present(cases[collections.selectedIndex],books.selectedIndex);
  on(inspect,'click',open);
  on(collections,'change',()=>visit(collections.selectedIndex));
  on(collections,'keydown',e=>{if(e.key==='Enter'){e.preventDefault();visit(collections.selectedIndex);}});
  on(panel,'close',()=>{if(!dead)books.focus({preventScroll:true});});
  function hit(e){
    const r=canvas.getBoundingClientRect();
    ndc.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
    ray.setFromCamera(ndc,camera);
    const h=ray.intersectObjects([hall.computer,...hall.pick,hall.floor],false)[0];
    // Include the shelf lip and spaces between spines in the touch target.
    if(!h||h.object===hall.floor){
      const {origin,direction}=ray.ray;
      const side=Math.sign(direction.x);
      const t=(side*5.29-origin.x)/direction.x;
      if(t>0 && t<(h?.distance??Infinity)){
        const point=ray.ray.at(t,new T.Vector3());
        const c=cases.find(c=>c.books&&c.side===side&&Math.abs(point.z-c.z)<2.2);
        if(c){
          const row=Math.floor((point.y-.30)/.49)-c.offset;
          if(row>=0&&row<c.rows){
            const pitch=Math.min(.235,3.93/c.cols);
            const col=Math.floor((point.z-c.z)*side/pitch+Math.min(c.works.length,c.cols)/2);
            const i=Math.min(c.works.length-1,row*c.cols+T.MathUtils.clamp(col,0,c.cols-1));
            select(c,i);wheel(c,i);return;
          }
        }
      }
    }
    if(!h)return;
    if(h.object===hall.computer)terminal();
    else if(h.object!==hall.floor){
      const c=h.object.userData.case;
      select(c,h.instanceId);wheel(c,h.instanceId);
    }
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
    if(e.target===canvas&&e.key.toLowerCase()==='r'&&!e.repeat){toggleRetro();return;}
    if(e.target===canvas&&e.key.toLowerCase()==='h'&&!e.repeat){toggleControls();return;}
    if(e.target===canvas&&e.key.toLowerCase()==='c'){terminal();return;}
    if(e.target===canvas&&e.key.toLowerCase()==='v'&&!e.repeat){toggle();return;}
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
  function clearAt(x,z){
    if(Math.abs(x)<.91&&Math.abs((-z%10)-5)<.91)return false;
    return Math.abs(x)<1.48||Math.abs(x)>3.82||Math.abs((-z%5)-2.5)>.71;
  }
  function walk(dx,dz){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
    const before=pos.clone();
    for(let i=0;i<steps;i++){
      const x=T.MathUtils.clamp(pos.x+dx/steps,-4.9,4.9);
      const z=T.MathUtils.clamp(pos.z+dz/steps,-hall.length+.58,-.58);
      if(clearAt(x,pos.z))pos.x=x;
      if(clearAt(pos.x,z))pos.z=z;
    }
    if(!reduced())reader.step(before.distanceTo(pos));
    dirty=true;
  }
  function draw(){
    camera.position.copy(pos);
    reader.group.visible=false;
    if(third){
      const a=camera.rotation.y;
      reader.group.position.set(pos.x,0,pos.z);reader.group.rotation.y=a;
      // Retract to first person when the follow camera would enter solid geometry.
      for(let i=1;i<=20;i++){
        const x=pos.x+i*(.09*Math.sin(a)+.023*Math.cos(a));
        const z=pos.z+i*(.09*Math.cos(a)-.023*Math.sin(a));
        if(!clearAt(x,z)||Math.abs(x)>5||z>-.35||z< -hall.length+.35)break;
        if(i>=9){camera.position.set(x,2.02,z);reader.group.visible=true;}
      }

    }
    const changed=hall.update(pos);
    marker.visible=Boolean(target?.books&&target.id===collections.value&&books.selectedIndex>=0);
    if(marker.visible){
      const m=new T.Matrix4();
      target.books.getMatrixAt(books.selectedIndex,m);
      marker.position.setFromMatrixPosition(m);
      marker.position.x=target.side*5.18;marker.position.y+=.23;
    }
    canvas.dataset.walkX=pos.x.toFixed(3);
    canvas.dataset.view=reader.group.visible?'third':'first';
    canvas.dataset.target=marker.visible?address(target,books.selectedIndex):'';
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
  on(root,'hall-action',e=>{
    if(panel.open)return;
    if(e.detail==='Catalog')terminal();
    if(e.detail==='View')toggle();
    if(e.detail==='Prev'||e.detail==='Next')visit(collections.selectedIndex+(e.detail==='Next'?1:-1));
    if(e.detail==='Open'&&books.selectedIndex>=0)wheel(cases[collections.selectedIndex],books.selectedIndex);
  });
  function tick(now){
    if(dead)return;
    const dt=Math.min(.08,(now-last)/1000);last=now;
    const pad=api.lounge&&!panel.open&&document.hasFocus()&&
      Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard');
    const axis=i=>pad&&Math.abs(pad.axes[i])>.22?pad.axes[i]:0;
    const strafe=axis(0),forward=-axis(1),turn=axis(2),tilt=axis(3);
    if(turn||tilt){
      camera.rotation.y-=turn*dt*2.2;
      camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-tilt*dt*1.6,-1.42,1.42);
      dirty=true;
    }
    if(keys.size||strafe||forward){
      goal=null;
      const down=(a,b)=>Number(keys.has(a)||keys.has(b));
      const f=forward+down('w','arrowup')-down('s','arrowdown'),r=strafe+down('d','arrowright')-down('a','arrowleft');
      const angle=camera.rotation.y,k=dt*3.6/Math.max(1,Math.hypot(f,r));
      walk((r*Math.cos(angle)-f*Math.sin(angle))*k,(-f*Math.cos(angle)-r*Math.sin(angle))*k);
    }else if(goal){
      const dx=goal.x-pos.x,dz=goal.z-pos.z;
      const t=reduced()?1:Math.min(1,dt*4/Math.max(.001,Math.hypot(dx,dz)));
      const x=pos.x,z=pos.z;walk(dx*t,dz*t);
      if(t===1||(x===pos.x&&z===pos.z))goal=null;
    }
    // Preserve full resolution for labels when stopped. Only downshift on slow devices.
    if(level===1&&!retro){
      const moving=Boolean(strafe||forward||turn||tilt)||keys.size>0||goal!==null||pointer?.drag===true;
      if(!moving)slowFrames=0;
      else if(dt>.04)slowFrames++;
      const scale=moving&&slowFrames>=4;
      if(scale!==scaled){
        scaled=scale;
        renderer.setPixelRatio(scaled?Math.min(.72,fullRatio):fullRatio);
        dirty=true;
      }
    }
    if(dirty)draw();
    frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  return {unmount(){
    if(dead)return;
    dead=true;cancelAnimationFrame(frame);resize.disconnect();abort.abort();
    panel.close();panel.replaceChildren();marker.geometry.dispose();marker.material.dispose();reader.dispose();hall.dispose();
    renderer.dispose();renderer.forceContextLoss();root.remove();
  }};
}
