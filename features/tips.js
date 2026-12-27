// Pick a single instruction for the present situation. The help key can
// always bring a lesson back, even if automatic tips are turned off.
;(()=>{
 const M=F.modules,seen=new Set()
 const el=document.createElement('aside')
 el.id='flight-tip';el.hidden=true;el.setAttribute('aria-live','polite')
 el.innerHTML='<header><b></b><small>? &nbsp; HELP</small></header><div></div><i></i>'
 document.body.appendChild(el)
 const heading=el.querySelector('b'),body=el.querySelector('div'),bar=el.querySelector('i')
 let active='',candidate='',since=0,start=0,last=-10,check=0,forced=false
 function context(){
  const s=M.story.state(),n=s.paused||s.complete?0:s.chapter
  const tip=(id,title,text)=>({id,title,text})
  if(mode==='eva'){
   const [key,label]=M.eva.prompt()
   if(key==='E'&&label==='REBOARD')return tip('suit-lock','Suit lock','E returns you to the ship. To explore the wreck, press O to face the breach and W to thrust.')
   if(key==='E')return tip('suit-use','Salvage',label+'. Press E, then O to face the next station.')
   if(key==='F')return tip('suit-home','Recorder secured','F retraces your cable to the ship. The recovery fee clears when you reboard.')
   if(!key)return
   return tip('suit','Suit controls','O faces the next objective. W thrusts and X brakes. Use L for light, F to reel in or hold T for one second to return immediately.')
  }
  if(inJump())return tip('slip','Alcubierre drive','Hold W to move. Steer into the blue current with A and D or the arrow keys to travel faster and run cooler.')
  if(guidance)return
  const event=M.relays.hint()||M.expeditions.hint()
  if(event)return {title:'The Long Tide',...event}
  if(n===8&&!M.expeditions.goal()&&dock?.wild&&s.home<0){
   const site=M.settlement.beacon()
   if(site.point){
    const built=M.settlement.state().towns.find(t=>t.name===site.name)?.stage
    if(built)return tip('lamp','A place to land','Press Enter to bring the convoy to '+site.name+'. You can also choose another settlement in the story log.')
    return tip('supply','Habitat supplies','Bring 2 SCU of alloy and 1 of microchips. On foot here, equip the beacon with 3 and send supplies with G.')
   }
   if(M.expeditions.frame(1).pos.distanceToSquared(pos)<560**2)
    return tip('ruin-clear','Find a home','Leave the observatory intact. Fly at least 560 m from here and land on dry ground, or choose an existing habitat in the story log.')
   if(!site.reason&&mode==='wild')return tip('charter','A new home','Stay within 26 m of your ship. Equip the beacon with 3, press G to mark the site and G again to start a settlement.')
  }
  if(mode==='field'||mode==='wild'){
   if(M.mystery.listening())return
   if(M.mystery.prompt())return tip('notes','The lost choir','K plays the phrase. Study the inscription, then use 1, 2 and 3 to answer. Press 0 to leave.')
   if(M.rescue.prompt?.())return tip('evacuate','Recovery','E collects the recorder or helps the pilot. Follow the clinic bearing after liftoff.')
   return M.equipment.hint()
  }
  if(mode==='deck'){
   const vendor=seller()
   if(vendor?.role==='trade'){
    if(n===1&&!s.sold&&M.coolant.nextPort()===dock)return M.coolant.state().loaded?
     tip('sell','Clinic delivery','Press Enter to sell one tank for the clinic. Answer Nia’s call to collect your fee. E opens the full exchange.'):
     tip('buy','Meet the broker','Press Enter to buy one tank of coolant for the clinic at '+M.story.freight().to.name+'. E opens the full exchange.')
    return tip('counter','At the counter','F starts a conversation. E opens trade. Your next unit may cost more than the last.')
   }
   if(vendor)return tip('yard','Shipyard','E opens the dealer. Hangar lets you name or equip a ship and keep spare hulls here.')
   if(walker.z>=36&&walker.z<=44)return tip('lock','Pressure lock','Step inside. Wait for the first door to close and pressure to equalize before you continue.')
   if(walker.z>44)return tip('hall','Concourse','Walk to the exchange counter for trade. E talks to travellers. R turns you around.')
   return tip('deck','Flight deck','Follow the deck arrows to the pressure lock. Your ship is behind you. R turns you around.')
  }
  if(mode==='ship'){
   if(!dock)return tip('hatch','Orbital work','With drift matched, walk aft to the sealed hatch. E cycles the suit lock. Return to the front to fly.')
   return tip('hold','Leaving the ship','Walk aft through the hold with W. Follow the ramp outside. R turns you around.')
  }
  if(!pilot())return
  const grid=M.markets.grid?.()
  if(grid==='dark'&&nearWorld===planets.at(-1))return tip('blackout','Relief needed','Sell '+M.markets.relief()+' more SCU of microchips to the broker at '+nearWorld.hub.name+' to restore power.')
  if(heat>88)return tip('heat','Core temperature','Release boost and press 3 for cooling. Press 4 for balanced power once the core cools.')
  if(dock){
   if(n===5&&!dock.wild&&!M.jobs.state().active&&!s.cargoPlan)return tip('courier','Signal carrier','Enter opens contracts. Fly The last post or The cold chain to carry the signal.')
   if(n===10&&dock.yard&&!M.story.relayReady(10))return tip('module','Relay fitting','Enter opens the hangar. Name your ship and install a module in Outfitting.')
   if(n===1&&!s.sold&&M.coolant.state().loaded&&dock!==M.coolant.nextPort())return tip('launch-tank','Tank secured','F launches the ship. Fly to '+M.coolant.nextPort().name+' and sell the tank at Cargo Exchange.')
   if(dock.wild)return tip('landed','Surface team','E leaves your seat. Walk down the ramp. Hold T for one second to return. Outside, 1 equips your scanner and 3 equips a beacon.')
   return tip('berth','Berth secured','E releases the harness. Walk through the hold, down the ramp and across the deck to the airlock.')
  }
  if(M.races.hidePort())return tip('racing','Time trial','Fly through amber. Pink marks the following ring. Strafe with A and D, climb with Space and descend with C. Press Z for splits or to withdraw.')
  const rescue=M.rescue.receiver()
  if(rescue&&rescue.point.distanceToSquared(pos)<1900**2&&!M.rescue.state().active.aboard)
   return tip('rescue-'+rescue.action,'Emergency band',rescue.action==='Follow flare'?'Brake with X, use L below 500 m and walk to the survivor.':'Use N for a bearing. Move sideways toward the second mark and use N again to locate the flare.')
  if(n===1&&!s.sold&&nearPort===M.coolant.nextPort()&&nearPort.pos.distanceToSquared(pos)<berthRange(nearPort)**2)return M.coolant.state().loaded?
   tip('receiver','Clinic delivery','Press F to dock at '+nearPort.name+'. Walk to Cargo Exchange and sell one tank of coolant.'):
   tip('dock','The Long Tide','Press F to dock at '+nearPort.name+'. Walk to the broker to collect coolant. You can set this story aside with the backquote key.')
  if(courseBlocker())return tip('blocked','Path blocked','A crossed circle means a planet blocks the direct path. Above 82 km, press J and hold W to fly around it.')
  if(alt<500&&nearPort.pos.distanceToSquared(pos)>335**2)return tip('land','Landing site','X slows the ship. Use L over a clear patch to settle on the surface. E lets you head outside.')
  if(onApproach())return tip('entry','Atmospheric entry','Fly toward the marker on impulse. X slows you down. Use F within 1 km of a pad or L below 500 m for open ground.')
  if(alt<atmosphereTop)return tip('rise','Leaving the atmosphere','Pitch up with the up arrow. Hold W and climb past 82 km before engaging the drive with J.')
  if(n===3&&nearPort.pos.distanceToSquared(pos)<5500**2&&!M.expeditions?.goal())return tip('wreck','Flight recorder','Brake with X, then press O to match the wreck. When stopped, press E and walk to the aft hatch.')
  if(n===6)return tip('hail','Pilot channel','Press U near a port to hail the closest ship. Press again to switch to another nearby pilot.')
  if(n===11&&!M.pip.state().comforted)return tip('promise','Pip','Press Enter to answer Pip. Stay on the channel through the crossing.')
  if(dist>10000&&speed<50)return tip('drive','Route plotted','Press J to arm the drive. Hold W to travel. X cancels guidance.')
  return M.equipment.hint()||tip('flight','Flight controls','W and S adjust thrust. Drag to steer, X brakes. Use M for the map or H for Settings.')
 }
 function hide(){active='';el.hidden=true;forced=false}
 function show(t,manual){
  if(!t)return
  active=t.id;start=time;forced=manual
  el.classList.toggle('racing',M.races.hidePort())
  heading.textContent=t.title||'Field guide'
  body.textContent=t.text
  bar.style.transform='scaleX(1)'
  el.hidden=false
 }
 function recall(){
  if(active){seen.add(active);hide();last=time;return}
  show(context(),true)
 }
 function tick(){
  if(active){
   const f=(time-start)/(forced?13:8)
   if(f>.45)seen.add(active)
   if(f>=1){last=time;hide()}
   else bar.style.transform='scaleX('+(1-f)+')'
  }
  if(check>time)return
  check=time+.18
  if(seatAction||dialog||M.races.engine()||M.calls.waiting()||lookingAside()&&pilot()||!flightHints&&!forced){hide();return}
  const t=context()
  if(active&&active!==t?.id)hide()
  if(candidate!==t?.id){candidate=t?.id;since=time}
  if(!t||active||seen.has(t.id)||!flightHints||time-since<.65||time-last<2.2)return
  if(F.getLine()||until>time||M.equipment.scanning())return
  show(t,false)
 }
 F.add('tips',{tick,recall,context,
  init(data){for(const id of Array.isArray(data)?data.slice(0,100):[])if(typeof id==='string')seen.add(id)},
  state:()=>[...seen].slice(-100)})
})()
