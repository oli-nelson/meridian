// The wrecks share a harbour's frame. All suit physics, contacts and the
// retrieval cable use metres relative to the breach, independent of the
// camera rebase. Only the ship-relative eye goes back into the base game.
;(()=>{
 const records=[
  ['Night Mail','Postal tender','One seat left. I put the red dispatch bag in it. If anyone hears this, my daughter’s letter is inside the lining. She lives above the bakery.'],
  ['Gannet','Cable layer','Cut the tow at 03.17. The sun came up through the hole in the mess. I could see the other end of the cable climbing into the dark.'],
  ['April Snow','Ice tanker','We opened both tanks. Twelve million snowflakes, each one a mirror. Our lifeboat was out of fuel. They saw us from the ground.'],
  ['Quiet Bell','Survey vessel','The sounder returned our own signal from below the ice. Same call sign. Difference of eleven years. I have erased the coordinates.'],
  ['Mallow','Seed ferry','We got six trays of saplings off the ship. The tree in the aft hold has grown through the grating. Leave the lamps on for her.'],
  ['Lantern Fish','Lightship','Last watch before decommissioning. There are nine ships in the queue, all blinking their running lights in salute.'],
  ['Paper Moon','Research cutter','I sent the whole library in the first capsule. You can grow a town with the right books. We followed in the second.']
 ]
 const wrecks=[]
 let selectedId=null,model=null,suit=null,matched=null
 const airSupply=240, aft=()=>ship.exit.z-4
 const active=()=>wrecks[selectedId], exterior=()=>mode==='eva'
 const done=w=>w.record&&w.salvaged
 const armLabel=w=>w.name+'  /  '+w.port.planet.name
 function init(data){
  planets.forEach((p,i)=>{
   const port=ports.find(st=>st.planet===p&&!st.ground&&!st.orbit)
   const [name,kind,last]=records[i],s=data?.ships?.[i],rng=F.rng('eva-'+i)
   // The starter ship already holds at the first salvage buoy. Elsewhere,
   // jump arrival at the local exchange puts the breach astern of the ship.
   const base=i?world(port,0,252.4,-1182):origin.clone().add(V(0,2.4,62))
   const axis=i?port.rot.clone():Q().setFromAxisAngle(up,PI)
   const w={id:i,name,kind,last,port,base,axis,pos:base.clone(),rot:axis.clone(),inv:Q(),
    item:rng()<.5?5:3,reward:950+250*i,side:rng()<.5?1:-1,length:30+4*(i%3),
    power:s?.power===true,record:s?.record===true,salvaged:s?.salvaged===true}
   w.gate=Number(w.power)
   pose(w);wrecks.push(w)
  })
  if(Number.isInteger(data?.selected)&&wrecks[data.selected])selectedId=data.selected
 }
 function state(){
  return {selected:selectedId,ships:wrecks.map(({power,record,salvaged})=>({power,record,salvaged}))}
 }
 function pose(w){
  const t=orbitalClock*.065+w.id
  w.pos.set(2.8*Math.sin(t),1.3*Math.sin(1.48*t),.8*Math.sin(.53*t)).applyQuaternion(w.axis).add(w.base)
  w.rot.copy(w.axis).multiply(Q().setFromAxisAngle(ahead,Math.sin(.21*t)*.34+w.id*.72))
  w.inv.copy(w.rot).invert()
 }
 function localWreck(){
  return wrecks.find(w=>w.port.planet===nearWorld&&w.base.distanceToSquared(pos)<6000**2)
 }
 function ready(w){
  if(!w||dock||guidance||seatAction||Math.abs(throttle)>.001||vel.length()>1)return false
  const p=local(w,pos),h=local(w,world({pos,rot},0,2.4,aft()+2))
  return p.z>=40&&p.z<118&&h.z<p.z-6&&Math.hypot(p.x,p.y)<27
 }
 function atHatch(){return mode==='ship'&&walker.z>aft()-2.35}
 function rendezvous(w){
  if(!pilot()||dock||guidance||seatAction||localWreck()!==w)return
  if(vel.length()>1||Math.abs(throttle)>.001){
   closeDialog();notify('Brake with X before matching the wreck',4);return
  }
  // Start at the port's forward side. Avoid the wheel on approaches
  // from behind and divert around the wreck before backing into place.
  const st=w.port,legs=[],a=local(st,pos)
  let prev=pos
  const go=(point,label,face=null)=>{
   const d=point.distanceTo(prev)
   if(d<1&&!face)return
   legs.push(leg(point,clamp(d/162,2.8,14),label,face));prev=point
  }
  const station=w.base.clone().add(V(0,-2.4,62).applyQuaternion(w.axis))
  if(a.z>35||ringIntercept(st,pos,station,550)){
   const side=a.x<0?-780:780
   if(a.z>35)go(world(st,side,275,Math.max(385,a.z)),'Clear orbital wheel')
   go(world(st,side,275,-365),'Clear orbital wheel')
  }else if(a.z>-115&&Math.abs(a.x)<180&&a.y<85){
   go(world(st,0,112,-164),'Clear berth')
  }
  const p=local(w,prev)
  if(p.z<12){
   go(world(w,p.x<0?-94:94,0,p.z),'Pass engine pods')
   go(world(w,p.x<0?-94:94,0,85),'Find breach')
  }
  const face=w.axis.clone().multiply(Q().setFromAxisAngle(up,PI))
  go(station,'Match drift',face)
  closeDialog()
  startAuto('rendezvous',legs)
 }
 function send(w){
  if(!w||exterior()||seatAction||guidance)return
  selectedId=w.id
  F.save()
  if(dock||localWreck()!==w){
   route(w.port,[],'eva');notify(w.port.name+'  /  Fly to local space, then O for salvage',5)
  }else if(ready(w)){
   closeDialog();notify(atHatch()?'E to cycle the suit lock':pilot()?'E to stand  /  Walk aft to the sealed hatch':'Walk aft to the sealed hatch  /  E for EVA',5)
  }else if(pilot())rendezvous(w)
  else{closeDialog();notify('Return to the pilot seat  /  O to match drift',4)}
 }
 function html(){
  const localSite=localWreck(),focus=active()||localSite||wrecks.find(w=>!done(w))||wrecks[0]
  const btn=(cmd,label,on=false,off=false)=>F.btn('eva',cmd,label,on,off)
  const controls='<p><kbd>W A S D</kbd> Thrust &nbsp; <kbd>Space</kbd> Rise &nbsp; <kbd>C</kbd> Sink &nbsp; <kbd>Shift</kbd> Boost &nbsp; <kbd>X</kbd> Brake<br><kbd>Q R</kbd> Roll &nbsp; <kbd>O</kbd> Face objective &nbsp; <kbd>L</kbd> Lamp &nbsp; <kbd>E</kbd> Use &nbsp; <kbd>F</kbd> Reel in</p>'
  const help=exterior()?'The winch follows your path back through the breach. Your air supply pauses while this panel is open.':
   'Stop with X near an exchange. Match drift here, then press E to stand, walk aft to the sealed hatch and press E again. Restore power at the breaker and copy the recorder. Bring the data home to collect your fee.'
  let page='<div class="fx-grid"><section class="fx-card"><small>Orbital recovery  /  '+pad(wrecks.filter(w=>w.record).length)+' of '+pad(wrecks.length)+' logs</small><h2>'+armLabel(focus)+'</h2><p>'+help+'</p></section>'+
    '<section class="fx-card"><small>Suit  /  Four minutes of air  ·  Automatic recall</small>'+controls+
    (exterior()?btn('return',suit.recall?'Reeling in':'Return to ship',true,suit.recall):active()?btn('off','Clear salvage marker'):'')+'</section></div>'
  for(const w of [focus,...wrecks.filter(k=>k!==focus)]){
   const inReach=w===localSite&&!dock,canExit=atHatch()&&ready(w)
   const action=dock&&dock===w.port?'Launch first':!inReach?'Route to '+w.port.name:canExit?'Cycle suit lock':ready(w)?pilot()?'Prepare EVA':'Find hatch':pilot()?'Match drift':'Pilot seat required'
   page+='<div class="row"><div class="grow"><small>'+w.kind+'  /  '+w.port.name+'</small><h2>'+armLabel(w)+'</h2>'+
    '<p><span class="'+(w.power?'mint':'amber')+'">'+(w.power?'Power online':'Power offline')+'</span> &nbsp; · &nbsp; '+(w.record?'Log recovered':money(w.reward)+' CR for recorder')+
    ' &nbsp; · &nbsp; '+(w.salvaged?'Locker cleared':'1 SCU '+goods[w.item])+'</p>'+
    (w.record?'<p class="cyan">“'+w.last+'”</p>':'')+'</div>'+
    (exterior()?'':btn('track '+w.id,action,focus===w,!!guidance||!!seatAction||dock===w.port||inReach&&!pilot()&&!ready(w)))+'</div>'
  }
  return page
 }
 function action(cmd){
  if(cmd==='off'&&!exterior()){selectedId=null;F.save();F.open('eva');return}
  if(cmd==='return'&&exterior()){closeDialog();reel();return}
  const [op,n]=cmd.split(' '),w=wrecks[Number(n)]
  if(op!=='track'||!w||exterior())return
  if(atHatch()&&ready(w)){closeDialog();depart(w);return}
  send(w)
 }

 // Coordinates of the controls are shared with the geometry builder.
 function stations(w){
  return [
   {id:'power',name:'Restore power',x:w.side*1.78,y:0,z:-8.15},
   {id:'salvaged',name:'Recover '+goods[w.item],x:-w.side*1.78,y:0,z:-17.6},
   {id:'record',name:'Copy recorder',x:0,y:0,z:1-w.length}
  ]
 }
 function depart(w){
  if(!ready(w)||!atHatch())return
  selectedId=w.id;matched=w
  vel.set(0,0,0);turn.set(0,0,0);throttle=0
  const lock=local(w,world({pos,rot},0,2.4,aft()+2.4))
  suit={w,panels:stations(w),p:lock.clone(),lock,v:V(),dir:Q(),lamp:true,oxygen:airSupply,
   cable:[lock.clone()],recall:false,record:false,salvaged:false,nextBreath:0,jet:0,entry:1}
  mode='eva';bob=0;keys.clear();resetView();silenceComms()
  face();updateEye()
  soundCue('lock');notify('Suit sealed  /  O to face the breach  /  W to thrust',4)
 }
 function reel(){
  if(suit.recall)return
  suit.recall=true;suit.v.set(0,0,0)
  keys.clear();tone(520,.25)
  notify('Retrieval winch active  /  Returning to airlock')
 }
 function board(){
  const {w,record,salvaged}=suit
  mode='ship';suit=null;keys.clear();resetView();yaw=0;pitch=0
  walker.set(0,2.89,aft()-1.28)
  const receipt=[]
  if(record&&!w.record){
   credits+=w.reward;w.record=true
   F.log(w.name+'  /  Recorder recovered',w.last+'  ·  +'+money(w.reward)+' CR','eva')
   receipt.push('+'+money(w.reward)+' CR')
  }
  if(salvaged&&!w.salvaged&&cargo.length<hold()){
   cargo.push(w.item);w.salvaged=true;F.cargo()
   F.log(w.name+'  /  Locker salvaged','Loaded 1 SCU of '+goods[w.item]+'.','eva')
   receipt.push('+1 SCU '+goods[w.item])
  }
  if(done(w))selectedId=null
  soundCue('lock');F.save()
  notify(receipt.length?'Airlock sealed  /  '+receipt.join('  ·  '):'Airlock sealed  /  Air supply restored',5)
 }
 function contact(){
  const {p,w}=suit
  return stations(w).find(t=>!w[t.id]&&!suit[t.id]&&(w.power||t.id==='power')&&
   Math.hypot(p.x-t.x,p.y-t.y,p.z-t.z)<2.95)
 }
 function goal(){
  const {w,p,recall,record,salvaged}=suit
  const home=recall||(record||w.record)&&(salvaged||w.salvaged||cargo.length>=hold())
  if(home)return {name:'F  /  Reel in',point:suit.lock}
  if(p.z>.6)return {name:'Breach',point:V(0,0,-1)}
  const target=stations(w)[!w.power?0:!w.salvaged&&!salvaged&&cargo.length<hold()?1:2]
  return {name:target.name,point:V(target.x,target.y,target.z)}
 }
 function face(){
  const {dir,p}=suit,target=goal()
  let to=target.point.clone()
  // Keep the approach through both frames clear of the door jamb.
  if(p.z>1&&Math.hypot(p.x,p.y)>1.65)to.set(0,0,0)
  if(p.z>-.5&&target.point.z<-.5)to.set(0,0,-2)
  if(p.z>-11.5&&target.point.z<-12)to.set(0,0,-13)
  dir.copy(aim(to.sub(p).normalize()))
  suit.v.set(0,0,0);pitch=yaw=0
 }
 function use(){
  const {w,p,lock}=suit
  if(p.distanceTo(lock)<2.6){board();return}
  const t=contact()
  if(!t){notify('Move within 3 m to interact  /  O to orient');return}
  suit.v.set(0,0,0)
  if(t.id==='power'){
   w.power=true;F.log(w.name+'  /  Lights restored','Pressure doors released aboard the '+w.kind.toLowerCase()+'.','eva')
   F.save();soundCue('lock');bend(65,280,1.3,.038,.68)
   notify('Power restored  /  Bulkhead opening',3)
  }else if(t.id==='record'){
   suit.record=true
   bend(610,840,.26,.045);bend(860,1040,.4,.045,.02,.22)
   notify('Recorder copied  /  F to bring it home for '+money(w.reward)+' CR',5)
  }else if(cargo.length<hold()){
   suit.salvaged=true;soundCue('lock');notify(goods[w.item]+' secured  /  Continue to the recorder')
  }else notify('Hold full  /  Recorder can still be recovered')
 }
 function key(code){
  if(code==='Equal'||code==='NumpadAdd')return false
  if(!exterior()){
   if(code==='KeyO'&&!seatAction){
    const wreck=localWreck()
    if(!guidance&&!dock&&wreck&&!done(wreck))send(wreck)
    else if(dock&&!dock.ground)notify('Launch with F, brake with X, then O to match drift',4)
    else if(!guidance&&F.modules.story.state().chapter===3&&!F.modules.story.state().paused&&!F.modules.expeditions.goal()&&!wrecks.some(w=>w.record))send(wrecks[0])
    else F.open('eva')
    return true
   }
   if(code==='KeyE'&&atHatch()&&ready(localWreck())){depart(localWreck());return true}
   return false
  }
  if(code==='KeyF')reel()
  if(!suit.recall){
   if(code==='KeyE')use()
   if(code==='KeyL'){suit.lamp=!suit.lamp;tone(570)}
   if(code==='KeyO')face()
  }
  return true
 }
 function prompt(){
  if(!exterior()){
   if(atHatch()&&ready(localWreck()))return ['E','CYCLE SUIT LOCK','KeyE',green]
   return
  }
  if(suit.recall)return [null,'RETRIEVAL IN PROGRESS']
  const t=contact()
  if(t)return ['E',t.name.toUpperCase(),'KeyE',amber]
  if(suit.p.distanceTo(suit.lock)<2.6&&suit.entry<=0&&suit.v.length()<1)return ['E','REBOARD','KeyE']
  if(suit.record||suit.w.record)return ['F','REEL IN','KeyF',green]
  return ['O','FACE OBJECTIVE','KeyO']
 }

 function passable(x,y,z){
  const w=suit.w,d=Math.hypot(x,y)
  if(z>.72){
   // Reserve a small capture volume in front of our own sealed hatch.
   const a=world(w,x,y,z).sub(pos).applyQuaternion(rot.clone().invert())
   return a.z>aft()+1.3||a.z< -8||Math.abs(a.x)>ship.wake.tip+.7||a.y>6.2||a.y<-.5
  }
  if(z>1.5-w.length&&d<2.1){
   if(Math.abs(z+10)<.74&&Math.abs(x)+.29>w.gate*2.8)return false
   for(const t of suit.panels)if(Math.abs(t.z-z)<1.02&&Math.abs(t.x-x)<.42&&Math.abs(y)<1.11)return false
   return true
  }
  // Hull, capped propellant tanks, booms and wing spars.
  if(z< -w.length-3)return true
  if(d<5)return false
  if(Math.abs(x)<11&&Math.abs(y)<3.6&&z< -2&&z>2-w.length)return false
  if(Math.abs(x)<19&&Math.abs(y)<1.3&&Math.abs(z+17)<4.4)return false
  return true
 }
 function updateEye(){
  walker.copy(suit.p).applyQuaternion(suit.w.rot).add(suit.w.pos).sub(pos).applyQuaternion(rot.clone().invert())
 }
 function cameraPose(){
  if(!exterior())return
  camera.quaternion.copy(suit.w.rot).multiply(suit.dir)
 }
 function suitStep(dt){
  const s=suit,{p,v,dir,cable,w}=s
  s.entry=Math.max(0,s.entry-dt)
  s.lock.copy(local(w,world({pos,rot},0,2.4,aft()+2.4)))
  cable[0].copy(s.lock)
  if(s.oxygen<=dt||p.distanceTo(s.lock)>151)reel()
  if(!s.recall){
   s.oxygen-=dt
   const boost=held('ShiftLeft')||held('ShiftRight'),brake=held('KeyX')
   yaw+=(held('ArrowLeft')-held('ArrowRight'))*dt*1.65
   pitch+=(held('ArrowUp')-held('ArrowDown'))*dt*1.28
   const roll=dt*(held('KeyQ')-held('KeyR'))*1.6
   dir.multiply(Q().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))).normalize();pitch=yaw=0
   const force=V(held('KeyD')-held('KeyA'),held('Space')-held('KeyC'),held('KeyS')-held('KeyW'))
   const max=p.z<1?boost?4.8:2.8:boost?11:5.4
   if(brake)v.multiplyScalar(Math.exp(-dt*12))
   else{
    v.addScaledVector(force.normalize().applyQuaternion(dir),dt*(boost?8:4.7))
    v.multiplyScalar(Math.exp(-dt*.14)).clampLength(0,max)
   }
   if(v.length()<.015)v.set(0,0,0)
   if(time>s.jet&&(force.lengthSq()||brake&&v.length()>.1)){
    s.jet=time+.14;oneShot(noise,.067,.25,boost?1310:740,.95,0,-force.x*.5)
   }
   // Resolve individual axes to permit glancing hits and sliding along
   // the passage. The cable records the safe path for hands-free return.
   const n=Math.max(1,Math.ceil(v.length()*dt/.1))
   for(let j=0;j<n;j++){
    for(const k of ['x','y','z']){
     const old=p[k];p[k]+=v[k]*dt/n
     if(!passable(p.x,p.y,p.z)){p[k]=old;v[k]=0}
    }
    if(p.distanceToSquared(cable.at(-1))>.12**2)cable.push(p.clone())
   }
   if(time>=s.nextBreath){
    const strain=s.oxygen<46||boost
    s.nextBreath=time+(strain?2.45:3.85)
    oneShot(noise,.044,1.1,670,.78);oneShot(noise,.055,1.33,400,.65,1.15)
    if(s.oxygen<46)bend(493,405,.3,.03)
   }
  }else{
   // Follow the same safe points in reverse, never a line through the hull.
   let metres=dt*clamp(cable.length*.08,6,40)
   const start=p.clone()
   while(cable.length&&metres>0){
    const target=cable.at(-1),d=p.distanceTo(target)
    if(d>metres){p.lerp(target,metres/d);break}
    p.copy(target);cable.pop();metres-=d
   }
   if(!cable.length){board();return}
   v.copy(p).sub(start).multiplyScalar(1/Math.max(.001,dt))
   if(v.lengthSq()>.1)dir.slerp(aim(v.clone().normalize()),1-Math.exp(-dt*3.2))
   pitch=yaw=0
   if(time>s.jet){s.jet=time+.35;bend(140,113,.39,.027,.12)}
  }
  updateEye()
 }
 function tick(dt){
  const live=localWreck()
  for(const w of wrecks){
   const follow=matched===w&&!dock&&!guidance&&Math.abs(throttle)<.001&&vel.length()<.1
   if(follow)pos.sub(w.pos)
   else if(matched===w)matched=null
   pose(w)
   if(follow)pos.add(w.pos)
   if(w.power)w.gate=Math.min(1,w.gate+dt*.65)
  }
  if(exterior()){
   // A moving winch must not board the suit during the fade to black.
   if(F.modules.recall?.active())updateEye()
   else suitStep(dt)
   return
  }
  if(!live||!pilot()||dock||guidance)return
  if(ready(live)&&active()===live)matched=live
  const centre=world(live,0,0,-live.length/2)
  const d=pos.distanceTo(centre)
  if(d<41){
   const n=pos.clone().sub(centre).normalize()
   if(!n.lengthSq())n.set(0,0,1).applyQuaternion(live.rot)
   pos.copy(centre).addScaledVector(n,41);vel.addScaledVector(n,-Math.min(0,n.dot(vel)))
   throttle=0
   if(time>until)notify('Wreck proximity  /  X to brake  /  O to match drift',2)
  }
 }
 function status(){
  if(exterior())return suit.w.name+'  /  '+(suit.recall?'Reeling in':goal().name)
  if(!active()||guidance)return
  const w=active()
  if(dock)return w.name+'  /  Launch, then O for salvage'
  if(localWreck()!==w)return w.name+'  /  Head for '+w.port.name
  if(!ready(w))return w.name+'  /  X to brake  ·  O to match drift'
  return w.name+'  /  '+(pilot()?'E to stand  ·  Walk aft':'E at the sealed hatch')
 }
 function assignment(){
  const w=suit?.w||active()
  if(!w||!suit&&done(w))return
  const carrying=suit&&(suit.record||suit.salvaged)
  let next
  if(suit){
   const task=goal().name
   if(suit.recall)next='Returning to the airlock'
   else if(task==='Breach')next='Press O to face the breach, then hold W to fly through'
   else if(task.startsWith('F '))next='Press F to reel back to the airlock'
   else next='Press O to orient. Within 3 m, press E to '+task.toLowerCase()
  }else if(w.record&&cargo.length>=hold())next='Free 1 SCU before recovering the locker'
  else if(dock===w.port)next='Press F to launch from '+w.port.name
  else if(localWreck()!==w||dock)next='Fly to '+w.port.name+' and hold X to stop near the wreck'
  else if(guidance?.type==='rendezvous')next='Matching drift · Stand by for the airlock'
  else if(!ready(w))next=pilot()?'Hold X to stop, then press O to match drift':'Return to the pilot seat and press E to sit'
  else next=pilot()?'Press E to stand, then walk aft to the airlock':'At the sealed hatch, press E to begin EVA'
  const step=[w.id,+!!suit,+w.power,+(w.record||!!suit?.record),+(w.salvaged||!!suit?.salvaged)].join('-')
  return {title:'Salvage · '+w.name,goal:next,step,ready:carrying,matches:target===w.port}
 }
 function hud(c,u){
  if(!exterior()){
   if(active()&&pilot()&&!dock&&!guidance&&active()===localWreck()&&!ready(active()))F.mark('eva',active().pos,active().name,amber)
   return
  }
  c.save()
  const s=suit,a=s.oxygen/airSupply,ink=a<.2?amber:cyan
  // Helmet edge and a pair of peripheral suit gauges. Keep the centre
  // clear while navigating the breach, even at narrow aspect ratios.
  const g=c.createRadialGradient(W/2,H/2,H*.28,W/2,H/2,Math.hypot(W,H)*.49)
  g.addColorStop(0,'#00000000');g.addColorStop(1,'#02121bba');rect(c,0,0,W,H,g)
  const width=Math.min(220*u,W*.37),x=24*u,y=H-140*u
  const meter=(x,label,value,p,color)=>{
   rect(c,x-6*u,y-18*u,width+12*u,56*u,'#051220b8')
   glassText(c,label,x,y,12*u,color,'left',true)
   glassText(c,value,x+width,y,13*u,white,'right',true)
   rect(c,x,y+17*u,width,3*u,'#385566')
   rect(c,x,y+17*u,width*sat(p),3*u,color)
  }
  meter(x,'O₂',pad(Math.floor(s.oxygen/60))+':'+pad(Math.floor(s.oxygen%60)),a,ink)
  meter(W-x-width,'EVA',s.v.length().toFixed(1)+' M/S',s.v.length()/11,cyan)
  if(W>660){
   glassText(c,'L  '+(s.lamp?'LAMP ON':'LAMP OFF')+'    /    X  BRAKE    /    F  RETURN',W/2,H-103*u,12*u,cyan,'center',true)
   glassText(c,'WASD  THRUST     SPACE / C  LIFT     Q / R  ROLL',W/2,H-15*u,12*u,white,'center',true)
  }
  const t=goal()
  if(!s.recall&&!contact()&&s.p.distanceTo(t.point)>1)F.mark('eva',world(s.w,t.point.x,t.point.y,t.point.z),t.name,amber)
  c.restore()
 }

 // All rigid parts of a wreck use one static batch. Two door leaves and
 // a loose debris field move independently. Reuse one hull at a time.
 function build(w){
  const root=new T.Group(),rng=F.rng('eva-metal-'+w.id)
  const uniforms={lamp:{value:0},elapsed:{value:0},power:{value:0},sun:{value:V()}}
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec3 tint;
    attribute float strip;
    varying vec3 surface,point,metal,sight;
    varying float lampKind;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      sight=-mv.xyz;surface=normalMatrix*normal;point=position;
      metal=tint;lampKind=strip;gl_Position=projectionMatrix*mv;
      #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec3 surface,point,metal,sight;
    varying float lampKind;
    uniform vec3 sun;
    uniform float power,lamp,elapsed;
    void main(){
      #include <logdepthbuf_fragment>
      vec3 n=normalize(surface)*(gl_FrontFacing?1.:-1.);
      vec3 v=normalize(sight);
      float rim=pow(1.-clamp(dot(v,n),0.,1.),3.);
      float pulse=.57+.43*sin(elapsed*3.1);
      vec3 emergency=mix(vec3(.84,.12,.028)*(.55+.45*pulse),vec3(.43,.88,1.),power);
      float outside=smoothstep(2.85,3.54,length(point.xy));
      float hatch=1.-smoothstep(0.,8.,abs(point.z));
      float sky=max(outside,hatch*.63);
      float direct=max(0.,dot(n,sun))*sky;
      float spot=lamp*smoothstep(.78,.97,v.z)*(.25+.75*max(dot(v,n),0.))/(1.+.017*dot(sight,sight));
      float streak=.5+.5*sin(point.z*8.6+point.y*21.+point.x*19.);
      float stripe=exp(-1.6*abs(cos(point.z*.78)));
      vec3 grain=fract(point*vec3(73.1,129.7,140.8));
      float nick=fract(dot(grain,grain.yzx+vec3(20.8,65.6,13.3)));
      vec3 fill=vec3(.058,.093,.13)+sky*vec3(.21,.32,.41)+direct*vec3(1.,.92,.76);
      fill+=emergency*(1.-outside)*(.21+.55*stripe+.12*n.y);
      fill+=vec3(.94,1.,1.04)*spot*1.52;
      vec3 c=metal*fill*(.86+.12*nick+.05*streak);
      c+=vec3(.1,.18,.23)*rim*(1.+direct);
      c+=.17*spot*pow(max(0.,dot(n,v)),9.);
      if(lampKind>.5)c=lampKind<1.5?metal*1.32:lampKind<2.5?1.5*emergency:metal*(.52+pulse);
      gl_FragColor=vec4(pow(max(vec3(0.),c),vec3(2.2)),1.);
      #include <colorspace_fragment>
    }`})
  const shell=0xacb9bc,slate=0x516578,tar=0x18202b,rail=0x748387,warm=0xff9931,ice=0x9debff
  const damage=[0xc7692a,0x327694,0x3e9694,0xa54a3b,0x76a054,0xb78249,0x9186bd][w.id]
  const blank=()=>({positions:[],normals:[],tints:[],tags:[],indices:[]})
  let batch=blank()
  const cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,16).rotateX(PI/2)
  function part(geometry,x,y,z,width,height,depth,col,tag=0,roll=0,tilt=0){
   const q=Q().setFromEuler(new T.Euler(0,tilt,roll,'ZYX')),v=V(),paint=new T.Color(col).convertLinearToSRGB()
   const {position,normal}=geometry.attributes,offset=batch.positions.length/3
   for(let i=0;i<position.count;i++){
    v.set(position.getX(i)*width,position.getY(i)*height,position.getZ(i)*depth).applyQuaternion(q)
    batch.positions.push(v.x+x,v.y+y,v.z+z)
    v.set(normal.getX(i)/width,normal.getY(i)/height,normal.getZ(i)/depth).applyQuaternion(q).normalize()
    batch.normals.push(v.x,v.y,v.z);batch.tints.push(paint.r,paint.g,paint.b);batch.tags.push(tag)
   }
   for(const i of geometry.index.array)batch.indices.push(offset+i)
  }
  const box=(...args)=>part(cube,...args)
  const drum=(x,y,z,r,d,col,tag=0)=>part(cylinder,x,y,z,r,r,d,col,tag)
  function flush(){
   const geo=new T.BufferGeometry()
   for(const [name,attr,n] of [['position','positions',3],['normal','normals',3],['tint','tints',3],['strip','tags',1]]){
    geo.setAttribute(name,new T.Float32BufferAttribute(batch[attr],n))
   }
   geo.setIndex(batch.indices);batch=blank()
   const mesh=new T.Mesh(geo,mat)
   root.add(mesh);return mesh
  }
  const labels=[]
  function sign(str,x,y,z,width,height){
   const map=makeScreen(512,80),c=map.image.getContext('2d')
   c.fillStyle='#061521';c.fillRect(0,0,512,80)
   c.font='700 63px Raj, sans-serif';c.textAlign='center';c.textBaseline='middle'
   c.fillStyle='#ffcf80';c.fillText(str,256,43,466);map.needsUpdate=true
   const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map}))
   mesh.position.set(x,y,z);root.add(mesh);labels.push(mesh)
  }
  const L=w.length
  // Reinforced octagonal service spine. Light clips, conduit and
  // inset cover plates pick up the cone of the pilot's headlamp.
  for(let i=0;i<8;i++){
   const a=i*PI/4,ca=Math.cos(a),sa=Math.sin(a)
   const facet=(r,k,z,th,b,d,col,tag=0)=>box(ca*r-sa*k,sa*r+ca*k,z,th,b,d,col,tag,a)
   facet(3.38,0,-L/2,1.08,3.23,L,slate)
   for(let j=0;j<L/2;j++){
    const z=-2*j-1
    facet(2.78,0,z,.13,2.24,1.93,rng()<.22?slate:rail)
    facet(2.707,.31,z,.04,1.06,1.43,j%4?slate:tar)
    if(i%2===0&&j%3===0)for(let k=0;k<6;k++)facet(2.68,.31,z-.49+.185*k,.05,.79,.087,tar)
    facet(3.96,0,z,.19,2.98,1.93,rng()>.78?damage:rail)
    if(j%2===0){
     facet(2.56,0,z-.95,.36,2.36,.21,tar)
     facet(2.38,0,z-.95,.07,2.09,.14,rail)
     facet(4.09,0,z-.95,.28,3.31,.54,slate)
    }
    if(i%2===1){
     facet(2.51,-.73,z,.2,.29,1.98,damage)
     facet(2.51,-.31,z,.15,.13,1.98,shell)
     facet(2.43,.43,z,.25,.31,1.45,tar)
     facet(2.29,.43,z,.04,.12,1.26,ice,2)
    }
   }
   facet(3.35,0,0,2.12,2.95,.28,rail)
   facet(3.19,0,.17,1.48,2.56,.18,tar)
   facet(2.52,0,.29,.12,2.02,.08,ice,2)
   for(let j=-3;j<=3;j++)facet(3.51,j*.288,.29,.41,.178,.08,j%2?damage:shell)
   for(const s of [-1,1])facet(4.09,s*1.23,.19,.52,.33,.41,slate)
  }
  sign(w.name.toUpperCase(),0,3.4,.48,5.3,.77)
  sign('SALVAGE   /   '+pad(1+w.id),0,-3.39,.42,3.9,.54)
  // Engine pods and shattered radiators.
  for(const s of [-1,1]){
   const x=s*7,front=s===w.side?-5.7:-3.8
   drum(x,0,-L/2,2.63,L-9,slate)
   for(let i=0;i<5;i++){
    drum(x,0,-L/2+i*3-6,2.82,1.54,i%2?damage:shell)
    drum(x,0,-L/2+i*3-5,2.7,.44,tar)
   }
   drum(x,0,front,2.97,1.57,rail)
   drum(x,0,front+.81,2.52,.23,tar)
   drum(x,0,front+.96,.76,.35,slate)
   drum(x,0,front+1.12,.25,.13,warm,3)
   for(let j=0;j<21;j++){
    const a=TAU*j/21
    if(s===w.side&&j<7)continue
    box(x+1.66*Math.cos(a),1.66*Math.sin(a),front+1,1.76,.18,.22,slate,0,a+.16)
   }
   for(const t of [-1,1]){
    box(s*4.66,t*.83,-L/2,4.35,.67,L-11,tar)
    box(s*5.25,t*.83,-6.8,3.2,.31,4,rail)
    for(let i=0;i<7;i++)box(s*4.68,t*1.55,-L/2+2*i-6,3,.62,.48,rail,0,t*s*.28)
    box(s*12.69,0,-17+t*3.48,11,.34,.29,shell)
   }
   for(let j=0;j<9;j++){
    for(let k=0;k<6;k++){
     if(s===w.side&&j>3&&rng()<.61)continue
     box(s*(9.53+j*.97),0,-19.94+k*1.17,.92,.16,1.11,0x385379)
    }
   }
   box(s*17.98,0,-17,.16,.28,7.23,rail)
   box(s*17.98,0,-13.26,.19,.23,.33,warm,3)
  }
  // Opposite sides carry the auxiliary power cell and salvage locker.
  drum(0,0,-L,4.2,1,slate)
  drum(0,0,.55-L,2.6,.18,tar)
  for(const t of stations(w)){
   const col=t.id==='salvaged'?damage:warm
   box(t.x,t.y,t.z,.9,1.98,.61,tar)
   box(t.x,t.y,t.z+.27,.83,1.75,.25,col)
   box(t.x,t.y,t.z+.4,.66,1.19,.13,slate)
   box(t.x,t.y,t.z+.5,.42,.49,.136,tar)
   box(t.x,t.y,t.z+.58,.34,.33,.06,warm,3)
   for(let j=0;j<4;j++)box(t.x-.244+.161*j,t.y-.425,t.z+.52,.075,.07,.07,j%2?ice:warm,1)
   sign(t.id==='power'?'01 / BREAKER':t.id==='salvaged'?'02 / LOCKER':'03 / FLIGHT LOG',t.x,t.y+.72,t.z+.51,1.15,.22)
  }
  flush()
  const doors=[]
  for(const sign of [-1,1]){
   box(sign*1.42,0,-10,2.85,5.66,.47,slate)
   box(sign*1.39,0,-9.77,2.41,4.68,.08,tar)
   for(let j=0;j<7;j++)box(sign*1.43,-1.92+j*.64,-9.68,1.92,.61,.12,rail)
   box(sign*.19,0,-9.63,.085,3.76,.05,ice,2)
   for(let j=0;j<9;j++)box(sign*.35,-1.61+j*.39,-9.58,.22,.21,.08,warm,0,.4)
   doors.push(flush())
  }
  // Small fragments in the same rotating frame hint at depth in vacuum.
  for(let i=0;i<126;i++){
   const a=rng()*TAU,r=5+rng()*18,z=-rng()*27+rng()*24
   const size=.03+Math.pow(rng(),4)*.7
   box(r*Math.cos(a),r*Math.sin(a),z,size,.19*size,2.4*size,rng()<.43?shell:slate,0,a,rng()*PI)
  }
  for(let i=0;i<145;i++)box(rng()*3.9-1.95,rng()*3.9-1.95,-rng()*(L-2),.016,.031,.009,rail,0,rng()*PI)
  const debris=flush()
  cube.dispose();cylinder.dispose()
  scene.add(root)
  return {
   w,root,
   draw(){
    root.position.subVectors(w.pos,eye);root.quaternion.copy(w.rot)
    uniforms.elapsed.value=motion?time:0;uniforms.lamp.value=suit?.lamp?1:0
    uniforms.power.value=w.gate;uniforms.sun.value.copy(sunDir).applyQuaternion(camera.quaternion.clone().invert())
    const slide=3*w.gate*w.gate*(3-2*w.gate)
    doors[0].position.x=-slide;doors[1].position.x=slide
    debris.rotation.z=time*.011
    for(const l of labels)l.visible=root.position.lengthSq()<320**2
   },
   dispose(){
    scene.remove(root)
    for(const o of root.children)o.geometry.dispose()
    for(const l of labels){l.material.map.dispose();l.material.dispose()}
    mat.dispose()
   }
  }
 }
 function draw(){
  const w=suit?.w||localWreck()
  if(!w||w.pos.distanceToSquared(eye)>3000**2){
   if(model)model.root.visible=false
   return
  }
  if(model?.w!==w){model?.dispose();model=build(w)}
  model.root.visible=true;model.draw()
 }
 F.add('eva',{
  title:'Orbital salvage',subtitle:'O  /  Match drift, board a wreck and recover its flight recorder.',
  // Emergency transfer has the same manifest, fees and save as the winch.
  returnToShip(){if(exterior()&&suit)board()},
  summary:()=>exterior()?suit.w.name+'  ·  Suit link online':active()?armLabel(active()):'O  /  EVA  ·  '+wrecks.filter(w=>w.record).length+' of '+wrecks.length+' recorders',
  init,state,action,html,key,tick,draw,camera:cameraPose,hud,status,prompt,assignment
 })
})()
