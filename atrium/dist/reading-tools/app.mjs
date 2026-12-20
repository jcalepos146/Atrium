// SPDX-License-Identifier: AGPL-3.0-or-later
import { readEdition, chapterRows, readerLink, paragraphCitation } from './parallel.mjs';
const base=new URL('../',location.href), $=id=>document.getElementById(id);
const json=async path=>{const response=await fetch(new URL(path,base));if(!response.ok)throw Error('Cannot load '+path);return response.json();};
const link=(label,url)=>{const a=document.createElement('a');a.textContent=label;a.href=url;return a;};
const add=(parent,name,content)=>{const node=document.createElement(name);if(content!==undefined)node.textContent=content;parent.append(node);return node;};
let catalog, entries, pairs, byEdition, selection=0, contentsGeneration=0, chapterMap, speechText='';
function stopSpeech(){if('speechSynthesis' in globalThis)speechSynthesis.cancel();}
function hideChapter(){stopSpeech();$('chapter-actions').hidden=true;speechText='';}
const localVoice=()=>globalThis.speechSynthesis?.getVoices().find(v=>v.localService&&/^en(?:-|$)/i.test(v.lang));
function updateVoice(){ $('listen').disabled=!localVoice(); }
$('print').onclick=()=>window.print();
$('stop').onclick=()=>{stopSpeech();$('speech-status').textContent='Stopped.';};
$('listen').onclick=()=>{
  const voice=localVoice();if(!voice||!speechText)return;
  stopSpeech();
  const u=new SpeechSynthesisUtterance(speechText);u.voice=voice;u.lang=voice.lang;
  u.onend=()=>{$('speech-status').textContent='Finished.';};
  u.onerror=()=>{$('speech-status').textContent='On-device speech is unavailable.';};
  speechSynthesis.speak(u);$('speech-status').textContent='Reading with an on-device voice.';
};
globalThis.speechSynthesis?.addEventListener('voiceschanged',updateVoice);
updateVoice();
async function renderContents(){
  const generation=++contentsGeneration, list=$('contents-list'); list.replaceChildren();
  $('contents-status').textContent='Checking the edition text…';
  try{
    const row=chapterMap.rows.find(r=>r[0]===$('contents-book').value), item=byEdition.get(row?.[0]);
    if(!item||item.edition.text.sha256!==row[1])throw Error('Chapter map does not match this edition');
    const text=await readEdition(item.edition,base);
    if(generation!==contentsGeneration)return;
    for(const [i,[start,end,heading]] of row[2].entries()){
      if(start<0||end>=text.length||end<start)throw Error('Invalid chapter range');
      const title=heading!==null&&text[heading]?.length<=100?text[heading].replace(/\s+/g,' '):'Section '+(i+1);
      const li=add(list,'li');li.append(link(title,readerLink(base,item.edition.id,start)));
      add(li,'span',' · paragraphs '+(start+1)+' to '+(end+1));
    }
    $('contents-status').textContent=row[2].length+' verified chapter or section links.';
  }catch(e){if(generation===contentsGeneration){list.replaceChildren();$('contents-status').textContent='Cannot display contents: '+e.message;}}
}
function runSearch(q){
  const results=$('results');results.replaceChildren();
  const hits=globalThis.BCSearch.search(entries,q,'all',100);
  $('search-status').textContent=hits.length?hits.length+(hits.length===100?' or more':'')+' matches':'No matching works or authors.';
  if(!hits.length){
    const suggest=globalThis.BCSearch.suggest(entries,q);
    if(suggest){const b=add($('search-status'),'button','Did you mean '+suggest.t+'?');b.type='button';b.onclick=()=>{$('query').value=suggest.t;runSearch(suggest.t);};}
  }
  for(const item of hits){const li=add(results,'li');li.append(link(item.t,new URL(item.route,base)));if(item.s)add(li,'span',' · '+item.s);}
}
function chooseChapter(){
  const item=pairs.find(p=>p.english===$('book').value);
  $('chapter').replaceChildren();
  if(item)for(const c of item.chapters){const o=add($('chapter'),'option',String(c));o.value=c;}
  $('chapter').disabled=$('open').disabled=!item;
}
async function render(){
  const generation=++selection;hideChapter();
  $('verses').replaceChildren();$('editions').replaceChildren();$('status').textContent='Checking both edition files…';
  const row=pairs.find(p=>p.english===$('book').value), chapter=Number($('chapter').value);
  try {
    if(!row)throw Error('No book selected');
    const en=byEdition.get(row.english),la=byEdition.get(row.latin);
    if(!en||!la||en.edition.text.sha256!==row.englishSha||la.edition.text.sha256!==row.latinSha)throw Error('Alignment does not match the current catalog');
    const [map,english,latin]=await Promise.all([json('data/reading-alignment/'+row.file),readEdition(en.edition,base),readEdition(la.edition,base)]);
    if(generation!==selection)return;
    if(map.englishSha!==row.englishSha||map.latinSha!==row.latinSha)throw Error('Alignment identity mismatch');
    const rows=chapterRows(map,chapter,english,latin);
    if(!rows.length)throw Error('No aligned passages in this chapter');
    for(const item of [en,la]){
      const d=add($('editions'),'div');add(d,'strong',item.edition.label);add(d,'p',item.edition.rights.statement);d.append(link('Edition and source notices',new URL('#/work/'+encodeURIComponent(item.work.id),base)));
    }
    for(const r of rows){
      const div=add($('verses'),'article');div.className='verse';div.id='v'+r.ref.join('-');
      const reference=r.ref.join(':');add(div,'strong',reference);
      for(const [item,indices,paragraphs,lang] of [[en,r.english,english,'en'],[la,r.latin,latin,'la']]){
        const cell=add(div,'div');cell.lang=lang;
        for(const n of indices){add(cell,'p',paragraphs[n]);const url=readerLink(base,item.edition.id,n);const p=add(cell,'div');p.append(link('Reader paragraph '+(n+1),url));const citation=add(cell,'details');add(citation,'summary','Citation');add(citation,'p',paragraphCitation(item.work,item.edition,reference,url));}
      }
    }
    $('status').textContent=rows.length+' aligned passages. Both text checksums match. Only aligned blocks are displayed; the individual editions include all source notices and unaligned text.';
    speechText=rows.flatMap(r=>r.english.map(n=>english[n])).join(' ');$('chapter-actions').hidden=false;updateVoice();
    const hash=new URLSearchParams({book:row.english,chapter:String(chapter)});history.replaceState(null,'','#'+hash);
  }catch(e){if(generation===selection)$('status').textContent='Cannot display alignment: '+e.message;}
}
try{
  [catalog,pairs,chapterMap]=await Promise.all([json('data/catalog.json'),json('data/reading-alignment/index.json'),json('reading-tools/chapter-map.json')]);
  byEdition=new Map(catalog.works.flatMap(work=>work.editions.map(edition=>[edition.id,{work,edition}])));
  const works=catalog.works.filter(w=>w.source==='bc');
  entries=[...works.map(w=>({t:w.title,s:w.author||'',x:[w.title,w.author,w.category].join(' '),type:'Work',route:'#/work/'+encodeURIComponent(w.id)})),
    ...catalog.persons.filter(p=>p.source==='bc').map(p=>({t:p.name,s:works.filter(w=>w.personIds.includes(p.id)).length+' works',type:'Author',route:'#/person/'+encodeURIComponent(p.id)}))];
  for(const row of pairs){const o=add($('book'),'option',byEdition.get(row.english).work.title);o.value=row.english;}
  $('book').disabled=false;
  for(const row of [...chapterMap.rows].sort((a,b)=>byEdition.get(a[0]).work.title.localeCompare(byEdition.get(b[0]).work.title))){
    const item=byEdition.get(row[0]),o=add($('contents-book'),'option',item.work.title+' · '+item.edition.label);o.value=row[0];
  }
  $('contents-book').disabled=$('contents-open').disabled=false;
  $('contents-book').onchange=()=>{++contentsGeneration;$('contents-list').replaceChildren();$('contents-status').textContent='Show the selected edition contents.';};
  $('contents-form').onsubmit=ev=>{ev.preventDefault();renderContents();};
  $('search').onsubmit=ev=>{ev.preventDefault();runSearch($('query').value);};
  $('book').onchange=()=>{++selection;hideChapter();$('verses').replaceChildren();$('editions').replaceChildren();chooseChapter();$('status').textContent='Choose a chapter and read.';};
  $('chapter').onchange=()=>{++selection;hideChapter();$('verses').replaceChildren();$('editions').replaceChildren();$('status').textContent='Read the selected chapter.';};
  $('parallel').onsubmit=ev=>{ev.preventDefault();render();};
  const params=new URLSearchParams(location.hash.slice(1));if(pairs.some(p=>p.english===params.get('book')))$('book').value=params.get('book');
  chooseChapter();
  if([...$('chapter').options].some(o=>o.value===params.get('chapter'))){$('chapter').value=params.get('chapter');await render();}
  else $('status').textContent=pairs.length+' checked book pairs available.';
}catch(e){$('status').textContent='Cannot load reading tools: '+e.message;}
