import {panel} from './panels.js';
import * as T from '../vendor/three.module.min.js';

// Painted plaster panels. The pigments and motifs are original to Atrium.
function fresco(g,w,h,bay){
  g.scale(w/512,h/512);
  g.fillStyle='#ffebc5';g.fillRect(0,0,512,512);
  g.translate(256,256);
  for(let j=0;j<4;j++){
    g.rotate(Math.PI/2);
    for(const [y,d,color] of [[0,6,'#8b412b'],[6,9,'#d8a750'],[15,3,'#614131'],[21,23,'#497777'],[45,5,'#af6236']]){
      g.fillStyle=color;g.fillRect(-256,y-256,512,d);
    }
    for(let i=-7;i<=7;i++){
      g.fillStyle='#f7ce80';g.beginPath();g.arc(i*30,-224,5,0,7);g.fill();
    }
    for(const s of [-1,1]){
      g.save();g.scale(s,1);
      g.strokeStyle='#a56036';g.lineWidth=4;g.beginPath();g.moveTo(0,-136);
      g.bezierCurveTo(84,-114,184,-244,185,-146);
      g.bezierCurveTo(185,-100,115,-109,145,-147);g.stroke();
      for(let k=0;k<7;k++){
        g.fillStyle=k%2?'#668878':'#b76543';
        g.beginPath();g.ellipse(20+15*k,-144-5*k,6,17,-.65,0,7);g.fill();
      }
      g.restore();
    }
  }
  for(const [r,color] of [[134,'#974933'],[128,'#efc675'],[121,'#643c28'],[116,['#71919c','#943f2c','#395657','#364b6e'][bay]]]){
    g.fillStyle=color;g.beginPath();g.arc(0,0,r,0,7);g.fill();
  }
  const petals=12+bay*4;
  for(let j=0;j<petals;j++){
    g.rotate(2*Math.PI/petals);g.fillStyle=j%2?'#d2a352':'#fff0c6';
    g.beginPath();g.moveTo(-10,15);g.lineTo(0,j%2?78:109);g.lineTo(10,15);g.fill();
  }
  g.fillStyle='#ae563a';g.beginPath();g.arc(0,0,32,0,7);g.fill();
}
export function salone({ultra,level,length,material,paint,mesh,block,trim,gold,stone,ink,light}){
  const vaults=Array.from({length:4},(_,i)=>material('white',paint(ultra?128:512,ultra?128:512,(...a)=>fresco(...a,i))));
  const panels=Array.from({length:6},(_,i)=>material('white',paint(ultra?48:level?256:128,ultra?192:level?1024:512,(...a)=>panel(...a,i))));
  const red=material('#a94534');
  // Each bay is the intersection of two elliptic barrels.
  const n=ultra?4:[10,18,28][level],points=[],uv=[],indices=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const u=2*i/n-1,v=2*j/n-1;
    points.push(3*u,2.3*Math.sqrt(Math.max(0,1-Math.min(u*u,v*v))),5*v);
    uv.push(i/n,j/n);
    const k=j*(n+1)+i;
    if(i*j)indices.push(k,k-1,k-n-2,k,k-n-2,k-n-1);
  }
  const vault=new T.BufferGeometry();
  vault.setAttribute('position',new T.Float32BufferAttribute(points,3));
  vault.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  vault.setIndex(indices);vault.computeVertexNormals();
  const rib=new T.TorusGeometry(3,.095,ultra?3:6,ultra?10:36,Math.PI);
  for(let z=0;z>=-length;z-=10){
    for(const x of [-3,3]){
      mesh(vault,vaults[(-z/10+(x>0?1:0))%4],x,6.95,z);
      const edge=mesh(rib,gold,x,6.95,z-5);
      edge.scale.y=.77;
    }
    if(z===-length)break;
    const p=z-5;
    const art=panels[-z/10%6];
    for(const s of [-1,1]){
      for(const [y,d,m] of [[3.91,.38,red],[4.03,.32,gold],[6.75,.36,trim],[6.85,.46,gold],[6.99,.52,red]]){
        block(m,s*5.91,y,p,d,.10,10);
      }
      if(level)for(let j=0;j<40;j++)block(stone,s*5.72,6.65,p-4.9+j*.25,.22,.14,.12);
    }
    block(stone,0,3.5,p,1,7,1);
    for(const [y,w,h,m] of [[.14,1.38,.28,trim],[.65,1.15,.8,red],[1.1,1.24,.13,gold],
      [5.9,1.13,.13,gold],[6.32,1.18,.7,red],[6.8,1.48,.28,trim],[7,1.62,.14,gold]]){
      block(m,0,y,p,w,h,w);
    }
    for(const s of [-1,1]){
      block(art,0,3.5,p+s*.51,.95,4.56,.016);
      block(art,s*.51,3.5,p,.016,4.56,.95);
      for(const t of [-1,1])block(red,s*.48,3.5,p+t*.48,.1,4.68,.1);
      for(const dz of [-2.5,2.5])for(const offset of [-1.77,1.77]){
        block(panels[(-z/10+(offset>0?2:1))%6],s*5.92,5.4,p+dz+offset,.06,2.7,.74);
      }
    }
    if(p-10>=-length){
      const span=mesh(rib,trim,0,6.95,p-5);
      span.rotation.y=Math.PI/2;span.scale.set(5/3,.77,1);
    }
  }
  const screen=material('white',paint(512,320,(g,w,h)=>{
    g.fillStyle='#12283b';g.fillRect(0,0,w,h);g.strokeStyle='#d9ba71';
    g.lineWidth=4;g.strokeRect(11,11,w-22,h-22);g.textAlign='center';
    g.fillStyle='#efca7f';g.font='32px Georgia';g.fillText('A T R I U M',256,78);
    g.font='bold 72px Georgia';g.fillStyle='white';g.fillText('Catalog',256,173);
    g.fillStyle='#efca7f';g.font='30px sans-serif';g.fillText('Search shelves  ›',256,254);
  }),true);
  const x=-2.15;
  block(ink,x,1.2,-2.69,.1,.59,.12);
  block(ink,x,1.55,-2.68,1.17,.76,.09);
  block(ink,x,.94,-2.53,.71,.045,.19);
  if(level)for(let i=0;i<12;i++)block(trim,x-.31+i*.056,.97,-2.53,.044,.013,.14);
  block(light,x+.52,1.19,-2.62,.03,.01,.02);
  return mesh(new T.PlaneGeometry(1.10,.68),screen,x,1.55,-2.629);
}
