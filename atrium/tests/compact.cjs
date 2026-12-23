const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
const {createHash}=require('node:crypto');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.PW_CHROME||undefined});
  try{
    const page=await browser.newPage();
    const base=process.env.ATRIUM_URL;
    const id='bc:edition/pg-3296';
    await page.goto(base+'#/read/'+encodeURIComponent(id)+'/2');
    await page.waitForSelector('#reader .text');
    const info=await page.evaluate(async id=>{
      const {findEdition,textUrl}=await import('./app/reader.js');
      const {work,edition}=findEdition(id);
      return {work:work.id,url:textUrl(edition),sha:edition.text.sha256};
    },id);
    assert(info.url.endsWith('/books/'+info.sha+'.gz'));
    await page.goto(base+'#/shelves');
    await page.waitForSelector('.shelf-spine');
    await page.getByRole('searchbox',{name:'Find a volume'}).fill('Confessions');
    await page.locator('[data-spine="'+id+'"]').click();
    await page.locator('#shelf-selection a[href^="#/volume/"]').click();
    await page.waitForSelector('.volume-text p');
    assert.match(await page.innerText('.badge'),/matches/i);
    await page.goto(base+'#/work/'+encodeURIComponent(info.work));
    const pending=page.waitForEvent('download');
    await page.locator('[data-original="'+id+'"]').click();
    const file=await pending;
    assert(file.suggestedFilename().endsWith('.txt'));
    assert.equal(createHash('sha256').update(await readFile(await file.path())).digest('hex'),info.sha);
    await page.route(info.url,r=>r.fulfill({body:Buffer.from([31,139,8,1])}));
    await page.goto(base+'#/volume/'+encodeURIComponent(id)+'/2');
    await page.reload();
    await page.waitForSelector('#reader .empty');
    assert.equal(await page.locator('#reader .text').count(),0);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
