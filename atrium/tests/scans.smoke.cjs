const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.PW_CHROME||undefined});
  try{
    const p=await b.newPage();
    p.setDefaultTimeout(15000);
    p.on('requestfailed',r=>console.log('Request failed',r.url(),r.failure()));
    await p.addInitScript(()=>{
      window.addEventListener('message',e=>{
        if(e.source===document.querySelector('#scan-frame iframe')?.contentWindow)window.previewed=e.data;
      });
    });
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    let calls=0;
    await p.context().route('https://www.googleapis.com/**',r=>{
      const id=r.request().url().split('/').pop();
      calls++;
      if(calls===1)return r.fulfill({status:429,body:''});
      return r.fulfill({json:{id,accessInfo:{embeddable:calls>2,viewability:calls===2?'NO_PAGES':'PARTIAL'}}});
    });
    await p.context().route('https://www.google.com/books/jsapi.js',r=>r.fulfill({
      contentType:'application/javascript',body:'window.google={books:{load(){},setOnLoadCallback(f){f()},DefaultViewer:class{constructor(el){this.el=el}load(id){this.el.textContent=id;parent.postMessage(this.el.textContent,"*")}}}}'
    }));
    for(const [n,id] of [['1391','5AADAAAAQAAJ'],['1118','j1MCAAAAQAAJ']]){
      await p.goto((process.env.ATRIUM_URL||'http://127.0.0.1:8766/atrium.html')+'#/work/prdl%3Atopic%2F'+n);
      await p.getByText('View scan options').click();
      await p.getByText('Open Google Books').waitFor();
      assert.equal(await p.getByText('Open Google Books').getAttribute('href'),'https://books.google.com/books?id='+id);
      const button=p.getByText('Check preview');
      if(n==='1391'){
        assert.equal(calls,0);
        await button.click();
        await p.getByText(/Could not check/).waitFor();
        await button.click();
        await p.getByText(/No embedded preview/).waitFor();
        assert.equal(await p.locator('iframe').count(),0);
      }else{
        await button.click();
        await p.locator('#scan-frame iframe').waitFor();
        await p.waitForFunction(id=>window.previewed==='https://books.google.com/books?id='+id+'&printsec=frontcover',id);
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Scan routes and simulated access checks passed');
  }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
