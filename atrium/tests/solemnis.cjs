// Pass the staged chapel URL, including the trailing slash.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const url=process.argv[2],p=await browser.newPage({viewport:{width:1340,height:895}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(!r.url().startsWith(new URL('./../',url).href))errors.push(r.url())});
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  await p.addInitScript(()=>{
   window.players=[];
   window.Audio=class extends Audio{constructor(src){super(src);players.push(this)}};
  });
  await p.goto(url);
  await p.waitForSelector('#play:enabled');
  assert.equal(await p.locator('#chapters option').count(),34);
  assert.equal(await p.locator('#view option').count(),8);
  assert(await p.evaluate(()=>!!document.querySelector('canvas').getContext('webgl2')));
  await p.click('#save');
  await p.waitForFunction(()=>document.querySelector('#status').innerText.includes('Saved on'));
  await p.context().setOffline(true);
  await p.reload();
  await p.click('#play');
  await p.waitForFunction(()=>players.some(a=>!a.paused&&a.currentTime>.1));
  await p.click('#play');
  await p.click('#book');
  assert.match(await p.innerText('#latin'),/PUER/i);
  await p.selectOption('#view',{index:4});
  await p.selectOption('#chapters','19');
  await p.check('#identify');await p.click('#play');
  await p.waitForFunction(()=>players.filter(a=>!a.paused&&a.currentTime>.1).length===2);
  await p.click('#play');
  if(process.env.SCREEN)await p.screenshot({path:process.env.SCREEN});
  if(process.env.MISSAL){
   await p.setInputFiles('#files',['ordo.json','propers-1962.json'].map(n=>process.env.MISSAL+'/'+n));
   await p.waitForFunction(()=>document.querySelector('#notice').textContent.includes('loaded'));
   await p.selectOption('#chapters','21');
   assert.match(await p.innerText('#english'),/MY BODY/);
  }
  await p.setViewportSize({width:390,height:844});
  assert(await p.evaluate(()=>document.body.scrollWidth<=390));
  assert.deepEqual(errors,[]);
  console.log('Solemnis passed with offline reload, sound, guide, and mobile layout');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
