const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.ATRIUM_URL||'http://127.0.0.1:8766/index.html';
(async()=>{
  const b=await chromium.launch({executablePath:process.env.PW_CHROME||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const p=await b.newPage({serviceWorkers:'block'});
    const errors=[];
    let legacyRequests=0;
    p.on('request',r=>{if(r.url().endsWith('/data/legacy.json'))legacyRequests++;});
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
    assert.equal(legacyRequests,0);
    await p.goto(base+'#w-confessions');
    await p.waitForURL(url=>url.hash.startsWith('#/work/'));
    assert.equal(legacyRequests,1);
    await p.goto(base+'#/sources');
    await p.waitForSelector('.source-list');
    const report=await p.evaluate(async()=>{
      const {D,archived,here}=await import('./app/data.js');
      const {verifiedBytes}=await import('./app/reader.js');
      const indexMeta=await (await fetch(here('data/search/meta.json'))).json();
      let texts=0;
      for(const work of D.cat.works)for(const ed of work.editions){
        if(ed.rights.hosting!=='hosted')continue;
        if(indexMeta.sha256[indexMeta.editions.indexOf(ed.id)]!==ed.text.sha256)throw Error('Missing index '+ed.id);
        const hash=await crypto.subtle.digest('SHA-256',await verifiedBytes(ed));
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
    assert(report.texts>=288);
    await p.goto(base+'#/apps');
    await p.waitForSelector('.app-store');
    assert.equal(await p.locator('.app-card').count(),10);
    for(const id of ['denz','lect','fig','authors','prdl','bc','quiz','vault']){
      await p.goto(base+'#/apps/'+id);
      await p.waitForSelector('[data-app="'+id+'"] .rec a');
      if(id==='lect')await p.waitForSelector('.app-room a[href*="lect%3Aday"]');
      if(id==='quiz')await p.waitForSelector('.app-room a[href*="quiz%3Aprompt"]');
      if(id==='denz'){
        await p.getByRole('searchbox',{name:'Search Eodem Sensu'}).fill('D 1');
        await p.waitForSelector('.app-room a[href*="entry%2F1"]');
      }
    }
    await p.goto(base+'#/apps/denz');
    await p.waitForSelector('[data-app="denz"]');
    for(const source of ['prdl','denz','fig']){
      const key=await p.evaluate(async s=>{
        const {D}=await import('./app/data.js');
        return D.cat.works.find(w=>w.source===s&&w.hosted.length).hosted[0].id;
      },source);
      await p.goto(base+'#/read/'+encodeURIComponent(key));
      await p.waitForSelector('.text p');
      await p.waitForSelector('.badge');
      assert.match(await p.innerText('.badge'),/matches/i);
      await p.goto(base+'#/apps');
      await p.waitForSelector('.app-store');
    }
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
    // The third library view is available with all original origins blocked, in the staged public library.
    await p.goto(base+'#/shelves');
    await p.waitForSelector('.shelf-spine');
    await p.getByRole('searchbox',{name:'Find a volume'}).fill('Confessions');
    const volumeId='bc:edition/pg-3296';
    const spine=p.locator('[data-spine="'+volumeId+'"]');
    await spine.click();
    assert.equal(await spine.getAttribute('aria-pressed'),'true');
    await p.locator('#shelf-selection a[href^="#/volume/"]').click();
    await p.waitForSelector('.volume-text .leaf-body p');
    assert.match(await p.innerText('.badge'),/matches/i);
    const section=await p.evaluate(async id=>{
      const {findEdition,loadText}=await import('./app/reader.js');
      const {paginate}=await import('./app/book-layout.js');
      const t=await loadText(findEdition(id).edition);
      return t.sections.findIndex(s=>paginate(s.paras).length>=3);
    },volumeId);
    assert(section>=0);
    await p.goto(base+'#/volume/'+encodeURIComponent(volumeId)+'/'+section);
    await p.waitForSelector('.volume-text p');
    const first=await p.locator('.volume-text p').first().getAttribute('id');
    const original=await p.evaluate(async id=>{
      const {findEdition,loadText}=await import('./app/reader.js');
      const t=await loadText(findEdition(id).edition);
      return [...document.querySelectorAll('.volume-text p')].every(x=>x.textContent===t.paras[Number(x.id.slice(1))]);
    },volumeId);
    assert(original);
    await p.locator('[data-volume-next]').click();
    await p.waitForFunction(old=>document.querySelector('.volume-text p')?.id!==old,first);
    const second=await p.locator('.volume-text p').first().getAttribute('id');
    await p.getByLabel('Paper',{exact:true}).selectOption('night');
    await p.getByLabel('Text size').selectOption('large');
    assert.equal(await p.locator('.volume-text').getAttribute('data-paper'),'night');
    await p.goto(base+'#/shelves');
    await p.waitForSelector('.shelf-spine');
    await p.goto(base+'#/volume/'+encodeURIComponent(volumeId));
    await p.waitForSelector('.volume-text p');
    assert.equal(await p.locator('.volume-text p').first().getAttribute('id'),second);
    assert.equal(await p.locator('.volume-text').getAttribute('data-size'),'large');
    // Check selection/annotation round trip on the same original section and paragraph anchor.
    await p.evaluate(()=>{
      const el=document.querySelector('.volume-text p');
      const range=document.createRange(); range.setStart(el.firstChild,0); range.setEnd(el.firstChild,Math.min(20,el.textContent.length));
      const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
      el.closest('article').dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
    });
    await p.locator('.notepop input').fill('immersive reader annotation');
    await p.locator('.notepop button').click();
    await p.waitForSelector('.volume-text p.noted');
    assert.equal(await p.locator('.volume-text p').first().getAttribute('id'),second);
    await p.goto(base+'#/mine/notes'); await p.waitForSelector('.notes .note');
    assert.match(await p.innerText('.notes'),/immersive reader annotation/);
    await p.setViewportSize({width:390,height:844});
    await p.goto(base+'#/shelves'); await p.waitForSelector('.shelf-spine');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.goto(base+'#/volume/'+encodeURIComponent(volumeId));
    await p.waitForSelector('.volume-text p');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    for(const width of [320,390]){
      await p.setViewportSize({width,height:844});
      for(const style of ['bibtex','ris','chicago']){
        await p.locator('[data-cite="'+style+'"]').click();
        assert(await p.locator('pre.cite').evaluate(el=>el.scrollWidth<=el.clientWidth+1),style);
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),style+' at '+width);
      }
    }
    await p.setViewportSize({width:1280,height:900});
    const linked=await p.evaluate(async()=>{
      const {D}=await import('./app/data.js');
      return D.cat.works.flatMap(w=>w.editions).find(e=>e.rights.hosting==='link')?.id;
    });
    assert(linked);
    await p.goto(base+'#/volume/'+encodeURIComponent(linked));
    await p.waitForSelector('#reader .empty');
    assert.match(await p.innerText('#reader'),/not hosted/i);
    assert.equal(await p.locator('.volume-text').count(),0);
    await p.goto(base+'#/assessment');
    await p.frameLocator('iframe.quiz').locator('.start-btn').first().waitFor({state:'attached'});
    await p.goto(base+'#/hall/ultra');await p.waitForSelector('canvas[data-instances]');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({texts:report.texts,routes:report.routes,privateRecords:report.records,externalRequests:0}));
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
