import * as T from '../vendor/three.module.min.js';

// A visitor in a dark travelling cloak, seen over the shoulder.
export function visitor(scene){
  const group=new T.Group();
  scene.add(group);
  const cloak=new T.MeshLambertMaterial({color:0x28334c});
  const hair=new T.MeshLambertMaterial({color:0x39241f});
  const skin=new T.MeshLambertMaterial({color:0xbb8760});
  const trim=new T.MeshLambertMaterial({color:0xd1a357});
  function piece(geometry,m,x,y,z){
    const o=new T.Mesh(geometry,m);o.position.set(x,y,z);group.add(o);return o;
  }
  const tube=(top,base,h)=>new T.CylinderGeometry(top,base,h,16);
  piece(tube(.18,.32,1.14),cloak,0,.82,0).scale.z=.7;
  piece(tube(.12,.265,.22),cloak,0,1.34,0).scale.z=.68;
  piece(tube(.265,.27,.018),trim,0,1.23,0).scale.z=.68;
  piece(tube(.075,.08,.14),skin,0,1.49,0);
  piece(new T.SphereGeometry(.13,16,12),skin,0,1.61,0).scale.y=1.2;
  piece(new T.SphereGeometry(.144,16,12),hair,0,1.65,.023);
  const feet=[];
  for(const s of [-1,1]){
    piece(tube(.07,.09,.52),cloak,s*.21,1.07,0).rotation.z=s*.1;
    feet.push(piece(tube(.065,.068,.32),hair,s*.10,.16,0));
  }
  let phase=0;
  return {group,step(d){
    phase+=d*7;
    feet.forEach((o,i)=>o.position.z=(i?1:-1)*Math.sin(phase)*.12);
  },dispose(){
    group.children.forEach(o=>o.geometry.dispose());
    for(const m of [cloak,hair,skin,trim])m.dispose();
  }};
}
