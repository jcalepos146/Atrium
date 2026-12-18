import {unzipSync,strFromU8} from './fflate.js';
const base=location.origin+'/archivum/';
let ocrLoad;
async function recognize(canvas,lang,report){
 if(!ocrLoad)ocrLoad=new Promise((ok,fail)=>{
  const s=document.createElement('script');s.src=base+'tesseract.min.js';s.onload=ok;s.onerror=fail;document.head.append(s)
 });
 await ocrLoad;
 const worker=await Tesseract.createWorker(lang,1,{
  workerPath:base+'worker.min.js',workerBlobURL:false,corePath:base+'tesseract-core-lstm.wasm.js',
  langPath:base.slice(0,-1),gzip:false,cacheMethod:'none',
  logger:e=>{if(e.status==='recognizing text')report('OCR '+Math.round(e.progress*100)+'%')}
 });
 return worker
}
function epub(buf){
 let size=0,count=0;
 const files=unzipSync(buf,{filter:f=>{
  if(++count>12000)throw Error('Too many EPUB members.');
  if(!/\.(?:opf|xml|xhtml|html|htm)$/i.test(f.name))return false;
  if(f.originalSize>8*1024*1024||(size+=f.originalSize)>48*1024*1024)throw Error('EPUB text exceeds limits.');
  return true
 }});
 function xml(path){
  if(!files[path])throw Error('Missing EPUB file '+path);
  const doc=new DOMParser().parseFromString(strFromU8(files[path]),'application/xml');
  if(doc.querySelector('parsererror'))throw Error('Invalid EPUB package.');
  return doc
 }
 const path=xml('META-INF/container.xml').querySelector('rootfile')?.getAttribute('full-path');
 const opf=xml(path),manifest=new Map([...opf.querySelectorAll('manifest item')].map(n=>[n.id,n.getAttribute('href')]));
 const chapters=[];
 for(const item of opf.querySelectorAll('spine itemref')){
  const ref=manifest.get(item.getAttribute('idref'));
  if(!ref)throw Error('Incomplete EPUB spine.');
  const name=decodeURIComponent(new URL(ref,'https://book.invalid/'+path).pathname.slice(1));
  if(!files[name])throw Error('Missing or unsupported EPUB chapter '+name);
  const root=document.createElement('template');root.innerHTML=strFromU8(files[name]);
  const body=root.content;
  for(const el of body.querySelectorAll('style,script,svg,title,iframe,object,template,form'))el.remove();
  for(const el of body.querySelectorAll('p,section,div,h1,h2,h3,h4,h5,h6,br,li,tr')){
   if(/^H[1-6]$/.test(el.tagName))el.prepend('#'.repeat(+el.tagName[1])+' ');
   el.before('\n\n');el.after('\n\n')
  }
  const text=body.textContent.split(/\n\s*\n/).map(t=>t.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n\n');
  if(text)chapters.push(text)
 }
 if(!chapters.length)throw Error('No readable EPUB chapters. Use an unencrypted text edition.');
 return {Title:opf.getElementsByTagNameNS('*','title')[0]?.textContent,Author:opf.getElementsByTagNameNS('*','creator')[0]?.textContent,Kind:'application/epub+zip',Text:chapters.join('\n\n')}
}
async function pdf(buf){
 const lib=await import('./pdf.min.mjs');
 lib.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs';
 return lib.getDocument({data:buf.slice(),isEvalSupported:false,enableXfa:false,standardFontDataUrl:base+'standard_fonts/',cMapUrl:base+'cmaps/',cMapPacked:true}).promise
}
async function paint(doc,num,canvas){
 const page=await doc.getPage(num),v=page.getViewport({scale:1});
 const viewport=page.getViewport({scale:Math.min(3,2400/Math.max(v.width,v.height))});
 canvas.width=viewport.width;canvas.height=viewport.height;
 await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
}
export async function extract(file,buf,lang,report,cancel){
 if(/\.epub$/i.test(file.name))return epub(buf);
 let doc,worker;
 const canvas=document.createElement('canvas');
 async function scan(label){
  if(lang==='off')return '';
  worker||=await recognize(canvas,lang,msg=>report(label+' · '+msg));
  const {data}=await worker.recognize(canvas);return data.text.trim()
 }
 try{
  if(/\.pdf$/i.test(file.name)){
   doc=await pdf(buf);
   if(doc.numPages>2000)throw Error('Split this volume into fewer than 2,001 pages.');
   const pages=[];let words=0,ocr=0;
   for(let i=1;i<=doc.numPages;i++){
    if(cancel())throw Error('Conversion stopped.');
    const label='Page '+i+' of '+doc.numPages;report(label);
    const page=await doc.getPage(i);
    const tc=await page.getTextContent();
    let text=tc.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('').trim();
    let marker='';
    if(text.replace(/\s/g,'').length<12&&lang!=='off'){
     await paint(doc,i,canvas);const result=await scan(label);
     if(result){text=result;marker=' · OCR';ocr++}
    }
    words+=text.length;pages.push('## Page '+i+marker+'\n\n'+(text||'[No text extracted]'));page.cleanup();
   }
   if(!words)throw Error('No text extracted. Select an OCR language for scans.');
   const info=(await doc.getMetadata()).info;
   return {Kind:'application/pdf',Text:pages.join('\n\n'),Title:info.Title,Author:info.Author,report:doc.numPages+' pages, '+ocr+' processed with OCR.'}
  }
  const bitmap=await createImageBitmap(file);
  const scale=Math.min(1,3200/Math.max(bitmap.width,bitmap.height));
  canvas.width=bitmap.width*scale;canvas.height=bitmap.height*scale;
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  const text=await scan(file.name);if(!text)throw Error('Choose English or Latin OCR and check scan clarity.');
  return {Kind:file.type||'image/png',Text:text,report:'OCR transcription. Verify it against the image.'}
 }finally{if(worker)await worker.terminate();if(doc)await doc.destroy()}
}
export async function compare(buf,kind,parent){
 const wrap=document.createElement('div'),canvas=document.createElement('canvas');
 canvas.style.width='100%';parent.prepend(wrap);wrap.append(canvas);
 if(kind==='application/pdf'){
  const doc=await pdf(buf),label=document.createElement('label'),num=document.createElement('input');
  label.textContent='Scan page of '+doc.numPages;num.type='number';num.min=1;num.max=doc.numPages;num.value=1;
  wrap.prepend(label);label.append(num);
  num.onchange=async()=>{num.disabled=true;try{await paint(doc,Math.max(1,Math.min(doc.numPages,+num.value||1)),canvas)}finally{num.disabled=false}};
  await num.onchange()
 }else{
  const img=await createImageBitmap(new Blob([buf],{type:kind}));const s=Math.min(1,2400/Math.max(img.width,img.height));
  canvas.width=img.width*s;canvas.height=img.height*s;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close()
 }
}
