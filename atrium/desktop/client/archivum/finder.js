export function finder(persons){
 const field=document.querySelector('#lookup'),results=document.querySelector('#providers');
 const authors=persons.filter(p=>p.source==='prdl'&&p.links?.prdl?.startsWith('https://www.prdl.org/'));
 function draw(){
  results.replaceChildren();
  const query=field.value.trim();if(!query)return;
  function add(text,url){
   const a=document.createElement('a');a.href=url;a.textContent=text;a.target='_blank';a.rel='noopener noreferrer';results.append(a,document.createElement('br'))
  }
  const q=encodeURIComponent(query);
  add('Search Google Books','https://books.google.com/books?q='+q);
  add('Search Internet Archive texts','https://archive.org/search?query='+q+'%20AND%20mediatype%3Atexts');
  add('Search Project Gutenberg','https://www.gutenberg.org/ebooks/search/?query='+q);
  for(const p of authors.filter(a=>a.name.toLowerCase().includes(query.toLowerCase())).slice(0,20))add('PRDL · '+p.name,p.links.prdl)
 }
 field.oninput=draw;
}
