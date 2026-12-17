import * as T from '../vendor/three.module.min.js';

// A visitor in a dark travelling cloak, seen over the shoulder.
export function visitor(scene,ultra=false){
  const group=new T.Group();
  scene.add(group);
  const cloak=new T.MeshLambertMaterial({color:0x28334c});
  const hair=new T.MeshLambertMaterial({color:0x39241f});
  const skin=new T.MeshLambertMaterial({color:0xbb8760});
  const trim=new T.MeshLambertMaterial({color:0xd1a357});
  function piece(geometry,m,x,y,z){
    const o=new T.Mesh(geometry,m);o.position.set(x,y,z);group.add(o);return o;
  }
  const tube=(top,base,h)=>new T.CylinderGeometry(top,base,h,ultra?6:16);
  piece(tube(.18,.32,1.14),cloak,0,.82,0).scale.z=.7;
  piece(tube(.12,.265,.22),cloak,0,1.34,0).scale.z=.68;
  piece(tube(.265,.27,.018),trim,0,1.23,0).scale.z=.68;
  piece(tube(.075,.08,.14),skin,0,1.49,0);
  piece(new T.SphereGeometry(.13,ultra?7:16,ultra?5:12),skin,0,1.61,0).scale.y=1.2;
  piece(new T.SphereGeometry(.144,ultra?7:16,ultra?5:12),hair,0,1.65,.023);
  // Layered collar, pleats, and a cross-body satchel.
  piece(tube(.105,.19,.09),trim,0,1.42,0).scale.z=.76;
  piece(tube(.11,.17,.08),cloak,0,1.434,0).scale.z=.76;
  for(let j=-3;!ultra&&j<=3;j++){
    const t=j*.38;
    const fold=piece(tube(.028,.065,1.02),cloak,.21*Math.sin(t),.79,.136*Math.cos(t));
    fold.rotation.z=.14*Math.sin(t);fold.rotation.x=-.09*Math.cos(t);
  }
  piece(new T.BoxGeometry(.035,.72,.035),hair,0,1.1,.183).rotation.z=.59;
  piece(new T.BoxGeometry(.28,.22,.11),hair,.18,.79,.194);
  piece(new T.BoxGeometry(.04,.05,.025),trim,.18,.81,.254);
  const feet=[],arms=[];
  for(const s of [-1,1]){
    const arm=piece(tube(.07,.085,.51),cloak,s*.21,1.07,0);
    arm.rotation.z=s*.1;
    const hand=piece(new T.SphereGeometry(.056,10,8),skin,s*.24,.79,0);
    arms.push({arm,hand});
    feet.push(piece(tube(.065,.068,.32),hair,s*.10,.16,0));
  }
  let phase=0;
  return {group,step(d){
    phase+=d*7;
    arms.forEach(({arm,hand},i)=>{
      const swing=(i?1:-1)*Math.sin(phase)*.31;
      arm.rotation.x=swing;arm.position.z=-.25*Math.sin(swing);
      hand.position.z=-.53*Math.sin(swing);
    });
    feet.forEach((o,i)=>o.position.z=(i?1:-1)*Math.sin(phase)*.12);
  },dispose(){
    group.children.forEach(o=>o.geometry.dispose());
    for(const m of [cloak,hair,skin,trim])m.dispose();
  }};
}
