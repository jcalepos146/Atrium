import * as T from '../vendor/three.module.min.js';

const PI = Math.PI;
const box = new T.Matrix4();
const v = new T.Vector3();
const q = new T.Quaternion();
function matrix(x,y,z,w,h,d,angle=0) {
  return box.compose(v.set(x,y,z),q.setFromAxisAngle(T.Object3D.DEFAULT_UP,angle),new T.Vector3(w,h,d));
}

function paint(w,h,draw) {
  const c = document.createElement('canvas');
  c.width=w; c.height=h;
  draw(c.getContext('2d'),w,h);
  const t = new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=4;
  return t;
}

function marble(ctx,w) {
  let seed=42;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  ctx.fillStyle='#daccb4'; ctx.fillRect(0,0,w,w);
  for(let i=0;i<150;i++){
    ctx.strokeStyle=i%2?'#62574c18':'#fff9e72c';
    ctx.lineWidth=rand()*3; ctx.beginPath();
    let y=rand()*900-260;
    for(let x=0;x<=w;x+=8){y+=rand()*13-4;ctx.lineTo(x,y);}
    ctx.stroke();
  }
  ctx.strokeStyle='#605546';ctx.lineWidth=3;ctx.strokeRect(0,0,w,w);
  ctx.fillStyle='#35404a';
  for(const x of [0,w])for(const y of [0,w]){
    ctx.save();ctx.translate(x,y);ctx.rotate(PI/4);ctx.fillRect(-55,-55,110,110);ctx.restore();
  }
}

function coffer(ctx,w,h) {
  const colors=['#766349','#eed4a5','#a9824b','#483827','#d1ae64','#355061'];
  colors.forEach((col,i)=>{
    ctx.fillStyle=col;ctx.fillRect(i*9,i*9,w-i*18,h-i*18);
  });
  ctx.translate(w/2,h/2);
  ctx.fillStyle='#d3ac60';
  for(let i=0;i<12;i++){
    ctx.rotate(PI/6);ctx.beginPath();ctx.ellipse(0,36,9,27,0,0,PI*2);ctx.fill();
  }
  ctx.beginPath();ctx.arc(0,0,14,0,2*PI);ctx.fill();
}

function glass(ctx,w,h) {
  const g=ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#9bc3db');g.addColorStop(.65,'#fffde9');g.addColorStop(1,'#ffda93');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#826e5470';ctx.lineWidth=2;
  for(let i=-h;i<w+h;i+=48){
    ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+h,h);ctx.moveTo(i,0);ctx.lineTo(i-h,h);ctx.stroke();
  }
  ctx.strokeStyle='#584532';ctx.lineWidth=9;
  for(let i=0;i<=4;i++){ctx.beginPath();ctx.moveTo(i*w/4,0);ctx.lineTo(i*w/4,h);ctx.stroke();}
  for(let i=0;i<=6;i++){ctx.beginPath();ctx.moveTo(0,i*h/6);ctx.lineTo(w,i*h/6);ctx.stroke();}
}

export function room(scene,catalog,level,css) {
  const cases=catalog.collections.map(c=>({...c,works:catalog.works.filter(w=>w.collections.includes(c.code))}))
    .filter(c=>c.works.length);
  const bays=Math.max(1,Math.ceil(cases.length/2)), length=5*bays;
  const cube=new T.BoxGeometry(), batches=new Map(), resources=new Set([cube]);
  const material=(color,map=null,unlit=false)=>{
    const m=new (unlit?T.MeshBasicMaterial:T.MeshLambertMaterial)({color,map,side:T.DoubleSide});
    resources.add(m);if(map)resources.add(map);return m;
  };
  const wood=material(css('--walnut-2')), dark=material(css('--walnut')),
    gold=material('#d5a552'),stone=material('#e8d6b9'),trim=material('#bba683'),
    ink=material('#221815'),blue=material(css('--midnight')),light=material('#fff0bd',null,true);
  function block(m,x,y,z,w,h,d,a=0){
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m).push(matrix(x,y,z,w,h,d,a).clone());
  }
  function mesh(geo,mat,x,y,z){
    const o=new T.Mesh(geo,mat); resources.add(geo);o.position.set(x,y,z);scene.add(o);return o;
  }
  const floorTex=paint(512,512,marble), ceiling=paint(256,256,coffer);
  for(const [t,x,y] of [[floorTex,10,bays*4],[ceiling,12,bays*3]]){
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(x,y);
  }
  const floor=mesh(new T.PlaneGeometry(12,length),material('#ffffff',floorTex),0,0,-length/2);
  floor.rotation.x=-PI/2;floor.receiveShadow=true;
  for(const side of [-1,1]){
    block(stone,side*6.09,3.6,-length/2,.2,7.2,length);
    for(const x of [1.46,4.6]){
      block(blue,side*x,.005,-length/2,.15,.01,length);
      block(gold,side*(x+.12),.006,-length/2,.025,.01,length);
    }
  }
  // The vault axis runs down the aisle. Each rib coincides with two pilasters.
  const vault=mesh(new T.CylinderGeometry(6,6,length,48,1,true,0,PI),material('#fff5df',ceiling),0,7,-length/2);
  vault.rotation.set(PI/2,0,PI/2,'ZXY');
  const arch=new T.TorusGeometry(5.94,.16,8,48,PI);
  const pane=material('white',paint(256,512,glass),true);
  for(let i=0;i<=bays;i++){
    const z=-5*i;
    mesh(arch,trim,0,7,z);
    if(level===2)mesh(new T.TorusGeometry(5.83,.04,6,48,PI),gold,0,7,z);
    for(const s of [-1,1]){
      block(stone,s*5.6,3.5,z,.78,7,.49);
      block(trim,s*5.19,3.4,z,.08,6.6,.32);
      for(const y of [.22,3.88,6.77])block(trim,s*5.58,y,z,1,.31,.75);
      if(i===bays)continue;
      block(pane,s*5.965,5.4,z-2.5,.05,2.72,2.6);
      for(const dz of [-1.36,1.36])block(trim,s*5.92,5.4,z-2.5+dz,.2,2.82,.12);
      for(const [y,m] of [[6.96,trim],[3.93,stone],[.16,dark]])block(m,s*5.7,y,z-2.5,.76,.18,5);
      // Desks flank the clear central walk.
      const x=s*2.65,cz=z-2.5;
      block(trim,x,.012,cz,1.98,.012,1.04);
      block(wood,x,.84,cz,1.92,.13,.95);
      block(dark,x,.72,cz,1.78,.18,.79);
      for(const dx of [-.78,.78])for(const dz of [-.33,.33])block(dark,x+dx,.36,cz+dz,.13,.72,.13);
      if(level){
        block(blue,x,.93,cz,.75,.055,.47);
        for(const dx of [-.17,.17])block(stone,x+dx,.969,cz,.32,.028,.43);
        block(gold,x+s*.84,1.15,cz,.045,.52,.045);
        block(gold,x+s*.84,.94,cz,.22,.07,.22);
        block(light,x+s*.84,1.42,cz,.27,.21,.27);
        block(gold,x+s*.84,1.54,cz,.32,.04,.32);
      }
    }
  }
  for(const end of [0,-length]){
    const sign=end?1:-1;
    block(stone,0,6.5,end-sign*.11,12,13,.2);
    for(const x of [-3.3,0,3.3]){
      block(trim,x,4.6,end+sign*.06,2.7,7.6,.2);
      block(pane,x,4.6,end+sign*.18,2.35,7.24,.08);
      mesh(new T.TorusGeometry(1.25,.1,8,32,PI),trim,x,8.24,end+sign*.19);
      mesh(new T.CircleGeometry(1.21,32,0,PI),light,x,8.24,end+sign*.17);
    }
    const rose=mesh(new T.CircleGeometry(1.24,48),material('white',paint(256,256,coffer),true),0,10.9,end+sign*.1);
    rose.rotation.z=PI/4;
  }
  const spineMap=paint(64,128,(ctx,w,h)=>{
    ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#888';ctx.fillRect(0,0,4,h);ctx.fillRect(w-4,0,4,h);
    for(const y of [10,16,107,113])ctx.fillRect(0,y,w,3);
  });
  const spines=material('white',spineMap), palette=['#8c3231','#244669','#346154','#803c28','#473253','#75421d','#253852'];
  const hosted=w=>w.editions.some(e=>e.rights.hosting==='hosted');
  const pick=[];
  cases.forEach((c,i)=>{
    const s=i%2?1:-1,z=-2.5-5*Math.floor(i/2);
    c.side=s;c.z=z;
    block(ink,s*5.91,1.85,z,.12,3.5,4.3);
    for(const dz of [-2.1,2.1]){
      block(wood,s*5.64,1.8,z+dz,.62,3.55,.19);
      block(gold,s*5.32,1.88,z+dz,.015,3.18,.022);
    }
    for(let row=0;row<=6;row++)block(wood,s*5.64,.32+row*.49,z,.64,.075,4.24);
    for(const y of [.17,3.78])block(dark,s*5.63,y,z,.82,.21,4.48);
    block(wood,s*5.63,3.48,z,.7,.45,4.3);
    const face=paint(1024,108,(ctx,w,h)=>{
      ctx.fillStyle=css('--walnut');ctx.fillRect(0,0,w,h);
      ctx.fillStyle=ctx.strokeStyle=css('--gold-soft');ctx.lineWidth=3;ctx.strokeRect(7,7,w-14,h-14);
      ctx.font='bold 48px '+css('--display');ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(c.code+'   ·   '+c.title,w/2,h/2,w-50);
    });
    const plaque=mesh(new T.PlaneGeometry(4.14,.434),material('white',face,true),s*5.265,3.49,z);
    plaque.rotation.y=-s*PI/2;
    const far=mesh(cube,wood,s*5.68,1.8,z);far.scale.set(.24,2.95,4);
    c.far=far;
  });
  function load(c){
    const n=c.works.length,cols=Math.max(8,Math.ceil(n/6)), pitch=Math.min(.235,3.93/cols);
    const books=new T.InstancedMesh(cube,spines,n);
    const marks=new T.InstancedMesh(cube,gold,n);
    marks.count=0;
    c.works.forEach((w,i)=>{
      const row=Math.floor(i/cols)+Math.round((6-Math.ceil(n/cols))/2),col=i%cols;
      const z=c.z+c.side*((col+.5)*pitch-Math.min(n,cols)*pitch/2);
      const h=.34+.075*((i*7+3)%11)/10,y=.36+row*.49;
      books.setMatrixAt(i,matrix(c.side*5.51,y+h/2,z,.41,h,pitch*.93));
      books.setColorAt(i,new T.Color(palette[Math.max(0,(catalog.sources||[]).findIndex(p=>p.id===w.source))%palette.length]).multiplyScalar(.8+(i%5)*.07));
      if(hosted(w))marks.setMatrixAt(marks.count++,matrix(c.side*5.297,y+h*.72,z,.023,.039,pitch*.73));
    });
    books.userData.case=c;books.castShadow=level===2;
    scene.add(books,marks);pick.push(books);c.books=books;c.marks=marks;c.far.visible=false;
  }
  function unload(c){
    if(!c.books)return;
    pick.splice(pick.indexOf(c.books),1);
    for(const obj of [c.books,c.marks]){scene.remove(obj);obj.dispose();}
    c.books=c.marks=null;c.far.visible=true;
  }
  function update(pos){
    let changed=false;
    for(const c of cases){
      const d=Math.hypot(pos.x-c.side*5.4,pos.z-c.z);
      if(!c.books&&d<10){load(c);changed=true;}
      else if(c.books&&d>12){unload(c);changed=true;}
    }
    return changed;
  }
  const batches3d=[];
  for(const [mat,items] of batches){
    const o=new T.InstancedMesh(cube,mat,items.length);
    items.forEach((m,i)=>o.setMatrixAt(i,m));
    o.castShadow=level>0&&[wood,dark,trim].includes(mat);
    o.receiveShadow=level>0;
    batches3d.push(o);scene.add(o);
  }
  scene.add(new T.HemisphereLight(0xfff6e6,0xffdfbf,1.85));
  const sun=new T.DirectionalLight(0xffebc4,2.1);
  sun.position.set(9,13,3);sun.castShadow=level>0;
  sun.shadow.mapSize.setScalar(level===2?2048:1024);
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.1,far:45});
  sun.shadow.normalBias=.025;scene.add(sun,sun.target);
  return {cases,pick,floor,length,update,sun,
    dispose(){
      cases.forEach(unload); batches3d.forEach(o=>o.dispose());
      resources.forEach(o=>o.dispose());sun.shadow.dispose();scene.clear();
    }};
}
