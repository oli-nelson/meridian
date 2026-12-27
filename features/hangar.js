// The active vessel and parked hulls are distinct assets. A shipyard
// trade-in retires only the active one. Removed modules go into the locker.
;(()=>{
 const paint=[
  ['Factory'],
  ['Signal fire',0xed583d,0x28313c,0xffd48e],
  ['Deep current',0x16385b,0x48d9df,0xe6fcfa],
  ['Moonstone',0xdce9ed,0x8c609c,0xffb378],
  ['Marigold',0xf3b12b,0x202c38,0xffefcc],
  ['Verdigris',0x267469,0xede4c2,0xdf9164],
  ['Nocturne',0x202339,0xd66e8a,0x86ebff]
 ]
 const modules=[
  ['Vector jets','Vector',1100,1,'18% more thrust and impulse speed.'],
  ['Heat exchanger','Cooling',860,1,'65% faster core cooling in manual flight.'],
  ['Field coils','Coils',2200,2,'22% faster Alcubierre travel.'],
  ['Isolation cradle','Cradle',1500,1,'Sealed payloads lose integrity at half speed under physical stress.']
 ]
 const stamps=[
  ['Wings','Complete your first flight.',s=>s.flights>0,'#83ecff'],
  ['Lifeline','Bring a stranded pilot home.',()=>F.modules.pilots?.stats().rescued,'#ffb28d'],
  ['Pathfinder','Log three survey entries.',()=>F.modules.survey?.state().records.length>=3,'#9bdfa9'],
  ['Deep watch','Recover a derelict recorder.',()=>F.modules.eva?.state().ships.some(w=>w.record),'#c2afee'],
  ['Founder','Place a settlement beacon.',()=>F.modules.settlement?.state().towns.length,'#f8c460'],
  ['Far side','Land on three planets.',s=>s.visits.length>=3,'#ff90b7']
 ]
 const plates=new WeakMap()
 const btn=(...a)=>F.btn('hangar',...a)
 const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
 const qty=(n,max=1e9)=>Number.isFinite(n)&&n>=0&&n<=max?n:0
 const clean=s=>String(s||'').replace(/[<>&"'\x00-\x1f]/g,'').trim().slice(0,22)
 const space=s=>s.mods.reduce((sum,id)=>sum+modules[id][3],0)
 const capacity=()=>active?space(active):0
 const fitted=i=>active?.mods.includes(i)
 const storage=[],locker=[0,0,0,0]
 let active,next=1,page='profile',notice='',pending='',previous=null,scanAfter=0
 function profile(model){
  return {id:next++,model,name:'',color:0,port:-1,mods:[],visits:[],wear:0,flights:0,seconds:0,metres:0,pins:[]}
 }
 function load(data,model){
  const s=profile(model)
  if(!data||data.model!==model)return s
  const ids=(a,max)=>Array.isArray(a)?Array.from(new Set(a.filter(n=>valid(n,max-1)))):[]
  if(valid(data.id,1e8))s.id=data.id
  if(typeof data.name==='string')s.name=clean(data.name)
  if(valid(data.color,paint.length-1))s.color=data.color
  if(valid(data.port,ports.length-1)&&ports[data.port].yard)s.port=data.port
  s.mods=ids(data.mods,modules.length)
  if(space(s)>=fleet[model].capacity)s.mods=[]
  s.visits=ids(data.visits,planets.length)
  s.pins=ids(data.pins,stamps.length)
  s.wear=qty(data.wear,100);s.seconds=qty(data.seconds);s.metres=qty(data.metres,1e25)
  if(valid(data.flights,1e8))s.flights=data.flights
  return s
 }
 function init(data){
  active=load(data?.active,tier);active.port=-1
  for(let i=0;i<locker.length;i++)if(valid(data?.locker?.[i],1e6))locker[i]=data.locker[i]
  while(active.mods.length&&space(active)+cargo.length>fleet[tier].capacity)locker[active.mods.pop()]++
  if(Array.isArray(data?.storage))for(const row of data.storage.slice(0,40)){
   if(valid(row?.model,fleet.length-1)){
    const s=load(row,row.model)
    if(s.port>=0)storage.push(s)
   }
  }
  next=Math.max(next,valid(data?.next,1e8)?data.next:1,active.id+1,...storage.map(s=>s.id+1))
  dress(ship)
 }
 const state=()=>({active,storage,locker,next})
 const name=(s=active)=>s?.name||fleet[s?.model??tier].name
 const callsign=s=>'ST–'+String(s.id).padStart(3,'0')
 const colorCode=n=>'#'+n.toString(16).padStart(6,'0')
 function stats(){
  return {owned:storage.length+1,modules:active.mods.length,flights:active.flights,
   named:[active,...storage].filter(s=>s.name).length,souvenirs:active.pins.length}
 }
 function scheme(model){
  return active.color?paint[active.color].slice(1):model.paintKeys
 }
 function capture(model){
  // Match exact baked enamel, stripe and trim vertices. Leave the visor,
  // engines, instrument tint, lamps and all collision geometry unchanged.
  const groups=[],colors=model.paintKeys?.map(c=>new T.Color(c))||[]
  model.root.traverse(o=>{
   const a=o.geometry?.attributes
   if(!a?.color||!a.finish)return
   const classes=colors.map(()=>[]),weather=new Float32Array(a.color.count)
   for(let j=0;j<a.color.count;j++){
    const c=a.color
    const id=colors.findIndex(t=>Math.abs(t.r-c.getX(j))+Math.abs(t.g-c.getY(j))+Math.abs(t.b-c.getZ(j))<.00001)
    if(id===-1)continue
    classes[id].push(j)
    const x=Math.abs(a.position.getX(j)),y=a.position.getY(j),z=a.position.getZ(j)
    // Broad scorch along the nose and leading edges, narrow streaks aft.
    const grain=(mixSeed((x*154|0)^Math.imul(y*231|0,9277)^active.id)&255)/255
    weather[j]=.12+.31*sat((1-z)/5)+.28*sat((z-5)/10)+.47*grain**12
   }
   if(classes.some(a=>a.length))groups.push({colors:a.color,classes,weather})
  })
  const plate=makeScreen(768,384)
  const award=new T.Mesh(new T.PlaneGeometry(.72,.36),new T.MeshBasicMaterial({map:plate}))
  award.position.set(-.949,2.685,3.187);award.rotation.y=PI/2
  model.root.add(award)
  const record={plate,groups}
  plates.set(model,record)
  return record
 }
 function drawPlate(plate){
  const c=plate.image.getContext('2d')
  c.fillStyle='#102330';c.fillRect(0,0,768,384)
  c.strokeStyle='#6b909a';c.lineWidth=7;c.strokeRect(7,7,754,370)
  c.textAlign='left'
  c.fillStyle='#8de8fa';c.font='500 23px Plex, monospace'
  c.fillText(callsign(active)+'  /  '+current().toUpperCase(),38,56)
  c.font='700 54px Raj, sans-serif';c.fillStyle='#ecf9ff'
  c.fillText(name().toUpperCase(),38,124,692)
  c.fillStyle='#304655';c.fillRect(38,153,692,3)
  for(let i=0;i<stamps.length;i++){
   const x=89+118*i,y=231
   c.strokeStyle=active.pins.includes(i)?stamps[i][3]:'#405663'
   c.lineWidth=4;c.beginPath()
   for(let j=0;j<6;j++){
    const a=PI*j/3
    c.lineTo(x+42*Math.sin(a),y+42*Math.cos(a))
   }
   c.closePath();c.stroke()
   if(active.pins.includes(i)){
    c.fillStyle=c.strokeStyle;c.font='700 44px Raj, sans-serif'
    c.textAlign='center';c.fillText(stamps[i][0][0],x,y+14)
   }
  }
  c.textAlign='center';c.fillStyle='#ddbe86';c.font='500 22px Plex, monospace'
  c.fillText(active.flights+' FLIGHTS   /   '+range(active.metres)+'   /   '+active.pins.length+' HONOURS',384,335)
  plate.needsUpdate=true
 }
 function dress(model){
  if(!active||!model)return
  const {plate,groups}=plates.get(model)||capture(model)
  const tint=(scheme(model)||[]).map(c=>new T.Color(c))
  for(const g of groups){
   g.classes.forEach((list,k)=>{
    const base=tint[k]
    for(const j of list){
     const m=1-active.wear*.009*g.weather[j]
     g.colors.setXYZ(j,base.r*m,base.g*m,base.b*m)
    }
   })
   g.colors.needsUpdate=true
  }
  drawPlate(plate)
 }
 function award(){
  let newStamp=false
  for(const [i,[title,,earned]] of stamps.entries()){
   if(active.pins.includes(i)||!earned(active))continue
   active.pins.push(i);newStamp=true
   F.log(title+' · ship badge',name()+' now carries this honour on the bulkhead in engineering.','hangar')
  }
  if(newStamp)drawPlate(plates.get(ship).plate)
  return newStamp
 }
 function tick(dt){
  if(!dock){
   active.seconds+=dt
   if(previous)active.metres+=previous.distanceTo(pos)
   previous=(previous||V()).copy(pos)
   if(heat>70)active.wear=Math.min(100,active.wear+dt*.007*(heat-70))
  }
  if(time>scanAfter){
   scanAfter=time+3
   if(award()&&dock)F.save()
  }
 }
 function touchdown(st){
  previous=null
  active.flights++;active.wear=Math.min(100,active.wear+1.5)
  if(!active.visits.includes(st.planet.id))active.visits.push(st.planet.id)
  award();dress(ship)
 }
 function tradeIn(i){
  for(const k of active.mods)locker[k]++
  F.log('Trade-in · '+name(),callsign(active)+' released at '+dock.name+' after '+active.flights+' flights. Loose modules remain in your locker.','hangar')
  active=profile(i)
  notice='';pending='';previous=null
 }
 const atYard=()=>!!dock?.yard&&!dock.wild&&(pilot()||seller()?.role==='yard')
 const price=i=>fleet[i].cost||1100
 const fee=s=>Math.ceil(s.wear*9)
 // The spare Kestrel's registration fee adds no value to its free hull.
 const resale=s=>Math.floor(fleet[s.model].cost*.75)
 function outfit(id){
  if(!atYard()||!valid(id,modules.length-1))return
  const [label,,cost,space]=modules[id]
  if(fitted(id)){
   active.mods.splice(active.mods.indexOf(id),1)
   locker[id]++;notice=label+' stored in your locker.'
  }else{
   if(hold()-space<Math.max(1,cargo.length)||!locker[id]&&credits<cost)return
   if(locker[id])locker[id]--
   else credits-=cost
   active.mods.push(id);notice=label+' installed.'
  }
  F.cargo()
 }
 function manage(action,i){
  if(!atYard())return
  if(action==='buy'){
   if(!valid(i,fleet.length-1)||credits<price(i)||storage.length>=40)return
   credits-=price(i)
   const s=profile(i);s.port=dock.id;storage.unshift(s)
   notice=callsign(s)+' · '+name(s)+' is parked at '+dock.name+'. Your active ship is unchanged.'
  }else{
   const s=storage[i]
   if(!s||s.port!==dock.id)return
   if(action==='swap'){
    if(cargo.length+space(s)>fleet[s.model].capacity)return
    active.port=dock.id;storage[i]=active;active=s
    s.port=-1;tier=s.model;previous=null;loadShip();F.cargo()
    notice=name()+' ready. Cargo transferred.'
   }else if(action==='sell'){
    if(pending!==i){
     pending=i
     notice=(resale(s)?'Sell '+name(s)+' for '+money(resale(s))+' CR?':'Release '+name(s)+' without payment?')+' Its equipment returns to the locker.'
     return
    }
    for(const k of s.mods)locker[k]++
    storage.splice(i,1)
    credits+=resale(s);notice=name(s)+' released to the yard.'
   }else return
  }
  pending=''
  F.log('Fleet · '+dock.name,notice,'hangar')
 }
 // The plan view uses the same wing stations and drive positions as the
 // reentry wake. A livery selection updates the real hull and this plan.
 function plan(){
  const {tip,plan,noseZ,end,drives}=ship.wake
  const [base,stripe,trim]=scheme(ship).map(colorCode)
  const points=[...plan.map(p=>[p[0],p[2]]),...plan.slice().reverse().map(p=>[p[0],p[3]])]
  const wing=points.map(v=>v.join(',')).join(' ')
  const span=Math.max(tip*1.1,...drives.map(([x,,,r])=>x+r))+1.4
  const side=`<polygon points="${wing}" fill="${base}" stroke="#0a1623" stroke-width=".08"/>
   <path d="M${plan.map(([x,,a,b])=>x+','+(a*.28+b*.72)).join(' L')}" stroke="${stripe}" stroke-width=".26" fill="none"/>
   ${drives.map(([x,a,b,r])=>`<rect x="${x-r}" y="${a}" width="${2*r}" height="${b-a}" rx="${r}" fill="${stripe}" stroke="#152430" stroke-width=".15"/>
   <rect x="${x-r*.76}" y="${b-.48}" width="${r*1.52}" height=".46" fill="${trim}"/>
   <path d="M${x-.48*r},${b} l${.48*r},1.42 l${.48*r},-1.42" fill="#6ef4ff"/> `).join('')}`
  return `<svg width="100%" height="170" viewBox="${-span} ${noseZ-2} ${span*2} ${end-noseZ+5}" role="img" aria-label="${current()} plan" style="background:radial-gradient(ellipse,#163446,#091822);margin:10px 0">
    <path d="M0,${noseZ-2}V${end+3} M${-span},${end*.42}H${span}" stroke="#629aab" stroke-width=".07" stroke-dasharray=".32 .23"/>
    ${side}<g transform="scale(-1 1)">${side}</g>
    <path d="M0,${noseZ} Q2.45,${noseZ+.9} 2.45,3 L2.45,${end-.5} Q0,${end+.5} -2.45,${end-.5} L-2.45,3 Q-2.45,${noseZ+.9} 0,${noseZ}" fill="${base}" stroke="#0d1b25" stroke-width=".08"/>
    <path d="M0,${noseZ+.58}V${end-.5}" stroke="${stripe}" stroke-width=".96"/>
    <rect x="-1.37" y="-2.4" width="2.74" height="4.3" rx="1.21" fill="#102535" stroke="${trim}" stroke-width=".18"/>
   </svg>`
 }
 function infoHTML(){
  const pins=stamps.map(([title,desc,,color],i)=>`<div class="row"><strong class="grow" style="color:${active.pins.includes(i)?color:'#78909d'}">${active.pins.includes(i)?'◆ ':'◇ '}${title}</strong>
   <p>${desc}</p></div>`).join('')
  return `<div class="fx-grid">
   <section class="fx-card">
    <small class="cyan">${callsign(active)} · ${current()} · ${paint[active.color][0]}</small><h2>${F.esc(name())}</h2>
    ${plan()}
    <div class="toolbar"><input id="vesselLabel" class="grow" aria-label="Ship name" maxlength="22" value="${F.esc(active.name)}" placeholder="${current()}">${btn('rename','Rename')}</div>
    <p>Paint scheme</p>
    <div class="toolbar">${paint.map(([label],i)=>btn('paint '+i,label,i===active.color).replace('<button','<button style="border-left:6px solid '+colorCode(i?paint[i][1]:ship.paintKeys[0])+'"')).join('')}</div>
   </section>
   <section class="fx-card">
    <small class="cyan">Flight record</small>
    <h2>${active.flights} landings · ${range(active.metres)}</h2>
    <p>${Math.floor(active.seconds/60)} min in flight · ${active.visits.length} / ${planets.length} worlds visited</p>
    <div class="row"><div class="grow"><small>Hull wear · ${Math.round(active.wear)}%</small>
     <p>Heat and landings weather the finish.</p></div>
     ${btn('repair','Refinish · '+fee(active)+' CR',false,!atYard()||!active.wear||credits<fee(active))}</div>
    <small class="amber">Engineering bulkhead · ${active.pins.length} / ${stamps.length} badges</small>
    ${pins}
   </section></div>`
 }
 function mountsHTML(){
  return `<p class="fx-note">${capacity()} racks in use by modules. At least one rack must remain for freight. Uninstalled modules stay in your locker and can be fitted on another ship.</p>
   <div class="fx-grid">${modules.map(([label,,cost,n,desc],i)=>{
    const installed=fitted(i),free=hold()-n>=Math.max(1,cargo.length)
    const caption=installed?'Remove':!free?'Needs room':locker[i]?'Install from locker':'Install · '+money(cost)+' CR'
    return `<section class="fx-card"><small class="${installed?'mint':'cyan'}">${installed?'Installed':'Available'} · ${n} SCU · ${locker[i]} in locker</small>
    <h2>${label}</h2><p>${desc}</p>${btn('mod '+i,caption,installed,!atYard()||!installed&&(!free||!locker[i]&&credits<cost))}</section>`
   }).join('')}</div>`
 }
 function fleetHTML(){
  const parked=storage.map((s,i)=>{
   const st=ports[s.port],here=dock===st,room=fleet[s.model].capacity-space(s)
   const label=resale(s)?(pending===i?'Confirm sale':'Sell')+' · '+money(resale(s))+' CR':pending===i?'Confirm release':'Release'
   return `<div class="row"><div class="grow"><small>${callsign(s)} · ${fleet[s.model].name} · ${room} SCU</small>
    <strong>${F.esc(name(s))}</strong><p>${F.esc(st.name)} · ${F.esc(st.planet.name)} · ${s.flights} flights</p></div>
    <div class="toolbar">${here?btn('swap '+i,cargo.length>room?'Excess cargo':'Make active',true,!atYard()||cargo.length>room)+
     btn('sell '+i,label,false,!atYard()):btn('locate '+i,'Plot hangar',false,!!guidance)}</div></div>`
  }).join('')
  const newShips=fleet.map((v,i)=>`<div class="row"><div class="grow"><small>${v.role} · ${v.capacity} SCU</small><strong>${v.name}</strong>${v.cost?'':'<p>Registration fee only. No resale value.</p>'}</div>
   ${btn('buy '+i,'Buy · '+money(price(i))+' CR',false,!atYard()||storage.length>=40||credits<price(i))}</div>`).join('')
  return `<h2>Parked ships · ${storage.length}</h2>
   ${parked||'<p>Your active ship flies with you. Purchase a spare below to start a fleet.</p>'}
   <p class="fx-note">New hulls stay at this shipyard until you make them active. Swapping transfers your freight, parks your previous ship here and preserves its upgrades. The dealer’s separate trade-in releases your active ship.</p>
   <h2>Buy a spare hull</h2>${newShips}`
 }
 function html(){
  return `<div class="toolbar">${btn('profile','My ship',page==='profile')}${btn('mounts','Outfitting',page==='mounts')}${btn('fleet','Fleet · '+(storage.length+1),page==='fleet')}</div>
   ${notice?'<p class="fx-note">'+F.esc(notice)+'</p>':''}
   ${atYard()?'':'<p class="fx-note">For service, park at a shipyard and use the pilot seat or visit the dealer.</p>'}
   ${page==='profile'?infoHTML():page==='mounts'?mountsHTML():fleetHTML()}`
 }
 function action(cmd){
  const [op,n]=cmd.split(' '),i=Number(n)
  notice=''
  if(op!=='sell')pending=''
  if(op==='locate'&&storage[i]&&!guidance){route(ports[storage[i].port],[],'hangar');return}
  if(['profile','mounts','fleet'].includes(op)){
   page=op;F.open('hangar');panel.scrollTop=0;return
  }
  if(op==='rename'){
   active.name=clean(panel.querySelector('#vesselLabel')?.value)
   notice='Registration updated · '+name()
   F.log('Registry · '+callsign(active),name()+' registered as a '+current()+'.','hangar')
   dress(ship)
  }
  if(op==='paint'&&valid(i,paint.length-1)){
   active.color=i;dress(ship)
   notice=paint[i][0]+' applied. Use V from the pilot seat to inspect the hull.'
  }
  if(op==='repair'&&atYard()&&active.wear&&credits>=fee(active)){
   credits-=fee(active);active.wear=0;dress(ship);notice='Factory finish restored.'
  }
  if(op==='mod')outfit(i)
  if(['buy','sell','swap'].includes(op))manage(op,i)
  F.save();F.open('hangar')
 }
 F.add('hangar',{
  title:'Hangar',subtitle:'Name and paint your ship, fit modules and manage parked vessels.',
  init,state,stats,html,action,name,capacity,dress,tick,touchdown,tradeIn,
  launch(){previous=pos.clone()},
  relocate(){previous=null},
  summary:()=>name()+' · '+active.mods.length+' fitted · '+storage.length+' parked',
  labels:()=>active?.mods.flatMap(i=>Array(modules[i][3]).fill(modules[i][1]))||[],
  thrust:()=>fitted(0)?1.18:1,cooling:()=>fitted(1)?1.65:1,drive:()=>fitted(2)?1.22:1,damping:()=>fitted(3)?.5:1
 })
})()
