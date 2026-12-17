// Six original landscape panels, in a common painted architectural frame.
export function panel(g,w,h,bay){
  g.scale(w/240,h/960);
  const accent=['#8c3427','#2d5957','#805431','#37576b','#883e39','#50405b'][bay];
  function rect(color,x,y,width,height){
    g.fillStyle=color;g.fillRect(x,y,width,height);
  }
  function oval(color,x,y,rx,ry){
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*Math.PI);g.fill();
  }
  for(const [gap,color] of [[0,'#4f291c'],[4,'#ce9949'],[9,accent],[21,'#efca84'],[26,'#683924'],[30,'#f2dcad']])
    rect(color,gap,gap,240-gap*2,960-gap*2);
  for(const x of [15,225])for(let y=30;y<950;y+=30)oval('#ffe2a0',x,y,3,6);
  g.save();g.beginPath();g.arc(120,240,80,Math.PI,2*Math.PI);
  g.lineTo(200,710);g.lineTo(40,710);g.clip();
  const sky=g.createLinearGradient(0,150,0,680);
  sky.addColorStop(0,'#4c8092');sky.addColorStop(.72,'#fce2ad');sky.addColorStop(1,'#b07855');
  rect(sky,40,140,160,580);oval('#fff0bd',78+bay*13,267,24,24);
  for(let i=0;i<10;i++){
    const x=((i*67+bay*31)%180)+24,y=320+Math.sin(i+bay)*55;
    oval('#ffffff65',x,y,36,7);oval('#ffffff65',x+8,y-6,19,9);
  }
  for(let i=0;i<4;i++){
    g.fillStyle=['#a9a993','#868d7a','#596e60','#435240'][i];
    g.beginPath();g.moveTo(30,720);
    for(let x=30;x<=214;x+=4)g.lineTo(x,475+42*i+24*Math.sin(x/35+bay+i));
    g.lineTo(214,720);g.fill();
  }
  for(let i=0;i<6;i++){
    const x=43+i*28,y=544-((i*37+bay*23)%76);
    rect('#c99060',x,y,23,82);rect('#efcb91',x,y,16,82);oval('#95492f',x+11,y,12,10);
    for(let j=0;j<3;j++)rect('#574335',x+6,y+12+j*18,4,9);
  }
  for(const x of [57,179,191]){
    const tall=72+25*Math.cos(bay+x);
    rect('#693f21',x,585,4,110);oval('#223e35',x,560,10,tall);
    oval('#486042',x-3,540,5,tall*.78);
  }
  for(let i=0;i<4;i++)rect(i%2?'#bb8452':'#f7ce89',34,660+i*12,172,12);
  g.restore();
  for(const x of [41,199]){
    rect('#986338',x-4,240,8,470);rect('#ffd993',x-3,240,3,470);
  }
  for(const y of [98,837]){
    oval(accent,120,y,67,50);oval('#dfb566',120,y,58,43);oval(accent,120,y,53,40);
    g.fillStyle='#ffecc1';g.font='bold 34px Georgia';g.textAlign='center';
    g.fillText(y===98?['I','II','III','IV','V','VI'][bay]:['Α','Β','Γ','Δ','Ε','Ζ'][bay],120,y+12);
  }
  for(let i=0;i<3;i++)rect(i===1?accent:'#ba8a41',40,741+i*8,160,7);
}
