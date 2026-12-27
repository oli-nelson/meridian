// Circuit opponents advance in reference seconds. A two-second gap has
// the same weight over a mountain saddle as it does halfway through warp.
;(()=>{
 // pilotShip and the grid share the full-throttle launch ramp.
 const throttleRate=2.2
 const roster=[
  {name:'Vesper',skill:'Ace',     color:'#ff715f',station:1.04,entry:1.01,pass:1.03,lag:.24},
  {name:'Kite',  skill:'Expert',  color:'#44eee3',station:.98, entry:1.06,pass:.97, lag:.42},
  {name:'Sable', skill:'Club',    color:'#ffc74d',station:.96, entry:.98, pass:.96, lag:.46},
  {name:'Rook',  skill:'Rookie',  color:'#c099ff',station:.93, entry:.96, pass:.94, lag:.50}
 ]
 const smooth=x=>sat(x)**2*(3-2*sat(x))
 // Put the extra speed in open space. Ease in after the pull-up, leave
 // room for the bank around the flyby, and coast into the exit unassisted.
 function warpGain(boost,time,end,flyby,stream){
  const run=smooth((time-1.25)/1.6)*smooth((end-time-2)/2)
  const bend=smooth((Math.abs(time-flyby)-2.4)/1.8)
  // Staying on the current still matters, even at the back of the field.
  return 1+(boost-1)*run*(.24+.76*bend)*(.6+.4*stream)
 }
 function entrant(course,pilot,id){
  const {gates,grid}=course,rng=F.rng('circuit/'+course.id+'/'+id)
  const side=id%2?1:-1,outer=id<2
  const first=gates[0]
  // Stagger the pairs so that all four pilots are visible from the seat.
  const depth=outer?123:81
  const spawn=V(side*(outer?47:24),outer?19:0,-depth).applyQuaternion(first.q).add(grid)
  const start=depth*first.seconds/grid.distanceTo(first.pos)
  const path=gates.map(g=>{
   const offset=V(side*(outer?47:23)+(rng()-.5)*17,outer?13:-12,0)
   offset.clampLength(0,g.radius*.55).applyQuaternion(g.q)
   return g.pos.clone().add(offset)
  })
  const legs=gates.map((g,i)=>{
   if(g.drive)return null
   const from=i?path[i-1]:spawn,to=path[i],axis=V().subVectors(to,from)
   const length=axis.length(),cut=Math.min(length*.46,g.phase==='entry'?700:240)
   axis.normalize()
   const before=i?gates[i-1]:first
   const enter=before.dir.clone().sub(axis),leave=g.dir.clone().sub(axis)
   // Conservative pilots lift before sharp turns. The seeded variation is
   // per bend so retaking a course with the same line gives the same fight.
   const turn=leave.length()
   const pace=pilot[g.phase==='warp'?before.phase:g.phase]*(1-Math.min(.22,turn*pilot.lag*.35))
   return {from,to,axis,length,cut,enter,leave,before,next:g,pace:pace*(.97+.06*rng())}
  })
  return {...pilot,id,legs,side,passed:0,fraction:0,finish:null,boost:1,pace:0,start,progress:start,
   pos:spawn.clone(),rot:first.q.clone(),lane:V(),current:V(),stream:0}
 }
 // Ease the velocity onto each gate's normal, then back onto the chord.
 // The corrections are zero at both gates and bounded by 4/27 of the
 // cut distance. Even the inside line stays in the surveyed corridor.
 function placeShip(p){
  const leg=p.legs[p.passed]
  if(!leg)return
  const {from,to,axis,length,cut,enter,leave,before,next}=leg
  const t=p.fraction,s=t*length,e=length-s,a=sat(1-s/cut),b=sat(1-e/cut)
  p.pos.lerpVectors(from,to,t).addScaledVector(enter,s*a*a).addScaledVector(leave,-e*b*b)
  const forward=axis.clone().addScaledVector(enter,a*(3*a-2)).addScaledVector(leave,b*(3*b-2)).normalize()
  // The nose leads the velocity into the corner, just as on the
  // player's ship. Keep the actual trajectory inside the surveyed strip.
  const slide=before.phase==='station'?.72:.41
  forward.addScaledVector(leave,slide*b).addScaledVector(enter,-slide*a).normalize()
  const vertical=before.up.clone().lerp(next.up,t).normalize()
  const bank=V().crossVectors(axis,next.dir).dot(vertical)*t
          -V().crossVectors(axis,before.dir).dot(vertical)*(1-t)
  p.rot.copy(aim(forward,vertical)).multiply(Q().setFromAxisAngle(ahead,clamp(-bank*1.8,-.72,.72)))
 }
 function create(course){
  const {gates}=course,field={}
  const times=[0],rivals=roster.map((pilot,id)=>entrant(course,pilot,id))
  for(const g of gates)times.push(times.at(-1)+g.seconds)
  const length=times.at(-1)
  let elapsed=0,player=0
  const grid={rivals,place:rivals.length+1,boost:1,update,draw:()=>render(rivals,course),standings,
   get progress(){return player}}
  for(const p of rivals)pose(p)
  function advance(p,dt){
   if(p.finish!==null)return
   const i=p.passed,g=gates[i]
   let pace
   if(g.drive){
    // Track the same winding current as the human pilot. Reaction delay
    // costs drive time when the tunnel suddenly changes direction.
    const time=p.fraction*g.seconds
    field.phase=(g.drive.seed%6283)*.001
    field.travel=time
    field.flybyTime=g.flybyTime
    currentAt(field,field.travel,p.current)
    currentAt(field,field.travel-p.lag,p.lane)
    const hold=smooth((.51-p.current.distanceTo(p.lane))/.38)
    p.stream=hold*smooth(time*1.7)*smooth((g.seconds-time-1.6)*.78)
    pace=(1+.45*p.stream)*(1+.30*F.modules.grandprix.sling(field))
   }else{
    pace=p.legs[i].pace
    p.stream=0
   }
   let wanted
   if(!i){
    // Match simulate()'s near-station substeps, so a long frame doesn't
    // give a rival its end-of-frame speed for the entire launch tick.
    const steps=Math.max(1,Math.ceil(dt*Math.max(300,p.pace*g.speed)/5))
    let sum=0
    for(let n=0;n<steps;n++){
     p.pace=Math.min(pace,p.pace+dt*throttleRate/steps)
     sum+=p.pace
    }
    wanted=sum/steps
   }else{
    p.pace+=(pace-p.pace)*(1-Math.exp(-dt*3.5))
    wanted=p.pace*p.boost
   }
   const rate=g.drive?F.modules.racepath.limit(g.turnRates,field.travel,wanted,dt):wanted
   p.progress+=dt*rate
   while(p.passed<gates.length&&p.progress>=times[p.passed+1])p.passed++
   if(p.passed===gates.length){
    p.finish=elapsed-(p.progress-length)/rate
    p.progress=length;p.fraction=0
    p.pos.copy(p.legs.at(-1).to)
    return
   }
   const from=p.passed?times[p.passed]:p.start
   p.fraction=(p.progress-from)/(times[p.passed+1]-from)
   placeShip(p)
  }
  function update(dt,passed,fraction){
   elapsed+=dt
   if(passed===gates.length)player=length
   else{
    const start=passed?gates[passed-1].pos:course.grid
    const g=gates[passed],axis=V().subVectors(g.pos,start)
    const f=fraction??V().subVectors(pos,start).dot(axis)/axis.lengthSq()
    player=times[passed]+g.seconds*clamp(f,0,.99999)
   }
   // Judge all five ships at the same instant, in cumulative course
   // seconds. Fade out behind the nearest ship in line, even in a chase
   // group a long way behind first place. A tie gets no assistance.
   for(const p of rivals)advance(p,dt)
   const leader=Math.max(player,...rivals.map(p=>p.progress))
   function assist(at,i,self){
    const g=gates[i]
    if(!g?.drive)return 1
    // Help recover a deficit carried through the gate. Losing the
    // slipstream or getting passed here cannot earn a fresh allowance.
    if(self.jump!==i){
     self.jump=i
     self.allowance=.85*smooth((leader-at-.4)/3.2)
    }
    let gap=self!==grid&&player>=at?player-at:Infinity
    for(const p of rivals)if(p!==self&&p.progress>=at)gap=Math.min(gap,p.progress-at)
    if(!Number.isFinite(gap)||gap<=.4)self.allowance=0
    // At most four unassisted course seconds per real second including upgrades.
    // Bound the extra progress even behind a slowing opponent.
    if(!self.allowance)return 1
    const available=self.allowance*smooth((gap-.4)/1.8)
    const bonus=Math.min(available,(gap-.4)/(4*dt))
    if(self===grid&&guidance?.race)
     return warpGain(1+bonus,guidance.clock,guidance.end,guidance.flybyTime,guidance.boost)
    return warpGain(1+bonus,at-times[i],g.seconds,g.flybyTime,self.stream||0)
   }
   grid.boost=assist(player,passed,grid)
   grid.place=1
   for(const p of rivals){
    p.boost=assist(p.progress,p.passed,p)
    pose(p)
    if(p.finish!==null||p.progress>player)grid.place++
   }
  }
  function standings(playerTime){
   const list=rivals.map(({name,skill,color,finish:time,progress})=>({name,skill,color,time,progress}))
   list.push({name:'You',skill:'Pilot',color:'#ffffff',time:playerTime,progress:length})
   return list.sort((a,b)=>a.time===b.time?b.progress-a.progress:(a.time??Infinity)-(b.time??Infinity))
  }
  // Resolve the entire field before recording a tick. The camera can then
  // move independently during replay without changing anyone's trajectory.
  function pose(p){
   p.thrust=clamp(.19+.72*p.pace*p.boost,.14,1.3)
   p.scale=1
   if(p.finish!==null){
    // Carry momentum beyond the finish and peel skywards while the rest
    // of the field completes the run. The scoring clock has stopped.
    const t=elapsed-p.finish,g=gates.at(-1)
    p.scale=smooth(3-t)
    if(!p.scale)return
    p.pos.copy(p.legs.at(-1).to).addScaledVector(g.dir,g.speed*t).addScaledVector(g.up,165*t*t)
    p.rot.copy(aim(g.dir.clone().multiplyScalar(g.speed).addScaledVector(g.up,330*t),g.up))
   }else if(gates[p.passed].drive){
    // Like makeCurrent, one second along the visible tunnel is 135 m.
    // Show only rivals close enough to share this patch of the field.
    p.scale=0
    const warp=p.passed
    if(!inJump()||player<times[warp]||player>=times[warp+1])return
    const delta=p.progress-player,g=guidance
    p.scale=.7*smooth((5.5-Math.abs(delta))/1.4)*smooth(g.clock*2)*smooth(g.stop-g.clock-1)
    currentAt(g,g.travel+delta-p.lag,p.lane).sub(g.lane).multiplyScalar(19)
    p.lane.x+=p.side*(p.id<2?17:9)
    p.lane.y+=p.id<2?5:-5
    p.lane.z=-135*delta
    p.pos.copy(p.lane).applyQuaternion(g.flow).add(pos)
    p.rot.copy(g.flow)
   }else if(inJump()&&guidance.clock>0&&guidance.clock<guidance.stop)p.scale=0
  }
  return grid
 }
 function render(rivals,course,mountedPilot=null){
  if(!models.length)for(const pilot of roster)models.push(F.modules.racer.build(pilot,models.length))
  for(const p of rivals){
   const model=models[p.id],{group}=model
   group.position.subVectors(p.pos,eye)
   // Keep the host hull in a replay wing camera. Other ships still fade
   // close to the eye. Always respect the scale recorded in the tunnel.
   const d=group.position.length(),near=p.name===mountedPilot?1:smooth((d-10)/10)
   const scale=p.scale*near*smooth((6400-d)/1400)
   group.visible=scale>=.01
   F.modules.thrusters?.rival(p)
   if(!group.visible)continue
   F.modules.vortices.rival(p,scale)
   // Use projected size so telephoto replay shots retain the full hull.
   const pixels=F.modules.racer.tips[p.id].x*scale*H*camera.projectionMatrix.elements[5]/d
   const close=pixels>90
   for(const mesh of model.near)mesh.visible=close
   for(const mesh of model.far)mesh.visible=!close
   group.quaternion.copy(p.rot)
   group.scale.setScalar(scale)
   model.plumes.scale.z=p.thrust*(course.gates[p.passed-1]?.phase==='warp'?1.4:1)
   for(const light of model.lights)light.scale.setScalar(Math.max(8,d*.028)*p.thrust)
  }
 }
 const models=[]
 function hide(){for(const m of models)m.group.visible=false}
 F.add('grid',{create,hide,roster,render,warpGain,throttleRate,get tips(){return F.modules.racer.tips},
  ...(captureMode?{captureHull:id=>models[id]?.near}:{})})
})()
