const { chromium } = require(process.env.PW_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.env.ATRIUM_URL || 'http://127.0.0.1:8766/atrium.html';
(async () => {
  const browser = await chromium.launch({executablePath:process.env.PW_CHROME || undefined});
  try {
    const p = await browser.newPage({viewport:{width:1280,height:880}});
    p.setDefaultTimeout(7000);
    const errors=[], outside=[];
    p.on('pageerror',e=>errors.push(String(e)));
    p.on('response',r=>{if(!r.ok() && r.status()!==304)errors.push(r.url())});
    await p.route(/^https?:/, route=>{
      const url = route.request().url();
      if(new URL(url).origin !== new URL(base).origin) {
        outside.push(url);
        return route.abort();
      }
      return route.continue();
    });
    const go=async hash=>{ await p.goto(base+'#/'+hash); };
    await go('');
    await p.locator('.source-invite a').first().click();
    await p.waitForSelector('.source-list a, main .title');
    if(!await p.locator('.source-list').count()) throw Error(await p.locator('main').innerText());
    assert.equal(await p.locator('.source-list a').count(),11);
    if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
    await p.getByLabel('Filter sources').fill('DS 3074');
    await p.locator('a[href="#/reference/denz%3Aentry%2F1839"]').click();
    await p.waitForSelector('.source-record');
    assert.match(await p.locator('.source-record').innerText(),/DS 3074/);
    await go('reference/denz%3Aentry%2F53');
    const localSource = p.locator('a[href*="denzinger/sources/#/full/arles-314/arles-314.la"]');
    await localSource.waitFor();
    await localSource.click();
    await p.waitForSelector('article.ent');
    assert.match(await p.locator('article.ent').first().innerText(),/Concilium Arelatense/);
    await go('reference/denz%3Aentry%2F254');
    await p.getByText('External source (link only)',{exact:true}).waitFor();
    assert.equal(await p.locator('a[href*="denzinger/sources/#/full/lateran-649"]').count(),0);
    await go('reference/denz%3Aentry%2F160');
    await p.getByText('Matthew 16:18',{exact:true}).first().click();
    await p.waitForSelector('a[href="#/reference/denz%3Aentry%2F160"]');
    assert.match(await p.locator('h1').innerText(),/Matthew/i);
    await go('reference/lect%3Aday%2Fannun1');
    await p.getByText('Luke 1:5-25',{exact:false}).first().waitFor();
    await go('reference/quiz%3Aprompt%2F0');
    await p.locator('.source-record ol li').first().waitFor();
    await p.getByText('Take the assessment').click();
    const frame=p.frameLocator('iframe.quiz');
    await frame.locator('.start-btn').first().waitFor({state:'attached'});
    const quiz=p.frames().find(f=>f.url().includes('quiz.html'));
    await quiz.waitForFunction(()=>Object.keys(window.V11_PORTRAITS || {}).length>0);
    const verified = await quiz.evaluate(async () => {
      const entries = Object.values(window.V11_PORTRAITS);
      for (const {src} of entries) {
        const url = new URL(src, location.href);
        if (!src.startsWith('data:image/jpeg;base64,') && (url.origin !== location.origin || !url.pathname.endsWith('.jpg'))) throw Error('Unexpected portrait path');
        const img = new Image();
        img.src = src;
        await img.decode();
      }
      return entries.length;
    });
    assert(verified >= 104);
    await go('sources/bossuet');
    await p.waitForSelector('.source-list a');
    await p.locator('a[href*="bossuet%3Asection"]').first().click();
    await p.getByText('Read this section').click();
    await p.waitForFunction(()=>document.querySelector('.badge')?.innerText.toLowerCase().includes('matches'));
    await p.setViewportSize({width:390,height:840});
    for (const route of ['work/denz%3Adoc%2Farles-314','passage/denz%3Aentry%2F53','reference/denz%3Aentry%2F53']) {
      await go(route);
      await p.waitForSelector('.magisterial-source');
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route);
    }
    for (const group of ['bc','lect','quiz','denz','prdl','bossuet','fig']) {
      await go('sources/'+group);
      await p.waitForSelector(`.source-tabs a[aria-current][href="#/sources/${group}"]`);
      assert(await p.locator('.source-list a').count()>0);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),group);
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(outside,[]);
    console.log('Sources passed with all external requests blocked.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
