// Grand Prix legs use the same pilot, collision, drive and atmosphere code
// as free flight. Only the surveyed race corridor can cross the drive lock.
;(()=>{
 // Four bars of Hyperdrive Grand Prix. Leave the first ten beats for the
 // build, then count down every other beat to the orchestral downbeat.
 const beat=60/145,lights=16*beat,lightStep=2*beat
 function lightStage(remaining,step=lightStep){
  return remaining>0?Math.min(4,Math.max(1,Math.ceil(remaining/step-1e-8))):0
 }
 function countIn(){
  bend(440,440,.30,.13,.008)
  bend(880,880,.21,.08,.008)
 }
 function greenLight(){bend(660,1320,.51,.15)}
 function gateChime(i){
  const note=[659.25,739.99,880,987.77][i%4]
  bend(note*.985,note,.19,.037,.008)
  bend(note*1.5,note*1.5,.18,.013,.008,.055)
 }
 // The gravity assist works on the same transit clock for the field,
 // regardless of frame rate. Ease off over a longer outbound burn.
 function sling(g){
  const delta=g.travel-g.flybyTime
  if(!Number.isFinite(delta))return 0
  const t=sat(1-Math.abs(delta)/(delta<0?1.7:2.8))
  return t*t*(3-2*t)
 }
 function prepare(c){
  F.modules.circuits.prepare(c)
  if(c.timed)return c
  // Each leg is surveyed once. The repeated laps share gate geometry and
  // times, while their splits, standings and recording progress are cumulative.
  const lap=c.gates.slice(0,c.lapSize)
  let length=0
  for(const [i,entry] of lap.entries()){
   const departure=lap[i-1]
   if(departure?.phase!=='warp'){
    length+=entry.pos.distanceTo(departure?.pos||c.grid)
    continue
   }
   const planet=entry.planet,home=planet===c.p
   if(!home){
    const height=entry.pos.distanceTo(planet.pos)-planet.radius
    if(height-entry.radius<Math.max(4220,levelAt(planet,entry.up))+1000||
     height>=atmosphereTop||entry.dir.dot(entry.up)>=0)return c
   }
   const drive={planet,seed:planet.seed,exitSpeed:entry.speed,flyby:entry.flyby}
   const legs=path(departure.pos,departure,entry,drive)
   if(!legs?.length)return c
   const preview={legs,race:drive,initial:departure.q,start:departure.pos}
   prepareTransit(preview,entry.q)
   entry.seconds=preview.end
   entry.drive=drive
   entry.turnRates=preview.turnRates
   entry.flybyTime=preview.flybyTime
   entry.target=home?c.st:F.fix('races',planet,lap.find(g=>g.planet===planet&&g.phase==='warp').pos,planet.name+' warp gate')
   length+=legs.reduce((s,l)=>s+l.length,0)
  }
  c.par=Math.round(c.laps*lap.reduce((t,g)=>t+g.seconds,0))
  c.length=length*c.laps
  c.timed=true
  return c
 }
 function path(start,departure,entry,drive){
  return F.modules.racepath.legs(start,departure,entry,departure.planet,entry.planet,drive.flyby)
 }
 function place(at,dir,vertical,speed){
  pos.copy(at);rot.copy(aim(dir,vertical))
  vel.copy(dir).multiplyScalar(speed);lastVelocity.copy(vel)
  turn.set(0,0,0);releaseLift=null;gear=false;throttle=speed>0 ? .72 : 0
  resetView();telemetry()
 }
 // Enter the same launch position on first entry, retry and developer jump.
 function lineUp(c){
  if(dock){F.call('launch',dock);dock=null}
  const first=c.gates[0]
  target=c.st;itinerary=[]
  let at=c.grid
  if(!c.circuit){
   // Start outside the first timing plane with a clear approach to it.
   at=first.pos.clone().addScaledVector(first.dir,c.orbit?-320:-245)
   if(c.id===0)at=origin
   if(c.st.ground){
    const p=c.p,n=at.clone().sub(p.pos).normalize()
    at.addScaledVector(n,Math.max(0,p.radius+levelAt(p,n)+190-at.distanceTo(p.pos)))
   }
  }
  place(at,first.pos.clone().sub(at).normalize(),first.up||c.st.normal,0)
  F.modules.hangar.relocate()
  shock=kick=fire=flash=film=0
  head.set(0,0,0);headRate.set(0,0,0)
  charge=1;heat=20
  F.dismiss();until=0
 }
 function start(c){
  lineUp(c)
  const first=c.gates[0]
  const engine={waiting:true,limit:first.speed,boost:1}
  return {engine,elapsed:0,penalty:0,splits:[],last:pos.clone(),countdown:lights,
    grid:F.modules.grid.create(c),ship:tier,resets:0,wide:0,miss:0}
 }
 function jump(departure,entry,r){
  const legs=path(pos,departure,entry,entry.drive)
  if(!legs?.length)return false
  Object.assign(r.engine,entry.drive)
  target=entry.target;itinerary=[]
  startAuto('transit',legs,r.engine)
  prepareTransit(guidance,entry.q)
  telemetry()
  return true
 }
 // A swept plane test counts a ring even if a single frame spans it.
 // Only forward crossings inside the rim can advance the checkpoint.
 function sweep(a,b,g){
  const d0=V().subVectors(a,g.pos).dot(g.dir),d1=V().subVectors(b,g.pos).dot(g.dir)
  if(d0>0||d1<=0)return 0
  const f=d0/(d0-d1)
  return a.clone().lerp(b,f).distanceToSquared(g.pos)<=g.radius*g.radius?1:-1
 }
 function offTrack(c,r,dt,missed=false){
  const i=r.splits.length,g=c.gates[i],prev=c.gates[i-1]?.pos||c.grid
  const axis=V().subVectors(g.pos,prev),offset=V().subVectors(pos,prev)
  const t=offset.dot(axis)/axis.lengthSq()
  const d=offset.addScaledVector(axis,-sat(t)).length()
  const width=Math.max(g.radius,c.gates[i-1]?.radius||0)*(c.circuit?2.45:4.2)
  if(missed&&!r.miss)r.miss=time
  r.wide=d>width?(r.wide||0)+dt:0
  if(d<=width*1.65&&r.wide<.7&&(!r.miss||time-r.miss<.55))return false
  // Restart on the last verified leg, never ahead of the ship's projection.
  // Leave enough runway to steer through the outstanding ring.
  const length=axis.length(),speed=g.speed||Math.min(260,length*.32)
  const u=Math.max(0,Math.min(t-.15,1-Math.max(g.radius*1.65,speed*1.35)/length))
  place(prev.clone().lerp(g.pos,u),axis.normalize(),g.up||c.st.normal,speed*.62)
  r.last.copy(pos);r.wide=r.miss=0;r.resets=(r.resets||0)+1
  r.resetAt=time;tone(284,.23)
  if(!c.circuit)notify('Back on course  /  Gate '+(r.splits.length+1),2)
  return true
 }
 function advance(c,r,dt){
  if(!pilot()||dock||guidance&&!guidance.race)return 'stopped'
  if(r.countdown>0){
   const old=lightStage(r.countdown)
   r.countdown=Math.max(0,r.countdown-dt)
   if(!r.countdown){r.engine.waiting=false;greenLight()}
   else if(lightStage(r.countdown)<old)countIn()
   return
  }
  r.elapsed+=dt
  const i=r.splits.length,g=c.gates[i],arrival=!!g.drive
  let fraction
  if(arrival&&inJump()){
   fraction=guidance.progress
  }else{
   if(arrival&&pos.distanceToSquared(g.pos)>g.radius**2)return 'stopped'
   const crossed=arrival?1:sweep(r.last,pos,g)
   if(crossed===1){
    if(g.phase==='warp'&&!jump(g,c.gates[i+1],r))return 'stopped'
    r.splits.push(r.elapsed);r.lastGate=time
    r.miss=r.wide=0
    if(g.phase==='warp')fraction=0
    else if(arrival){fraction=0;if(g.phase==='entry')report('entry',2)}
    else if(r.splits.length%c.lapSize===0&&r.splits.length<c.gates.length){
     bend(660,880,.19,.05);bend(990,1320,.26,.055,.008,.13)
    }else gateChime(i)
   }else offTrack(c,r,dt,crossed<0)
  }
  r.last.copy(pos)
  r.grid.update(dt,r.splits.length,fraction)
  r.engine.boost=r.grid.boost
  const next=c.gates[r.splits.length]
  if(!next)return 'finished'
  const engine=(power===1?1.4:1)*(F.modules.hangar?.thrust()||1)
  if(!guidance){
   // Ease through the falling speed envelope as the air thickens.
   const cap=next.speed*clamp((fleet[tier].speed*engine/420)**.22,.92,1.14)
   if(arrival)r.engine.limit=r.engine.exitSpeed
   else r.engine.limit+=(cap-r.engine.limit)*(1-Math.exp(-dt*3.2))
  }
 }
 function clear(){
  if(guidance?.race)cancelFlight()
  F.modules.grid.hide()
  F.clearTarget('races')
 }
 F.add('grandprix',{prepare,start,lineUp,advance,offTrack,clear,beat,lights,lightStep,lightStage,countIn,greenLight,gateChime,sling})
})()
