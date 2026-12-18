import {validate,sync,normalize} from '../dist/community.mjs';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const entries=JSON.parse(await readFile(new URL('../dist/community.json',import.meta.url)));
const app=entries.find(e=>e.feed==='bibliotheca');
test('directory rejects duplicate IDs, script URLs, payment fields and invalid repository names',()=>{
  validate(entries);assert.throws(()=>validate([app,app]));
  for(const extra of [{site:'javascript:alert(1)'},{donation:'active'},{repo:'../bad'}])assert.throws(()=>validate([{...app,...extra}]));
});
test('fetch uses one pinned revision, removes flags and discards executable fields',async()=>{
  const sha='a'.repeat(40),calls=[];
  const data=await sync(app,async url=>{calls.push(url);return calls.length===1?{sha}:{works:[{id:'1',title:'Confessions',script:'bad'},{id:'2',flagged:true}]}});
  assert(calls[1].endsWith('/'+sha+'/data/library.json'));
  assert.deepEqual(data.works,[{id:'1',title:'Confessions',author:''}]);
  assert.throws(()=>normalize({works:[...data.works,...data.works]}));
  await assert.rejects(sync(app,async()=>({sha:'HEAD'})));
});
