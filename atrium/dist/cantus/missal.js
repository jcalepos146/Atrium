const el=id=>document.getElementById(id);
const put=(id,value)=>el(id).textContent=value;
const colors={White:0xfff5df,Red:0x981624,Violet:0x57257a,Green:0x175834,Rose:0xcf7582,Black:0x1a1822};
const topics=['trinity','sin','grace','grace','grace','trinity','atonement','trinity','eucharist','atonement','eucharist','grace','trinity','perseverance'];
const labels={trinity:'Trinity',sin:'Sin',grace:'Grace',atonement:'Atonement',eucharist:'Eucharist',perseverance:'Perseverance'};
const propers={2:'Introitus',3:'Lectio',4:'Graduale',5:'Evangelium',6:'Offertorium',10:'Communio'};
const fixed={1:'Confiteor',7:'Sanctus',8:'Consecration of the Host',9:'Consecration of the chalice',11:'Ite, missa est',12:'Last Gospel'};
let current=-1,ordinary,proper,suggestion,scene;
function dress(){
 const choice=el('vest').value;
 scene?.vest(colors[choice||suggestion]??0xb59d7d);
 put('origin',choice?'Manual selection':suggestion?suggestion+' · modern Roman calendar preview. The 1962 color may differ.':'Neutral preview · no color recorded');
}
el('vest').onchange=dress;
el('book').onclick=()=>{
 const active=document.body.classList.toggle('read');
 el('leaf').hidden=!active;el('book').setAttribute('aria-pressed',active);
 put('book',active?'Close missal':'Open missal');
};
function clean(value){
 return (Array.isArray(value)?value.join('\n'):value||'').split('\n')
 .filter(s=>!/^\s*([!&$@#_]|wait\d)/.test(s))
 .map(s=>s.replace(/~|\*|\{[^}]+\}/g,'').replace(/\+{1,3}/g,'✠').trim()).filter(Boolean).join('\n');
}
function extract(lang,k){
 if(propers[k])return clean(proper?.parts?.[propers[k]]?.[lang==='Latin'?0:1]);
 const row=ordinary?.[lang];
 if(!row)return '';
 if(k===1)return clean(row.prayers.Confiteor);
 if(k===12)return clean(row.prayers['Ultima Evangelium']);
 if(k===11)return clean(row.prayers.IteMissa.split('\n').slice(0,2));
 if(k===7)return clean(row.ordo[14].items[0].split('\n').at(-1));
 if(k===8||k===9)return row.ordo[15].items[k===8?6:8].match(/^!!!(.+)$/m)?.[1].trim();
}
export function calendar(view,row,o,p){
 scene=view;ordinary=o;proper=p;
 readings=row?.m?.r;
 const c=row?.n?.c;
 suggestion=typeof c==='string'?Object.keys(colors).find(key=>key.toLowerCase()===c):null;
 dress();current=-1;
}
export function page(k,title,pause){
 if(current===k)return;
 current=k;
 const topic=topics[k],a=document.createElement('a');
 a.href='/scientia.html?topic='+topic+'&group=author';a.target='_blank';a.rel='noopener';a.onclick=pause;
 a.textContent='Scientia · '+labels[topic]+' ↗';el('study').replaceChildren(a);
 const process=k===0||k===13;
 put('folio','MISSALE ROMANUM  ·  '+String(k+1).padStart(2,'0')+' / 14');
 put('part',fixed[k]||propers[k]||title);
 put('latin',process?(k?'Recessus':'Processio'):extract('Latin',k)||'Text unavailable');
 put('english',process?title:extract('English',k)||'Text unavailable');
 put('source',process?'Stage direction only. No processional text selected.':propers[k]?'Lectionarium · 1962 proper for this date · selected text':'Lectionarium · Ordo Missae · selected text');
 if((k===3||k===5)&&el("english").textContent==="Text unavailable")scripture(k);
 el('leaf').scrollTop=0;
}

let reader,readings;
function scripture(k){
 const row=k===5?readings?.at(-1):readings?.length===2?readings[0]:null;
 if(!row||!row[1]||(k===5&&!/gospel/i.test(row[0])))return;
 const [,ref,num]=row,btn=document.createElement('button');
 btn.textContent='Read '+ref+' · Douay-Rheims';
 el('english').append(document.createElement('br'),btn);
 btn.onclick=async()=>{
  btn.disabled=true;
  try{
   if(!reader)reader=new Promise((resolve,reject)=>{
    const frame=document.createElement('iframe');
    frame.hidden=true;frame.src='../lectionarium/';frame.title='Local Scripture reader';
    frame.onload=()=>frame.contentWindow.LectApp?resolve(frame.contentWindow.LectApp):reject();
    document.body.append(frame);
   });
   const result=await (await reader).passage(ref,num,'dr');
   if(!btn.isConnected)return;
   const body=new DOMParser().parseFromString(result.html,'text/html').body;
   put('english','Douay-Rheims · '+ref+' · Scripture reading only\n\n'+body.textContent.trim());
  }catch{btn.textContent='Scripture unavailable'}
 };
}
