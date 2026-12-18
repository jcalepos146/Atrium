global.window=global;global.localStorage={getItem:()=>null};
require('../client/cantus/music.js');
const c=require('../projects/LECTIONARIUM-main/chant.json');
const music={};
for(const id of [...Object.values(c.map['1962|Sancti/12-25m3|0']).flat(),c.credo.III,...Object.values(c.kyriale.VIII.ids)]){
 const src=c.chants[id];
 let g=src.g;
 if(id===1184){
  const phrases=g.replace('(c3)','').split('(::)').filter(x=>x.trim());
  g='(c3) '+phrases.map((x,i)=>(x.replace(/<i>i+j[.]<[/]i>/g,'')+' (::) ').repeat([3,3,2,1][i])).join('');
 }
 const s=LectMusic.parseGabc(g);
 music[id]={name:src.i,lyrics:s.map(x=>x.text),...LectMusic.chantEvents(s,1, -3)};
}
 const words={};
 for(const id of Object.keys(music)){
  const a=music[id],lines=[];let phrase='';
  a.lyrics.forEach((text,i)=>{
   if(!phrase)lines.push([+a.sylTimes[i][0].toFixed(2),'']);
   phrase+=text.replaceAll('*','');
   lines.at(-1)[1]=phrase.trim().replace(/ +/g,' ');
   if((phrase.length>12&&/[.,:;!?]$/.test(text))||(phrase.length>35&&a.lyrics[i+1]?.startsWith(' ')))phrase='';
  });
  words[id]=lines.filter(x=>x[1]);
 }
 require('fs').writeFileSync('client/cantus/schola/latin.json',JSON.stringify(words));
 console.log(JSON.stringify(music))
