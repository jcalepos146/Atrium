// Blocking for a Christmas daytime Mass. Figures face the altar along negative Z.
export function company({T,scene,box,orb,cyl,cross,person,priest:P,servers,host,chalice,missal,white,wood,gold,red,ink,flame}){
 const [A,B]=servers,D=person(false),S=person(false),H=person(false),M=person(false);
 const all=[P,D,S,A,B,H,M];
 const group=p=>{const g=new T.Group();p.add(g);return g};
 const ivory=new T.MeshStandardMaterial({color:0xfff1cc});
 P.userData.robe.color.set(0xffefcf);
 for(const m of [D,S]){
  for(const c of m.children.slice(0,3))c.material=ivory;
  for(const x of [-.14,.14])box(gold,x,1.11,.274,.041,.69,.044,m);
  for(const h of m===D?[.89,1.02]:[.89])box(gold,0,h,.315,.36,.043,.042,m);
  for(const a of m.userData.arms){a.children[0].material=ivory;cyl(gold,0,-.36,0,.11,.11,.046,a)}
 }
 const shoulders=group(S);
 box(0xebc57b,0,1.35,.197,.61,.25,.095,shoulders);
 for(const s of [-1,1])box(0xffdfa0,s*.24,1.14,-.21,.16,.63,.28,shoulders);
 orb(0xe9c685,0,1.34,-.42,.24,.11,.22,shoulders);
 const hats=[P,D,S].map(m=>{const h=group(m);box(ink,0,1.84,0,.32,.16,.31,h);orb(ink,0,1.965,0,.058,.06,.055,h);return h});
 const lectern=group(S);
 box(red,0,1.31,-.43,.59,.41,.05,lectern);box(white,0,1.31,-.47,.55,.37,.026,lectern);box(gold,0,1.31,-.49,.02,.37,.02,lectern);
 for(let l=0;l<6;l++)for(const s of [-1,1])box(ink,s*.13,1.19+l*.047,-.49,.18,.009,.01,lectern);
 const lights=[A,B].map(m=>{
  const c=group(m);
  cyl(gold,0,1.2,-.35,.03,.036,.97,c);cyl(gold,0,1.66,-.35,.104,.04,.13,c);
  cyl(white,0,1.97,-.35,.036,.036,.54,c);orb(flame,0,2.29,-.35,.036,.082,.036,c);return c
 });
 const thurible=group(scene);
 for(const s of [-1,1]){const wire=cyl(gold,s*.04,-.29,0,.007,.007,.58,thurible);wire.rotation.z=s*.135}
 orb(gold,0,-.61,0,.118,.095,.118,thurible);cyl(gold,0,-.52,0,.028,.112,.144,thurible);
 const smoke=Array.from({length:12},()=>orb(new T.MeshBasicMaterial({color:0xf6edd9,transparent:true,depthWrite:false}),0,0,0,1,1,1));
 // Credence, communion rail, stalls and a freestanding altar cross.
 box(wood,3.78,.52,-3.85,1.44,1,.66);box(white,3.78,1.07,-3.85,1.57,.11,.74);
 for(const s of [-1,1]){
  box(wood,3.22,.81,.24,3.72,.1,.22);box(gold,3.22,.74,.24,3.72,.036,.21);
  for(let i=0;i<14;i++)cyl(wood,s*(1.41+i*.27),.38,.24,.055,.083,.78);
  for(let j=0;j<3;j++){box(wood,s*4.55,.65,-.52-j*.88,.59,1.35,.83);box(wood,s*4.2,.42,-.52-j*.88,.56,.14,.81)}
 }
 cross(0,2.98,-5.47,1.02,scene);
 // Stylized corpus and plaque.
 box(white,0,3.42,-5.416,.2,.07,.021,scene);
 orb(0xb88660,0,3.14,-5.39,.058,.069,.052);
 box(0xb88660,0,3.04,-5.39,.56,.04,.04,scene);box(0xb88660,0,2.94,-5.39,.092,.27,.047,scene);
 box(white,0,2.83,-5.383,.125,.069,.059,scene);box(0xb88660,0,2.68,-5.39,.065,.25,.04,scene);
 for(const side of [-1,1])for(let row=0;row<5;row++)for(let j=0;j<2;j++){
  const x=side*(3.06+j*.91),z=2+row*1.44,y=1.42+.08*Math.sin(row*2+j);
  cyl([0x342e36,0x50423e,0x273347][(row+j)%3],x,.85,z,.218,.32,1.13);
  orb(0xbe916d,x,y+.11,z,.15,.199,.165);
  orb(j?0x322425:0x695647,x,y+.2,z+.03,.16,.14,.17)
 }
 // Lower a figure's torso without scaling the head when kneeling.
 for(const m of all){
  const body=group(m);
  for(const part of m.children.slice(1,-1))if(part.position.y>.22||part===lectern||part===shoulders||lights.includes(part)||hats.includes(part))body.add(part);
  m.userData.body=body;
 }
 const views=[[-1.98,1.62,2,0,1.87,-3.9],[1.98,1.62,2,0,1.87,-3.9],[-1.93,1.19,2,0,1.84,-3.9],[1.96,1.59,6.31,0,2.14,-4],[0,3.12,6,0,2.28,-3],[3.7,2.43,-.26,0,1.7,-3.39],[-.47,2.68,1.38,-1.97,1.5,-1.56],[1.61,2.78,-1.64,0,2.03,-4.25]];
 const wave=x=>Math.sin(Math.PI*Math.min(1,Math.max(x,0)));
 function place(m,x,z,y=0,angle=0,knee=0,bow=0){
  m.position.set(x,y,z);m.rotation.y=angle;
  const base=m.children[0];base.scale.y=1-.47*knee;base.position.y=.62*base.scale.y;
  m.userData.body.position.y=-.54*knee;m.userData.body.rotation.x=-bow;
 }
 function pose(k,t){
  const entering=k===0,walking=entering||k===33,gospel=k===11,high=k===21||k===22;
  const beat=wave((t-.24)/.52),dip=wave(t/.25)+wave((t-.75)/.25);
  const lift=high?beat:0;
  for(const m of all)for(const [i,a] of m.userData.arms.entries()){
   const d=new T.Vector3((i?-1:1)*.17,-.12,-.36);
   if(m===P&&high)d.set((i?-1:1)*.17,.626*lift,-.46+.232*lift);
   if(m===D&&high&&i===0)d.set(-.18,.11+.14*lift,-.31);
   if(m===P&&k===32&&i===1)d.set(.12*Math.sin(2*Math.PI*t),.32*Math.cos(Math.PI*t),-.38);
   a.scale.y=d.length()/.494;a.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),d.normalize());
  }
  const central=[5,12,19,26].includes(k),bow=k===12?Math.max(0,Math.min(1,(t*225-79)/.85,(93.4-t*225)/.85)):0;
  const right=[3,6,7,8,9,11,16,29,30].includes(k);
  place(P,right?1.05:0,-3.82,.62,gospel?.78:k===31||k===32?Math.PI:0,high?dip:bow,k===19?.08:0);
  place(D,central?.81:k===20||k===23?-.78:0,central||k===20||k===23?-3.62:-3.03,central||k===20||k===23?.62:.4,k===31?Math.PI:0,bow);
  place(S,central?-.81:0,central?-3.62:-1.91,central?.62:0,0,high?1:bow);
  place(A,-3.41,-1.16,0,-.86,high?1:0);place(B,3.41,-1.16,0,.86,high?1:0);
  place(H,2.7,-1.02,0,.74,high?1:0);place(M,-2.84,-2.08,0,-1.05,high?1:0);
  if(bow)for(const m of [A,B,H,M])place(m,m.position.x,m.position.z,0,m.rotation.y,bow);
  if(k===1){place(P,0,-1.91,0,0,0,.27*wave(t));place(D,.8,-1.91,0,0,0,.18*wave(t));place(S,-.8,-1.91,0,0,0,.18*wave(t))}
  if(k===2||k===15){
   const x=1.11*Math.sin(t*2*Math.PI);
   place(P,x,-3.55,.62);place(D,x+.78,-3.53,.62);place(S,k===2?x-.78:0,k===2?-3.53:-1.83,k===2?.62:0);
  }
  if(k===3||k===4){place(D,k===3?1.86:.75,-3.55,.62);place(S,k===3?2.58:-.75,-3.55,.62)}
  if(k===6||k===30){place(D,1.05,-3.02,.4);place(S,1.05,-1.86)}
  if(k===7){place(S,1.82,-1.48);place(D,1.05,-3,.4)}
  if(k===10){
   const u=Math.max(0,(t-.48)/.52),v=u*u*(3-2*u);
   place(D,.37-1.8*v,-2.98+1.46*v,.4*(1-v),.28+v*1.29,1-Math.min(1,4*u),.12*(1-u));
   place(S,-2.59*v,-1.91+.39*v,0,-v*1.57);
   place(A,3.15-5.74*v,-.53,0,1.57-3.14*v);
   place(B,3.15-5.74*v,-2.48,0,1.57-3.14*v);
   place(H,2.7-3.35*Math.min(1,v*1.4),-.83,0,1.86);
  }
  if(gospel){
   place(D,-1.43,-1.52,0,Math.PI/2);place(S,-2.59,-1.52,0,-Math.PI/2);
   place(A,-2.59,-.53,0,-Math.PI/2);place(B,-2.59,-2.48,0,-Math.PI/2);
   place(H,-.65,-.83,0,1.86);place(M,-.8,-2.49,0,1.1);
  }
  if(k===13||k===14){place(D,.78,-3.59,.62);place(S,1.6,-3.59,.62)}
  if(k===16){place(A,2.21,-2.04,0,.33);place(B,3.02,-2.04,0,.32);place(P,1.56,-3.49,.62,-2.65)}
  if(high)place(D,.54,-3.23,.42,.29,1);
  if(k===24){place(D,.82,-3.6,.62);place(S,1.56,-3.48,.62)}
  if(k===27){
   const u=Math.max(0,Math.min(1,(t-.38)*4));
   place(P,0,-3.64,.62,-1.24*(1-u));
   place(D,.73*(1-u),-3.56+u*.97,.62-u*.41,1.36+u*1.78);place(S,0,-1.88)
  }
  if(k===8&&t>.65){
   const v=(t-.65)/.35;place(S,1.52-2.91*v,-3.42,.62)
  }
  if(k===32){place(D,.78,-2.97,.4,0,1);place(S,-.78,-2.97,.4,0,1)}
  if(walking){
   const u=entering?1-t:t;
   [H,A,B,M,S,D,P].forEach((m,i)=>{
    
    const side=[2.76,-3.41,3.41,-2.84,-.8,.8,0][i];
    const arrival=Math.max(0,Math.min(1,1-u*3));
    const dest=[-1.02,-1.16,-1.16,-2.08,-1.91,-1.91,-1.91][i];
    const aisle=m===A?-.69:m===B?.69:0;
    place(m,aisle+(side-aisle)*arrival,dest+(entering?10+i*.94:16-i*.94)*u,.026*Math.abs(Math.sin(26*t+i)),entering?0:Math.PI)
   });
  }
  hats.forEach(h=>h.visible=walking);lectern.visible=k===7||gospel;shoulders.visible=k>=15&&k<=24;
  lights.forEach(c=>c.visible=walking||gospel||k===10);
  host.visible=k===21;host.position.set(0,2.055+lift*.626,-4.28+lift*.232);
  chalice.visible=k>=14&&k<=28;
  chalice.position.set(k===21?.27:0,k===22?1.86+lift*.626:1.62,k===22?-4.28+lift*.232:-4.65);
  const carry=k===8&&t>.65;
  missal.position.set(carry?1.12-2.24*(t-.65)/.35:k>=9&&k<29?-1.12:1.12,carry?1.92:1.7,carry?-3.86:-4.59);
  thurible.visible=walking||k===10||k===2||k===15||high||gospel&&t<.19;
  const carrier=k===2||k===15?P:gospel?D:H;
  thurible.position.copy(carrier.localToWorld(new T.Vector3(.13,high?.74:1.27,-.39)));
  thurible.rotation.order='YXZ';thurible.rotation.y=carrier.rotation.y;
  thurible.rotation.x=walking?.15*Math.sin(t*32):1.2*Math.abs(Math.sin((high?beat*1.5:t*7)*Math.PI));
  const pos=thurible.localToWorld(new T.Vector3(0,-.61,0));
  smoke.forEach((p,i)=>{
   p.visible=thurible.visible&&!walking;
   const u=(t*5+i/12)%1;
   p.position.copy(pos);p.position.y+=u*1.14;p.position.x+=.16*Math.sin(8*u)*u;
   p.scale.setScalar(.054+.153*u);p.material.opacity=.1*(1-u)
  })
 }
 const names=['Celebrant','Deacon','Subdeacon','Acolyte','Acolyte','Thurifer','Master of ceremonies'].map(name=>{
  const n=document.createElement('span');n.textContent=name;document.querySelector('#names').append(n);return n
 });
 function labels(camera){
  const panel=document.querySelector('#names');if(panel.hidden)return;
  const used=[];
  all.forEach((m,i)=>{
   const el=names[i],pt=m.userData.body.localToWorld(new T.Vector3(0,2.04,0)).project(camera);
   el.hidden=Math.abs(pt.x)>.97||Math.abs(pt.y)>1||Math.abs(pt.z)>1;
   if(el.hidden)return;
   const x=Math.max(60,Math.min(panel.clientWidth-60,(pt.x+1)*panel.clientWidth/2));
   let y=(1-pt.y)*panel.clientHeight/2;
   while(used.some(([a,b])=>Math.abs(x-a)<104&&Math.abs(y-b)<24))y-=25;
   used.push([x,y]);el.style.left=x+'px';el.style.top=Math.max(20,y)+'px';
  })
 }
 return {views,pose,labels}
}
