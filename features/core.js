// The ship's computer owns routing, the journal, and a single save transaction.
// var intentionally permits the early restore and ship build to run before boot.
var F=(()=>{
 const modules=Object.create(null),list=[],markers=[]
 let currentPage='',journal=[],ready=false
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const btn=(id,cmd,label,active=false,disabled=false)=>button(esc(label),'feature '+id+' '+esc(cmd),active,disabled)
 const add=(id,spec)=>{
  if(modules[id])throw Error('Duplicate system '+id)
  modules[id]=spec;list.push(spec)
 }
 function call(name,...args){
  // Keep the full scene and cockpit, but leave campaign clocks, radio
  // encounters and landing rewards out of standalone events.
  const racing=raceMode&&(name==='tick'||name==='touchdown'||name==='launch')
  for(const system of racing?[modules.hangar,modules.races,modules.score]:list)system[name]?.(...args)
 }
 const veto=(name,...args)=>list.some(s=>s[name]?.(...args)===false)
 function first(name,...args){
  for(const s of list){
   const answer=s[name]?.(...args)
   if(answer)return answer
  }
 }
 function rng(id){
  let h=seed
  for(const ch of String(id))h=Math.imul(h^ch.charCodeAt(0),16777619)
  return randomStream(mixSeed(h))
 }
 function cargoUpdate(){
  ship.setCargo(modules.jobs?.labels()||cargo.map(i=>goods[i]))
  displayedStatus='';refresh=-1
 }
 function log(title,detail,id){
  journal.unshift({title:String(title).slice(0,100),detail:String(detail).slice(0,440),id,clock:Math.floor(orbitalClock)})
  journal.length=Math.min(60,journal.length)
 }
 function snapshot(){
  const data={version:1,journal}
  for(const [id,m] of Object.entries(modules))if(m.state)data[id]=m.state()
  return data
 }
 function boot(){
  if(modules.developer?.active())savedFeatures=modules.developer.checkpoint()
  telemetry()
  const data=savedFeatures||{}
  if(Array.isArray(data.journal))journal=data.journal.filter(x=>x&&Number.isFinite(x.clock)&&typeof x.title==='string'&&typeof x.detail==='string').slice(0,60)
  if(Array.isArray(savedFix)){
   const [id,p,pt,name]=savedFix
   if(modules[id]&&planets[p]&&typeof name==='string'&&Array.isArray(pt)&&pt.length===3&&pt.every(Number.isFinite)){
    const point=V().fromArray(pt)
    if(Math.abs(point.distanceTo(planets[p].pos)-planets[p].radius)<60000)target=fix(id,planets[p],point,name)
   }
  }
  for(const [id,m] of Object.entries(modules))m.init?.(data[id])
  savedFeatures=savedFix=null
  ready=true
  telemetry();cargoUpdate()
  if(refitBerth)save()
 }
 function point(){return pilot()?pos.clone():walker.clone().applyQuaternion(rot).add(pos)}
 // POIs live in absolute coordinates. Render meshes are camera-relative and
 // can be hidden or recycled while Pip is still returning from a survey.
 function pois(){
  const here=point(),out=[]
  function collect(site){
   if(site?.point&&site.point.distanceToSquared(here)<45**2)out.push(site)
  }
  for(const s of list)if(s.pois)for(const site of s.pois()||[])collect(site)
  if(mode==='deck'&&dock?.model){
   for(const v of dock.model.vendors){
    if(walker.z<43)continue
    collect({id:'counter-'+dock.id+'-'+v.role,kind:v.role==='trade'?'market':'yard',
      point:world(dock,v.x,1.52,v.z),label:v.name})
   }
   for(const [i,t] of dock.model.residents.entries()){
    const loc=t.actor.position
    if(i===0||i===1&&dock.yard||Math.abs(loc.z-walker.z)>13||(loc.z>42)!==(walker.z>42))continue
    collect({id:'crew-'+dock.id+'-'+i,kind:'crew',point:world(dock,loc.x,1.42,loc.z),label:t.deck?'dock crew':'traveller'})
   }
  }
  if(mode==='ship'&&cargo.length){
   collect({id:'racks-'+cargo[0],kind:'equipment',label:modules.jobs.labels()[0],
    point:world({pos,rot},1.14,ship.floor(0,5.4)+1.2,5.4)})
  }
  return out.sort((a,b)=>a.point.distanceToSquared(here)-b.point.distanceToSquared(here))
 }
 function fix(custom,planet,point,name){
  const normal=point.clone().sub(planet.pos).normalize()
  const q=aim((Math.abs(normal.y)>.96?right:up).clone().projectOnPlane(normal).normalize(),normal)
  return {custom,planet,name:String(name).slice(0,40),pos:point.clone(),normal,rot:q,inv:q.clone().invert(),seed:planet.seed,ground:true,id:-1}
 }
 function travel(id,p,point,label){
  if(guidance){notify('X to cancel guidance before rerouting');closeDialog();return false}
  itinerary=[];target=fix(id,p,point,label)
  modules.objectives.plot(id)
  closeDialog();telemetry();save(true);report('route');tone(770)
  const hint=dock?'Return to flight and launch':alt>=atmosphereTop?'J for entry beacon':dist<150000&&p===nearWorld&&!courseBlocker()?'L to land below 500 m':'Climb above 82 km for transit'
  notify(target.name+'  /  '+hint,5)
  return true
 }
 const tracking=id=>target.custom===id
 function clearTarget(id){
  if(tracking(id)&&!inJump()){target=nearPort;itinerary=[];modules.objectives.plot('');telemetry()}
 }
 const chartPort=()=>target.custom?nearest(target.pos):target

 // Each mark takes its direction from the same world location as the physical object.
 function mark(id,pt,label,color=green){
  if(!pt||inJump()||lookingAside()&&pilot())return
  if(tracking(id)&&!dock&&!guidance&&pilot()&&target.pos.distanceToSquared(pt)<100)return
  const rel=pt.clone().sub(eye).applyQuaternion(camera.quaternion.clone().invert()),d=rel.length()
  if(!Number.isFinite(d)||d<.1)return
  const focal=H/(2*Math.tan(camera.fov*PI/360)),u=clamp(scale,.82,1.4)
  const f=focal/Math.max(.01,-rel.z)
  let x=rel.x*f,y=-rel.y*f
  if(rel.z>0&&Math.abs(x)+Math.abs(y)<1)x=W
  const factor=Math.max(1,Math.abs(x)/(W*.403),Math.abs(y)/(H*.306))
  const a=Math.atan2(y,x)
  x=W/2+x/factor;y=H/2+y/factor
  const blocker=planetBlocker(eye,pt)
  if(blocker)({x,y}=blockedAnchor(x,y,u))
  const info=String(label).toUpperCase()+'   '+(blocker?'BLOCKED BY '+blocker.name.toUpperCase():range(d))
  const w=Math.min(W*.54,info.length*7.6*u+20)
  let ly=y+(y>H*.68?-1:1)*27*u
  const bounds=modules.objectives.bounds
  const inset=blocker&&ly<bounds.bottom+12*u?bounds.right:0
  const lx=clamp(x,inset+w/2+6,W-w/2-6)
  for(const r of markers)if(Math.abs(r.x-lx)<(r.w+w)*.5&&Math.abs(r.y-ly)<22*u)ly=r.y+(ly>H*.5?-1:1)*24*u
  markers.push({x:lx,y:ly,w})
  const c=ctx
  c.save();c.translate(x,y);c.scale(u,u)
  c.shadowColor='#001117';c.shadowBlur=6
  if(blocker){
   color=blockedInk
   blockedIcon(c,0,0,11)
  }else if(factor>1||rel.z>0){
   c.rotate(a);poly(c,[[12,0],[-6,-8],[-2,0],[-6,8]],color)
  }else{
   for(let j=0;j<4;j++)arc(c,0,0,11,color,2,j*PI/2+.24,(j+1)*PI/2-.24)
   arc(c,0,0,2,color,2)
  }
  c.restore()
  rect(c,lx-w/2,ly-10*u,w,20*u,'#03141de3')
  glassText(c,info,lx,ly,Math.min(12*u,(w-10)/(info.length*.62)),color,'center',true)
 }
 function hud(c,u){
  markers.length=0
  for(const m of raceMode||modules.races.engine()?[modules.races]:list)if(m.hud){
   c.save();m.hud(c,u);c.restore()
  }
 }
 const icons={
  jobs:'M3 8h26v19H3z M11 8V5h10v3 M3 14l13 4 13-4 M16 15v6',
  markets:'M4 3v25h25 M8 21l6-8 5 4 9-11 M21 6h7v7',
  pilots:'M2 23l8-16 7 15-7-3z M18 14l5-10 6 12-6-4z M14 29l6-10 5 10',
  hangar:'M3 27V11l13-8 13 8v16 M8 25V14h16v11 M5 28h22 M8 18h16 M8 22h16',
  rescue:'M16 28V15 M12 28h8 M11 18a7 7 0 1 1 10 0 M7 22a12 12 0 1 1 18 0 M14 13h4',
  eva:'M7 22v-8a9 9 0 0 1 18 0v8l-5 5h-8z M7 13h18 M4 14v7h3 M28 14v7h-3 M11 17h4 M12 27v3h8v-3',
  settlement:'M2 27h28 M4 27V16l7-4 7 4v11 M14 13V6h9v21 M23 17h5v10 M8 27v-6h5v6 M17 10h3',
  races:'M3 25l12-18 5 7-6 10 M12 14l-6 11 M23 9l5 7-6 10 M3 10h5 M1 15h4',
  survey:'M4 12V5h7 M21 5h7v7 M28 20v7h-7 M11 27H4v-7 M9 16h14 M16 9v14 M10 16a6 6 0 1 1 12 0 6 6 0 1 1-12 0',
  mystery:'M16 2l12 14-12 14L4 16z M16 9l6 7-6 7-6-7z M16 2v7 M16 23v7',
  skies:'M7 16a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M7 16C-8 30 9 24 16 20S40 1 25 13 M26 2v6 M23 5h6',
  log:'M5 4h22v24H5z M10 4v24 M14 10h9 M14 15h9 M14 20h6'
 }
 const icon=id=>'<svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[id]+'"/></svg>'
 const categories=[['Trade & fleet','jobs','markets','pilots','hangar'],['Flight operations','rescue','eva','settlement','races'],['Exploration','survey','mystery','skies','log']]
 const title=id=>id==='log'?'Captain’s log':modules[id]?.title
 // A vector sunrise keeps the main story legible on a narrow flight deck.
 function horizonArt(){
  const rand=rng('tide-art')
  const stars=Array.from({length:104},(_,i)=>'<circle cx="'+Math.floor(rand()*490)+'" cy="'+Math.floor(rand()*104)+'" r="'+(i%9?.56:1.04)+'" opacity="'+(.25+rand()*.65).toFixed(2)+'"/>').join('')
  return `<svg viewBox="0 0 490 104" aria-hidden="true">
   <defs>
    <radialGradient id="tide-sun"><stop stop-color="#fff3c4"/><stop offset=".09" stop-color="#f8a35e" stop-opacity=".85"/><stop offset=".38" stop-color="#ed795c" stop-opacity=".34"/><stop offset="1" stop-color="#bf2956" stop-opacity="0"/></radialGradient>
    <linearGradient id="tide-sea" x2="0.16" y2="1"><stop stop-color="#76d4dc"/><stop offset=".2" stop-color="#224655"/><stop offset=".7" stop-color="#091727"/><stop offset="1" stop-color="#050f1e"/></linearGradient>
    <linearGradient id="tide-rim" x1="0" x2="1" y1=".5" y2=".5"><stop stop-color="#54adc9" stop-opacity="0"/><stop offset=".58" stop-color="#fff5c3"/><stop offset="1" stop-color="#57d8ff"/></linearGradient>
   </defs>
   <g fill="#e1fcff">${stars}</g>
   <g transform="translate(288 52) rotate(-8)" fill="none" stroke="#718aa8">
    <ellipse rx="201" ry="33" stroke-opacity=".35"/>
    <ellipse rx="228" ry="47" stroke-opacity=".44" stroke-dasharray="3 7"/>
    <circle r="33" stroke="#efb694" opacity=".6"/><path d="M0 -43v17M-46 0h92" stroke="#deb897" opacity=".65"/>
   </g>
   <circle cx="288" cy="52" r="118" fill="url(#tide-sun)"/>
   <circle cx="288" cy="52" r="12" fill="#ffffdd"/>
   <path d="M32 126 Q290 15 540 58 V129Z" fill="url(#tide-sea)" stroke="url(#tide-rim)" stroke-width="1.8"/>
   <path d="M32 122 Q290 11 540 54" fill="none" stroke="url(#tide-rim)" opacity=".58"/>
   <path d="M204 97l93-28-28 15 89-23-40 16 54-7-78 27m66-7 54-22-9 10 69-17-33 20 57-5" fill="#609bb3" opacity=".19"/>
   <g transform="translate(221 52) rotate(-14)"><path d="M-94 1H-9M-69 6H-15" stroke="#94e9ff" stroke-width="1" opacity=".6"/>
   <path d="M-11 0l-6-10L4-2l19 5L-4 6l-12 5 5-7z" fill="#071624" stroke="#98d6ea" stroke-width=".8"/>
   <path d="M3-2l17 4-11-6H3" fill="#ffe0ab"/><path d="M-12 1h-5m-1 5h-7" stroke="#a9ffff" stroke-width="2"/></g>
  </svg>`
 }
 function featured(){
  const story=modules.story,pip=modules.pip
  if(!story&&!pip)return ''
  const s=story?.state()
  const chapter=s?.complete?'Epilogue':s?.chapter?'Chapter '+pad(s.chapter)+' / 12':'Optional campaign'
  const tale=story?'<button class="op-story" data-do="ops story">'+horizonArt()+'<span><small>'+chapter+'</small><strong>The Long Tide</strong><span>'+esc(story.summary())+'</span></span></button>':''
  const robot=pip?`<button class="op-tile op-friend" data-do="ops pip">
    <svg viewBox="0 0 60 60" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <path d="M20 12h20l8 9v17l-9 9H21l-9-9V21zM12 24H6v12h6m36-12h6v12h-6M37 12l4-7m-18 7-4-7M21 50h18"/>
    <circle cx="30" cy="29" r="12"/><circle cx="30" cy="29" r="7" fill="#083239"/>
    <path d="M26 29a4 4 0 0 1 4-4m-9 17h4m10 0h4" stroke-linecap="round"/></svg>
    <span><strong>${esc(pip.title)}</strong><span>${esc(pip.summary())}</span></span></button>`:''
  return '<div class="op-featured">'+tale+robot+'</div>'
 }
 function home(){
  const groups=categories.map(([label,...ids])=>'<section><h2>'+label+'</h2>'+ids.filter(title).map(id=>{
   const m=modules[id],detail=id==='log'?journal[0]?.title||'Flight history and milestones':m.summary?.()||m.subtitle
   return '<button class="op-tile" data-do="ops '+id+'">'+icon(id)+'<span><strong>'+esc(title(id))+'</strong><span>'+esc(detail)+'</span></span></button>'
  }).join('')+'</section>').join('')
  return featured()+'<div class="op-home">'+groups+'</div>'
 }
 function history(){
  return (journal.map(entry=>'<div class="row"><small>'+pad(Math.floor(entry.clock/3600))+':'+pad(Math.floor(entry.clock/60)%60)+':'+pad(entry.clock%60)+'</small><div class="grow"><strong>'+esc(entry.title)+'</strong><p>'+esc(entry.detail)+'</p></div>'+(modules[entry.id]?button(esc(title(entry.id)),'ops '+entry.id):'')+'</div>').join('')||'<p class="fx-note">New orders, discoveries and voyages will appear here. The log holds your latest 60 entries.</p>')+F.transmissions()
 }
 function open(id=''){
  if(raceMode)id='races'
  if(!title(id))id=''
  const same=dialog==='ops'&&currentPage===id,scroll=same?panel.scrollTop:0
  exitPanel()
  if(document.pointerLockElement)document.exitPointerLock()
  keys.clear();resetView();dialog='ops';currentPage=id;menu.hidden=false;menu.classList.add('ops')
  audioStep(true);interfaceClick(1.09)
  if(raceMode){
   modules.races.showBoard()
   return
  }
  const st=dock?.name||nearWorld.name
  panel.innerHTML='<header><div class="grow"><small>Meridian  /  '+worldCode(seed)+'  ·  '+esc(st)+'</small><h1>'+esc(title(id)||'Operations')+'</h1></div><div class="op-vessel"><small>'+esc(modules.hangar?.name()||current())+'  ·  '+cargo.length+' / '+hold()+' SCU</small><strong>'+money(credits)+' CR</strong></div>'+(id?button('‹ Operations','ops'):'')+button('×','close',false,false).replace('<button','<button class="close" aria-label="Close"')+'</header>'+
    '<div class="op-main">'+(id==='log'?history():id?modules[id].html():home())+'</div>'+
    '<footer>'+modules.objectives.focusButton(id)+'<p class="grow">'+(id?esc(modules[id]?.subtitle||'Mission time  /  Latest entries first'):'B to resume flight  ·  Select a station in the star map or choose an operation above.')+'</p><div class="toolbar">'+(id?button('‹ Operations','ops'):button('Star map','nav'))+button('Resume','close')+'</div></footer>'
  panel.scrollTop=scroll
 }
 function click(cmd){
  if(cmd==='ops'||cmd.startsWith('ops ')){open(cmd.slice(4));return true}
  if(!cmd.startsWith('feature '))return false
  const [,id,...args]=cmd.split(' ')
  if((dialog==='ops'||dialog==='help'&&id==='developer')&&modules[id]?.action){interfaceClick(1.1);modules[id].action(args.join(' '))}
  return true
 }
 return {get ready(){return ready},get page(){return currentPage},modules,add,call,first,veto,boot,snapshot,save:()=>save(true),cargo:cargoUpdate,log,rng,esc,btn,open,click,fix,travel,clearTarget,tracking,chartPort,point,pois,mark,hud}
})()
