import {D,esc,enc,fold} from './data.js';

// Factual author index checked against the six author pages at 6133bc0406b6607086cebb353e4d9a1167659bfc.
const site='https://adamgarbaz221.github.io/scholaaugustiniana/';
const authors=[
  ['aegidius','Aegidius Romanus','Giles of Rome'],
  ['rimini','Gregory of Rimini','Gregorius Ariminensis'],
  ['seripando','Girolamo Seripando','Jerome Seripando'],
  ['noris','Enrico Noris','Henry Noris'],
  ['bellelli','Fulgenzio Bellelli','Fulgentius Bellelli'],
  ['berti','Giovanni Lorenzo Berti','Joannes Laurentius Berti']
];
export function academia(page){
  const link=(file,name)=>`<a target="_blank" rel="noopener noreferrer" href="${site+file}.html">${esc(name)} ↗</a>`;
  page('Academia Augustiniana',`<section class="app-room" data-app="academia">
    <a href="#/apps">Applications</a>
    <h1 class="title">Academia Augustiniana</h1>
    <p>Explore the Augustinian school. The author index and Atrium records work locally. The external collection requires a connection.</p>
    <div class="acts">${link('index','Academia Augustiniana')} · ${link('library','Works')} · ${link('authors','Authors')}</div>
    <h2 class="rule">Augustinian authors</h2>
    <label>Find an author <input type="search" placeholder="Noris, Berti, Giles…"></label>
    <ul class="records"></ul>
    <h2 class="rule">Read in Atrium</h2>
    <ul class="records">${[...D.works.values()].filter(w=>w.hosted.length&&/augustine of hippo|saint augustine|st\. augustine|aurelius augustinus/i.test(w.author)).map(w=>`<li><a href="#/work/${enc(w.id)}">${esc(w.title)}</a></li>`).join('')||'<li><a href="#/find/Augustine">Search for Augustine</a></li>'}</ul>
  </section>`);
  const root=document.querySelector('[data-app=academia]');
  const input=root.querySelector('input'),list=root.querySelector('ul');
  input.oninput=()=>{
    list.innerHTML=authors.filter(row=>fold(row.join(' ')).includes(fold(input.value.trim()))).map(([id,name,alias])=>
      `<li class="rec">${link('author-'+id,name)} <a href="#/find/${enc(name)}">Search Atrium</a></li>`).join('')||'<li>No matching authors.</li>';
  };
  input.oninput();
}
