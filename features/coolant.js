// Chapter one follows an ordinary, saleable tank through the broker's
// manifest. A sealed job crate cannot start or replace the delivery.
;(()=>{
 const M=F.modules,k=2,home=planets[0]
 const alternate=ports.find(s=>s.ground&&s.planet===home&&s!==home.hub)||ports.find(s=>s.ground&&s!==home.hub)
 const receiver=from=>from===home.hub?alternate:home.hub
 let source=null,delivered=false
 const regular=st=>st&&ports[st.id]===st
 const stocked=st=>regular(st)&&M.markets.limit(st,k,true)>0
 function active(){
  const s=M.story.state()
  return s.chapter===1&&!s.paused&&!s.complete
 }
 function supplier(){
  if(stocked(dock))return dock
  if(stocked(ports[0]))return ports[0]
  return M.markets.source(k,1)||ports[0]
 }
 function state(){
  const loaded=!!source&&!delivered&&count(k)>0
  const from=loaded||delivered?source:null
  const pickup=from||(!delivered&&dock===home.hub&&stocked(dock)?dock:null)
  return {source:from?.id??-1,destination:receiver(pickup).id,loaded,delivered}
 }
 function init(s){
  const previous=typeof savedFeatures==='undefined'?null:savedFeatures?.story
  delivered=!!(s?.delivered||previous?.sold||previous?.chapter>1)
  source=Number.isInteger(s?.source)&&(delivered||count(k)>0)?ports[s.source]||null:null
 }
 function transaction(st,i,buy,n){
  if(i!==k||n<1||delivered||!regular(st))return
  // The trade hook runs after the transfer. Keep the prior origin until
  // this sale is checked, even if it just emptied the last free rack.
  const from=source
  if(!count(k))source=null
  if(!active())return
  if(!buy){
   if(!from||st===from||st!==receiver(from))return
   delivered=true;source=from
   F.log('Clinic delivery complete',st.name+' received the coolant from '+from.name+'. Answer Nia’s call for your delivery fee.','story')
   F.say('Nia Venn','The clinic has your tank. I’ve got news about the pilot you covered for.','radio')
   return
  }
  if(!count(k)||from&&count(k)>n)return
  source=st
  const to=receiver(st),nav=M.objectives?.state()
  const clear=(!nav?.source||nav.source==='story')&&(!nav?.focus||nav.focus==='story')
  if(target===st&&!itinerary.length&&clear&&!guidance)route(to,[],'story')
  F.log('Coolant aboard','Take one tank from '+st.name+' to the ground broker at '+to.name+'.','story')
  F.say('Nia Venn','I’ll tell the clinic. Sell the tank to the broker at '+to.name+' on '+to.planet.name+'.','radio')
 }
 function tick(){
  // Gifts and settlement deliveries can also consume the last loose tank.
  if(source&&!delivered&&!count(k))source=null
 }
 function nextPort(){return state().loaded?receiver(source):supplier()}
 function matches(){
  if(!active()||delivered||target!==nextPort())return ''
  return source&&count(k)?'Clinic delivery':'Collect coolant'
 }
 function plot(){
  if(!active()||delivered||guidance||seatAction||mode==='eva')return false
  selected=k
  route(nextPort(),[],'story')
  return true
 }
 function goal(){
  const aboard=state().loaded,to=receiver(aboard?source:supplier())
  const label=delivered?'Coolant delivered':aboard?'Deliver coolant to '+to.name:'Buy one tank of coolant'
  const details=delivered?'Press Enter in the game to answer Nia’s call and collect your delivery fee.':
   (aboard?'One tank from '+source.name+' is aboard. ':'Visit Cargo Exchange at '+supplier().name+' and buy a tank. ')+
   'Fly to '+to.name+' on '+to.planet.name+' and sell one tank to the broker at Cargo Exchange. The clinic needs it to keep vaccines cold.'
  return [label,delivered,details,['markets']]
 }
 const step=(step,goal)=>({step,goal})
 function depart(){
  if(pilot())return step('launch','Press F to launch from '+dock.name)
  if(mode==='ship')return walker.z<=2.2?step('seat','Press E to take the pilot seat'):step('forward','Walk forward to the pilot seat')
  if(mode==='wild'||mode==='field')return step('board','Press F to face the ramp and walk back to the ship')
  return step('return','Return through the airlock and up the ship ramp')
 }
 function brief(){
  if(!active())return null
  if(delivered)return step('continue','Press Enter to answer Nia’s call')
  const st=nextPort(),buy=!state().loaded
  if(seatAction)return step('seat-change','Changing seats')
  if(mode==='eva')return step('eva','Press F to return to the ship')
  if(guidance){
   if(target!==st)return step('detour',(buy?'Collect coolant at ':'Deliver coolant to ')+st.name+' after this flight')
   if(inJump())return step('transit','Hold W to travel to '+target.name)
   return guidance.type==='launch'?step('lifting','Clearing the landing pad'):step('guided','Guidance active · '+st.name)
  }
  if(dock!==st){
   if(target!==st)return step('plot','Press Enter to plot '+st.name)
   if(dock||!pilot())return depart()
   if(dist<=berthRange(st))return step('dock','Press F to dock at '+st.name)
   if(onApproach())return step('approach','Hold W to descend toward '+st.name+' · Press F within 1 km')
   if(alt<atmosphereTop)return step('climb','Pitch up and hold W to climb above 82 km')
   if(heat>91)return step('cool','Press 3 to divert power to cooling before transit')
   return step('travel','Press J, then hold W to travel to '+st.name)
  }
  if(pilot())return step('stand','Press E to leave your seat to visit Cargo Exchange')
  if(mode==='ship')return step('hold','Walk aft through the hold and down the ramp')
  if(mode==='field')return step('pad','Press F to face the ramp back to the pad')
  if(walker.z<37)return step('deck','Follow the deck arrows to the HUB airlock')
  if(walker.z<44)return step('lock','Walk inside and wait for the far door to open')
  if(seller()?.role!=='trade')return step('broker','Walk to the broker under CARGO EXCHANGE')
  if(!buy&&!M.markets.limit(st,k,false))return step('full','Press Enter to ask the broker to clear a cargo bay')
  if(!buy)return step('sell','Press Enter to sell one tank at '+st.name+' for Nia')
  if(!stocked(st))return step('stock','Wait for the next coolant shipment')
  if(cargo.length>=hold())return step('space','Press E to sell cargo to free one rack for coolant')
  if(credits<M.markets.total(st,k,true,1))return step('funds','Press B to earn credits on a freight contract')
  return step('buy','Press Enter to buy one tank of coolant for '+receiver(st).name)
 }
 const atBroker=()=>regular(dock)&&seller()?.role==='trade'
 function prompt(){
  if(delivered||!active()||!atBroker())return
  const st=nextPort()
  if(st!==dock)return target!==st?['↵','PLOT '+st.name.toUpperCase(),'Enter',amber]:undefined
  const buy=!state().loaded,price=M.markets.total(st,k,buy,1)
  if(!price&&!buy)return ['↵','CLEAR CARGO BAY  /  '+st.name.toUpperCase(),'Enter',amber]
  if(price&&(!buy||cargo.length<hold()&&credits>=price)){
   const place=(buy?receiver(st):st).name.toUpperCase()
   return ['↵',(buy?'BUY':'SELL')+' COOLANT · '+money(price)+' CR  /  '+place,'Enter',amber]
  }
 }
 function advance(){
  if(!active()||delivered||seatAction||guidance||mode==='eva')return false
  const st=nextPort()
  if(st!==dock||!atBroker()){
   if(st!==dock&&target!==st)return plot()
   notify(brief().goal,3);return true
  }
  const buy=!state().loaded
  if(!buy&&!M.markets.limit(st,k,false)){
   // Clear one warehouse slot and show the bid before the player sells.
   M.markets.trade(st,k,true,1)
   F.save()
   notify('Cargo bay free · Enter to sell coolant for '+money(M.markets.total(st,k,false,1))+' CR',4)
   return true
  }
  qty=1
  if(!saleAmount(k,buy)){notify(brief().goal,4);return true}
  trade(k,buy,true)
  return true
 }
 F.add('coolant',{init,state,transaction,tick,brief,advance,prompt,goal,matches,plot,nextPort})
})()
