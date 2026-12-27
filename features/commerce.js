// Ports keep the seeded economy as their long-run equilibrium. All shoppers
// cross the same order book, including the pilot, freighters and factories.
;(()=>{
 const prices=[85,135,210,270,380,550]
 const lines=[
  ['Growing beds','chips irrigate the upper terraces'],
  ['Arc furnace','medicine keeps the furnace crews at work'],
  ['Coolant still','iridium filters strip impurities'],
  ['Clean room','nutrient gels feed the etching baths'],
  ['Drug synthesis','alloy seals the sterile ampoules'],
  ['Extraction rig','coolant keeps the drill heads running']
 ]
 const news=[
  ['Pump failure',2,1,'Engineers need fresh coolant before they can restart the main loop.'],
  ['First harvest',0,-1,'The new terraces are bearing fruit. The growers need outbound space.'],
  ['Quarantine lifted',4,1,'A reopened clinic needs medicine to restock its wards.'],
  ['Rich seam',5,-1,'An assay crew has struck iridium. The loading bays are overflowing.'],
  ['Habitat expansion',1,1,'The dockworkers need structural alloy for a new residential wing.'],
  ['Clean room online',3,-1,'The first production run has exceeded its quota. Chips are going cheap.'],
  ['Root blight',0,1,'A failed crop has left the kitchens short of fresh produce.'],
  ['Retired freighters',1,-1,'Salvage crews are selling reclaimed hull plate by the rack.'],
  ['Guidance recall',3,1,'Traffic control needs replacement boards for every approach beacon.'],
  ['Deep freeze',2,-1,'The cold snap has left a surplus in the thermal reserve.'],
  ['Reactor refit',5,1,'The engineering watch needs iridium for new reactor shielding.'],
  ['Relief fleet returns',4,-1,'The last hospital ship has unloaded its unused supplies.']
 ]
 const cycle=25,cap=96
 const clock=s=>Math.floor(Math.ceil(Math.max(0,s))/60)+'m '+pad(Math.ceil(Math.max(0,s))%60)+'s'
 const location=s=>F.esc(s.name)+' · '+F.esc(s.planet.name)
 const whole=(n,max=1e6)=>Number.isInteger(n)&&n>=0&&n<=max
 const btn=(...a)=>F.btn('markets',...a)
 let turn=0,newsPorts=[],headlines=[],stores=[],tab='news',view=-1,lot=1
 // The Mouth strikes one city. Its industry and local freight routes
 // still come from this world's seed, including in older systems.
 const city=planets.at(-1).hub,chip=3,bounty=280
 let powerGrid='',delivered=0
 const grid=()=>powerGrid
 const relief=()=>powerGrid==='dark'?2-delivered:0
 const offline=st=>st===city&&powerGrid==='dark'
 function outage(choice){
  if(powerGrid||!['ship','city'].includes(choice))return powerGrid
  const {stock,sector}=store(city)
  powerGrid=choice==='city'?'saved':'dark'
  if(offline(city)){
   stock[sector]=Math.floor(stock[sector]*.35)
   stock[chip]=0
   F.log('Grid offline · '+city.name,'Sell 2 SCU of microchips to the local broker to restart the grid. Split deliveries count. Market wire has the relief route.','markets')
  }else{
   stock[sector]=Math.min(cap,stock[sector]+14)
   F.log('Grid protected · '+city.name,'The factory stayed online. Local '+goods[sector].toLowerCase()+' quotes are now 12% lower and the plant has added a third production line.','markets')
  }
  settle(city)
  F.save()
  return powerGrid
 }
 // Only hand deliveries at the public counter carry grid spares. NPC
 // consignments and contract settlements never advance this order.
 function transaction(st,i,buy,n){
  if(!offline(st)||i!==chip||buy||!whole(n,cap)||!n)return
  const accepted=Math.min(n,relief()),z=store(st)
  delivered+=accepted
  z.stock[chip]=Math.max(0,z.stock[chip]-accepted)
  if(relief()){
   F.log('Grid repairs · '+city.name,'The technicians have the first rack. One more SCU of microchips will restart the grid.','markets')
   F.say(city.name+' Control','First bank online. We need one more rack of microchips for the main circuit.','radio','calm')
  }else{
   powerGrid='restored'
   credits+=bounty
   F.log('Power restored · '+city.name,'The lights are back. +'+bounty+' CR relief bonus. The factory has reopened with a 6% discount on '+goods[z.sector].toLowerCase()+'.','markets')
   F.say(city.name+' Control','I can see the lights coming on all the way up the hill. We sent your crew '+bounty+' credits. Thank you.','radio','happy')
  }
  settle(st)
  // The broker saves wallet, cargo, factory and story together.
 }
 function gridNotice(){
  if(!powerGrid)return ''
  const line=offline(city)?'Grid offline · Sell '+relief()+' more SCU of microchips to the city broker for a '+bounty+' CR relief bonus. Local chips are reserved.':
   (powerGrid==='saved'?'Grid protected · Extra production · 12%':'Grid restored · Relief paid · 6%')+' off local '+goods[store(city).sector].toLowerCase()+' quotes.'
  return '<p class="fx-note"><b>'+F.esc(city.name)+'</b> · '+line+'</p>'
 }
 function gridHTML(){
  if(!powerGrid)return ''
  const need=relief(),aboard=count(chip)
  let buttons=btn('port '+city.id,'Inspect grid')
  if(need){
   const supplier=aboard<need?source(chip,need-aboard):null
   if(supplier&&supplier!==dock)buttons+=btn('plot '+supplier.id+' '+city.id+' '+chip,'Plot supplier + city',true,!!guidance)
   if(city!==dock)buttons+=btn('plot '+city.id+' '+city.id+' '+chip,'Plot relief port',aboard>=need,!!guidance)
   buttons+='<small>Microchips · '+aboard+' unsealed aboard · '+delivered+' / 2 delivered</small>'
  }
  return gridNotice()+'<div class="toolbar">'+buttons+'</div>'
 }
 function store(st){
  if(!stores[st.id]){
   const base=st.prices.slice(),sector=st.industry??base.indexOf(Math.min(...base))
   const target=base.map((p,i)=>p<prices[i]*.7?42:p>prices[i]*1.3?12:25)
   const rng=F.rng('stock/'+st.id),stock=target.map(q=>q+Math.floor(rng()*7)-3)
   stores[st.id]={sector,target,base,stock}
  }
  return stores[st.id]
 }
 // Marginal quote for one available unit. Paying the spread at the same
 // stock boundary in reverse guarantees every round trip costs credits.
 function ask(st,i,q){
  const z=store(st),event=z.event
  let ratio=clamp(1+.019*(z.target[i]-q),.42,1.92)
  if(event&&event.i===i){
   ratio*=1+sat(event.sign*(event.goal-q)/28)*(event.sign===1?.7:-.35)
  }
  if(st===city&&i===z.sector)ratio*=powerGrid==='saved'?.88:powerGrid==='restored'?.94:1
  return Math.max(1,Math.round(z.base[i]*ratio))
 }
 function refresh(st){
  const z=store(st)
  // Route excess to emergency stores so a freighter cannot fill the
  // last two loading bays and lock the player out of the relief order.
  if(offline(st))z.stock[chip]=Math.min(z.stock[chip],cap-2)
  for(let i=0;i<goods.length;i++)st.prices[i]=ask(st,i,z.stock[i])
 }
 function limit(st,i,buy){
  if(buy&&i===chip&&offline(st))return 0
  const q=store(st).stock[i]
  return buy?q:cap-q
 }
 function bid(st,i){
  const q=store(st).stock[i]
  return q===cap?0:Math.floor(ask(st,i,q+1)*.95)
 }
 function total(st,i,buy,n){
  const q=store(st).stock[i],size=Math.min(n,limit(st,i,buy))
  let sum=0
  for(let j=0;j<size;j++)sum+=buy?ask(st,i,q-j):Math.floor(ask(st,i,q+j+1)*.95)
  return sum
 }
 function afford(st,i,budget){
  const q=limit(st,i,true)
  let n=0
  while(n<q&&(budget-=ask(st,i,q-n))>=0)n++
  return n
 }
 function source(i,n=1){
  const options=ports.filter(st=>limit(st,i,true)>0)
  return options.sort((a,b)=>Math.min(n,limit(b,i,true))-Math.min(n,limit(a,i,true))||
   total(a,i,true,n)-total(b,i,true,n))[0]
 }
 function bulletin(serial){
  const id=newsPorts[((serial%newsPorts.length)+newsPorts.length)%newsPorts.length]
  const type=((serial+seed)%news.length+news.length)%news.length
  const [,i,sign]=news[type]
  return {id,type,i,sign,end:(serial+2)*3}
 }
 function breakNews(serial,announce){
  const event=bulletin(serial),st=ports[event.id],z=store(st)
  const {type,i,sign}=event
  // Emergency demand consumes reserves first. A supply glut brings
  // inventory straight to the loading bay. Both clear as traders respond.
  z.stock[i]=sign>0?Math.max(1,z.stock[i]-16):Math.min(cap,z.stock[i]+25)
  event.goal=clamp(z.stock[i]+sign*24,1,cap)
  z.event=event
  headlines.push(event)
  if(announce){
   F.log('MNN · '+news[type][0],st.name+' / '+st.planet.name+' · '+news[type][3],'markets')
   if(until<=time&&!guidance&&!F.modules.races.engine())notify('MNN  /  '+news[type][0]+' at '+st.name+'  ·  '+goods[i]+(sign>0?' wanted':' surplus'),4)
  }
 }
 function remaining(e){return (e.goal-store(ports[e.id]).stock[e.i])*e.sign}
 function settle(st,player=false){
  const z=store(st),e=z.event
  if(e&&(remaining(e)<=0||turn>=e.end)){
   if(player)F.log('MNN · '+st.name,news[e.type][0]+' resolved. Your trade cleared the final order.','markets')
   headlines=headlines.filter(h=>h!==e)
   delete z.event
  }
  refresh(st)
 }
 function trade(st,i,buy,n){
  const z=store(st)
  z.stock[i]+=Math.min(limit(st,i,buy),n)*(buy?-1:1)
  settle(st,true)
 }
 function advance(){
  ++turn
  for(const st of ports){
   const {stock,target,sector,event}=store(st)
   const input=(sector+3)%goods.length
   // Consume inputs first, so an exhausted factory must wait one cycle
   // for arriving cargo. Ports export surpluses and reorder shortages.
   if(!offline(st)&&stock[input]&&stock[sector]<cap-1){
    stock[input]--
    stock[sector]=Math.min(cap,stock[sector]+(st===city&&powerGrid==='saved'?3:2))
   }
   for(let i=0;i<goods.length;i++){
    if(offline(st)&&(i===chip||i===sector))continue
    const gap=target[i]-stock[i]
    const rate=event?.i===i?1:gap<0?3:2
    stock[i]+=clamp(gap,-rate,rate)
   }
   settle(st)
  }
  if(turn%3===0){
   breakNews(turn/3,true)
   refresh(ports[headlines.at(-1).id])
  }
 }
 function init(saved){
  if(['saved','dark','restored'].includes(saved?.grid))powerGrid=saved.grid
  delivered=powerGrid==='restored'?2:powerGrid==='dark'&&saved?.delivered===1?1:0
  turn=Math.floor(orbitalClock/cycle)
  newsPorts=shuffle(ports.filter(st=>st!==ports[0]&&st!==ports[0].planet.hub).map(st=>st.id),F.rng('news'))
  // Touchdown can save between the clock crossing a boundary and the next tick.
  const valid=whole(saved?.turn,1e12)&&turn-saved.turn>=0&&turn-saved.turn<=1&&Array.isArray(saved.stock)&&Array.isArray(saved.headlines)
  if(valid)turn=saved.turn
  for(const st of ports){
   const z=store(st),row=valid&&saved.stock[st.id]
   if(Array.isArray(row)&&row.length===goods.length&&row.every(q=>whole(q,cap)))z.stock=row.slice()
  }
  for(const n of [Math.floor(turn/3)-1,Math.floor(turn/3)]){
   if(!valid){breakNews(n,false);continue}
   const e=bulletin(n),record=saved.headlines.find(h=>h?.id===e.id&&h.end===e.end)
   if(!record||!whole(record.goal,cap))continue
   e.goal=record.goal
   if(remaining(e)>0){headlines.push(e);store(ports[e.id]).event=e}
  }
  ports.forEach(refresh)
  if(!powerGrid&&typeof savedFeatures!=='undefined')outage(savedFeatures?.relays?.choice)
 }
 function state(){
  return {grid:powerGrid,delivered,stock:stores.map(z=>z.stock),turn,headlines:headlines.map(({id,goal,end})=>({id,goal,end}))}
 }
 function routeButtons(from,to,i){
  const depart=dock===from?to:from
  return btn('plot '+from.id+' '+to.id+' '+i,depart===from?'Plot both stops':'Plot buyer',true,!!guidance)
 }
 function dispatchHTML(){
  const next=bulletin(Math.floor(turn/3)+1),nextAt=(next.end-6)*cycle-orbitalClock
  const feature=headlines.slice().reverse().map(e=>{
   const st=ports[e.id],{i,sign}=e,[name,,,story]=news[e.type]
   const from=sign>0?source(i):st,to=sign>0?st:bestMarket(i)
   const other=sign>0?from:to
   const route=from&&from!==to&&bid(to,i)>from.prices[i]
   return `<section class="fx-card">
    <small class="${sign>0?'amber':'mint'}">${sign>0?'Shortage':'Surplus'} · ${clock(e.end*cycle-orbitalClock)} left</small>
    <h2>${name}</h2><strong>${location(st)}</strong>
    <p>${story}</p>
    <div class="row"><div class="grow"><small>${remaining(e)} SCU to clear</small><strong>${goods[i]}</strong></div>
    <strong class="amber">${sign>0?'Sell at '+bid(st,i):'Buy at '+st.prices[i]} CR</strong></div>
    ${route?`<p>${sign>0?'Load at':'Deliver to'} ${F.esc(other.name)} for <strong class="mint">+${bid(to,i)-from.prices[i]} CR</strong> on the first unit.</p>`:''}
    <div class="toolbar">${route?routeButtons(from,to,i):''}${btn('port '+st.id,'Inspect')}</div>
   </section>`
  }).join('')
  return `<div class="fx-grid">${feature||'<p class="fx-note">All emergency orders filled. Watch the incoming report for the next opening.</p>'}
   <section class="fx-card"><small class="cyan">Advance wire · in ${clock(nextAt)}</small>
   <h2>${location(ports[next.id])}</h2><p>${news[next.type][0]} expected. Brokers anticipate ${next.sign>0?'fresh demand for':'a glut of'} <strong>${goods[next.i].toLowerCase()}</strong>.</p>
   ${btn('port '+next.id,'Check stores')}</section></div>`
 }
 function routesHTML(){
  const routes=goods.map((g,i)=>{
   const from=source(i,lot)
   if(!from||limit(from,i,true)<lot)return ''
   const buyers=ports.filter(s=>limit(s,i,false)>=lot&&s!==from)
   const to=buyers.sort((a,b)=>total(b,i,false,lot)-total(a,i,false,lot))[0]
   if(!to)return ''
   const cost=total(from,i,true,lot),net=total(to,i,false,lot)-cost
   return {net,html:`<section class="fx-card">
    <div class="toolbar"><h2 class="grow">${g}</h2><strong class="${net>0?'mint':'amber'}">${net>0?'+':''}${money(net)} CR</strong></div>
    <small class="${cost>credits?'amber':'cyan'}">${lot} SCU · ${money(cost)} CR to load</small>
    <p><strong>${location(from)}</strong><br>→ ${location(to)}</p>
    <div class="toolbar">${routeButtons(from,to,i)} ${btn('port '+from.id,'Origin')}</div></section>`}
  }).filter(Boolean).sort((a,b)=>b.net-a.net)
  return `<div class="toolbar"><small>Order size</small>${[1,5,12,24,36].map(n=>btn('lot '+n,n+' SCU',lot===n)).join('')}</div>
   <p class="fx-note">Order totals include every price change across the lot. ${hold()-cargo.length} racks free. Brokers refresh orders in ${clock((turn+1)*cycle-orbitalClock)}.</p>
   <div class="fx-grid">${routes.map(x=>x.html).join('')||'<p>No matching orders at this size.</p>'}</div>`
 }
 function productionHTML(){
  const st=ports[view]||marketPort(),{stock,sector}=store(st),input=(sector+3)%goods.length
  const choices=[...new Set([marketPort(),ports[target.id],st].filter(Boolean))]
  const rows=goods.map((g,i)=>`<tr><td>${g}</td><td class="cyan">${limit(st,i,true)}</td><td>${limit(st,i,true)?st.prices[i]:'—'}</td>
   <td>${bid(st,i)||'—'}</td><td>${offline(st)&&i===chip?'Relief':i===sector?'Output':i===input?'Input':'Trade'}</td></tr>`).join('')
  return `<div class="toolbar">${choices.map(s=>btn('port '+s.id,s.name,s===st)).join('')}</div>
   <div class="row"><div class="grow"><small>${lines[sector][0]} · ${offline(st)?'offline':stock[input]?'running':'starved'}</small><h2>${location(st)}</h2>
   <p>${goods[input]} → ${goods[sector]} · ${lines[sector][1]}.</p></div>
   ${btn('plot '+st.id+' '+st.id+' '+input,'Plot port',true,!!guidance||st===dock)}</div>
   <table><thead><tr><th>Goods</th><th>SCU</th><th>Buy</th><th>Sell</th><th>Flow</th></tr></thead><tbody>${rows}</tbody></table>
   <p class="fx-note">${offline(st)?'Production halted. The city is running on emergency reserves.':'One input yields '+(st===city&&powerGrid==='saved'?'three':'two')+' outputs every '+cycle+' seconds if space permits.'} Freighters carry off surpluses and refill shortages. Buying pushes the next quote up. Selling pushes it down.</p>`
 }
 F.add('markets',{
  title:'Market wire',subtitle:'News, inventories and trade routes',
  init,state,limit,afford,trade,total,bid,source,grid,relief,gridNotice,outage,transaction,
  tick(){if(orbitalClock>=(turn+1)*cycle)advance()},
  status(){if(offline(dock))return 'Grid offline · Sell '+relief()+' SCU microchips'},
  assignment(){
   const need=relief()
   if(!need)return
   const aboard=Math.min(count(chip),need),ready=aboard>0
   const supplier=selected===chip&&itinerary[0]===city
   const goal=ready?'At the broker, press E to sell '+aboard+' SCU of microchips':'Press B and open Market wire to find '+need+' SCU of microchips'
   return {title:'Restore power to '+city.name,goal,ready,step:delivered+'-'+aboard,matches:target===city||supplier}
  },
  summary(){
   if(relief())return city.name+' · '+relief()+' SCU microchips needed'
   const e=headlines.at(-1)
   return e?goods[e.i]+(e.sign>0?' needed at ':' surplus at ')+ports[e.id].name:'All emergency orders filled'
  },
  html(){
   return `${gridHTML()}<div class="toolbar">${btn('news','MNN',tab==='news')}${btn('routes','Trade routes',tab==='routes')}${btn('plant','Production',tab==='plant')}</div>
    ${guidance?'<p class="amber">Cancel guidance with X before replotting.</p>':''}
    ${tab==='news'?dispatchHTML():tab==='routes'?routesHTML():productionHTML()}`
  },
  action(cmd){
   const [op,...values]=cmd.split(' '),[a,b,i]=values.map(Number)
   if(op==='plot'){
    if(guidance||!ports[a]||!ports[b]||!goods[i])return
    selected=i
    if(dock===ports[a]||a===b)route(ports[b],[],'markets')
    else route(ports[a],[ports[b]],'markets')
    return
   }
   if(op==='port'&&ports[a]){view=a;tab='plant'}
   if(op==='lot'&&whole(a,36)&&a)lot=a
   if(['news','routes','plant'].includes(op)){tab=op;view=-1}
   F.open('markets')
  }
 })

 // A signed manifest reserves real hold slots. Ordinary commodities with
 // the same base type can still be traded, but sealed units stay aboard.
 const jbtn=(...a)=>F.btn('jobs',...a)
 const protection={
  time:['Priority','Your bonus decays after the deadline. The clock runs from launch and pauses at every landing.'],
  cold:['Cryogenic','Hold the core at 60° or below. Press 3 for cooling. Riding the blue drive current saves heat.'],
  shock:['Fragile','Keep below 260 m/s² on manual impulse. Avoid boost, sharp turns at speed and emergency braking.'],
  smooth:['Comfort','Passengers dislike rough air and sudden acceleration. Ease the throttle near clouds and stay below 260 m/s².'],
  live:['Life support','The habitat shares the boost cells. Keep charge above 40% and core temperature at or below 75°.'],
  illicit:['Contraband','Customs scans the last 12 km. Press 3 for cooling or deploy shielding before you enter the zone.'],
  stable:['Insulated','A reinforced rack protects the package. Take as long as you need.']
 }
 // The first eleven lines correspond to hull IDs. Hull choice affects
 // compensation, not access. Mixed careers can be flown on one vessel.
 const careers=[
  {name:'The last post',client:'Free Postal Union',label:'Letters',k:3,n:1,fee:820,risk:'time',seconds:210,path:'local',
   brief:'Get a pouch of ballot papers to the returning officer before the count.'},
  {name:'The cold chain',client:'Ward Seven',label:'Cryo meds',k:4,n:4,fee:2100,risk:'cold',path:'ground',
   brief:'Carry stem cells from the orbital bank to a field hospital. Watch the core on reentry.'},
  {name:'Bridge of iron',client:'Civic Engineering',label:'Girders',k:1,n:22,fee:7200,risk:'stable',path:'pair',
   brief:'An orbital fabricator must certify the trusses before the construction crew can install them. Dock at both stops.'},
  {name:'Split second',client:'Circuit Office',label:'Race clock',k:3,n:1,fee:1700,risk:'time',seconds:108,path:'orbit',
   brief:'Race the clock to the timing desk. Find the blue current in transit and stay with it.'},
  {name:'Below the cloud',client:'Atmospheric Office',label:'Radar',k:3,n:2,fee:2700,risk:'stable',path:'ground',task:'survey',
   brief:'Map the wind shear over the destination world before docking. Fly manually at 50–900 m above terrain and 90 m/s or faster for 8 seconds.'},
  {name:'Window seat',client:'Grand Meridian',label:'VIP suite',k:0,n:6,fee:3900,risk:'smooth',path:'ground',
   brief:'Carry an orchestra and its instruments to a surface performance. Give them a smooth ride.'},
  {name:'First core',client:'Mineral Survey',label:'Core drill',k:5,n:2,fee:2350,risk:'stable',path:'local',task:'field',
   brief:'Land outside any port on the destination planet with L. Spend 8 seconds on dry ground outside your ship to gather samples, then deliver them.'},
  {name:'Dead weight',client:'Reclamation Guild',label:'Isotopes',k:5,n:12,fee:5700,risk:'shock',path:'remote',
   brief:'Take recovered isotope casks to an orbital vault. Avoid hard braking near the berth.'},
  {name:'Trace a fugitive',client:'Transit Marshals',label:'Sniffer',k:3,n:1,fee:2800,risk:'stable',path:'intercept',task:'trace',
   brief:'Identify a forged transponder near the destination station. Hold within 5 km below 90 m/s for 6 seconds with guidance off. Dock to claim the bounty.'},
  {name:'Garden express',client:'Seed Archive',label:'Habitat',k:0,n:8,fee:4300,risk:'live',path:'ground',
   brief:'Move a live colony of pollinators to their new orchard. Reserve enough power for the hive.'},
  {name:'Three horizons',client:'Far Survey',label:'Field lab',k:4,n:14,fee:12800,risk:'cold',path:'expedition',
   brief:'Bring a refrigerated field laboratory to three worlds. Dock at each site to collect samples for the final archive.'},
  {name:'Quiet passage',client:'Unlisted sender',label:'Spare kit',k:2,n:3,fee:2550,risk:'illicit',path:'remote',
   brief:'Slip restricted circuitry through the far customs cordon. Every second in the beam cuts your pay.'}
 ]
 let active=null,careerLog=[],earned=0,review=-1,confirmCancel=false
 let lastV=null,warning='',wasDanger=false
 const signed=()=>careerLog.reduce((a,b)=>a+b,0)
 const rank=id=>Math.min(3,Math.floor(careerLog[id]/3))
 const rankText=id=>['Apprentice','Licensed','Senior','Master'][rank(id)]
 const destination=()=>ports[active.stops[active.step]]
 const line=()=>careers[active.id]
 const taskLength=c=>c.task==='trace'?6:c.task?8:0
 function manifest(id,origin){
  const c=careers[id],rng=F.rng('contracts/'+origin.id+'/'+id+'/'+careerLog[id])
  const rest=shuffle(ports.filter(s=>s!==origin),rng)
  const remote=s=>s.planet!==origin.planet
  const orbit=s=>!s.ground&&remote(s)
  const ground=s=>s.ground&&remote(s)
  const first=rest.find(orbit),second=rest.find(s=>ground(s)&&s.planet!==first.planet)
  const plans={
   local:[origin.planet.hub!==origin?origin.planet.hub:rest.find(s=>s.planet===origin.planet&&!s.ground)],
   orbit:[rest.find(s=>s.planet===origin.planet&&!s.ground)||first],
   ground:[rest.find(ground)],
   remote:[first],
   pair:[first,second],
   expedition:[first,second,rest.find(s=>!remote(s)&&s.ground)],
   intercept:[rest.find(s=>s.orbit)||first]
  }
  return plans[c.path].map(st=>st.id)
 }
 function offer(id){
  const c=careers[id]
  const stops=manifest(id,dock)
  return {id,origin:dock.id,stops,step:0,hull:tier,condition:100,age:0,progress:0,shield:0,used:false}
 }
 function payout(job){
  const c=careers[job.id],specialty=job.hull===job.id&&tier===job.id
  return Math.round(c.fee*(1+(specialty?.25:0)+rank(job.id)*.1)*(.25+.75*job.condition/100))
 }
 function locked(k){return active&&line().k===k?line().n:0}
 function labels(){
  const c=active&&line()
  let sealed=c?.n||0
  const crates=cargo.map(k=>c&&k===c.k&&sealed>0?(sealed--,c.label):goods[k])
  return crates.concat(F.modules.hangar?.labels()||[])
 }
 function release(){
  const c=line()
  for(let n=0;n<c.n;n++){
   const idx=cargo.lastIndexOf(c.k)
   if(idx>=0)cargo.splice(idx,1)
  }
  active=null;confirmCancel=false;review=-1;warning='';lastV=null;wasDanger=false
  F.cargo()
 }
 function plot(){
  if(!active||guidance)return
  route(destination(),active.stops.slice(active.step+1).map(id=>ports[id]),'jobs')
 }
 function take(id){
  const c=careers[id]
  if(active||!c||guidance||!dock||dock.wild||cargo.length+c.n>hold())return
  active=offer(id)
  F.modules.score.play('contract')
  for(let i=0;i<c.n;i++)cargo.push(c.k)
  review=-1
  F.cargo()
  F.log(c.name,c.client+' / '+c.n+' sealed SCU. '+c.brief,'jobs')
  plot()
 }
 function readJob(saved){
  careerLog=careers.map((_,i)=>whole(saved?.flights?.[i])?saved.flights[i]:0)
  earned=Number.isSafeInteger(saved?.earned)&&saved.earned>=0?saved.earned:0
  const a=saved?.active
  if(!a||!whole(a.id,careers.length-1)||!whole(a.origin,ports.length-1)||!whole(a.hull,fleet.length-1))return
  const c=careers[a.id],stops=manifest(a.id,ports[a.origin])
  if(!whole(a.step,stops.length-1)||cargo.filter(k=>k===c.k).length<c.n)return
  const bounded=(n,max)=>Number.isFinite(n)&&n>=0&&n<=max
  if(!bounded(a.condition,100)||!bounded(a.age,1e9)||!bounded(a.progress,taskLength(c))||!bounded(a.shield,20))return
  active={id:a.id,origin:a.origin,stops,step:a.step,hull:a.hull,condition:a.condition,
   age:a.age,progress:a.progress,shield:a.shield,used:!!a.used}
 }
 function needsTask(){return active.progress<taskLength(line())}
 function protectable(c){return c.risk!=='time'&&c.risk!=='stable'}
 function taskHint(){
  const c=line(),s=destination(),left=Math.ceil(taskLength(c)-active.progress)+'s'
  if(c.task==='field')return s.planet.name+' · '+(dock?.wild&&dock.planet===s.planet?'Walk on dry ground':'Press L to land on dry ground')+' · '+left
  if(c.task==='survey')return 'Fly manually · '+s.planet.name+' · 50–900 m · ≥90 m/s · '+left
  if(c.task==='trace')return 'Fly manually · '+s.name+' · <5 km · <90 m/s · '+left
 }
 function checkTask(c,dt){
  const s=destination()
  if(!needsTask()||nearWorld!==s.planet)return
  const manual=pilot()&&!guidance&&!dock
  const observing=c.task==='trace'?manual&&pos.distanceTo(s.pos)<5000&&speed<90:
   c.task==='field'?mode==='wild'&&!swimming:
   manual&&alt>=50&&alt<=900&&speed>=90
  if(!observing)return
  active.progress=Math.min(taskLength(c),active.progress+dt)
  if(!needsTask()){
   tone(810)
   notify((c.task==='field'?'Core sealed':c.task==='trace'?'Identity confirmed':'Survey complete')+'  /  Dock at '+s.name,5)
   F.save()
  }
 }
 function exposure(c,acc){
  switch(c.risk){
   case 'time':return active.age>c.seconds?'Overdue':''
   case 'cold':return heat>60?'Hot core · 3 to cool':''
   case 'shock':return acc>260?'High acceleration':''
   case 'smooth':return acc>260?'High acceleration':!guidance&&airLoad()>.78?'Turbulence · slow down':''
   case 'live':return charge<.4?'Low charge · cut boost':heat>75?'Hot core · 3 to cool':''
   case 'illicit':return !inJump()&&power!==3&&pos.distanceTo(destination().pos)<12000?'Customs · 3 to cool':''
   default:return ''
  }
 }
 function monitor(dt){
  if(!active||!dt)return
  const c=line()
  checkTask(c,dt)
  if(dock){warning='';lastV=null;return}
  active.age+=dt
  active.shield=Math.max(0,active.shield-dt)
  // Guidance and warp deliberately change reference frames. Only actual
  // manual delta-v can damage an inertial mount.
  const manual=pilot()&&!guidance
  const acc=manual&&lastV?vel.distanceTo(lastV)/dt:0
  lastV=manual?(lastV||V()).copy(vel):null
  warning=active.shield||active.condition<=0?'':exposure(c,acc)
  if(warning){
   if(!wasDanger&&until<=time){
    notify(c.label+'  /  '+warning+(active.used||!protectable(c)?'':'  ·  Y to shield'),2.3)
    tone(270)
   }
   const rate=c.risk==='time'?.8:c.risk==='illicit'?6:c.risk==='smooth'?2:4
   const damping=['cold','live','shock','smooth'].includes(c.risk)?F.modules.hangar?.damping()||1:1
   active.condition=Math.max(0,active.condition-dt*rate*damping)
   if(!active.condition)notify('Contract  /  Bonus exhausted  ·  Base fee still payable',4)
  }
  wasDanger=!!warning
 }
 function deploy(){
  if(!active||!protectable(line())||active.used||dock)return
  active.used=true;active.shield=20;warning=''
  notify('Cargo shield engaged  /  20 seconds',3)
  tone(735);F.save()
 }
 function complete(st){
  if(!active||st!==destination())return
  if(needsTask()){notify('Contract pending  /  '+taskHint(),5);return}
  const c=line()
  if(active.step+1<active.stops.length){
   active.step++
   notify(c.name+'  /  Stop recorded  ·  Next '+destination().name,5)
   F.log(c.name,st.name+' inspection complete. Next stop, '+destination().name+'.','jobs')
   return
  }
  const paid=payout(active)
  credits+=paid;earned+=paid
  if(!c.task&&c.risk!=='illicit')trade(st,c.k,false,c.n)
  const rating=Math.round(active.condition)
  careerLog[active.id]++
  F.log(c.name,'Delivered at '+st.name+' · '+rating+'% bonus retained · '+money(paid)+' CR. '+rankText(active.id)+' with '+c.client+'.','jobs')
  notify(c.name+'  /  Delivered  ·  +'+money(paid)+' CR',5)
  release();tone(960)
 }
 function status(){
  if(!active)return
  const c=line(),a=active,condition=Math.round(a.condition)+'%'
  if(warning)return warning+' · '+condition+(!a.used&&protectable(c)?' · Y shield':'')
  if(needsTask())return taskHint()
  const next=destination().name
  if(a.shield)return 'Shield '+Math.ceil(a.shield)+'s · '+next
  if(c.seconds&&a.age<c.seconds)return next+' · '+clock(c.seconds-a.age)+' left'
  if(a.stops.length>1)return 'Leg '+(a.step+1)+'/'+a.stops.length+' · '+next+' · '+condition
  return c.label+' · '+next+' · '+condition
 }
 const pathHTML=job=>job.stops.map((id,j)=>`<div class="row"><small class="${j===job.step?'amber':'cyan'}">${j<job.step?'Done':pad(j+1)}</small><div class="grow">${location(ports[id])}</div><small>${ports[id].ground?'Surface':'Orbit'}</small></div>`).join('')
 function terms(job,live){
  const c=careers[job.id],risk=protection[c.risk],price=payout(job),isSpecial=job.hull===job.id&&tier===job.id
  const blocked=hold()-cargo.length<c.n
  const percent=Math.round(job.condition)
  const fallback=c.task&&job.progress<taskLength(c)
  return `<div class="fx-grid">
   <section class="fx-card">
    <small class="cyan">${c.client} · ${rankText(job.id)}</small>
    <h2>${c.name}</h2><p>${c.brief}</p>
    <div class="row"><strong class="grow">${c.label} · ${c.n} SCU</strong>
     <span class="mono mint">${money(price)} CR</span></div>
    <small>${isSpecial?current()+' specialty · +25%':job.id<fleet.length?'Specialist hull · '+fleet[job.id].name:'Unlicensed work'} · Rank +${rank(job.id)*10}%</small>
    ${live?`<p class="fx-note">${F.esc(status())}<br>Bonus retained · ${percent}%</p>`:''}
    <div class="row"><div><small class="amber">${risk[0]}${c.seconds?' · '+clock(c.seconds):''}</small>
     <p>${risk[1]}</p>${protectable(c)?'<p><kbd>Y</kbd> Emergency shield · '+(job.shield?Math.ceil(job.shield)+'s left':job.used?'discharged':'20 seconds, one use')+'</p>':''}</div></div>
    <p>Dock for automatic payment. ${c.risk==='stable'?'':'25% guaranteed. The rest depends on handling.'}</p>
   </section>
   <section class="fx-card"><small class="cyan">${job.stops.length} stop${job.stops.length===1?'':'s'} · From ${F.esc(ports[job.origin].name)}</small>
    ${pathHTML(job)}
    ${live&&c.task?`<p class="fx-note">${fallback?'Collect data before delivery':'Fieldwork complete'} · ${Math.floor(job.progress)} / ${taskLength(c)}s</p>`:''}
    ${live?`<div class="toolbar">${jbtn('plot','Replot route',true,!!guidance||destination()===dock)}
     ${jbtn('cancel',confirmCancel?'Confirm withdrawal':'Withdraw',false,!dock||dock.wild)}
     ${confirmCancel?jbtn('keep','Keep order'):''}</div>
     <p>${confirmCancel?'Return all sealed crates and forfeit payment.':'Withdraw at any regular port to return the sealed cargo.'}</p>`:
     `<p>${blocked?'Free '+(cargo.length+c.n-hold())+' more racks to accept.':'Signing replaces the flight plan and loads the sealed cargo.'}</p>
     <div class="toolbar">${jbtn('sign '+job.id,'Sign & plot',true,blocked||!!guidance)}${jbtn('back','All contracts')}</div>`}
   </section>
  </div>`
 }
 function boardHTML(){
  if(active)return terms(active,true)
  const available=dock&&!dock.wild
  if(available&&careers[review])return terms(offer(review),false)
  const free=hold()-cargo.length
  const intro=available?`<strong>${F.esc(dock.name)}</strong> · ${free} free racks. The matching hull earns 25% extra. Every three completions raise your rate by 10% up to Master.`:
   'Dock at a regular port to sign. Any hull can fly a contract if it has enough space.'
  const score=id=>id===tier?3:careers[id].n<=free?2:1
  const items=careers.map((_,id)=>id).sort((a,b)=>score(b)-score(a)).map(id=>{
   const c=careers[id],fits=c.n<=free,job=available?offer(id):{id,hull:tier,condition:100}
   const shipName=fleet[id]?.name||'Freelance'
   return `<section class="fx-card">
    <small class="${id===tier?'amber':'cyan'}">${shipName}${id===tier?' +25%':''} · ${protection[c.risk][0]} · ${c.n} SCU</small>
    <div class="toolbar"><h2 class="grow">${c.name}</h2><strong class="mint">${money(payout(job))} CR</strong></div>
    <p>${available?job.stops.map(n=>F.esc(ports[n].name)).join(' → '):c.brief}</p>
    <div class="toolbar"><small class="grow">${rankText(id)} · ${careerLog[id]} flown</small>
    ${available?jbtn('review '+id,fits?'Review':'Needs space',id===tier&&fits):''}</div></section>`
  }).join('')
  return `<div class="toolbar"><small class="grow">${signed()} delivered · ${money(earned)} CR earned</small>${button('Market wire','ops markets')}</div>
   <p class="fx-note">${intro}</p><div class="fx-grid">${items}</div>`
 }
 F.add('jobs',{
  title:'Contracts',subtitle:'Specialist careers and sealed freight',
  locked,labels,init:readJob,
  state:()=>({active,flights:careerLog,earned}),
  html:boardHTML,summary:()=>active?line().name+' · '+destination().name:'12 contracts · '+signed()+' delivered',
  tick:monitor,status,touchdown:complete,
  assignment(){
   if(!active)return
   const c=line(),s=destination(),task=needsTask(),leg=active.step+1,n=active.stops.length
   let goal
   if(task)goal=taskHint()
   else goal='Press F to dock at '+s.name+' and '+(leg===n?'deliver '+c.label.toLowerCase():'record stop '+leg+'/'+n)
   return {title:c.name,goal,step:active.id+'-'+leg+(task?'-task':'-deliver'),
    ready:!task&&leg===n&&(!!c.task||n>1),matches:target===s}
  },
  key(code){if(code==='KeyY'&&active){deploy();return true}},
  action(cmd){
   const [op,n]=cmd.split(' '),id=Number(n)
   if(op==='plot'){plot();return}
   if(!active&&op==='review'&&careers[id])review=id
   if(!active&&op==='back')review=-1
   if(op==='sign'&&id===review){take(id);return}
   if(op==='keep')confirmCancel=false
   if(active&&op==='cancel'&&dock&&!dock.wild){
    if(confirmCancel){
     F.log(line().name,'Withdrawn at '+dock.name+'. Sealed cargo returned to sender.','jobs')
     release();F.save()
    }else confirmCancel=true
   }
   F.open('jobs')
   panel.scrollTop=0
  }
 })
})()
