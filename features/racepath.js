// Build both ends of a jump outwards. Backtracking the arrival from the
// first dive gate fixes the heading even when the course faces away from
// the incoming fleet. The two tangents meet far out in open space.
;(()=>{
 // Reserve a little extra rotation for the pilot's steering and bank.
 const routeTurn=38*PI/180,shipTurn=42*PI/180
 const mix=(a,b,u)=>a.clone().lerp(b,u)
 function bend(nodes,b,c,d,steps,atGrid=false){
  const a=nodes.at(-1).at
  for(let i=1;i<=steps;i++){
   // A uniform first span can be hundreds of kilometres long and reach
   // cruise acceleration in one frame. Cluster samples near the grid.
   const u=atGrid?(i/steps)**3:i/steps,m=mix(b,c,u)
   const v=mix(mix(a,b,u),m,u),w=mix(m,mix(c,d,u),u)
   nodes.push({at:mix(v,w,u),dir:w.sub(v).normalize()})
  }
 }
 function coast(start,dir,p,away,arrival=false){
  const nodes=[{at:start.clone(),dir}],radial=start.clone().sub(p.pos)
  let r=radial.length(),out=radial.normalize()
  let along=dir.clone().projectOnPlane(out).normalize()
  if(!along.lengthSq())along.crossVectors(out,Math.abs(out.y)>.9?right:up).normalize()
  function sweep(angle,count,height=()=>[r,0]){
   const atGate=nodes.length===1
   for(let i=1;i<=count;i++){
    const u=atGate?(i/count)**1.5:i/count,a=angle*u,c=Math.cos(a),s=Math.sin(a),[radius,slope]=height(u)
    const n=out.clone().multiplyScalar(c).addScaledVector(along,s)
    const tangent=along.clone().multiplyScalar(c).addScaledVector(out,-s)
    nodes.push({at:p.pos.clone().addScaledVector(n,radius),dir:tangent.clone().addScaledVector(n,slope).normalize()})
    if(i===count){out=n;along=tangent;r=radius}
   }
  }
  const clear=r-p.radius>atmosphereTop&&dir.dot(away)>-.2&&out.dot(away)>=0&&out.dot(dir)>-.14
  if(r-p.radius<atmosphereTop){
   // Start the pull-up inside the surveyed 3 km of clear mountain runout.
   // Both the climb and the reverse dive level out at the same altitude.
   let slope=dir.dot(out)/dir.dot(along)
   if(slope<.4){
    const gain=.86-slope,runout=1900
    sweep(runout/r,32,u=>[r+runout*u*(slope+.5*gain*u),slope+gain*u])
    slope=.86
   }
   const rise=p.radius+64000-r
   sweep(3*rise/(r*slope),96,u=>{
    const height=r+rise*(1-(1-u)**3)
    return [height,slope*(1-u)**2*r/height]
   })
   if(arrival)nodes.at(-1).descent=true
  }else if(clear){
   along=dir
  }else{
   // A station grid can point radially or even towards the planet.
   // Round that turn while there is still ample room under the keel.
   const n=out.clone().multiplyScalar(Math.cos(.18)).addScaledVector(along,Math.sin(.18))
   along.multiplyScalar(Math.cos(.18)).addScaledVector(out,-Math.sin(.18))
   const end=p.pos.clone().addScaledVector(n,r*(1+.12*dir.dot(out)))
   bend(nodes,start.clone().addScaledVector(dir,.1*r),end.clone().addScaledVector(along,-.08*r),end,64,true)
   r=end.distanceTo(p.pos);out=n
  }
  // Follow the great circle until its tangent is parallel to the
  // interplanetary bearing projected into the orbital plane.
  const x=out.dot(away),y=along.dot(away)
  if(!clear&&(x<0||y<-.55)){
   const arc=(Math.atan2(-x,y)+TAU)%TAU
   if(arc>1e-5)sweep(arc,Math.ceil(arc/.04))
  }
  const b=nodes.at(-1).at.clone().addScaledVector(along,.64*r)
  bend(nodes,b,b.clone().addScaledVector(away,.48*r),b.clone().addScaledVector(away,1.35*r),64,clear)
  return nodes
 }
 // At closest approach the velocity bisects the two headings. Tilt the
 // orbital plane about that tangent to bring a night-side skim into
 // daylight. A rising shoulder at either end joins the original headings.
 function slingshot(p,inbound,outbound){
  // Even an almost straight crossing gets a full sweep. Ease into the
  // tangent earlier and bend back to the outbound heading afterwards.
  const delta=inbound.angleTo(outbound),turn=Math.max(.98,delta),axis=inbound.clone().cross(outbound)
  if(axis.lengthSq()<1e-16)axis.crossVectors(inbound,Math.abs(inbound.y)>.9?right:up)
  axis.normalize()
  const forward=inbound.clone().applyAxisAngle(axis,delta*.5)
  const normal=forward.clone().cross(axis),nodes=[]
  const day=sunDir.clone().projectOnPlane(forward)
  if(normal.dot(sunDir)<.25&&day.length()>.001){
   const elevation=Math.asin(Math.min(.96,.25/day.length()))
   const tilt=Math.min(1.86,normal.angleTo(day)-PI*.5+elevation)
   normal.applyAxisAngle(forward,axis.dot(day)>0?-tilt:tilt)
   axis.crossVectors(normal,forward).normalize()
  }
  const steps=Math.max(2,Math.ceil(turn/.08)),lift=Math.min(12000,.008*p.radius*turn**2)
  for(let i=-steps;i<=steps;i++){
   const u=i/steps,a=.5*turn*u,n=normal.clone().applyAxisAngle(axis,a)
   const r=p.radius+64000+lift*(1-Math.cos(PI*u))*.5
   const slope=PI*lift*Math.sin(PI*u)/(turn*r)
   const at=p.pos.clone().addScaledVector(n,r),dir=forward.clone().applyAxisAngle(axis,a).addScaledVector(n,slope).normalize()
   nodes.push({at,dir,periapsis:i===0,rate:.335+.015*(1-u*u)})
  }
  // Place both bridge endpoints outside the standard drive exclusion shell.
  function shoulder(node,dir,sign){
   const list=[node],step=.32*p.radius*sign
   const b=node.at.clone().addScaledVector(node.dir,step)
   const end=b.clone().addScaledVector(node.dir,step*.5).addScaledVector(dir,step*1.5)
   bend(list,b,end.clone().addScaledVector(dir,-step),end,24)
   list.shift()
   if(sign<0)for(const v of list)v.dir.negate()
   return list
  }
  nodes.unshift(...shoulder(nodes[0],inbound,-1).reverse())
  nodes.push(...shoulder(nodes.at(-1),outbound,1))
  nodes[0].shoulder=true
  return nodes
 }
 // Geometric spacing lets the ship accelerate over solar-system
 // distances without starving either end of samples.
 function bridge(nodes,tail){
  const path=plotCourse(nodes.at(-1).at,tail[0].at)
  if(!path)return false
  for(const end of path){
   const a=nodes.at(-1).at,dir=end.clone().sub(a),length=dir.length()
   dir.normalize()
   const offsets=[]
   for(let d=150000;d<length*.46;d*=1.22)offsets.push(d)
   for(const d of [...offsets,length*.5,...offsets.reverse().map(x=>length-x)])
    nodes.push({at:a.clone().addScaledVector(dir,d),dir})
   if(end!==tail[0].at)nodes.push({at:end,dir})
  }
  nodes.push(...tail)
  return true
 }
 function legs(start,departure,entry,fromPlanet,toPlanet,flyby){
  const inbound=flyby.pos.clone().sub(fromPlanet.pos).normalize()
  const outbound=toPlanet.pos.clone().sub(flyby.pos).normalize()
  const nodes=coast(start,departure.dir,fromPlanet,inbound)
  if(start.distanceTo(fromPlanet.pos)>fromPlanet.radius+atmosphereTop)for(const v of nodes)v.rate=.46
  const finish=coast(entry.pos,entry.dir.clone().negate(),toPlanet,outbound.clone().negate(),true).reverse()
  for(const node of finish)node.dir.negate()
  if(!bridge(nodes,slingshot(flyby,inbound,outbound))||!bridge(nodes,finish))return
  nodes[0].speed=departure.speed
  return nodes.slice(1).map((b,i)=>{
   const a=nodes[i],l=leg(b.at,0,i===nodes.length-2?'Race entry':'Race corridor',departure.q,true)
   l.spline={a,b}
   return l
  })
 }
 // Each span sweeps a known quaternion angle in course seconds. Limit
 // how fast the clock can run there, including roll and every boost.
 // Bound both ends of each time bin, then ease into and out of bends.
 const bins=20,maxRate=4
 function turnProfile(g){
  const rates=new Float32Array(Math.ceil(g.duration*bins)+2).fill(maxRate)
  for(const l of g.legs){
   const {a,b}=l.spline
   const ceiling=routeTurn*l.seconds/Math.max(1e-9,a.q.angleTo(b.q))
   // Allow one bin of warning. Even at full boost, a step in limit()
   // advances at most 40 ms on this clock, less than one 50 ms bin.
   const begin=Math.max(0,Math.floor(l.begin*bins)-1)
   const end=Math.ceil((l.begin+l.seconds)*bins)
   for(let i=begin;i<=end;i++)rates[i]=Math.min(rates[i],ceiling)
  }
  const step=2.4/bins
  for(let i=rates.length-2;i>=0;i--)rates[i]=Math.min(rates[i],rates[i+1]+step)
  for(let i=1;i<rates.length;i++)rates[i]=Math.min(rates[i],rates[i-1]+step)
  return rates
 }
 function limit(rates,time,rate,dt){
  // Match the drive's substeps even when rivals update once per frame.
  const steps=Math.max(1,Math.ceil(dt*100))
  let sum=0
  for(let n=0;n<steps;n++){
   const t=Math.min((time+sum*dt/steps)*bins,rates.length-2),i=Math.floor(t)
   sum+=Math.min(rate,rates[i]+(rates[i+1]-rates[i])*(t-i))
  }
  return sum/steps
 }
 // In a right turn point the lift axis to the right, and vice versa.
 // Measure the heading change in the ship's own frame. As the turn
 // becomes a pull-up less bank is needed. A straight adds no roll.
 function bank(frame,dir){
  return .45*Math.asin(clamp(right.clone().applyQuaternion(frame).dot(dir),-1,1))
 }
 function carry(frame,from,to,roll=0){
  const q=Q().setFromUnitVectors(from,to).multiply(frame)
  if(roll)q.multiply(Q().setFromAxisAngle(ahead,roll))
  return q.normalize()
 }
 function prepare(g){
  const first=g.legs[0],last=g.legs.at(-1)
  // Capture the incoming bank without imposing a launch horizon.
  const start=first.spline.a
  start.q=carry(g.initial,ahead.clone().applyQuaternion(g.initial),start.dir)
  const apex=g.legs.findIndex(l=>l.spline.b.periapsis)
  const descent=g.legs.findIndex(l=>l.spline.b.descent)
  const entry=descent<0?g.legs.length-1:descent
  // Once we tip into the dive only pitch remains. The ship is already
  // lined up with the local horizon at the top of the descent.
  function carryFrom(begin){
   for(let i=begin;i<g.legs.length;i++){
    const {a,b}=g.legs[i].spline
    b.q=carry(a.q,a.dir,b.dir,i<=entry?bank(a.q,b.dir):0)
   }
  }
  carryFrom(0)
  // Estimate the clock, then include roll in the final angular budget.
  function pace(){
   for(const l of g.legs){
    const {a,b}=l.spline
    const turn=a.q.angleTo(b.q)
    const cap=(b.rate||.57)*l.length/Math.max(1e-9,turn)
    a.speed=Math.min(a.speed,cap)
    b.speed=Math.min(a.speed+5.65*l.length,cap)
   }
   last.spline.b.speed=g.race.exitSpeed
   for(let i=g.legs.length-1;i>=0;i--){
    const l=g.legs[i],{a,b}=l.spline
    a.speed=Math.min(a.speed,b.speed+5.65*l.length)
   }
   g.duration=0
   for(const l of g.legs){
    const {a,b}=l.spline
    l.begin=g.duration
    l.seconds=2*l.length/(a.speed+b.speed)
    g.duration+=l.seconds
    if(b.periapsis)g.flybyTime=g.duration
   }
  }
  pace()
  function correct(begin,end,angle){
   const stop=g.legs[end].begin+g.legs[end].seconds
   for(const l of g.legs){
    const t=l.begin+l.seconds
    if(t<=begin)continue
    const u=sat((t-begin)/(stop-begin))
    // Ease in and out over the outer fifths and keep a steady roll in
    // between. This leaves enough room for boost in the middle.
    const fraction=u<.2?u*u/.32:u>.8?1-(1-u)*(1-u)/.32:(u-.1)/.8
    l.spline.b.q.multiply(Q().setFromAxisAngle(ahead,angle*fraction))
    if(t>=stop)break
   }
  }
  // Keep the planet in the side canopy. Only adjust when the natural
  // bank would put it directly above or below the pilot.
  const mark=g.legs[apex].spline.b
  const n=mark.at.clone().sub(g.race.flyby.pos).applyQuaternion(mark.q.clone().invert())
  const limb=Math.atan2(n.x,n.y)
  const angle=limb-(limb<0?-1:1)*clamp(Math.abs(limb),PI*.25,PI*.75)
  if(angle){
   correct(g.legs.find(l=>l.spline.b.shoulder).begin,apex,angle)
   carryFrom(apex+1)
  }
  // Carry the exit horizon backwards through the final pitch down.
  // Reserve only as much of the approach as needed to meet that bank.
  const end=up.clone().applyQuaternion(g.exit).applyQuaternion(last.spline.b.q.clone().invert())
  const align=Math.atan2(end.x,end.y)
  const startAt=g.legs[entry].begin-Math.max(2.4,Math.abs(align)*3.8)
  correct(Math.max(g.flybyTime,startAt),entry,align)
  carryFrom(entry+1)
  pace()
  g.turnRates=turnProfile(g)
  first.frame=first.spline.a.q;last.frame=g.exit
  g.deep=1
 }
 function follow(g,dt){
  // Ease the nose onto the line, including through changes of curvature.
  // Settle onto the final tangent before the handoff, without a separate
  // fast turn to face the exit gate.
  const settle=sat((g.remaining-.25)/1.2)
  const target=g.flow.clone().multiply(g.trim).slerp(g.flow,1-settle)
  const blend=1-Math.exp(-dt/Math.max(1e-6,.14*settle*settle))
  const ramp=sat(g.clock/.28)
  const step=shipTurn*dt*ramp*(2-ramp)
  const angle=rot.angleTo(target)
  if(angle>1e-9)rot.slerp(target,Math.min(blend,step/angle))
 }
 function sample(g,t,point,frame){
  let i=0,end=g.legs.length
  while(end-i>1){
   const j=(i+end)>>1
   if(g.legs[j].begin<=t)i=j;else end=j
  }
  const l=g.legs[i],{a,b}=l.spline,u=sat((t-l.begin)/l.seconds),v=1-u
  // One shared velocity at each knot keeps the cubic spans tangent.
  point.lerpVectors(l.from,l.to,u*u*(3-2*u))
   .addScaledVector(a.dir,l.seconds*u*v*v*a.speed)
   .addScaledVector(b.dir,-l.seconds*u*u*v*b.speed)
  frame.slerpQuaternions(a.q,b.q,u)
  return i
 }
 F.add('racepath',{legs,prepare,sample,limit,follow,bank,carry})
})()
