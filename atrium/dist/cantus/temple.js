import * as T from '../vendor/three.module.min.js';
export function build(canvas,ensemble){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.045,80);
 scene.background=new T.Color(0x30221c);scene.fog=new T.FogExp2(0x5e4638,.024);
 scene.add(new T.HemisphereLight(0xfff1df,0xd6aa86,1.58));
 const sun=new T.DirectionalLight(0xffedd1,1.75);sun.position.set(-4,8,4);scene.add(sun);
 const glow=new T.PointLight(0xffc36f,26,10);glow.position.set(0,3,-2.8);scene.add(glow);
 const gold=0xd8a451,ivory=0xeed8ab,stone=0xb49370,red=0x711d27,wood=0x49271b,ink=0x212738,white=0xfff7da;
 const mats=new Map(),blocks=new Map(),cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,16,12);
 function mat(c){if(typeof c==='object')return c;if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.72}));return mats.get(c)}
 function obj(g,c,x,y,z,parent=scene){const m=new T.Mesh(g,mat(c));parent.add(m);m.position.set(x,y,z);return m}
 function box(c,x,y,z,w,h,d,parent=scene){
 if(parent===scene){if(!blocks.has(c))blocks.set(c,[]);blocks.get(c).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));return}
 const m=obj(cube,c,x,y,z,parent);m.scale.set(w,h,d);return m}
 function orb(c,x,y,z,w,h,d,p){const m=obj(ball,c,x,y,z,p);m.scale.set(w,h,d);return m}
 const cyl=(c,x,y,z,a,b,h,p)=>obj(new T.CylinderGeometry(a,b,h,20),c,x,y,z,p);
 function arc(c,x,y,z,r,t){return obj(new T.TorusGeometry(r,t,8,44,Math.PI),c,x,y,z)}
 const lit=c=>new T.MeshBasicMaterial({color:c});
 const sky=lit(0xffecc1),amber=lit(0xf4b743),blue=lit(0x4783a9),ruby=lit(0xb13c43);
 for(let j=0;j<30;j++)for(let k=0;k<14;k++)box((k+j)%2?0x5c5450:0xdfcfb7,k-6.5,-.06,j-7,1,.1,1);
 box(red,0,.006,7,2.45,.022,22);
 box(0xc6a27c,0,7,-7,15,15,.6);
 for(const s of [-1,1]){
 box(stone,s*6.8,5,6,.4,12,29);
 box(gold,s*1.13,.024,7,.042,.015,22);
 for(let z=2;z<16;z+=1.44){
 box(wood,s*3.15,.48,z,3.04,.14,.57);box(wood,s*3.15,.8,z+.26,3.04,.82,.11);
 for(const x of [1.66,4.64])box(wood,s*x,.54,z,.13,1.1,.69);
 box(0x996133,s*3.15,1.21,z+.26,3.1,.06,.15)
 }
 for(let z=-5;z<20;z+=4){
 cyl(ivory,s*5.18,3.22,z,.43,.53,6.5);
 for(const h of [.16,.42,6.12,6.36,6.57])box(h===6.36?gold:stone,s*5.18,h,z,1.22,.17,1.22);
 box(ink,s*6.56,4,z+2,.12,5,2.35);
 for(let a=0;a<5;a++)for(let b=0;b<9;b++)box([blue,sky,amber,sky,ruby][(a+b)%5],s*6.47,2+b*.51,z+1.13+a*.43,.08,.47,.39)
 }
 box(wood,s*4.2,2.8,-6.57,1.55,5.65,.28);
 for(let i=-3;i<=3;i++)cyl(gold,s*4.2+i*.18,3.5,-6.24,.076,.076,4.6-Math.abs(i)*.5);
 box(gold,s*4.2,1.39,-6.12,1.69,.11,.3);
 for(let j=0;j<3;j++)cyl(j===1?gold:0x76362c,s*(1.86+j*.28),3.84,-6.03,.18,.21,6.2);
 for(let j=0;j<3;j++)box(j===1?gold:ivory,s*2.14,6.94+j*.17,-6,1.3,.17,1);
 for(let h=0;h<3;h++){box(gold,s*3.92,1+h*2.32,-6.3,2.8,.09,.3)}
 }
 const vault=obj(new T.CylinderGeometry(5.2,5.2,29,48,1,true,Math.PI/2,Math.PI),new T.MeshStandardMaterial({color:0x374864,side:T.DoubleSide}),0,6.6,6);vault.rotation.x=Math.PI/2;
 for(let z=-5;z<20;z+=4){arc(ivory,0,6.6,z,5.14,.18);arc(gold,0,6.6,z+.2,5.12,.05)}
 for(let j=0;j<3;j++)box(j===2?ivory:stone,0,.1+j*.2,-4.7-j*.32,7.8-j*.52,.2,4.6-j*.61);
 box(red,0,.61,-4.73,3.65,.02,1.45);
 box(wood,0,1.06,-4.8,3.6,.91,.93);
 box(white,0,1.56,-4.8,3.84,.12,1.14);
 box(red,0,1.01,-4.307,3.43,.79,.06);
 for(const x of [-1.66,-.27,.27,1.66])box(gold,x,1.02,-4.26,.055,.75,.04);
 function cross(x,y,z,r,p){box(gold,x,y,z,.09*r,1.2*r,.06*r,p);box(gold,x,y+.2*r,z,.72*r,.085*r,.06*r,p)}
 cross(0,1.03,-4.23,.47);
 box(ink,0,4.2,-6.42,3.8,6.1,.36);
 const tex=new T.TextureLoader().load('../art.webp',()=>dirty=true);tex.colorSpace=T.SRGBColorSpace;tex.repeat.set(.25,1);tex.offset.set(.25,0);
 obj(new T.PlaneGeometry(2.63,4.62),new T.MeshBasicMaterial({map:tex}),0,4.64,-6.19);
 for(const x of [-1.38,1.38])box(gold,x,4.68,-6.14,.11,4.84,.13);
 for(const h of [2.29,7.06])box(gold,0,h,-6.14,2.88,.12,.15);
 arc(gold,0,7.1,-6.12,1.63,.11);cross(0,7.74,-6.1,.81);
 box(gold,0,1.98,-5.44,.74,.83,.53);box(red,0,1.95,-5.15,.57,.6,.1);cross(0,1.95,-5.08,.37);
 const flame=lit(0xffec93);
 for(const s of [-1,1])for(let j=0;j<3;j++){
 const x=s*(.88+j*.38);cyl(gold,x,1.97,-5.14,.049,.07,.74);cyl(gold,x,1.7,-5.14,.075,.15,.15);
 cyl(white,x,2.57,-5.14,.042,.045,.55);orb(flame,x,2.92,-5.14,.044,.103,.044)
 }
 const missal=new T.Group();scene.add(missal);
 box(wood,0,0,0,.55,.13,.36,missal);box(white,0,.08,0,.51,.04,.32,missal);box(red,0,.11,0,.024,.01,.34,missal);
 const skin=0xc38967;
 function person(priest){
 const p=new T.Group();scene.add(p);
 const robe=priest?new T.MeshStandardMaterial({color:0x742535}):ink;p.userData.robe=robe;
 cyl(priest?white:ink,0,.62,0,.16,.31,1.15,p);
 cyl(priest?robe:white,0,1.08,0,.205,.37,.74,p);
 orb(priest?robe:white,0,1.39,0,.31,.13,.205,p);
 orb(skin,0,1.648,0,.148,.19,.155,p);orb(0x453026,0,1.729,.019,.155,.13,.15,p);
 cyl(white,0,1.493,0,.121,.135,.068,p);
 if(priest){cross(0,1.112,.313,.58,p);box(gold,0,.737,.352,.43,.043,.03,p)}
 const arms=[];
 for(const s of [-1,1]){
 const arm=new T.Group();p.add(arm);arm.position.set(.216*s,1.36,0);
 cyl(white,0,-.229,0,.088,.105,.47,arm);orb(skin,0,-.494,0,.065,.091,.068,arm);arms.push(arm);
 orb(0x241a17,.116*s,.075,-.052,.088,.081,.153,p)
 }
 p.userData.arms=arms;return p
 }
 const priest=person(true),servers=[person(false),person(false)];
 const host=orb(lit(0xfff5cb),0,0,0,.09,.09,.015);
 const chalice=new T.Group();scene.add(chalice);cyl(gold,0,.176,0,.093,.041,.126,chalice);cyl(gold,0,.078,0,.024,.024,.132,chalice);cyl(gold,0,.015,0,.045,.088,.03,chalice);
 const cast=ensemble?.({T,scene,box,orb,cyl,cross,person,priest,servers,host,chalice,missal,white,wood,gold,red,ink,flame});
 for(const [c,list] of blocks){const m=new T.InstancedMesh(cube,mat(c),list.length);list.forEach((v,i)=>m.setMatrixAt(i,v));scene.add(m)}
 let yaw=0,pitch=0,dirty=true,view=0;
 if(cast){camera.fov=62;glow.intensity=14}
 const views=cast?.views||[[0,2.42,5.45,0,3.05,-4.7],[-4,2.26,-.93,0,1.89,-4],[4,2.26,-.93,0,1.89,-4],[0,5.25,9.8,0,1.85,-3],[1.24,2.56,-1.94,0,2.14,-4.25]];
 function size(){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);camera.aspect=canvas.clientWidth/canvas.clientHeight;camera.updateProjectionMatrix();dirty=true}
 new ResizeObserver(size).observe(canvas);size();
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw-=e.movementX*.004;pitch=T.MathUtils.clamp(pitch-e.movementY*.004,-.7,.7);dirty=true}};
 canvas.onwheel=e=>{e.preventDefault();camera.fov=T.MathUtils.clamp(camera.fov+e.deltaY*.03,25,77);camera.updateProjectionMatrix();dirty=true};
 return {vest(c){priest.userData.robe.color.set(c);dirty=true},setView(n){view=n;yaw=pitch=0;camera.fov=cast&&n<4?62:49;camera.updateProjectionMatrix();dirty=true},look(a,b){yaw+=a;pitch=T.MathUtils.clamp(pitch+b,-.8,.8);dirty=true},draw(k,t,force){
 if(!dirty&&!force)return;dirty=false;
 const [x,y,z,tx,ty,tz]=views[view];camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);camera.rotateY(yaw);camera.rotateX(pitch);
 if(cast){cast.pose(k,t);renderer.render(scene,camera);cast.labels(camera);return}
 const travel=k===0?1-t:k===13?t:0;
 const side=k===3?1:k===5||k===12?-1:0;
 const foot=k<2||k===13,base=foot?0:.62;
 const lift=k===8||k===9?Math.sin(t*Math.PI)**.7:0;
 priest.position.set(side*1.15,base,foot?-2.04+4*travel:-3.86);
 priest.rotation.y=k===13||k===11?Math.PI:0;
 priest.rotation.x=k===1?-.26*Math.sin(Math.PI*t):0;
 servers.forEach((p,i)=>{p.position.set((i?1:-1)*1.18,0,-1.46+4*travel);p.scale.set(.86,foot?.88:.69,.86);p.rotation.y=k===13?Math.PI:0});
 const held=k===8||k===9;
 const height=2.01+.61*lift,depth=-4.33+.26*lift;
 for(const p of [priest,...servers])p.userData.arms.forEach((a,i)=>{
  const d=p===priest&&held?new T.Vector3((i?-1:1)*.173,height-1.98-.05,depth+3.86):new T.Vector3((i?-1:1)*.165,-.14,-.38);
  a.scale.y=d.length()/.494;
  a.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),d.normalize());
 });
 host.visible=k===8;host.position.set(0,height+.052,depth);
 chalice.visible=k>=6&&k<=10;chalice.position.set(0,k===9?height-.135:1.62,k===9?depth:-4.66);
 missal.position.set(k>=5&&k<11?-1.1:1.1,1.7,-4.59);
 renderer.render(scene,camera)
 }}
}
