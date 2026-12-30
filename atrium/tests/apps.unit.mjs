import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {apps,artwork,filterApps,searchRecords} from '../dist/app/app-catalog.js';
test('app metadata includes every route and attributed, packaged artwork',async()=>{
  assert.equal(apps.length,13);
  assert.equal(new Set(apps.map(a=>a.id)).size,apps.length);
  for(const app of apps){
    const credit=artwork[app.art];
    assert(credit?.author&&credit.license&&credit.source.startsWith('https://commons.wikimedia.org/wiki/File:'));
    if(['aug','ben','bern','fran','thom','jes'].includes(app.art)){
      const jpeg=await readFile(new URL('../dist/app-art/'+app.art+'.jpg',import.meta.url));
      assert.equal(jpeg.readUInt16BE(0),0xffd8);continue;
    }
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

test('existing source layer loads the checked-in catalog and all application source groups',async()=>{
  const {D,load}=await import('../dist/app/data.js');
  const {sourceRows}=await import('../dist/app/sources.js');
  const oldLocation=globalThis.location;
  const oldFetch=globalThis.fetch,oldStorage=globalThis.localStorage,oldDocument=globalThis.document;
  globalThis.localStorage={getItem(){return null;},setItem(){}};
  globalThis.document={querySelector(){return null;}};
  globalThis.fetch=async url=>{
    try{return new Response(await readFile(new URL(url)),{status:200});}
    catch{return new Response('',{status:404});}
  };
  try{
    await load();
    const rows=await sourceRows();
    assert(D.cat.works.length>500);
    assert(D.cat.persons.length>500);
    assert(rows.size>4000);
    const groups=new Set([...rows.values()].map(r=>r.source));
    for(const group of ['bc','denz','fig','lect','bossuet','prdl','quiz'])assert(groups.has(group),group);
    const {library}=await import('../dist/app/apps.js');
    for(const id of [...apps.map(a=>a.id),'bossuet']){
      globalThis.location={hash:'#/apps/'+id};
      const fields=new Map();
      const root={addEventListener(){},querySelector(selector){
        if(!fields.has(selector))fields.set(selector,{children:[],querySelectorAll(){return [];},value:'',addEventListener(){},focus(){}});
        return fields.get(selector);
      }};
      globalThis.document.querySelector=()=>root;
      let html;
      await library(id,(_,content)=>{html=content;});
      assert(html.includes('data-app="'+(id==='bossuet'?'authors':id)+'"'),id);
      if(id==='academia'){
        assert.equal((fields.get('ul').innerHTML.match(/author-/g)||[]).length,6);
        assert.equal(filterApps('Schola','',[])[0].id,'academia');
        continue;
      }
      if(id==='prayer'){
        assert.equal((html.match(/data-guide=/g)||[]).length,6);
        continue;
      }
      if(id==='archive'){
        assert.match(fields.get('ul').innerHTML,/Source and rights/);
        continue;
      }
      if(['solemnis','hall'].includes(id))continue;
      assert.match(fields.get('ul').innerHTML,/app-record/,id);
      if(id==='bossuet')assert.match(fields.get('ul').innerHTML,/Bossuet/);
      const search=fields.get('input[type=search]');
      search.value='zzzzmissingrecord';search.oninput();
      assert.match(fields.get('ul').innerHTML,/No matching/);
      fields.get('[data-clear]').onclick();
      assert.match(fields.get('ul').innerHTML,/app-record/);
    }
  }finally{
    if(oldLocation===undefined)delete globalThis.location;else globalThis.location=oldLocation;
    globalThis.fetch=oldFetch;
    if(oldStorage===undefined)delete globalThis.localStorage;else globalThis.localStorage=oldStorage;
    if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;
  }
});

test('full application launch paths are distinct from catalog routes',()=>{
  const byId=new Map(apps.map(a=>[a.id,a]));
  assert.equal(byId.get('authors').launch,'Bossuet-Rule-of-Faith-and-Grace/reader.html');
  assert.equal(byId.get('quiz').launch,'#/assessment');
  for(const [id,route] of [['bc','bibliotheca/'],['denz','denzinger/'],['lect','lectionarium/']]){
    const a=byId.get(id);
    assert.equal(a.launch,route);
    assert.match(a.launchLabel,/^Launch/);
    assert.match(a.availability,/Original/);
  }
  for(const id of ['fig','prdl']){
    const a=byId.get(id);
    assert.equal(a.launchLabel,'Browse catalog');
    assert.match(a.availability,/Catalog/);
  }
});
