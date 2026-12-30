import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {eligible,volume} from '../dist/app/archive.js';
const bytes=Buffer.from('Opening notice\r\n<script>invalid()</script>\r\n✠');
const sha256=createHash('sha256').update(bytes).digest('hex');
const w={id:'work',title:'Text & title'};
const e={id:'test',label:'1900',source:'https://example.org/',rights:{basis:'pd-date',hosting:'hosted',statement:'US public domain'},text:{local:'texts/sample.txt',sha256}};
test('archive refuses missing evidence, link-only, and other rights bases',async()=>{
  for(const item of [{...e,source:''},{...e,rights:{...e.rights,hosting:'link-only'}},{...e,rights:{...e.rights,basis:'permission'}}]){
    assert.equal(eligible(item),false);
    await assert.rejects(volume([{e:item,w}]),/Invalid selection/);
  }
  await assert.rejects(volume(Array(13).fill({e,w})),/Invalid selection/);
});
test('archive preserves exact bytes for plain and compact editions and refuses corruption',async t=>{
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  for(const compact of [false,true]){
    globalThis.fetch=async()=>new Response(compact?gzipSync(bytes):bytes);
    const item=compact?{...e,text:{...e.text,compression:'gzip',originalBytes:bytes.length}}:e;
    const html=await (await volume([{w,e:item}])).text();
    assert(html.includes(bytes.toString('base64')));
    assert(html.includes(e.rights.statement)&&html.includes(sha256));
    assert(!html.includes('<script>'));
  }
  globalThis.fetch=async()=>new Response('corrupted');
  await assert.rejects(volume([{w,e}]),/Checksum mismatch/);
});
