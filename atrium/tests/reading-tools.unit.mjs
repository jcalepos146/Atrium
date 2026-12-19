import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {runInNewContext} from 'node:vm';
import {blocks,chapterRows,readEdition,paragraphCitation,readerLink} from '../dist/reading-tools/parallel.mjs';

test('upstream search ranks exact titles and suggests misspellings',async()=>{
  const context={};
  runInNewContext(await readFile(new URL('../dist/reading-tools/upstream-search.js',import.meta.url),'utf8'),context);
  const list=[{t:'Martin',type:'Author'},{t:'Sacred Art',type:'Work'},{t:'Art',type:'Work'},{t:'Augustine',type:'Author'}];
  assert.equal(context.BCSearch.search(list,'art','all',20)[0].t,'Art');
  assert.equal(context.BCSearch.suggest(list,'augustne').t,'Augustine');
});
test('paragraph pairing rejects missing indices and yields the selected chapter',()=>{
  const map={pairs:[[[0],[1]],[[1],[0]],[[2],[2]]],refs:[[1,1],[1,2],[2,1]]};
  assert.deepEqual(chapterRows(map,2,['a','b','c'],['d','e','f']),[{ref:[2,1],english:[2],latin:[2]}]);
  assert.throws(()=>chapterRows(map,2,['a'],['b']),/paragraph index/);
  assert.throws(()=>chapterRows({pairs:[],refs:[[1,1]]},1,[],[]),/alignment/);
  assert.deepEqual(blocks('a\r\n\r\nb\n\nc'),['a','b','c']);
});
test('plain and compact payloads verify, damaged and link-only editions fail closed',async()=>{
  const text='first\n\nsecond',raw=Buffer.from(text),sha=createHash('sha256').update(raw).digest('hex');
  const ed={rights:{hosting:'hosted'},text:{local:'texts/test.txt',sha256:sha}};
  const base='https://example.test/Atrium/';
  const fetcher=body=>async()=>new Response(body);
  assert.deepEqual(await readEdition(ed,base,fetcher(raw)),['first','second']);
  const compact={...ed,text:{...ed.text,compression:'gzip',originalBytes:raw.length}};
  assert.deepEqual(await readEdition(compact,base,fetcher(gzipSync(raw))),['first','second']);
  await assert.rejects(readEdition(ed,base,fetcher('damaged')),/checksum/);
  await assert.rejects(readEdition({...ed,rights:{hosting:'linked'}},base,fetcher(raw)),/not verified/);
  await assert.rejects(readEdition({...compact,text:{...compact.text,originalBytes:1}},base,fetcher(gzipSync(raw))),/size/);
});
test('citations use Atrium paragraph deep links and preserve printing',()=>{
  const url=readerLink('https://example.test/Atrium/','bc:edition/test',7);
  assert.equal(url,'https://example.test/Atrium/#/read/bc%3Aedition%2Ftest/0/g7');
  const cite=paragraphCitation({author:'Author',title:'Title'},{label:'1909 printing',translator:'Translator'},'1:2',url);
  assert.match(cite,/Author\. Title\. Translated by Translator\. 1909 printing\. 1:2\. Atrium\./);
  assert.ok(cite.endsWith(url));
});
