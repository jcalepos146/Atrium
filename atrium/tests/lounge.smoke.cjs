const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.PW_CHROME||undefined,
    args:process.env.SOFTWARE_GL?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
  try{
    const p=await browser.newPage({viewport:{width:1320,height:740}});
    p.setDefaultTimeout(7500);
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    await p.addInitScript(()=>{
      window.pad={mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]});
    });
    async function tap(i){
      await p.evaluate(async i=>{
        const wait=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        pad.buttons[i].pressed=true;await wait();
        pad.buttons[i].pressed=false;await wait();
      },i);
    }
    const base=process.env.ATRIUM_URL||'http://127.0.0.1:8766/atrium.html';
    await p.goto(base+'#/lounge');
    await p.waitForSelector('[data-mode="ultra"]:focus');
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.locator(':focus').getAttribute('data-mode'),'retro');
    await tap(14);
    await p.waitForSelector('[data-mode="ultra"]:focus');
    await tap(0);
    const hall=p.locator('canvas[data-profile="ultra"][data-instances]');
    await hall.waitFor();
    assert(await hall.evaluate(c=>c.width<=352&&c.height<=216));
    console.log('WebGL preference',await hall.getAttribute('data-power'));
    await p.evaluate(()=>pad.axes[0]=1);
    await p.waitForFunction(()=>Number(document.querySelector('canvas').dataset.walkX)>-1);
    await p.evaluate(()=>pad.axes[0]=0);
    await tap(5);
    await p.waitForFunction(()=>document.querySelector('canvas').dataset.target);
    await tap(0);
    await p.locator('.ah-ring').waitFor();
    await tap(1);
    await tap(2);
    await p.getByLabel('Search the catalog').waitFor();
    await tap(1);await tap(1);
    await p.waitForSelector('[data-mode="ultra"]:focus');
    assert.equal(await hall.count(),0);
    await p.locator('#tv-home').click();
    await p.goto(base);
    await p.waitForSelector('.tv');
    await p.setViewportSize({width:390,height:840});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.keyboard.press('Escape');
    await p.waitForSelector('.front');
    assert.deepEqual(errors,[]);
    console.log('Lounge smoke passed');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
