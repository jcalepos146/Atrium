export function bindCovers(row,caption){
  const items=[...row.querySelectorAll('a')];
  function select(item,scroll){
    for(const a of items)a.toggleAttribute('data-chosen',a===item);
    caption.textContent=item.title;
    if(scroll)item.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  for(const a of items){
    a.onfocus=()=>select(a,true);
    a.onpointerenter=e=>{if(e.pointerType==='mouse'&&!row.contains(document.activeElement))select(a,false)};
  }
  select(items[0],false);
}
