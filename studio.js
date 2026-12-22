const $=q=>document.querySelector(q), esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const defaults={pitch:'Video production, editing and color grading for brands and agencies.',bio:'Petricore is an independent creative studio based in Pakistan. We work with brands and marketing teams to turn one shoot into a campaign, from a full-length brand film to short vertical edits.',email:'hello@petricore.example'}
let data={info:defaults,projects:['Northbound','Alpine Drive','Amber','Still House'].map((title,i)=>({title,category:['Production','Editing','Color grading','Marketing'][i],cover:i+'.jpg',demo:true,description:'Concept still • Sample project'}))},projects=[],grades=[],index=0,token='',db,version
const storage=HOST+'/storage/v1/object/',base=storage+'public/petricore/'
async function api(path,method='GET',body){
 const file=body instanceof File
 const r=await fetch(HOST+path,{method,headers:{apikey:KEY,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':file?body.type:'application/json',Prefer:'return=representation'},body:file?body:JSON.stringify(body)})
 const msg=await r.text()
 if(!r.ok)throw Error(msg||r.statusText)
 return msg?JSON.parse(msg):null
}
function local(value){return new Promise((resolve,reject)=>{
 const tx=db.transaction('studio',value?'readwrite':'readonly'),store=tx.objectStore('studio'),req=value?store.put(value,1):store.get(1)
 tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error)
})}
async function init(){
 if(HOST){let [row]=await api('/rest/v1/portfolio?id=eq.1');if(row){version=row.version;data=row.content}}
 else{db=await new Promise((ok,no)=>{let r=indexedDB.open('petricore-v1');r.onupgradeneeded=()=>r.result.createObjectStore('studio');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
 data=await local()||data}
 render();route()
}
function hero(i){
 index=(i+projects.length)%projects.length||0
 const p=projects[index]
 $('#cover').style.backgroundImage='url("'+(p?.cover||'0.jpg')+'")'
 $('#counter').innerHTML=p?String(index+1).padStart(2,'0')+'<span class="line"></span>'+esc(p.title):''
 $('.arrows').hidden=projects.length<2
 $('.arrows').style.display=projects.length<2?'none':'flex'
 $('#watch').innerHTML='<span class="circle">'+(p?.video?'▶':'↗')+'</span>'+(p?.video?'Play film':'Explore work')
 $('#watch').onclick=()=>p?.video?view(p):location.hash='work'
}
function player(url){
 let u=new URL(url),h=u.hostname.replace(/^(www\.|m\.)/,''),a=u.pathname.split('/'),id
 if(u.protocol!=='https:'&&u.protocol!=='blob:')throw Error('Use an HTTPS link')
 if(h==='youtube.com'||h==='youtu.be'){
 id=h==='youtu.be'?a[1]:u.searchParams.get('v')||a[2]
 if(!/^[\w-]{11}$/.test(id||''))throw Error('Check the YouTube link')
 return 'https://www.youtube-nocookie.com/embed/'+id
 }
 if(h==='vimeo.com'||h==='player.vimeo.com'){
 id=a.find(x=>/^\d+$/.test(x));if(!id)throw Error('Check the Vimeo link')
 return 'https://player.vimeo.com/video/'+id
 }
 if(h==='drive.google.com'&&a[2]==='d')return 'https://drive.google.com/file/d/'+encodeURIComponent(a[3])+'/preview'
 return ''
}
function view(p){
 const embed=p.video&&!p.video.startsWith('data:')&&player(p.video)
 $('#media').innerHTML=(embed?'<iframe title="Film" allowfullscreen src="'+esc(embed)+'"></iframe>':p.video?'<video autoplay controls playsinline src="'+esc(p.video)+'"></video>':'<img width="100%" alt="" src="'+esc(p.cover)+'">')+'<h3>'+esc(p.title)+'</h3><p>'+esc(p.description)+'</p>'
 $('#viewer').showModal()
}
$('#viewer').onclose=()=>$('#media').replaceChildren()
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.parentNode.close())
$('#prev').onclick=()=>hero(index-1);$('#next').onclick=()=>hero(index+1)
function render(){
 projects=data.projects
 for(let k of ['pitch','bio'])$('#'+k).textContent=data.info[k]
 $('#mail').textContent=data.info.email;$('#mail').href='mailto:'+data.info.email
 hero(0)
 $('.filters').replaceChildren()
 ;[null,...new Set(projects.map(p=>p.category))].forEach(c=>{
 let b=document.createElement('button');b.textContent=c||'All work';$('.filters').append(b)
 b.onclick=()=>{
 $('.active')?.classList.remove('active');b.className='active';$('.grid').replaceChildren()
 projects.filter(p=>!c||p.category===c).forEach(p=>{
 let card=document.createElement('button');card.className='card';card.innerHTML='<span class="frame"><span class="art"></span></span><h3>'+esc(p.title)+' ↗</h3><p>'+esc(p.category)+(p.demo?' · Concept':'')+'</p>'
 card.querySelector('.art').style.backgroundImage='url("'+p.cover+'")';card.onclick=()=>view(p);$('.grid').append(card)
 })}})
 $('.filters button').click()
 $('#work').hidden=!projects.length
 grades=projects.filter(p=>p.before||p.demo)
 $('#grade').hidden=$('[href="#grade"]').hidden=!grades.length
 $('#pick').innerHTML=grades.map(p=>'<option>'+esc(p.title)+(p.demo?' · Simulation':'')+'</option>').join('')
 if(grades.length)$('#pick').onchange()
}
$('#pick').onchange=()=>{
 let p=grades[$('#pick').selectedIndex], [after,before]=document.querySelectorAll('.compare .art')
 after.style.backgroundImage='url("'+p.cover+'")';before.style.backgroundImage='url("'+(p.before||p.cover)+'")'
 before.style.filter=p.before?'':'saturate(.32) contrast(.64)'
}
$('.compare input').oninput=e=>$('.compare').style.setProperty('--x',e.target.value+'%')
const panel=$('#panel'),admin=$('#admin'),statusBox=$('#status')
function form(html,action){
 panel.innerHTML='<form>'+html+'</form>'
 panel.firstChild.onsubmit=e=>{e.preventDefault();run(()=>action(Object.fromEntries(new FormData(e.target))))}
}
let busy=false
async function run(fn){if(busy)return;busy=true;statusBox.textContent='Working…'
 try{await fn();statusBox.textContent=''}catch(err){statusBox.textContent=err.message}finally{busy=false}}
function route(){
 if(location.hash!=='#admin')return
 admin.showModal()
 if(!HOST||token)return manage()
 form('<label>Email<input required name="email" type="email"></label><label>Password<input required name="password" type="password"></label><button class="pill">Sign in</button>',async f=>{
 token=(await api('/auth/v1/token?grant_type=password','POST',f)).access_token;manage()})
}
window.onhashchange=route;admin.onclose=()=>{history.replaceState(null,'',location.href.split('#')[0]);statusBox.textContent=''}
function manage(){
 form((HOST?'<button type="button" id="logout">Sign out</button>':'<p>Local preview · Changes stay in this browser.</p>')+'<details><summary>Studio details</summary>'+['pitch','bio','email'].map(k=>'<label>'+k+'<input required type="'+(k==='email'?'email':'text')+'" name="'+k+'" value="'+esc(data.info[k])+'"></label>').join('')+'<button class="pill">Save details</button></details><p>First project appears in the hero.</p><br><button class="pill" id="add" type="button">+ Add project</button>',info=>save({...data,info}))
 if(HOST)$('#logout').onclick=()=>{token='';admin.close()}
 $('#add').onclick=()=>edit(-1)
 projects.forEach((p,i)=>{
 let row=document.createElement('div');row.className='item row';row.innerHTML='<strong>'+esc(p.title)+'</strong>';panel.append(row)
 function btn(label,action){let b=document.createElement('button');b.textContent=label;b.onclick=()=>run(action);row.append(b)}
 if(i)btn('Move up',()=>{let list=projects.slice();list.splice(i-1,0,...list.splice(i,1));return save({...data,projects:list})})
 btn('Edit',()=>edit(i));btn('Delete',()=>{if(confirm('Delete '+p.title+' and its uploaded media?'))return save({...data,projects:projects.filter(x=>x!==p)})})
 })
}
async function save(next){
 if(HOST){
 const rows=await api('/rest/v1/portfolio'+(version?'?id=eq.1&version=eq.'+version:''),version?'PATCH':'POST',{id:1,content:next,version:(version||0)+1})
 if(!rows.length)throw Error('Refresh to load newer changes or sign in as the owner.')
 version=rows[0].version
 }else await local(next)
 const old=projects;data=next;render();manage()
 let paths=old.flatMap(p=>['cover','video','before'].map(k=>p[k])).filter(v=>v?.startsWith(base)&&!projects.some(p=>Object.values(p).includes(v))).map(v=>v.slice(base.length))
 if(HOST&&paths.length)await api('/storage/v1/object/petricore','DELETE',{prefixes:paths})
}
async function upload(file){
 if(!HOST)return await new Promise((ok,no)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(file)})
 let key=crypto.randomUUID()+'.'+file.name.split('.').pop().replace(/[^a-z0-9]/gi,'')
 await api('/storage/v1/object/petricore/'+key,'POST',file);return base+key
}
function edit(i){
 const p=projects[i]||{}
 form('<label>Title<input required maxlength="38" name="title" value="'+esc(p.title)+'"></label><label>Category<input required name="category" value="'+esc(p.category)+'"></label><label>Description<textarea name="description">'+esc(p.description)+'</textarea></label><label>Video source<select name="mode"><option>Direct upload</option><option>Link</option></select></label><label id="direct">Video file<input name="file" type="file" accept="video/mp4,video/webm"></label><label id="link" hidden>YouTube, Vimeo, Google Drive or direct video URL<input type="url" name="url" value="'+esc(p.video?.startsWith('https')?p.video:'')+'"></label><label>Thumbnail / graded frame<input type="file" name="cover" accept="image/jpeg,image/webp,image/png" '+(p.cover?'':'required')+'></label><label>Original frame for Color lab (optional)<input type="file" name="before" accept="image/jpeg,image/webp,image/png"></label>'+(p.before?'<label><input type="checkbox" name="remove"> Remove comparison</label>':'')+'<p>Leave files empty to keep existing media.</p><br><button class="pill">Save project</button> <button type="button" id="cancel">Cancel</button>',async f=>{
 let video=p.video
 if(f.mode==='Link'){player(f.url);video=f.url}
 else if(f.file.size)video=await upload(f.file)
 if(!video&&!p.demo)throw Error('Choose a video or enter a link.')
 let item={title:f.title,category:f.category,description:f.description,video,cover:f.cover.size?await upload(f.cover):p.cover,before:f.remove?'':f.before.size?await upload(f.before):p.before,demo:!video}
 let list=projects.slice();if(i<0)list.unshift(item);else list[i]=item
 await save({...data,projects:list})
 })
 let mode=$('#panel select');mode.onchange=()=>{$('#direct').style.display=mode.selectedIndex?'none':'block';$('#link').style.display=mode.selectedIndex?'block':'none'};mode.onchange();$('#cancel').onclick=manage
}
render();init().catch(e=>{statusBox.textContent=e.message;route()})

