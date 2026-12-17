const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {chromium} = require('playwright');
const {once} = require('node:events');
const dist = path.resolve(__dirname, '../dist');
const catalog = JSON.parse(fs.readFileSync(path.join(dist, 'data/catalog.json')));
const works = code => catalog.works.filter(w => code==='RES' ? !w.collections.length : w.collections.includes(code));
const width = 1100, height = 760;

async function checkCases(p) {
  const state = await p.locator('canvas').evaluate(c => ({...c.dataset}));
  const codes = state.cases.split(',');
  assert(codes.length && codes.length < catalog.collections.length);
  assert.equal(+state.instances, codes.reduce((n,c) => n + works(c).length,0));
  return codes;
}

async function run() {
  const server = spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1','--directory',dist],
    {stdio:['ignore','pipe','inherit']});
  let browser;
  try {
    const [msg] = await once(server.stdout,'data');
    const port = /port ([0-9]+)/.exec(String(msg))[1];
    browser = await chromium.launch({
      executablePath:process.env.CHROMIUM_PATH || undefined,
      args:process.env.SOFTWARE_GL ? ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] : []
    });
    console.log('Chromium',browser.version());
    for (const quality of ['low','medium','high','retro','ultra']) {
      const p = await browser.newPage({viewport:{width,height},hasTouch:true,
        reducedMotion:quality==='low'?'reduce':'no-preference'});
      const errors=[],logs=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.on('console',m=>{
        if(m.type()==='error')errors.push(m.text());
        if(m.type()==='log')logs.push(m.text());
      });
      await p.goto('http://127.0.0.1:'+port+'/hall/dev.html?quality='+quality);
      await p.waitForSelector('canvas[data-instances]');
      const canvas=p.locator('canvas');
      const start=await checkCases(p);
      assert(start.includes('A'));
      assert.equal(await p.locator('select').first().locator('option').count(),
        catalog.collections.filter(c=>works(c.code).length).length+Number(works("RES").length>0));
      const info=await canvas.evaluate(c=>{
        const gl=window.testContext=c.getContext('webgl2');
        return [gl.drawingBufferWidth,gl.drawingBufferHeight,gl.isContextLost()];
      });
      assert(info[0]>0 && info[1]>0 && !info[2]);
      console.log(quality,info);
      await p.screenshot({path:path.join(process.env.HALL_SHOTS||require('node:os').tmpdir(),'hall-'+quality+'.png')});
      if(quality==='low'){
        await canvas.focus();
        await p.keyboard.down('a');
        await p.waitForFunction(()=>Number(document.querySelector('canvas').dataset.walkX)<-4.77);
        await p.keyboard.up('a');
        assert(+await canvas.getAttribute('data-walk-x')>=-4.9);
        await p.reload();
        await p.waitForSelector('canvas[data-instances]');
        await canvas.evaluate(c=>{window.testContext=c.getContext('webgl2')});
        await p.touchscreen.tap(280,490);
        const search=p.getByLabel('Search the catalog');
        await search.fill('990.1.01',{timeout:3500});
        await p.locator('.ah-results button').first().click();
        await p.waitForFunction(()=>document.querySelector('canvas').dataset.cases.includes('RES'));
        await checkCases(p);
        await p.getByText('Shelf wheel').click();
        assert.equal(await p.locator('.ah-ring button').count(),6);
        await p.getByText('Next six').click();
        assert.equal(await p.locator('.ah-ring button').first().innerText(),'7');
        await p.keyboard.press('Escape');
        await p.getByLabel('Collection',{exact:true}).selectOption('col:A');
      }
      if(quality==='high'){
        await p.getByText('Third person').click();
        await p.waitForSelector('canvas[data-view="third"]');
        await p.getByText('First person').click();
        await p.waitForSelector('canvas[data-view="first"]');
        await canvas.press('h');
        assert.equal(await p.locator('.ah-nav').isVisible(),false);
        await canvas.press('h');
        await canvas.press('c');
        await p.getByLabel('Search the catalog').fill('Milton Paradise 1750');
        await p.locator('.ah-results button').first().click();
        await p.waitForFunction(()=>document.querySelector('canvas').dataset.target);
        assert.match(await p.getByLabel('Book',{exact:true}).locator('option:checked').textContent(),/Creation/);
        await p.getByLabel('Collection',{exact:true}).selectOption('col:A');
      }
      await canvas.focus();
      if(quality==='retro'||quality==='ultra'){
        if(quality==='ultra')assert(info[0]<=352&&info[1]<=216);
        assert(info[0]<=560 && info[1]<=384);
        await canvas.press('r');
        await p.waitForFunction(()=>document.querySelector('canvas').width>560);
        await canvas.press('r');
        await p.waitForFunction(()=>document.querySelector('canvas').width<=560);
      }
      if(['medium','retro','ultra'].includes(quality)){
        await p.keyboard.down('w');
        const stats=await p.evaluate(()=>new Promise(resolve=>{
          const intervals=[];
          let start,prev;
          requestAnimationFrame(function step(t){
            if(prev!==undefined)intervals.push(t-prev);
            start??=t;prev=t;
            if(t-start<10000)return requestAnimationFrame(step);
            intervals.sort((a,b)=>a-b);
            resolve({elapsed:t-start,frames:intervals.length,mean:(t-start)/intervals.length,
              p95:intervals[Math.floor(intervals.length*.95)],fps:1000*intervals.length/(t-start)});
          });
        }));
        await p.keyboard.up('w');
        console.log(quality,'moving',stats);
        await p.waitForFunction(w=>document.querySelector('canvas').width===w,info[0]);
        await p.waitForFunction(()=>!document.querySelector('canvas').dataset.cases.includes('A'));
        await checkCases(p);
      }
      await p.keyboard.press(']');
      await p.waitForFunction(()=>document.querySelector('canvas').dataset.cases.includes('B'));
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      // Aim just left of center at the first spine in the two-book B case.
      const target=[width/2-15,height/2-20];
      if(quality==='low')await p.touchscreen.tap(...target);
      else await p.mouse.click(...target);
      const dialog=p.locator('dialog[open]');
      await dialog.waitFor({timeout:4000});
      assert.equal(await p.locator('.ah-ring button').count(),2);
      await p.locator('.ah-ring button').first().click();
      const work=works('B')[0];
      assert.equal(await dialog.locator('h2').textContent(),work.title);
      assert.equal(await dialog.getByText('Read',{exact:true}).count(),0);
      await dialog.getByText('Open record').click();
      await p.keyboard.press('Escape');
      await p.keyboard.press('[');
      const readable=works('A').find(w=>w.editions.some(e=>e.rights.hosting==='hosted'));
      const edition=readable.editions.find(e=>e.rights.hosting==='hosted');
      const books=p.getByLabel('Book',{exact:true});
      await books.selectOption(readable.id);
      await books.press('Enter');
      assert.equal(await dialog.locator('h2').textContent(),readable.title);
      assert((await dialog.textContent()).includes(edition.rights.statement));
      await dialog.getByText('Read',{exact:true}).first().click();
      await p.keyboard.press('Escape');
      await p.getByLabel('Collection',{exact:true}).selectOption('col:X');
      await p.waitForFunction(()=>document.querySelector('canvas').dataset.cases.includes('X'));
      assert(!(await checkCases(p)).includes('A'));
      assert(logs.includes('openWork '+work.id));
      assert(logs.includes('openReader '+edition.id));
      await p.evaluate(()=>{window.hall.unmount();window.hall.unmount();});
      await p.waitForFunction(()=>window.testContext.isContextLost());
      assert.equal(await canvas.count(),0);
      assert.deepEqual(errors,[]);
      await p.close();
    }
    console.log('Hall smoke passed');
  } finally {
    server.kill();
    if(browser)await browser.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
