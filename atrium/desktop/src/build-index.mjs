// Run from the desktop folder after assembling the private projects.
import fs from 'node:fs';
import {paras,scan,doctrines} from '../client/scientia/match.mjs';
const read=f=>fs.readFileSync(f,'utf8'),json=f=>JSON.parse(read(f)),write=(name,data)=>fs.writeFileSync('client/scientia/'+name+'.json',JSON.stringify(data));
const index=Object.fromEntries(Object.keys(doctrines).map(k=>[k,[]]));
const covered=[],docs={},chunks={};let number=0;
function add(id,parts,meta){
 if(meta){docs[id]={...meta,n:parts.length};(chunks[meta.chunk]??={})[id]=parts}
 number+=parts.length;
 parts.forEach((p,i)=>scan(p,(k,level,term,offset)=>{
 const start=Math.max(0,offset-110);
 index[k].push([id,i,level,term,(start?'…':'')+p.slice(start,start+320)+(p.length>start+320?'…':'')])
 }))
}
for(const w of json('client/data/catalog.json').works)for(const e of w.editions){
 const h=e.text?.sha256;if(!h||covered.includes(h))continue;
 covered.push(h);add(h,paras(read('client/books/'+h+'.txt')))
}
const dir='projects/denzinger-main/dist/',denz=f=>json(dir+f);
const latin=denz('data/latin.json'),records=new Map();
for(const r of denz('data/documents.json').records)for(const id of r.entryIds||[])records.set(String(id),r);
for(const e of denz('data/entries.json')){
 const id=e.id,r=records.get(id);
 const meta={title:'D '+id+' · '+(e.topic||r?.title||e.era),author:e.era||r?.issuer,year:e.yearExact?e.year:null,dateKind:' · entry date',tradition:'Denzinger collection',url:new URL(e.url).pathname,chunk:'entries'};
 add('d'+id,e.text,meta);
 if(typeof latin[id]==='string')add('l'+id,paras(latin[id]),{...meta,title:meta.title+' · Latin',chunk:'latin'})
}
const catalog=denz('sources/data/catalog.json');
for(const folder of ['full','ocr']){
 const path='sources/data/'+folder+'/';
 for(const file of fs.readdirSync(dir+path).filter(f=>f.endsWith('.json'))){
 const d=denz(path+file),r=catalog.docs.find(r=>r.id===d.doc),slug=file.slice(0,-5);
 const meta=folder==='full'?{title:d.edition||r?.title,author:r?.issuer,year:r?.yearExact?r.year:null,url:'/denz/sources/#/full/'+d.doc+'/'+slug+'/'}:
 {title:d.seriesTitle+' · '+d.volume+' · Uncorrected OCR',year:d.year,url:'https://archive.org/details/'+d.ia};
 add(folder+slug,d.paragraphs||d.pages,{...meta,tradition:'Denzinger collection',chunk:folder})
 }}
const lect='projects/LECTIONARIUM-main/';
function collect(item,out){
 if(typeof item==='string'){if(item.length>=15&&!/^https?:/.test(item))out.push(item)}
 else if(item&&typeof item==='object')Object.values(item).forEach(v=>collect(v,out))
}
for(const file of fs.readdirSync(lect+'data').filter(f=>f.endsWith('.json'))){
 const out=[];collect(json(lect+'data/'+file),out);
 add('rite'+file,out,{title:'Lectionarium · '+file.slice(0,-5),chunk:'rites',url:'/lect/'})
}
for(const version of ['kj','cv','dr'])for(const file of fs.readdirSync(lect+'bible/'+version).filter(f=>f.endsWith('.json'))){
 const books=json(lect+'bible/'+version+'/'+file);
 for(const [book,chapters] of Object.entries(books)){
 if(!Array.isArray(chapters))continue;
 const lines=[];chapters.forEach((c,i)=>c.forEach((v,j)=>{if(v)lines.push(book+' '+(i+1)+':'+(j+1)+' · '+v)}));
 if(['Rom','Eph','John'].includes(book))lines.forEach((v,i)=>{
 const passage=v.split(' · ')[0];
 if(/^(Rom (8:2[89]|8:30|9:(1[0-9]|2[0-4]))|Eph 1:([3456]|11)|John 6:(37|44|65))$/.test(passage)&&!index.predestination.some(x=>x[0]===version+book&&x[1]===i)) index.predestination.push([version+book,i,3,passage,v])
 });
 add(version+book,lines,{title:'Lectionarium · '+version.toUpperCase()+' · '+book,chunk:version,url:'/lect/',tradition:'Scripture'})
 }}
const quiz=read('projects/Definitive-Catholic-Theology-Quiz-main/index.html');
const questions=JSON.parse(quiz.split('const QUESTIONS = ')[1].split(/\n\];/)[0]+'\n]');
questions.forEach((q,i)=>add('q'+i,[q.text,...q.options.map(o=>o[0])],{title:'Quiz · Question '+(i+1)+' and possible answers',chunk:'quiz',url:'/quiz/'}));
for(const [name,chunk] of Object.entries(chunks))write('source-'+name,chunk);

index.predestination=index.predestination.filter((x,i,a)=>x[2]!==3||!a.some(y=>y[0]===x[0]&&y[1]===x[1]&&y[2]!==3));for(const [id,list] of Object.entries(index)){write(id,list);console.log(id,list.length)};write('meta',{covered,docs,number});console.log(number,covered.length,Object.keys(docs).length)
