import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {apps,artwork,filterApps,searchRecords} from '../dist/app/app-catalog.js';
test('app metadata includes every route and attributed, packaged artwork',async()=>{
  assert.equal(apps.length,10);
  assert.equal(new Set(apps.map(a=>a.id)).size,apps.length);
  for(const app of apps){
    const credit=artwork[app.art];
    assert(credit?.author&&credit.license&&credit.source.startsWith('https://commons.wikimedia.org/wiki/File:'));
    const img=await readFile(new URL('../dist/app-art/'+app.art+'.webp',import.meta.url));
    assert.equal(img.toString('ascii',0,4),'RIFF');
    assert.equal(img.toString('ascii',8,12),'WEBP');
  }
});
test('storefront combines text, category, and favorite filters',()=>{
  assert.equal(filterApps('bossuet','',[]).length,1);
  assert.deepEqual(filterApps('','Liturgy',[]).map(a=>a.id),['lect','solemnis']);
  assert.deepEqual(filterApps('','',['fig'],true).map(a=>a.id),['fig']);
  assert.equal(filterApps('scripture','Liturgy',[]).length,0);
});
test('record filters respect terms, group, century, and natural sorting',()=>{
  const rows=[
    {title:'D 20',index:'d 20 grace',group:'Entries',year:1600},
    {title:'D 2',index:'d 2 grace',group:'Entries',year:1610},
    {title:'Work',index:'grace augustine',group:'Works',year:400},
    {title:'Unknown',index:'grace',group:'Works',year:null}
  ];
  assert.deepEqual(searchRecords(rows,'grace d','Entries','1600','title').map(r=>r.title),['D 2','D 20']);
  assert.deepEqual(searchRecords(rows,'grace','','','oldest').map(r=>r.title),['Work','D 20','D 2','Unknown']);
  assert.deepEqual(searchRecords(rows,'grace','','','newest').map(r=>r.title),['D 2','D 20','Work','Unknown']);
  assert.equal(searchRecords(rows,'grace augustine','','').length,1);
  assert.equal(searchRecords(rows,'grace','Works','1600').length,0);
});
