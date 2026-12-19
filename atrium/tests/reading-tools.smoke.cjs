const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.ATRIUM_URL||'http://127.0.0.1:8766/index.html';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.PW_CHROME||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({serviceWorkers:'block'}), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/^https?:/,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  const response=await p.goto(new URL('reading-tools/',base).href); assert.equal(response.status(),200);
  await p.waitForFunction(()=>document.querySelector('#book')?.options.length===73);
  await p.locator('#query').fill('Augustine');await p.getByRole('button',{name:'Search',exact:true}).click();
  assert(await p.locator('#results li').count()>0);
  await p.locator('#contents-book').selectOption('bc:edition/pg-130-r2');
  await p.locator('#contents-open').click();
  await p.waitForFunction(()=>document.querySelector('#contents-list')?.children.length===9);
  await p.locator('#book').selectOption('bc:edition/ebible-dra-john');
  await p.locator('#chapter').selectOption('1');await p.locator('#open').click();
  await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Both text checksums match'));
  assert(await p.locator('.verse').count()>10);
  await p.locator('.verse details summary').first().click();
  assert.match(await p.locator('.verse details p').first().innerText(),/Atrium\./);
  const link=await p.locator('.verse a').first().getAttribute('href');
  assert.match(link,/#\/read\/bc%3Aedition%2Febible-dra-john\/0\/g\d+/);
  const zip=await p.request.get(new URL('reading-tools/corresponding-source.zip',base).href);assert.equal(zip.status(),200);
  assert.equal((await zip.body()).subarray(0,2).toString(),'PK');
  assert.deepEqual(errors,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
