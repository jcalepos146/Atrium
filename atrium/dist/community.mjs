// Declarative links and catalog data only. No remote scripts or local package installation.
export function validate(entries){
  const ids=new Set(),repos=new Set();
  if(!Array.isArray(entries)||entries.length>200)throw Error('Invalid directory');
  for(const e of entries){
    if(!e||Object.keys(e).sort().join()!=='creator,feed,icon,id,name,repo,site'||
       !Object.values(e).every(v=>typeof v==='string'&&v.trim()&&v.length<=240)||
       !/^[a-z0-9-]{1,64}$/.test(e.id)||ids.has(e.id)||
       !/^[\w-]+\/[\w-][\w.-]*$/.test(e.repo)||
       repos.has(e.repo.toLowerCase())||!['aug','ben','thom','bern','jes'].includes(e.icon)||
       !['bibliotheca','atrium','link'].includes(e.feed))throw Error('Invalid application');
    const u=new URL(e.site);
    if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.'))throw Error('Invalid website');
    ids.add(e.id);repos.add(e.repo.toLowerCase());
  }
  return entries;
}
export function normalize(doc){
  if(!Array.isArray(doc?.works)||!doc.works.length||doc.works.length>10000)throw Error('Invalid works');
  const seen=new Set();
  return doc.works.filter(w=>!w.flagged&&!w.hidden&&!w.retired&&!w.withdrawn&&!/flagged|withdrawn|retired/i.test(w.reviewStatus||'')).map(w=>{
    if(typeof w.id!=='string'||!w.id.trim()||w.id.length>220||seen.has(w.id)||
       typeof w.title!=='string'||!w.title.trim()||w.title.length>600)throw Error('Invalid or duplicate work');
    seen.add(w.id);
    return {id:w.id,title:w.title,author:typeof w.author==='string'?w.author.slice(0,300):''};
  });
}
async function json(url){
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error('HTTP '+response.status);
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let size=0,body='';
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    if((size+=value.length)>8000000){await reader.cancel();throw Error('Feed too large');}
    body+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(body+decoder.decode());
}
export async function sync(entry,request=json){
  validate([entry]);
  if(entry.feed==='link')throw Error('No catalog feed');
  const {sha}=await request('https://api.github.com/repos/'+entry.repo+'/commits/HEAD');
  if(!/^[0-9a-f]{40}$/.test(sha))throw Error('Invalid revision');
  const path=entry.feed==='bibliotheca'?'data/library.json':'atrium-catalog.json';
  const works=normalize(await request('https://raw.githubusercontent.com/'+entry.repo+'/'+sha+'/'+path));
  if(!works.length)throw Error('No visible works');
  return {repo:entry.repo,sha,works};
}
function node(tag,text){
  const el=document.createElement(tag);el.textContent=text;return el;
}
function link(label,url){
  const a=node('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
}
export async function mount(root,desktop=false){
  try{
    const entries=validate(await json(new URL('community.json',import.meta.url)));
    for(const entry of entries){
      const box=document.createElement('section'),key='atrium:external:'+entry.repo;
      const icon=node('img','');icon.alt='';
      icon.src=new URL('app-art/'+entry.icon+'.jpg',import.meta.url);
      box.append(icon,link(entry.name,entry.site),node('span',' · '+entry.creator+' · '),link('Source','https://github.com/'+entry.repo));
      root.append(box);
      if(entry.feed==='link')continue;
      const btn=node('button',desktop?'Import snapshot':'Sync catalog'),status=node('p',''),q=node('input',''),ul=node('ul','');
      btn.className='btn';status.role='status';q.type='search';q.placeholder='Find an external work';q.setAttribute('aria-label','Search '+entry.name);
      const clear=node('button','Remove local index');clear.className='btn';
      box.append(btn,clear,status,q,ul);
      const more=node('button','Show more');
      more.className='btn';box.append(more);
      let data,limit=20;
      more.onclick=()=>{limit+=20;draw();};
      function draw(){
        more.hidden=true;q.hidden=clear.hidden=!data;ul.replaceChildren();
        if(!data)return;
        const term=q.value.toLowerCase(),hits=data.works.filter(w=>(w.title+' '+w.author).toLowerCase().includes(term));
        status.textContent=hits.length+' matches · '+data.works.length+' indexed · '+data.sha.slice(0,8)+' · '+Math.min(limit,hits.length)+' shown';
        more.hidden=hits.length<=limit;
        for(const w of hits.slice(0,limit)){
          const li=node('li',''),label=w.title+' · '+w.author;
          if(entry.feed==='bibliotheca')li.append(link(label,new URL('/#/work/'+encodeURIComponent(w.id),entry.site)));
          else li.textContent=label;
          ul.append(li);
        }
      }
      function accept(raw,save){
        if(raw.repo!==entry.repo||!(/^[a-f0-9]{40}$/).test(raw.sha))throw Error('Wrong repository or revision');
        const next={repo:raw.repo,sha:raw.sha,works:normalize(raw)};
        if(!next.works.length)throw Error('Empty catalog');
        if(save)localStorage.setItem(key,JSON.stringify(next));
        data=next;limit=20;q.value='';draw();
      }
      try{const s=localStorage.getItem(key);if(s)accept(JSON.parse(s),false);}catch{status.textContent='Stored index unavailable.'}
      draw();q.oninput=()=>{limit=20;draw();};
      clear.onclick=()=>{localStorage.removeItem(key);data=null;draw();status.textContent='Index removed.';};
      const input=node('input','');input.type='file';input.accept='.json';input.hidden=true;box.append(input);
      async function update(file){
        btn.disabled=clear.disabled=true;status.textContent='Checking catalog…';
        try{
          if(file?.size>8000000)throw Error('File too large');
          accept(file?JSON.parse(await file.text()):await sync(entry),true);
        }catch(err){status.textContent='Update failed. Previous index retained. '+err.message;}
        finally{btn.disabled=clear.disabled=false;input.value='';}
      }
      btn.onclick=()=>desktop?input.click():update();
      input.onchange=()=>{if(input.files.length)update(input.files[0]);};
      if(!desktop){
        const exportBtn=node('button','Export for desktop');exportBtn.className='btn';
        exportBtn.onclick=()=>{
          if(!data){status.textContent='Sync the catalog first.';return;}
          const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
          const a=node('a','');a.href=url;a.download=entry.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
        };box.append(exportBtn);
      }
    }
  }catch(err){root.textContent='Community directory unavailable. '+err.message;}
}
