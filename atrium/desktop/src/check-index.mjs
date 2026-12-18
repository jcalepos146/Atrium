import fs from 'node:fs';
import assert from 'node:assert/strict';
import {paras,doctrines,fold} from '../client/scientia/match.mjs';
const json=f=>JSON.parse(fs.readFileSync('client/scientia/'+f+'.json','utf8'));
const {covered,docs}=json('meta'), refs=new Map();
for(const id of Object.keys(doctrines)) {
 const seen=new Set(),rows=json(id);
 for(const [key,i,level,term,text] of rows){
  const tag=key+'/'+i;assert(!seen.has(tag),tag);seen.add(tag);
  if(!refs.has(key))refs.set(key,[]);
  refs.get(key).push({i,level,term,text});
 }
 console.log(id,rows.length, new Set(rows.map(r=>r[0])).size);
}
const chunks=new Map();let count=0;
for(const [key,matches]of refs){
 const d=docs[key];let parts;
 if(d){
  if(!chunks.has(d.chunk))chunks.set(d.chunk,json('source-'+d.chunk));
  parts=chunks.get(d.chunk)[key];assert.equal(parts.length,d.n);
  if(d.chunk==='entries'||d.chunk==='latin')assert(fs.existsSync('projects/denzinger-main/dist/'+decodeURIComponent(d.url.slice(6))+'index.html'),key);
 }else{
  assert(covered.includes(key));parts=paras(fs.readFileSync('client/books/'+key+'.txt','utf8'))
 }
 for(const {i,level,term,text} of matches){
  assert(parts[i],key+'/'+i);
  assert(parts[i].includes(text.replace(/^…|…$/g,'')),key+'/'+i);
  if(level!==3)assert(fold(parts[i]).includes(term),key+'/'+i);
  count++;
 }
}
assert.equal(docs.d228a.author,'Pelagius I');assert.equal(docs.d228a.year,557);
console.log(count,'matches checked')
