const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.ATRIUM_URL||'http://127.0.0.1:8766/index.html';
(async()=>{
  const b=await chromium.launch({executablePath:process.env.PW_CHROME||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const p=await b.newPage({serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    await p.route(/^https?:/,r=>{
      const url=new URL(r.request().url());
      if(url.origin!==new URL(base).origin){
        errors.push(url.origin);return r.abort();
      }
      return r.continue();
    });
    await p.goto(base+'#/sources');
    await p.waitForSelector('.source-list');
    const report=await p.evaluate(async()=>{
      const {D,archived,here}=await import('./app/data.js');
      const {textUrl}=await import('./app/reader.js');
      let texts=0;
      for(const work of D.cat.works)for(const ed of work.editions){
        if(ed.rights.hosting!=='hosted')continue;
        const res=await fetch(textUrl(ed));
        if(!res.ok)throw Error(ed.id);
        const hash=await crypto.subtle.digest('SHA-256',await res.arrayBuffer());
        if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==ed.text.sha256)
          throw Error('Bad checksum '+ed.id);
        texts++;
      }
      const privateBuild=!!document.querySelector('meta[name="atrium-private"]');
      const index=privateBuild?await (await fetch(here('private/index.json'))).json():{};
      const records=Object.keys(index);
      const routes=[...D.cat.works.map(w=>['work',w.id]),...D.cat.cases.map(c=>['case',c.id]),
        ...D.passages.map(([id])=>['passage',id]),...D.cat.traditions.map(t=>['tradition',t.id]),...D.cat.apps.map(a=>['app',a.id]),['credits','']];
      for(const [kind,id] of routes){
        history.replaceState(null,'','#/'+kind+'/'+encodeURIComponent(id));
        window.dispatchEvent(new HashChangeEvent('hashchange'));
        await Promise.resolve();
        if(['Not found','Error'].includes(document.title.split(' · ')[0]))throw Error(kind+' '+id);
        for(const a of document.querySelectorAll('a[href]'))if(archived(a.getAttribute('href')))
          throw Error('Retired link on '+id+' '+a.href);
      }
      return {texts,routes:routes.length,privateBuild,records:records.length,
        samples:['denz:entry/','denz:doc/','denz:work/','lect:book/','fig:book/'].map(k=>records.find(x=>x.startsWith(k)))};
    });
    assert(report.texts>=167);
    if(process.env.PRIVATE_BUILD)assert(report.privateBuild&&report.records>=3872);
    else assert(!report.privateBuild);
    if(report.privateBuild)for(const id of report.samples){
      assert(id);
      await p.goto(base+'#/reference/'+encodeURIComponent(id));
      await p.waitForFunction(key=>document.querySelector('.source-record')?.innerText.includes(key)&&
        document.querySelector('.source-body p')?.textContent.length>0,id);
    }
    await p.goto(base+'#/read/bc%3Aedition%2Fpg-3296/1');
    await p.waitForSelector('.text p');assert.match(await p.innerText('.badge'),/matches/i);
    await p.goto(base+'#/assessment');
    await p.frameLocator('iframe.quiz').locator('.start-btn').first().waitFor({state:'attached'});
    await p.goto(base+'#/hall/ultra');await p.waitForSelector('canvas[data-instances]');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({texts:report.texts,routes:report.routes,privateRecords:report.records,externalRequests:0}));
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
