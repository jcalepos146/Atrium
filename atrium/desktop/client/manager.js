const $=s=>document.querySelector(s);
async function manage(action){
 const id=$('#project').value;
 const options={method:'POST',headers:{'X-Atrium':'desktop'}};
 if(action==='install'){
  const file=$('#package').files[0],hash=$('#digest').value.trim().toLowerCase();
  if(!file||file.size>64*1024*1024||!(/^[0-9a-f]{64}$/).test(hash)){
   $('#result').textContent='Choose a package up to 64 MiB and enter its published SHA-256.';return
  }
  if(!confirm('Install trusted code for '+id+'? It shares storage access with your library.'))return;
  options.body=file;options.headers['X-Digest']=hash
 }
 if(action==='restore'&&!confirm('Remove this update and use the bundled version?'))return;
 $('#result').textContent='Checking…';
 try{
  const r=await fetch('/apps/'+action+'?id='+id,options);
  $('#result').textContent=await r.text()
 }catch{$('#result').textContent='Connection failed. Reopen the desktop client.'}
}
$('#project').onchange=()=>{$('#package').value='';$('#digest').value='';manage('status')};
$('#install').onclick=()=>manage('install');
$('#restore').onclick=()=>manage('restore');
$('#manager').ontoggle=()=>{if($('#manager').open)manage('status')};
