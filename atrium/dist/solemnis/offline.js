// Cache only the public chapel. No user files, library searches, or other apps.
const prefix='atrium-solemnis-'+self.registration.scope+'-';
const version=prefix+'07.1';
const assets=['./','index.html','app.webmanifest','icon-192.png','icon-512.png','missal.css',
 'nativity.js','procession.js','temple.js','solemnis.js','../vendor/three.module.min.js',
 '../art.webp','schola/latin.json','schola/tracks.json'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(version);
 await cache.addAll(assets);
 const tracks=await (await cache.match('schola/tracks.json')).json();
 await cache.addAll(Object.keys(tracks).map(id=>'schola/'+id+'.mp3'));
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
 await clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET'||new URL(req.url).origin!==location.origin)return;
 e.respondWith((async()=>{
  const cache=await caches.open(version);
  const hit=await cache.match(req.url);
  if(!hit)return fetch(req);
  const range=req.headers.get('Range');
  if(!range)return hit;
  const bytes=/^bytes=(\d+)-(\d*)$/.exec(range);
  if(!bytes)return fetch(req);
  const body=await hit.blob(),first=Number(bytes[1]),last=Math.min(body.size-1,bytes[2]?Number(bytes[2]):Infinity);
  if(first>last)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+body.size}});
  return new Response(body.slice(first,last+1,body.type),{status:206,headers:{
   'Content-Range':'bytes '+first+'-'+last+'/'+body.size,
   'Content-Length':String(last+1-first),'Content-Type':body.type,'Accept-Ranges':'bytes'
  }});
 })());
});
