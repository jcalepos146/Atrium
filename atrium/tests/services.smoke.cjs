const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.ATRIUM_URL||'http://127.0.0.1:8766/index.html';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.PW_CHROME||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({serviceWorkers:'block'});const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error('Page error:',e.message)});
  await p.route(/^https?:/,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  async function open(path){let r=await p.goto(new URL(path,base).href);assert.equal(r.status(),200);assert.equal(new URL(p.url()).origin,new URL(base).origin);}
  await open('lectionarium/');
  await p.locator('#sanctuary .san-tile').first().waitFor();
  await p.getByRole('button',{name:'Switch to the classic view'}).click();
  await p.locator('#tab-day').click();
  await p.waitForFunction(()=>document.querySelector('#cdOut')?.innerText.trim().length>100);
  await p.locator('#tab-office').click();
  assert(await p.locator('#office').isVisible());
  await open('cantus/');
  await p.locator('#type').selectOption('all');
  await p.waitForFunction(()=>document.querySelector('#track')?.options.length>0);
  await open('denzinger/');
  await p.waitForFunction(()=>document.querySelector('#view')?.innerText.length>200 && !document.querySelector('#boot'));
  await open('denzinger/sources/');
  await p.waitForFunction(()=>document.body.innerText.includes('Source Library'));
  const cat=await p.evaluate(async()=>await(await fetch('data/catalog.json')).json());
  assert(cat.complete.full>=51);
  const source=await p.evaluate(async()=>await(await fetch('data/full/clement-corinthians.en.json')).json());
  assert(source.paragraphs.length>65);
  for(const path of ['dogmatica/','research/','progress/']){
   await open('denzinger/'+path);
   await p.waitForFunction(()=>document.body.innerText.length>500);
  }
  await p.goto(base+'#/apps/denz');
  await p.getByRole('link',{name:'Atlas readings',exact:true}).click();
  await p.locator('#results article').first().waitFor();
  await p.locator('#query').fill('patrologiaecursu0084mign');
  const elvira=p.locator('#results a[href="../#/read/denz%3Aedition%2Felvira-0"]');
  await elvira.click();
  await p.waitForSelector('.text p');
  assert.match(await p.innerText('.badge'),/matches/i);
  await open('atlas/readings.html');
  await p.locator('#results article').first().waitFor();
  await p.locator('#type').selectOption('entries');
  await p.locator('#results a[href*="#graph?node="]').first().waitFor();
  await open('bibliotheca/');
  await p.waitForFunction(()=>document.body.innerText.length>300);
  assert.match(await p.title(),/Bibliotheca/i);
  await p.getByRole('link',{name:'Browse the refreshed Bibliotheca corpus in Atrium'}).waitFor();
  for(const id of ['bc:edition/ebible-dra-matthew','bc:edition/ebible-dra-matthew-la','bc:edition/ia-oftheloveofgod-nb']){
   await p.goto(base+'#/read/'+encodeURIComponent(id));
   await p.waitForSelector('.text p');
   assert.match(await p.innerText('.badge'),/matches/i);
  }
  await p.goto(new URL('bibliotheca/#/work/confessions',base).href);
  await p.waitForFunction(()=>document.querySelector('#main')?.innerText.includes('Confessions'));
  await p.goto(base+'#/apps/disputatio');await p.locator('#sa-question').fill('Test local draft');
  await p.goto(base+'#/apps/repetitio');await p.locator('#sa-form').waitFor();
  await p.goto(base+'#/apps/chronicon');await p.locator('#sa-years li').first().waitFor();
  await p.goto(base+'#/apps/scientia');await p.locator('#scientia-search').waitFor();
  await p.goto(base+'#/apps/scriptorium');await p.locator('#arc-file').setInputFiles({name:'test.txt',mimeType:'text/plain',buffer:Buffer.from('Local text fixture')});
  await p.getByText('Local text fixture',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('Original service routes and study tools tested with off-origin requests blocked.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
