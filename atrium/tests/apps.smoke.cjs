const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFile}=require('node:fs/promises');
const {chromium}=require(process.env.PW_MODULE||'playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.PW_CHROME||undefined});
  try{
    const p=await browser.newPage({viewport:{width:1320,height:900},acceptDownloads:true});
    p.setDefaultTimeout(10000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const base=process.env.ATRIUM_URL||'http://127.0.0.1:8766/atrium.html';
    await p.goto(base+'#/apps');
    await p.locator('.app-grid .app-card').first().waitFor();
    assert.equal(await p.locator('.app-card').count(),10);
    await p.locator('.app-card img').evaluateAll(images=>images.forEach(i=>i.loading='eager'));
    await p.waitForFunction(()=>Array.from(document.querySelectorAll('.app-card img')).every(i=>i.complete&&i.naturalWidth>0));
    assert(await p.locator('.app-card .app-credit').count()===10);
    await p.getByLabel('Find an application').fill('bossuet');
    assert.equal(await p.locator('.app-card').count(),1);
    await p.locator('.app-card [data-pin]').click();
    await p.getByLabel('Find an application').fill('');
    await p.getByLabel('My applications').check();
    assert.equal(await p.locator('.app-card').count(),1);
    await p.reload();
    await p.locator('.app-card').first().waitFor();
    assert.equal(await p.locator('.app-card').count(),1);
    await p.getByLabel('My applications').uncheck();
    await p.getByLabel('Category',{exact:true}).selectOption('Liturgy');
    assert.equal(await p.locator('.app-card').count(),2);
    await p.getByLabel('Category',{exact:true}).selectOption('');
    await p.setViewportSize({width:390,height:844});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.setViewportSize({width:1320,height:900});
    if(process.env.APP_SCREENSHOT)await p.screenshot({path:process.env.APP_SCREENSHOT,fullPage:true});
    for(const id of ['bc','denz','fig','bossuet','prdl','lect','quiz','vault']){
      await p.goto(base+'#/apps/'+id);
      await p.locator('[data-app="'+id+'"] .app-record').first().waitFor();
      assert.equal(await p.locator('.app-room h1').count(),1);
    }
    await p.goto(base+'#/apps/quiz');
    await p.locator('[data-app=quiz] .app-record').first().waitFor();
    await p.locator('[data-group]').selectOption('Question');
    await p.locator('.app-record [data-keep]').first().click();
    await p.locator('[data-kept]').check();
    assert.equal(await p.locator('.app-record').count(),1);
    await p.reload();
    await p.locator('.app-record').first().waitFor();
    assert.equal(await p.locator('.app-record').count(),1);
    await p.goto(base+'#/apps/prdl');
    await p.locator('[data-app=prdl] .app-record').first().waitFor();
    await p.locator('[data-group]').selectOption('Authors');
    assert(await p.locator('.app-record').count()>0);
    await p.goto(base+'#/apps/denz');
    await p.getByRole('searchbox',{name:'Search Eodem Sensu'}).fill('D 1');
    await p.locator('.app-room a[href*="entry%2F1"]').first().waitFor();
    await p.goto(base+'#/apps/vault');
    await p.locator('[data-app=vault] [data-edition]').first().waitFor();
    const first=p.locator('[data-app=vault] [data-download]').first();
    const editionId=await first.getAttribute('data-download');
    const expected=await p.evaluate(async id=>{
      const {D}=await import('./app/data.js');
      const {textUrl}=await import('./app/reader.js');
      const ed=D.cat.works.flatMap(w=>w.hosted).find(e=>e.id===id);
      return {url:textUrl(ed),hash:ed.text.sha256};
    },editionId);
    const downloadPromise=p.waitForEvent('download');
    await first.click();
    const download=await downloadPromise;
    assert.equal(createHash('sha256').update(await readFile(await download.path())).digest('hex'),expected.hash);
    await p.waitForFunction(()=>document.querySelector('[data-message]').textContent.includes('Verified edition downloaded'));
    await p.route(expected.url,route=>route.fulfill({status:200,contentType:'text/plain',body:'Checksum test fixture'}));
    await first.click();
    await p.waitForFunction(()=>document.querySelector('[data-message]').textContent.includes('Download refused: Checksum mismatch'));
    await p.unroute(expected.url);
    await p.locator('[data-edition]').nth(0).check();
    await p.locator('[data-edition]').nth(1).check();
    assert(await p.locator('[data-compare]').isEnabled());
    await p.locator('[data-compare]').click();
    await p.waitForURL(url=>url.hash==='#/desk');
    const desk=await p.evaluate(()=>JSON.parse(localStorage.getItem('atrium:desk')));
    assert(desk.left&&desk.right&&desk.left!==desk.right);
    for(const id of ['solemnis','hall']){
      await p.goto(base+'#/apps/'+id);
      await p.locator('.app-detail .acts a').first().waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log('App library storefront, mobile, persisted apps and prompts, filters, verified downloads, checksum refusal, comparison, and all product routes passed');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
