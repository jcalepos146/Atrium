// Keep study notes independent of scores, saved attempts, and challenge links.
(()=>{
 const el=id=>document.getElementById(id), key='atrium:quizStudy';
 const read=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}};
 const tools=el('study-tools');
 tools.innerHTML=`<div class="study-row">
  <button id="study-flag" aria-pressed="false">Flag</button>
  <button id="study-open">Review</button>
  <button id="study-note" aria-expanded="false" aria-controls="study-writing">Note</button>
  <button id="study-clear">Clear answer</button>
  <button id="study-focus" aria-pressed="false">Focus</button>
  <button id="study-large" aria-pressed="false">Large type</button>
 </div><div id="study-writing" hidden><textarea id="study-text" rows="3" maxlength="4000" placeholder="What would you like to look up?" aria-label="Private study note"></textarea>
 <small>Stored on this device. Flag this question to include it in Repetitio.</small></div>
 <small id="study-status" role="status"></small>
 <details><summary>Keyboard and study tools</summary><p>1 to 9 select a position. 0 means undecided. F flags a question. R opens review. Use [ and ] to move between questions.</p>
 <a href="./#/apps/repetitio" target="_blank" rel="noopener">Study flagged questions in Repetitio</a></details>`;
 const dialog=document.createElement('dialog');dialog.id='study-list';
 dialog.setAttribute('aria-label','Review assessment');
 dialog.innerHTML=`<div class="study-row"><input type="search" id="study-search" placeholder="Find a question or note" aria-label="Search questions and notes">
 <select id="study-filter" aria-label="Review filter"><option value="all">All questions</option><option value="flag">Flagged</option><option value="blank">Unanswered</option><option value="unsure">Undecided</option><option value="note">With notes</option></select>
 <button id="study-close">Close</button></div><small id="study-count" role="status"></small><div id="study-matches"></div>`;
 document.body.append(dialog);
 const index=()=>selectedQuestions[currentQuestion];
 const entry=(data,i)=>data[i]?.prompt===QUESTIONS[i].text?data[i]:{};
 function refresh(){
  const data=read(),item=entry(data,index());
  el('study-flag').setAttribute('aria-pressed',!!item.flag);
  el('study-flag').textContent=item.flag?'★ Flagged':'☆ Flag';
  el('study-clear').disabled=answers[currentQuestion]===null;
  el('study-text').value=item.note||'';
  el('study-note').textContent=item.note?'Edit note':'Note';
  document.querySelectorAll('.q-dot').forEach((dot,i)=>dot.toggleAttribute('data-flag',!!entry(data,selectedQuestions[i]).flag));
  el('study-status').textContent=selectedQuestions.filter(i=>entry(data,i).flag).length+' flagged · '+answers.filter(a=>a===null).length+' unanswered · '+answers.filter(a=>a===-1).length+' undecided';
  document.querySelectorAll('#options input').forEach((r,i)=>r.checked=answers[currentQuestion]===i);
 }
 function change(patch){
  const data=read(),i=index();
  const item={prompt:QUESTIONS[i].text,...entry(data,i),...patch};
  if(item.flag||item.note)data[i]=item;else delete data[i];
  try{localStorage.setItem(key,JSON.stringify(data));return true}
  catch{el('study-status').textContent='Unable to save. Check browser storage.';return false}
 }
 function jump(i){
  if(i<0||i>=selectedQuestions.length)return;
  currentQuestion=i;renderQuestion();window.scrollTo(0,0);
 }
 function matches(){
  const data=read(),query=el('study-search').value.trim().toLowerCase(),filter=el('study-filter').value;
  const list=el('study-matches');list.replaceChildren();
  selectedQuestions.forEach((qi,i)=>{
   const item=entry(data,qi),answer=answers[i];
   if(filter==='flag'&&!item.flag||filter==='blank'&&answer!==null||filter==='unsure'&&answer!==-1||filter==='note'&&!item.note)return;
   if(![QUESTIONS[qi].text,item.note,getCategoryForQuestion(qi).name].join(' ').toLowerCase().includes(query))return;
   const b=document.createElement('button'),h=document.createElement('b');
   h.textContent=(item.flag?'★ ':'')+(i+1)+' · '+(answer===null?'Unanswered':answer===-1?'Undecided':'Answered')+(item.note?' · Note':'');
   b.append(h,QUESTIONS[qi].text);b.onclick=()=>{dialog.close();jump(i)};list.append(b);
  });
  el('study-count').textContent=list.childElementCount+' of '+selectedQuestions.length+' questions';
 }
 el('study-filter').onchange=el('study-search').oninput=matches;
 el('study-open').onclick=()=>{matches();dialog.showModal();el('study-search').focus()};
 el('study-close').onclick=()=>dialog.close();
 el('study-flag').onclick=()=>{if(change({flag:!entry(read(),index()).flag}))refresh()};
 el('study-text').oninput=e=>{if(change({note:e.target.value}))el('study-note').textContent=e.target.value?'Edit note':'Note'};
 el('study-note').onclick=()=>{
  const pane=el('study-writing');pane.hidden=!pane.hidden;
  el('study-note').setAttribute('aria-expanded',!pane.hidden);
  if(!pane.hidden)el('study-text').focus();
 };
 el('study-clear').onclick=()=>{answers[currentQuestion]=null;intensities[currentQuestion]=DEFAULT_INTENSITY;renderQuestion()};
 for(const name of ['focus','large']){
  const button=el('study-'+name);
  const apply=on=>{document.body.classList.toggle('study-'+name,on);button.setAttribute('aria-pressed',on)};
  try{apply(localStorage.getItem('atrium:quiz:'+name)==='1')}catch{}
  button.onclick=()=>{
   const on=button.getAttribute('aria-pressed')!=='true';apply(on);
   try{localStorage.setItem('atrium:quiz:'+name,on?'1':'0')}catch{}
  };
 }
 document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||dialog.open||el('quiz-screen').classList.contains('hidden')||e.target.closest('textarea,input,select,[contenteditable]'))return;
  const k=e.key.toLowerCase();
  if(k==='f')el('study-flag').click();
  else if(k==='r')el('study-open').click();
  else if(k==='0')selectIDK();
  else if(/^[1-9]$/.test(k)&&+k<=QUESTIONS[index()].options.length)selectOption(+k-1);
  else if(k==='['||k===']')jump(currentQuestion+(k==='['?-1:1));
  else return;
  e.preventDefault();
 });
 window.quizStudy={refresh};
})();
