const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.PW_CHROME||undefined,
    args:process.env.SOFTWARE_GL?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
  try{
    const p=await browser.newPage({viewport:{width:1100,height:760}});
    p.setDefaultTimeout(7000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto((process.env.ATRIUM_URL||'http://127.0.0.1:8766/atrium.html')+'#/hall/retro');
    await p.waitForSelector('.ah-pixel canvas[data-cases]',{timeout:10000});
    const canvas=p.locator('.ah-pixel canvas');
    assert(await canvas.evaluate(c=>c.width<=560&&c.height<=384));
    await canvas.press('c');
    await p.getByLabel('Search the catalog').fill('Milton Paradise 1750');
    await p.locator('.ah-results button').first().click();
    await p.getByText('Shelf wheel',{exact:true}).click();
    await p.locator('.ah-title').last().hover();
    await p.getByText('Inspect selection',{exact:true}).click();
    await p.getByText('Open record',{exact:true}).click();
    await p.getByText('View scan options').click();
    await p.getByText('Check preview').waitFor();
    assert(p.url().endsWith('#/scan/j1MCAAAAQAAJ'));
    assert.equal(await canvas.count(),0);
    assert.deepEqual(errors,[]);
    console.log('Retro hall to Milton scan passed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
