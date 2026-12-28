// A chapter preview boots once, in its own document. It never imports
// a checkpoint or mutates the suspended pilot in the launching tab.
;(()=>{
 const M=F.modules
 const valid=n=>Number.isInteger(n)&&n>=1&&n<=12
 const active=()=>valid(devChapter)
 const chapter=()=>M.story.state().chapter||1
 const title=n=>pad(n)+' · '+M.story.sceneTitle(n)
 const sceneId=chapterForScene(devScene)===devChapter?devScene:0
 const choices={
  13:[['bridge','Keep the bridge open'],['harbour','Give them their sky']],
  15:[['city','Shield the city'],['ship','Shield the ship']]
 }
 const choiceKey=id=>id===13?'ending':'shield'
 const variant=(id,value)=>choices[id]?.find(v=>v[0]===value)?.[0]||choices[id]?.[0][0]
 const decision=variant(sceneId,new URLSearchParams(location.search).get(choiceKey(sceneId)))
 const placements=[
  '', 'Cover the clinic run. Buy one tank of coolant and sell it at the ground exchange.',
  'Trace the missing clinic pilot’s mayday and bring them to safety.',
  'Visit the search crew’s wreck and recover an orbital recording.',
  'Scan the Sleeper and compare its charts with field observations.',
  'Sign a priority or cold shipment at the station.',
  'Hail a pilot near the exchange to help relay the call.',
  'Enter a time trial at the station, then shield the city or the ship.',
  'Find the harbour lamp. The ship is carrying supplies for a habitat.',
  'Answer the three instruments. A habitat is already waiting.',
  'Name the ship and fit a module at the shipyard, then find the Loom.',
  'Reassure Pip above the settlement before the crossing.',
  'Fly the three rings above the settlement and choose an ending.'
 ]
 function options(selected,max){
  return Array.from({length:max},(_,j)=>{
   const i=j+1,part=i===13?'Epilogue':i>13?'Interlude':''
   return '<option value="'+i+'"'+(i===selected?' selected':'')+'>'+F.esc(title(i))+(part?' · '+part:'')+'</option>'
  }).join('')
 }
 function variants(id){
  const value=sceneId===id?decision:id===13?M.story.state().ending:M.relays.state().choice
  return (choices[id]||[]).map(([v,label])=>'<option value="'+v+'"'+(value===v?' selected':'')+'>'+label+'</option>').join('')
 }
 function trackOptions(){
  const tracks=M.races.tracks()
  return ['Grand Prix','Orbital time trials','Surface time trials'].map(group=>
   '<optgroup label="'+group+'">'+tracks.filter(t=>t.group===group).map(t=>
    '<option value="'+t.id+'"'+(t.selected?' selected':'')+'>'+F.esc(t.label)+'</option>'
   ).join('')+'</optgroup>').join('')
 }
 // Preview settings live only in this tab. Anchor the sun at the point
 // where the hour was picked so flying around the globe still brings night.
 const environments=new Map()
 let savedSun=null
 function syncSun(){
  const override=environments.get(nearWorld)?.sun
  if(override){
   savedSun??=sunDir.clone()
   sunDir.copy(override)
  }else if(savedSun){
   sunDir.copy(savedSun)
   savedSun=null
  }
 }
 function environmentTools(){
  const {weather='',hour=''}=environments.get(nearWorld)||{}
  const storm=['Heavy rain','Dust storm','Snowstorm','Dust storm'][nearWorld.type]
  const option=(value,label,current)=>'<option value="'+value+'"'+(value===current?' selected':'')+'>'+label+'</option>'
  const hours={0:'Midnight',6:'Sunrise',12:'Noon',18:'Sunset'}
  return '<div class="select-mission dev-environment">'+
    '<label for="dev-weather">Weather</label><select id="dev-weather">'+
    [['','Automatic'],['clear','Clear'],['cloudy','Cloudy'],['overcast','Overcast'],['storm',storm]]
     .map(([v,label])=>option(v,label,weather)).join('')+'</select>'+
    '<label for="dev-hour">Time of day</label><select id="dev-hour">'+option('','Default sun',hour)+
    Array.from({length:24},(_,i)=>option(String(i),pad(i)+':00'+(hours[i]?' · '+hours[i]:''),hour)).join('')+
    '</select>'+F.btn('developer','natural','Reset')+'</div>'+
    '<p>'+F.esc(nearWorld.name)+' · Local preview in this tab. The mission clock stays unchanged.</p>'
 }
 function changeEnvironment(control){
  const settings=environments.get(nearWorld)||{}
  if(!control)environments.delete(nearWorld)
  else{
   if(control.id==='dev-weather')settings.weather=control.value
   else{
    settings.hour=control.value
    const n=F.point().sub(nearWorld.pos).normalize()
    const east=V().crossVectors(Math.abs(n.y)>.9999?right:up,n).normalize()
    const angle=(Number(settings.hour)-12)*PI/12
    settings.sun=settings.hour===''?null:n.multiplyScalar(Math.cos(angle)).addScaledVector(east,-Math.sin(angle))
   }
   environments.set(nearWorld,settings)
  }
  syncSun()
  refreshGraphics()
 }
 function help(){
  const n=chapter(),preview=active(),id=sceneId||(M.story.state().complete?13:n)
  return '<section id="developer-tools">'+
    '<div class="select-mission"><p class="grow">'+(preview?
     '<strong>Preview · '+F.esc(title(n))+'</strong><br>Progress in this tab is temporary.':
     'Mission and cutscene previews open in a new tab. Your game stays paused.')+'</p>'+
    (preview?F.btn('developer','return','Return to game'):'')+'</div>'+
    '<div class="select-mission"><label for="mission-chapter">Mission</label>'+
    '<select aria-describedby="mission-start" id="mission-chapter">'+options(n,12)+'</select>'+
    F.btn('developer','launch','Play chapter',true)+'</div>'+
    '<p id="mission-start" role="status">'+F.esc(placements[n])+'</p>'+
    '<div class="select-mission"><label for="preview-scene">Cutscene</label>'+
    '<select aria-describedby="scene-start" id="preview-scene">'+options(id,18)+'</select>'+
    '<select aria-label="Story decision" id="scene-choice"'+(choices[id]?'':' hidden')+'>'+variants(id)+'</select>'+
    F.btn('developer','scene','Play scene')+'</div>'+
    '<p id="scene-start" role="status">'+(choices[id]?'Choose the version to watch.':'Watch one scene, then return to these tools.')+'</p>'+
    environmentTools()+
    '<div class="select-mission"><span class="mono">Shots</span>'+
    ['vista','ground','summit'].map(name=>'<a target="_blank" rel="noopener" href="?shot='+name+'">'+
      name[0].toUpperCase()+name.slice(1)+'</a>').join('')+'</div>'+
    '<section class="atlas-shots" aria-label="Biome atlas">'+
    ['forest','jungle','snow','swamp'].map(id=>{
      const name=id==='snow'?'Snowfields':id[0].toUpperCase()+id.slice(1)
      const link=(view,label)=>'<a href="?shot='+id+'-'+view+'" aria-label="'+name+' '+view+'" target="_blank" rel="noopener">'+label+'</a>'
      return '<div><span class="mono">'+name+'</span>'+link('ground','Ground')+link('vista','Vista')+'</div>'
    }).join('')+'</section>'+
    '<div class="select-mission"><label for="dev-track">Race</label>'+
    '<select aria-describedby="track-start" id="dev-track">'+trackOptions()+'</select>'+
    F.btn('developer','track','Teleport to start')+'</div>'+
    '<p id="track-start">'+(M.races.racing()?'Ends this attempt. Save your replay first. ':
     'Moves your ship in this tab. ')+'The race waits for you at the start.</p>'+
    '<div class="select-mission dev-wallet"><label for="dev-credits">Wallet</label><output class="grow amber" id="dev-credits">'+money(credits)+' CR</output>'+
    button('Add 1,000,000 CR','funds',false,!Number.isSafeInteger(credits+1000000))+'</div></section>'
 }
 function updateWallet(){
  panel.querySelector('#dev-credits').value=money(credits)+' CR'
  panel.querySelector('[data-do=funds]').disabled=!Number.isSafeInteger(credits+1000000)
 }
 panel.addEventListener('change',e=>{
  if(e.target.id==='dev-weather'||e.target.id==='dev-hour')changeEnvironment(e.target)
  const n=Number(e.target.value)
  if(e.target.id==='mission-chapter'&&valid(n))panel.querySelector('#mission-start').textContent=placements[n]
  if(e.target.id==='preview-scene'){
   const choice=panel.querySelector('#scene-choice')
   choice.innerHTML=variants(n)
   choice.hidden=!choices[n]
   panel.querySelector('#scene-start').textContent=choices[n]?'Choose the version to watch.':'Watch one scene, then return to these tools.'
  }
 })
 function previewURL(){
  const url=new URL(location.href)
  for(const key of ['capture','chapter','scene','ending','shield'])url.searchParams.delete(key)
  url.searchParams.set('play','1')
  return url
 }
 function launch(n,id=0,choice){
  if(!valid(n)||cinematic||captureMode||id&&chapterForScene(id)!==n)return false
  const url=previewURL()
  url.searchParams.set('world',worldCode(seed))
  url.searchParams.set('chapter',String(n))
  if(id){
   url.searchParams.set('scene',String(id))
   if(choices[id])url.searchParams.set(choiceKey(id),variant(id,choice))
   if(id===sceneId&&time===0&&decision===variant(id,choice))return playScene()
  }
  if(active()){location.replace(url);return true}
  // Keep the original in memory, including any flight since touchdown.
  // This is a fixed same-game URL. An opener lets Return refocus it.
  url.searchParams.set('previewTab','1')
  const tab=window.open(url,'_blank')
  const status=panel.querySelector(id?'#scene-start':'#mission-start')
  if(status){
   if(tab)status.textContent=(id?'Scene '+pad(id):'Chapter '+pad(n))+' opened in a temporary tab. Resume here whenever you like.'
   else{
    status.textContent='Your browser blocked the new tab. '
    const link=document.createElement('a')
    link.href=url;link.target='_blank';link.rel='opener'
    link.textContent='Open '+(id?'scene '+pad(id):'chapter '+pad(n))+' in a new tab'
    status.append(link)
   }
  }
  return !!tab
 }
 function returnToGame(){
  if(!active())return false
  const url=previewURL()
  if(url.searchParams.get('previewTab')==='1'&&window.opener&&!window.opener.closed){
   window.opener.focus()
   window.close()
   return true
  }
  // Standalone links have no suspended tab. Start the regular game on
  // this world so the normal checkpoint loader handles the return.
  url.searchParams.delete('previewTab')
  location.replace(url)
  return true
 }
 const launchScene=(id,choice)=>launch(chapterForScene(id),id,choice)
 function playScene(){
  if(captureMode||!sceneId)return false
  return M.cinematics.play(sceneId,()=>{
   show('help')
   const play=panel.querySelector('[data-do="feature developer scene"]')
   panel.querySelector('#scene-start').textContent='Preview ended. Play the scene again or choose another.'
   play.focus()
  })
 }
 function action(cmd){
  if(dialog!=='help')return
  if(cmd==='natural'){
   panel.querySelector('#dev-weather').value=panel.querySelector('#dev-hour').value=''
   changeEnvironment()
  }
  if(cmd==='launch')launch(Number(panel.querySelector('#mission-chapter')?.value))
  if(cmd==='scene')launchScene(Number(panel.querySelector('#preview-scene')?.value),panel.querySelector('#scene-choice')?.value)
  if(cmd==='track')M.races.teleport(Number(panel.querySelector('#dev-track')?.value))
  if(cmd==='return')returnToGame()
 }
 // Work from a dry, sunlit hub. Check the surrounding slope and strip
 // used by all three rings. Prefer home, with a dry planet as a fallback.
 function settlement(){
  const {frame,shift}=M.settlement.surface
  for(const p of planets){
   const base=frame(p,p.hub.pos.clone().sub(p.pos))
   let best=null,score=Infinity
   for(let i=0;i<64;i++){
    const a=2.39996323*i,r=1220+(i%7)*146
    const f=frame(p,shift(base,Math.sin(a)*r,Math.cos(a)*r))
    if(cosmos.isWater(p,f.normal)||ports.some(st=>st.ground&&st.pos.distanceToSquared(f.pos)<880**2))continue
    let rise=0
    for(const [x,z] of [[40,0],[-45,0],[0,42],[0,-39],[0,-390],[-112,352],[44,876],[186,1400]]){
     rise+=Math.abs(groundAt(f,x,z))*(Math.abs(z)<80?8:1)
    }
    if(rise<score){score=rise;best=f}
   }
   if(best)return {selected:0,towns:[{planet:p.id,name:p.name+' Reach',xyz:best.offset.toArray(),industry:0,stage:1,pop:8}]}
  }
 }
 // This runs before any feature restores its data. Each system reads the
 // same schema it uses for a real flight. The selected mission itself is
 // left untouched, including both consequential decisions.
 function checkpoint(){
  if(!active())return
  const n=devChapter
  document.title=(sceneId?'Scene '+pad(sceneId):'Chapter '+pad(n))+' preview · '+document.title
  const data={objectives:{focus:'story'}}
  if(n===1&&!sceneId)return data
  data.story={chapter:n,channel:'open',home:n>=9?0:-1}
  if(n===1)return data
  data.coolant={source:0,delivered:true}
  if(n>=3){
   const name='Ari Leto'
   data.story.ally=name
   data.rescue={serial:1,rescued:1,lastPilot:name}
   data.pilots={survivors:[{name,call:'Dovetail',port:0,at:0}]}
  }
  if(n>=4)data.eva={ships:[{power:true,record:true}]}
  data.expeditions={steps:[n>=4?3:0,n>=9?3:0]}
  data.relays={done:[n>=5,n>=8,n>=11],choice:n>=8?'city':'',escaped:n>=8}
  if(n>=5){
   data.survey={records:['orbit','air'].map((kind,i)=>({kind,planet:i,xyz:planets[i].hub.pos.clone().sub(planets[i].pos).toArray()}))}
   data.skies={observed:['rings']}
  }
  if(n>=6){
   data.jobs={flights:[1]}
   data.story.cargoPlan='courier'
  }
  if(n>=7)data.pilots.roster=[[1,1]]
  if(n>=8)data.races={finished:1}
  if(n===8&&!cargo.length)cargo.push(1,1,3)
  if(n>=9)data.settlement=settlement()
  if(n>=10)data.mystery={step:3}
  if(n>=11||sceneId===16)data.hangar={active:{model:tier,name:'Northlight',mods:[0]}}
  if(n>=11){
   const t=data.settlement.towns[0]
   savedFix=['story',t.planet,V().fromArray(t.xyz).add(planets[t.planet].pos).toArray(),t.name]
  }
  if(n>=12)data.pip={comforted:true}
  if([5,7,10].includes(sceneId||n)){
   dock=target=ports[0];gear=true
   pos.copy(dock.pos);rot.copy(dock.rot)
  }
  // Interludes take place after a discovery. Reproduce that moment,
  // without awarding prizes or changing any ordinary campaign record.
  if(sceneId===13){
   Object.assign(data.story,{complete:true,ending:decision,gates:3})
   Object.assign(data.settlement.towns[0],{stage:2,welcome:decision,pop:decision==='bridge'?16:32})
  }
  if(sceneId>=14&&sceneId<=16){
   data.relays.done[sceneId-14]=true
   if(sceneId===15){
    data.races={finished:1}
    Object.assign(data.relays,{choice:decision,escaped:true})
   }
  }
  if(sceneId>=17)data.expeditions.steps[sceneId-17]=3
  return data
 }
 function stage(course){
  if(sceneId>=17){
   // The two field scenes include a wide shot and a macro shot at the
   // last scan point. Follow the same landing corridor as a real visit.
   const i=sceneId-17,f=M.expeditions.frame(i)
   dock=lastSite=fieldSite(f.planet,M.settlement.surface.shift(f,0,62),f.rot.clone(),airframeSize())
   gear=true;mode='wild'
   pos.copy(dock.pos);rot.copy(dock.rot)
   const {x,z}=local(dock,M.expeditions.close(i))
   walker.set(x,1.65+wildLevel(x,z+2),z+2)
   ship.poseSeat(chairTravel,chairAngle,0)
  }else if(sceneId>=14){
   const i=sceneId-14,planet=[planets[1],planets.at(-1),planets[0]][i]
   target=ports.find(st=>st.planet===planet&&!st.orbit&&!st.ground)
   pos.copy(world(target,i===1?1010:-1010,190,-1250))
   rot.copy(aim(M.relays.focus(i).sub(pos),target.normal))
  }else if(course){
   const {f,frames}=course
   if(sceneId===13){
    pos.copy(frames[2].pos);rot.copy(aim(frames[3].pos.clone().sub(pos),f.normal))
   }else{
    const clearance=Math.max(304,groundAt(f,-66,-420)+250)
    pos.copy(world(f,-66,clearance,-420))
    rot.copy(aim(frames[0].pos.clone().sub(pos),f.normal))
   }
  }
 }
 function hud(c,u){
  if(!active()||captureMode)return
  glassText(c,'PREVIEW · NO SAVE',W-93*u,10*u,11*u,amber,'center',true)
 }
 F.add('developer',{active,chapter,sceneChapter:chapterForScene,launch,launchScene,playScene,returnToGame,checkpoint,stage,help,updateWallet,action,hud,
  syncSun,weather:planet=>environments.get(planet)?.weather,
  ...(captureMode?{settlement}:{})})
})()
