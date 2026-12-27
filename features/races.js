// Fixed harbour frames keep split positions deterministic across sessions.
// Ghosts contain only bounded numbers in that frame. They never steer the
// player's ship, settle a race or alter a saved personal best.
;(()=>{
 const courses=[],best={},medals=['Gold','Silver','Bronze','Finish'],pace=[1,1.35,1.8,Infinity]
 const seedTag=worldCode(seed)+(legacyWorld?'-2':'-3')
 const recordKey='meridian-racing-v1:'+seedTag
 let returnToBoard=false
 const M=F.modules,records={},purse=[0,5000,3500,2400,1600,1000]
 let course,run,result,finished=0,display=0,signal='',reference,ghostOn=true
 const frames=[],sceneRoot=new T.Group()
 let traceShip,trail
 const courseFor=id=>courses.find(c=>c.id===id)
 const stats=()=>({finished,records:Object.keys(best).length+Object.keys(records).length,staged:course?.id})
 const clock=t=>!Number.isFinite(t)?'—':Math.floor(t/60)+':'+pad(Math.floor(t)%60)+'.'+pad(Math.floor(t*100)%100)
 const delta=n=>(n<0?'−':'+')+Math.abs(n).toFixed(2)+' s'
 const award=(c,t)=>medals[pace.findIndex(m=>t<=c.par*m)]
 const sectorName=c=>c.orbit?'Orbital docking':c.p.biome
 const home=c=>c.st===dock
 const same=c=>nearWorld===c.p&&c.st.pos.distanceTo(pos)<(c.orbit||c.circuit?5600:16500)
 const nearestRace=circuit=>courses.filter(c=>!!c.circuit===circuit)
  .sort((a,b)=>a.st.pos.distanceToSquared(pos)-b.st.pos.distanceToSquared(pos))[0]
 const btn=(cmd,label,on=false,off=false)=>F.btn('races',cmd,label,on,off)
 function init(saved){
  if(raceMode){
   try{saved=JSON.parse(localStorage.getItem(recordKey))}catch{saved=null}
  }
  for(const p of planets){
   const port=ports.find(st=>st.planet===p&&!st.ground&&!st.orbit)
   const pad=ports.find(st=>st.planet===p&&st.ground&&st.terrain==='Coast')||p.hub
   courses.push({p,st:port,orbit:true,id:courses.length,title:p.name+' Approach'})
   courses.push({p,st:pad,orbit:false,id:courses.length,title:pad.terrain==='Coast'?p.name+' Breakers':p.name+' Run'})
  }
  courses.push(...M.circuits.list())
  for(const c of courses)if(c.circuit){
   const v=saved?.records?.[c.id]
   // Keep previously paid places. A sprint time cannot be a circuit best.
   if(Number.isInteger(v?.place)&&purse[v.place]&&Number.isInteger(v.ship)&&fleet[v.ship])
    records[c.id]={place:v.place,laps:c.laps,ship:v.ship,time:v.laps===c.laps&&Number.isFinite(v.time)&&v.time>0?v.time:null}
  }
  display=nearestRace(true).id
  if(Number.isSafeInteger(saved?.finished))finished=clamp(saved.finished,0,1e9)
  if(saved?.best)for(const c of courses){
   const old=saved.best[c.id]
   if(verify(old,c))best[c.id]=old
  }
  if(courseFor(saved?.selected))display=saved.selected
  if(!raceMode&&courseFor(saved?.staged))stage(courseFor(saved.staged))
  ghostOn=saved?.ghostOn!==false
  sceneRoot.name='Race gates'
  sceneRoot.visible=false;scene.add(sceneRoot)
 }
 function state(){return {finished,best,records,selected:display,staged:run?.grid?undefined:course?.id,ghostOn}}
 function saveResults(){
  if(!raceMode){F.save();return}
  // Only persist the racing record book. Reopening always starts in the
  // course picker, even if the previous flight ended in a time trial.
  try{localStorage.setItem(recordKey,JSON.stringify({...state(),staged:undefined}))}
  catch{signal='Storage unavailable. Times will only be kept for this session.'}
 }
 function verify(v,c){
  if(!c||c.circuit||!v||v.version!==1||v.system!==seedTag||v.course!==c.id||!Number.isInteger(v.ship)||!fleet[v.ship])return false
  if(!Number.isFinite(v.time)||v.time<=0||v.time>7200||!Number.isFinite(v.penalty)||v.penalty<0||v.penalty>v.time)return false
  if(!Array.isArray(v.splits)||v.splits.length!==(c.orbit?6:9)||v.splits.some((n,i)=>!Number.isFinite(n)||n<0||n>v.time||i&&v.splits[i-1]>n))return false
  const path=v.path
  if(!Array.isArray(path)||path.length>4096||path.length<8||path.length%4)return false
  for(let i=0;i<path.length;i++){
   const n=path[i]
   if(!Number.isSafeInteger(n)||Math.abs(n)>1e8)return false
   if(i%4===0&&(i?n<=path[i-4]:n!==0))return false
  }
  return path.at(-4)<=v.time*1000+1
 }
 function prepare(c){
  if(c.circuit)return M.grandprix.prepare(c)
  if(c.gates)return c
  const st=c.st,points=[],rng=F.rng('race-'+c.id)
  if(c.orbit){
   if(c.id===0){
    // Visible from the new pilot's seat, sweeping to port of the
    // exchange and out of its orbital traffic lanes.
    for(const [x,y,z] of [[0,0,-295],[-128,62,-694],[-334,112,-1210],[-455,141,-1660],[-388,112,-2090],[-196,55,-2640]])
     points.push(origin.clone().add(V(x,y,z)))
   }else{
    for(const [x,y,z] of [[0,280,-800],[197,282,-450],[506,325,-135],[840,246,155],[1060,179,560],[1180,94,1050]])
     points.push(world(st,x,y,z))
   }
  }else{
   // Lay the slalom in the local tangent plane. The two endpoints of a
   // leg share a clearance floor computed across its full transverse strip.
   const angles=[.85,1.18,.74,1.32],rate=angles[c.p.type]
   const span=c.p.type===1?950:c.p.type===2?1170:1050
   const high=Array(9).fill(205)
   let x=0,z=-353
   for(let j=0;j<9;j++){
    if(j){
     const phase=(j-1)*rate+rng()*.52
     x+=span*.38*Math.sin(phase);z-=span*(.88+.23*rng())
    }
    points.push(world(st,x,0,z))
   }
   const side=right.clone().applyQuaternion(st.rot)
   for(let j=1;j<points.length;j++){
    let level=180
    for(let k=0;k<=24;k++)for(const w of [-152,0,152]){
     const n=points[j-1].clone().lerp(points[j],k/24).addScaledVector(side,w).sub(c.p.pos).normalize()
     level=Math.max(level,levelAt(c.p,n)-st.elevation+210)
    }
    high[j]=Math.max(high[j],level);high[j-1]=Math.max(high[j-1],level)
   }
   // Ease large pitch reversals before and after the crest.
   for(let j=1;j<9;j++)high[j]=Math.max(high[j],high[j-1]-span*.36)
   for(let j=7;j>=0;j--)high[j]=Math.max(high[j],high[j+1]-span*.36)
   for(let j=0;j<9;j++)points[j].addScaledVector(st.normal,high[j])
  }
  c.length=0
  c.gates=points.map((pos,i)=>{
   const next=points[Math.min(i+1,points.length-1)],last=points[Math.max(0,i-1)]
   if(i)c.length+=pos.distanceTo(last)
   const dir=next.clone().sub(last).normalize()
   return {pos,dir,q:aim(dir,st.normal),radius:c.orbit?165:i===0?215:173}
  })
  // Keep the 7 s final descent and the harbour's braking/turnaround
  // corridor in the gold budget. Neither can be shortened by boosting.
  c.par=c.orbit?Math.round(c.length/369+24):Math.round(c.length/515+4)
  return c
 }
 function stage(c){
  M.commentary.cancel()
  course=prepare(c);display=c.id;run=null;result=null
  reference=best[c.id];signal=''
 }
 function startGrid(c){
  M.score.resetRace()
  run=M.grandprix.start(c)
  M.recorder.begin(c,run)
  M.commentary.sample(c,run,0,M.recorder.events())
 }
 function enter(c){
  if(raceMode){relocate(c,true);return}
  if(guidance||mode==='eva'||seatAction||run?.grid)return
  if(c.circuit&&(!pilot()||!prepare(c).timed||run))return
  stage(c)
  if(!same(c)&&!home(c))route(c.st,[],'races')
  else if(c.circuit){
   closeDialog()
   startGrid(c)
  }
  else{
   closeDialog()
   target=c.st;itinerary=[];telemetry()
   notify(home(c)?'F to launch  /  Fly through the amber start gate':'Amber gate for time trial  /  Shift + Z for Grand Prix',5)
  }
  M.score.prepareRace()
  F.save()
 }
 const lastCourse=()=>result?.id??result?.v?.course
 const canRestart=c=>!!c&&(run?course===c:lastCourse()===c.id)
 // Retrying is available only for the current attempt or its results.
 // The developer picker stages any track and leaves the clock stopped.
 function relocate(c,launch){
  if(!c||c.circuit&&!prepare(c).timed)return
  const ghost=course===c&&reference
  if(run?.grid){M.recorder.cancel();M.grandprix.clear()}
  if(guidance)cancelFlight()
  silenceComms()
  if(mode==='eva')M.eva.returnToShip()
  if(!pilot()){
   seatAction=null;swimming=false;mode='flight';bob=pitch=yaw=0
   ship.poseSeat(0,0,0)
  }
  lastSite=null
  stage(c)
  closeDialog()
  if(ghost)reference=ghost
  if(c.circuit&&launch)startGrid(c)
  else{
   M.score.resetRace()
   M.grandprix.lineUp(c)
   if(!c.circuit)notify('W to launch  /  Fly through the amber gate to start',4)
  }
  if(!raceMode)M.objectives.plot('races')
  M.score.prepareRace()
  if(!launch)F.open('races')
 }
 function tracks(){
  const selected=course?.id??lastCourse()??display
  return courses.map(c=>({id:c.id,selected:c.id===selected,
   group:c.circuit?'Grand Prix':c.orbit?'Orbital time trials':'Surface time trials',
   label:c.title+' · '+c.st.name+(c.circuit?' → '+c.worlds.slice(1).map(p=>p.name).join(' → '):'')}))
 }
 function record(p,t){
  const r=run.path,ms=Math.round(t*1000)
  if(r.length&&ms<=r.at(-4))return
  const v=local(course.st,p)
  r.push(ms,Math.round(v.x*10),Math.round(v.y*10),Math.round(v.z*10))
  // Retain the whole route if the pilot spends a while circling.
  if(r.length>=4096){
   for(let i=0;i<512;i++)for(let j=0;j<4;j++)r[i*4+j]=r[i*8+j]
   r.length=2048;run.cadence*=2
  }
  run.next=t+run.cadence
 }
 function tick(dt){
  if(!course)return
  if(course.circuit){
   if(!run)return
   const state=M.grandprix.advance(course,run,dt)
   if(state!=='stopped'){
    M.recorder.sample(run,dt)
    M.commentary.sample(course,run,dt,M.recorder.events(),state==='finished')
   }
   if(state==='finished')finishPrix()
   else if(state==='stopped'){withdraw();if(raceMode)F.open('races');else notify('Race ended  /  Z for races')}
   return
  }
  const previous=run
  trial(dt)
  if(run)M.commentary.sample(course,run,previous?dt:0)
  else if(previous&&!result)M.commentary.cancel()
 }
 function trial(dt){
  if(run){
   if(!pilot()||inJump()||guidance&&!(run.docking&&guidance.type==='dock')||run.elapsed>3500){
    run=null;notify('Time trial stopped  /  Fly through start to try again');return
   }
   run.elapsed+=dt
   if(run.elapsed>=run.next)record(pos,run.elapsed)
   if(run.docking)return
   if(M.grandprix.offTrack(course,run,dt))return
  }
  if(!pilot()||guidance||dock||!same(course))return
  const index=run?.splits.length||0,g=course.gates[index]
  // Sweep the actual displacement to avoid missing a ring at high speed.
  const prev=run?.last||pos.clone().addScaledVector(vel,-dt)
  const before=prev.clone().sub(g.pos),after=pos.clone().sub(g.pos)
  const d0=before.dot(g.dir),d1=after.dot(g.dir)
  const crosses=d0<=0&&d1>0||d0>=0&&d1<0
  const u=crosses?sat(d0/(d0-d1)):1
  const closest=before.lerp(after,u).length()
  const edge=closest>g.radius
  const hit=(!edge&&crosses)||after.length()<g.radius*.48
  if(run)run.last.copy(pos)
  if(!hit&&!(run&&crosses&&edge&&closest<g.radius*1.65))return
  if(!run){
   run={elapsed:0,penalty:0,splits:[0],last:pos.clone(),next:0,path:[],cadence:.15,ship:tier}
   record(pos,0);tone(935,.25);notify('Clock running  /  Follow the amber gates',2.2);return
  }
  if(edge)run.penalty+=4
  const stamp=run.elapsed+run.penalty
  run.splits.push(stamp);run.lastGate=time
  run.splitText=edge?'Wide gate  /  +4 s':reference?'Split  '+delta(stamp-reference.splits[index]):'Split  '+clock(stamp)
  tone(edge?240:710+index*51,.22)
  if(run.splits.length===course.gates.length){
   if(course.orbit){
    run.docking=true
    target=course.st;itinerary=[];telemetry()
    notify('Last gate clear  /  F to dock  /  Clock stops on touchdown',5)
   }else settle()
  }
 }
 function withdraw(){
  M.commentary.cancel()
  if(run?.grid){M.recorder.cancel();M.grandprix.clear()}
  if(raceMode&&guidance)cancelFlight()
  course=run=result=reference=null
  saveResults()
 }
 function finishPrix(){
  M.recorder.complete()
  const {id,title,laps,lapSize}=course,{elapsed,ship,resets,grid,splits}=run
  const lapTimes=Array.from({length:laps},(_,i)=>splits[(i+1)*lapSize-1]-(i?splits[i*lapSize-1]:0))
  const standings=grid.standings(elapsed),place=standings.findIndex(row=>row.name==='You')+1
  const old=records[id],personal=!old?.time||elapsed<old.time
  const prize=raceMode?0:Math.max(0,purse[place]-purse[old?.place||0])
  records[id]={laps,place:Math.min(place,old?.place??place),time:personal?elapsed:old.time,ship:personal?ship:old.ship}
  result={id,place,time:elapsed,prize,resets,standings,personal,lapTimes}
  finished++;credits+=prize
  const summary='P'+place+' / '+standings.length+'  ·  '+clock(elapsed)+(prize?'  ·  +'+money(prize)+' CR':'')
  F.log(title+'  /  Grand Prix',summary+'  ·  '+current(),'races')
  M.grandprix.clear()
  course=run=reference=null
  keys.delete('KeyW');keys.delete('ShiftLeft');throttle=0;turn.set(0,0,0)
  notify('Finish  /  '+summary+'  /  Z for results',8)
  bend(493,740,.54,.055);bend(740,987,.6,.04,.05,.22)
  saveResults()
  if(raceMode)F.open('races')
 }
 function settle(){
  M.commentary.sample(course,run,0,[],true)
  const c=course,id=c.id,elapsed=run.elapsed,total=elapsed+run.penalty
  record(pos,elapsed)
  const previous=best[id]
  const v={version:1,system:seedTag,course:id,ship:run.ship,time:total,penalty:run.penalty,splits:run.splits,path:run.path}
  const grade=award(c,total),personal=(!previous||total<previous.time)&&verify(v,c)
  // Award each improvement in medal tier only once.
  const prizes=[2200,1400,850,430]
  const prize=personal&&!raceMode?prizes[medals.indexOf(grade)]-(previous?prizes[medals.indexOf(award(c,previous.time))]:0):0
  if(personal)best[id]=v
  finished++;credits+=prize
  result={v,grade,prize,personal}
  F.log(c.title+'  /  '+grade,clock(total)+'  ·  '+current()+'  ·  '+run.penalty+' s in penalties'+(prize?'  ·  +'+money(prize)+' CR':''),'races')
  notify(grade+'  /  '+clock(total)+(prize?'  /  +'+money(prize)+' CR':'')+'  /  Z for splits',6)
  run=null;course=null;reference=null
  bend(493,740,.54,.055);bend(740,987,.6,.04,.05,.22)
  saveResults()
  if(raceMode)F.open('races')
 }
 function touchdown(st){
  if(run?.grid)withdraw()
  else if(run?.docking&&st===course.st)settle()
  else if(run){M.commentary.cancel();run=null;notify('Landed before the finish  /  Return to the start gate')}
 }
 function ghostPoint(r,t,out){
  const data=r.path
  let lo=0,hi=data.length/4-1
  while(lo+1<hi){
   const m=lo+hi>>1
   if(data[m*4]>t*1000)hi=m
   else lo=m
  }
  const i=lo*4,j=hi*4,f=sat((1000*t-data[i])/(data[j]-data[i]))
  const axis=k=>.1*(data[i+k]*(1-f)+data[j+k]*f)
  return out.set(axis(1),axis(2),axis(3)).applyQuaternion(course.st.rot).add(course.st.pos)
 }
 function buildFrame(){
  const geo=new T.BufferGeometry(),pts=[],uv=[],ix=[]
  function band(inside,outside,tag,segments,gap){
   for(let j=0;j<segments;j++){
    const a=TAU*(j+gap)/segments,b=TAU*(j+1-gap)/segments,k=pts.length/3
    for(const angle of [a,b])for(const r of [inside,outside]){
     pts.push(Math.cos(angle)*r,Math.sin(angle)*r,0)
     uv.push(angle,tag)
    }
    ix.push(k,k+1,k+3,k,k+3,k+2)
   }
  }
  // Back the running lights with dark composite so the rim remains
  // legible through bright cloud decks as well as against space.
  band(.944,1.047,5,96,0)
  band(.975,1.012,0,96,.006)
  band(1.02,1.034,1,96,.09)
  band(1.047,1.105,2,64,.1)
  band(.874,.948,3,48,.27)
  for(let j=0;j<4;j++){
   const k=pts.length/3,a=PI*j/2
   for(const [x,y] of [[.76,0],[.89,-.055],[.865,0],[.89,.055]]){
    pts.push(Math.cos(a)*x-Math.sin(a)*y,Math.sin(a)*x+Math.cos(a)*y,.002)
    uv.push(a,4)
   }
   ix.push(k,k+1,k+2,k,k+2,k+3)
  }
  // One small patch in the gate's own plane. The vertex shader turns it
  // towards the exit line or collapses it for an unmarked gate.
  const k=pts.length/3
  for(const [x,y] of [[.44,-.16],[.99,-.16],[.99,.16],[.44,.16]]){
   pts.push(x,y,.002);uv.push(x,6+y)
  }
  ix.push(k,k+1,k+2,k,k+2,k+3)
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix)
  return geo
 }
 function graphics(){
  const geometry=buildFrame()
  for(let i=0;i<4;i++){
   const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{t:{value:0},ink:{value:V()},fade:{value:1},bend:{value:V()}},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform vec3 bend;varying vec2 data;
      void main(){
       vec3 p=position;
       if(uv.y>5.5)p.xy=mat2(bend.xy,vec2(-bend.y,bend.x))*p.xy;
       // Retire the inward tick on the same side as the turn signal.
       if(uv.y==4.&&dot(bend.xy,vec2(cos(uv.x),sin(uv.x)))>.80)p.xy=vec2(0.);
       data=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
       #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float t,fade;uniform vec3 ink,bend;varying vec2 data;
      void main(){
       #include <logdepthbuf_fragment>
       if(data.y>5.5){
        // A dark edge keeps each chevron readable against sunlit terrain.
        float y=abs(data.y-6.),d=.905-data.x-.79*y;
        float stripe=clamp(floor(d/.134+.5),0.,bend.z-1.);
        float edge=max(abs(d-.134*stripe)-.035,y-.111);
        float aa=clamp(fwidth(edge)*.65,.001,.025);
        float fill=1.-smoothstep(-aa,aa,edge);
        float pulse=.5+.5*cos(t*5.+stripe*1.72);
        vec3 lamp=mix(ink,vec3(1.,.98,.76),.73-.24*stripe+.21*pulse);
        gl_FragColor=vec4(mix(vec3(.008,.025,.048),lamp,fill),fade*(1.-smoothstep(.021-aa,.021+aa,edge)));
        return;
       }
       float streak=pow(max(0.,cos(data.x*4.-t*3.)),5.);
       float light=data.y<.5?1. : data.y<1.5?.6:data.y<2.5?.16+.84*streak:data.y<3.5?.45:.94;
       gl_FragColor=data.y>4.5?vec4(.008,.025,.048,.94*fade):vec4(ink+vec3(.18*streak),fade*light);
      }`})
   const hoop=new T.Mesh(geometry,mat)
   frames.push(hoop);sceneRoot.add(hoop)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([0,0,-13,-13,0,8,-2,0,6,0,2,1,2,0,6,13,0,8,0,-1.7,7],3))
  geo.setIndex([0,1,3,1,2,3,0,3,5,3,4,5,0,1,6,0,6,5,1,2,6,4,5,6])
  traceShip=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,color:0x84fbe7,transparent:true,opacity:.61,depthWrite:false}))
  sceneRoot.add(traceShip)
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.BufferAttribute(new Float32Array(126),3))
  const ix=[]
  for(let j=0;j<40;j+=2)ix.push(j,j+1,j+2,j+2,j+1,j+3)
  shape.setIndex(ix)
  trail=new T.Mesh(shape,new T.MeshBasicMaterial({side:T.DoubleSide,color:0x6bfdde,transparent:true,opacity:.29,depthWrite:false}))
  trail.frustumCulled=false;sceneRoot.add(trail)
 }
 function ghost(){
  traceShip.visible=trail.visible=false
  if(!reference||!ghostOn||!run||run.elapsed>=reference.time-reference.penalty)return
  const p=ghostPoint(reference,run.elapsed,V()),q=ghostPoint(reference,run.elapsed+.06,V()).sub(p)
  if(q.lengthSq()<.001)return
  traceShip.position.copy(p).sub(eye);traceShip.quaternion.copy(aim(q,course.st.normal))
  const d=traceShip.position.length()
  traceShip.scale.setScalar(clamp(d/700,1,3))
  traceShip.visible=d>18
  const left=V(1,0,0).applyQuaternion(traceShip.quaternion)
  for(let j=0;j<=20;j++){
   const v=ghostPoint(reference,run.elapsed-j*.071,V()).sub(eye)
   const w=2.8*(1-j/20)
   for(let side=0;side<2;side++){
    v.addScaledVector(left,side?2*w:-w)
    trail.geometry.attributes.position.setXYZ(j*2+side,v.x,v.y,v.z)
   }
  }
  trail.geometry.attributes.position.needsUpdate=true
  trail.visible=d>18
 }
 function hidePort(){return !!course&&!dock&&pilot()&&(course.circuit?!!run:!guidance&&same(course)&&!run?.docking)}
 function turnCue(bend,i){
  bend.set(0,0,0)
  const {gates}=course
  if(!course.circuit||!i||!gates[i+1]||gates[i].phase==='warp'||gates[i-1].phase==='warp')return
  // The change between unit tangents points to the inside of a corner.
  // Work in the ring's frame so roll, steep dives and replay cameras all
  // show the same cue. Never measure a bend across the warp chord.
  const g=gates[i],enter=V().subVectors(g.pos,gates[i-1].pos).normalize()
  const leave=V().subVectors(gates[i+1].pos,g.pos).normalize()
  const angle=Math.acos(clamp(enter.dot(leave),-1,1))*180/PI
  if(angle<15)return
  bend.subVectors(leave,enter).applyQuaternion(g.q.clone().invert())
  bend.z=0;bend.normalize()
  bend.z=angle>=43?3:angle>=29?2:1
 }
 function draw(){
  sceneRoot.visible=hidePort()
  if(!sceneRoot.visible)return
  run?.grid?.draw()
  if(!frames.length)graphics()
  const next=run?.splits.length||0
  for(let i=0;i<frames.length;i++){
   const hoop=frames[i],g=course.gates[next+i]
   hoop.visible=!!g&&(!course.circuit||g.planet===course.gates[next].planet)
   if(!hoop.visible)continue
   const u=hoop.material.uniforms
   if(!i&&hoop.userData.turnGate!==g){
    hoop.userData.turnGate=g
    turnCue(u.bend.value,next)
   }
   hoop.position.subVectors(g.pos,eye);hoop.quaternion.copy(g.q);hoop.scale.setScalar(g.radius)
   u.t.value=motion?time:0;u.fade.value=[.97,.8,.32,.16][i]
   if(inJump())u.fade.value*=sat(1-hoop.position.length()/170000)
   // Preview one gate ahead in pink, even before a warp, lap or finish gate.
   if(i===1)u.ink.value.set(1,.2,.63)
   else if(g.phase==='warp')u.ink.value.set(.03,.65,1)
   else if(i)u.ink.value.set(.31,.77,1)
   else if(next+1===course.gates.length)u.ink.value.set(.52,1,.69)
   else if(course.circuit&&(next+1)%course.lapSize===0)u.ink.value.set(.85,.68,1)
   else u.ink.value.set(1,.55,.09)
  }
  ghost()
 }
 function hud(c,u){
  if(run?.grid)return M.racehud.overlay(c,u,course,run,clock)
  if(hidePort()){
   const i=run?.splits.length||0,g=course.gates[i],n=course.gates.length
   F.mark('races',g.pos,i===0?'Start':i===n-1?'Finish':'Gate '+(i+1)+' / '+n,i===n-1?green:amber)
   if(traceShip?.visible)F.mark('races-ghost',traceShip.position.clone().add(eye),'Ghost',green)
  }
  if(!run)return
  const x=W-23*u,y=86*u
  rect(c,x-176*u,y-15*u,181*u,run.lastGate&&time-run.lastGate<2.9?85*u:58*u,'#03141de0')
  glassText(c,clock(run.elapsed+run.penalty),x,y+5*u,22*u,amber,'right',true)
  glassText(c,run.docking?'F  /  DOCK':'GATE  '+run.splits.length+' / '+course.gates.length+'   +'+run.penalty+' S',x,y+30*u,12*u,cyan,'right',true)
  if(run.lastGate&&time-run.lastGate<2.9)glassText(c,run.splitText,x,y+55*u,12*u,white,'right',true)
 }
 function status(){
  if(!course)return
  if(run)return course.title+'  /  '+(run.docking?'F to dock':clock(run.elapsed+run.penalty))
  if(course.circuit)return course.title+'  /  '+(same(course)?'Z to join grid':'Route to '+course.st.name)
  return course.title+'  /  '+(home(course)?'Launch for start':same(course)?'Amber gate to start':'Route to '+course.st.name)
 }
 // Draw the track in its actual tangent frame, including a loaded ghost.
 function overview(c,ghost){
  const pts=c.gates.map(g=>local(c.st,g.pos)),x=pts.map(p=>p.x),z=pts.map(p=>p.z)
  const minX=Math.min(...x),minZ=Math.min(...z),dx=Math.max(...x)-minX,dz=Math.max(...z)-minZ
  const X=p=>24+450*(p.z-minZ)/Math.max(1,dz),Y=p=>88+56*(2*(p.x-minX)/Math.max(220,dx)-1)
  const line=pts.map(p=>X(p)+','+Y(p)).join(' ')
  let trace=''
  if(ghost)for(let i=0;i<ghost.path.length;i+=4){
   const p={x:ghost.path[i+1]/10,z:ghost.path[i+3]/10}
   trace+=X(p).toFixed(1)+','+Y(p).toFixed(1)+' '
  }
  return '<svg viewBox="0 0 500 180" role="img" aria-label="Course plan with numbered gates" style="width:100%;display:block;background:#031420;margin-top:12px"><path d="M0 45h500M0 90h500M0 135h500M100 0v180M200 0v180M300 0v180M400 0v180" stroke="#173040"/><polyline fill="none" stroke="#6b9eb6" stroke-width="2" points="'+line+'"/><polyline fill="none" stroke="#82f7cd" stroke-width="1.5" points="'+trace+'"/>'+
   pts.map((p,i)=>'<circle cx="'+X(p)+'" cy="'+Y(p)+'" r="11" fill="#0c2536" stroke="'+(i?'#86defb':'#ffb762')+'"/><text x="'+X(p)+'" y="'+(Y(p)+4)+'" fill="white" text-anchor="middle" font-family="Plex" font-size="12">'+(i+1)+'</text>').join('')+'</svg>'
 }
 function showBoard(){
  const c=courses[display]
  menu.classList.toggle('race-picker',!course)
  const tabs=course?'<small class="amber">Paused &nbsp; / &nbsp; '+(c.circuit?'Grand Prix':'Time trial')+'</small>':
   '<nav class="toolbar" aria-label="Race type">'+btn('prix','Grand Prix',!!c.circuit)+btn('trials','Time trials',!c.circuit)+'</nav>'
  panel.innerHTML=`<header class="race-header">
   <h1><svg viewBox="0 0 34 24" aria-hidden="true"><path fill="currentColor" d="M10 0h8L8 24H0zm16 0h8L24 24h-8z"/><path fill="#fff" d="M17 7h6l-7 17h-6z"/></svg>Racing</h1>
   ${tabs}<div class="grow"></div>
   ${btn('settings','Settings')}${course?'':btn('title','‹ Main menu')}
  </header><div class="op-main">
   ${signal?`<p class="fx-note">${F.esc(signal)}</p>`:''}
   ${html()}
  </div>`
  panel.scrollTop=0
  panel.querySelector('.race-action .active,.gp-start .active')?.focus({preventScroll:true})
  const list=panel.querySelector('.gp-calendar'),item=list?.querySelector('button.active')
  if(item)list.scrollTop=item.parentElement.offsetTop-list.offsetTop-list.clientHeight/2
 }
 // The picker and results have no free flight behind them. Only an
 // active attempt can dismiss the board and return to the cockpit.
 function keepMenu(){
  if(dialog==='help'&&(returnToBoard||!course)){
   returnToBoard=false;F.open('races');return true
  }
  return dialog==='ops'&&!course
 }
 function html(){
  const c=prepare(courses[display]),pb=best[c.id],staged=course===c,active=staged&&run
  const tabs=raceMode?'':'<div class="toolbar">'+btn('prix','Grand Prix',!!c.circuit,!!run&&!c.circuit)+btn('trials','Time trials',!c.circuit,!!run&&!!c.circuit)+'</div>'
  if(c.circuit)return tabs+M.raceboard.briefing({c,courses,records,result:result?.id!=null?result:null,run,course,clock,btn,near:same(c)||home(c)})
  const compare=staged?reference:pb
  const launch=raceMode&&staged?btn('resume','Resume trial',true)+btn('restart','Restart · R'):canRestart(c)?btn('restart','Restart race · R',true):
   raceMode?btn('stage','Start trial',true):btn('stage',staged?'Fly trial':course?'Switch course':same(c)||home(c)?'Stage trial':'Plot start',true,!!guidance||mode==='eva')
  const hint=raceMode&&!active?'Fly through the first gate to start.':active?run.docking?'Press F to dock and finish.':'Keep flying through gates in order.':home(c)?'Return to the seat and launch.':same(c)?'Fly through the first gate to start.':'Plot the course, then use your drive to reach '+c.st.name+'.'
  let body=tabs+(signal&&!raceMode?'<p class="fx-note">'+F.esc(signal)+'</p>':'')
  if(result?.v?.course===c.id){
   const {v,grade,prize,personal}=result
   body+='<div class="fx-card"><small class="amber">'+grade+'  ·  '+clock(v.time)+(personal?'  ·  Personal best':'')+(prize?'  ·  +'+money(prize)+' CR':'')+'</small><p>Splits  /  '+v.splits.slice(1).map(clock).join('  ·  ')+'  /  '+v.penalty+' s in penalties</p></div>'
  }
  body+='<div class="fx-grid"><section class="fx-card"><small>'+sectorName(c)+'  /  '+c.st.name+'</small><h2>'+c.title+'</h2>'+overview(c,compare)+
   '<p>'+c.gates.length+' gates &nbsp; · &nbsp; '+range(c.length)+' &nbsp; · &nbsp; '+(pb?'Best '+clock(pb.time)+' / '+fleet[pb.ship].name:'No personal best')+'</p></section>'+
   '<section class="fx-card"><small class="amber">'+(active?'Live  /  '+clock(run.elapsed+run.penalty):'Flight briefing')+'</small><h2>'+hint+'</h2>'+
   '<p>Fly through amber. Pink marks the gate after it. Wide passes add 4 s. '+(c.orbit?'Press F after the green gate and dock at '+c.st.name+'.':'The green gate stops the clock.')+(raceMode?'':' Earn 430 to 2,200 CR per course as you improve your medal.')+'</p>'+
   (c.id===0&&(raceMode&&!course||pos.distanceToSquared(origin)<160**2)?'<p class="cyan">Hold W and A, tap Space to climb, then strafe right with D after gate four.</p>':'')+
   '<p class="mono">Gold '+clock(c.par)+' · Silver '+clock(c.par*1.35)+' · Bronze '+clock(c.par*1.8)+'</p>'+
   '<div class="toolbar race-action">'+launch+(course?btn('abort','Withdraw'):'')+'</div></section></div>'
  body+='<section class="fx-card"><small class="mint">Ghost recorder  /  '+seedTag+'</small><p>'+(compare?(compare===pb?'Personal best':'Imported')+' · '+fleet[compare.ship].name+' · '+clock(compare.time):'Race your own best time or paste a flight from another pilot on this course.')+'</p>'+
   '<div class="toolbar" style="flex-wrap:wrap">'+btn('ghost',ghostOn?'Ghost on':'Ghost off',ghostOn)+(pb?btn('export','Share best'):'')+btn('import','Load replay',false,!!run||raceMode&&staged||!!guidance||mode==='eva')+'</div>'+
   '<textarea id="race-replay" rows="2" maxlength="64000" aria-label="Ghost replay data" style="width:100%;margin-top:12px" placeholder="Paste replay data, then choose Load replay"></textarea></section>'
  if(raceMode)return '<div class="gp-board gp-trials">'+
   M.raceboard.calendar({c,courses,records:best,run:course,btn,clock})+'<div class="gp-main">'+body+'</div></div>'
  for(const other of courses)if(!other.circuit){
   const bestTime=best[other.id]?.time
   body+='<div class="row"><div class="grow"><small>'+sectorName(other)+'</small><strong>'+other.title+'</strong></div>'+(bestTime?'<span class="mono mint">'+clock(bestTime)+'</span>':'')+btn('view '+other.id,c===other?'Selected':'Inspect',c===other)+'</div>'
  }
  return body
 }
 function action(cmd){
  const c=courses[display],box=panel.querySelector('#race-replay')
  signal=''
  if(raceMode&&cmd==='title'&&!course){racingPage(false);return}
  if(raceMode&&cmd==='settings'){returnToBoard=true;show('help');return}
  if(cmd==='replay'||cmd==='last'){M.recorder.download(cmd==='last');return}
  if(cmd==='restart'){if(canRestart(c)||raceMode&&course===c)relocate(c,true);return}
  if(cmd==='resume'){closeDialog();return}
  if(cmd==='prix'||cmd==='trials'){
   const prix=cmd==='prix'
   if(raceMode)display=!!c.circuit===prix?c.id:courses.find(v=>!!v.circuit===prix).id
   else display=course&&!!course.circuit===prix?course.id:nearestRace(prix).id
  }
  if(cmd==='stage'){
   if(course===c&&!run&&!c.circuit){closeDialog();return}
   enter(c);return
  }
  if(cmd==='abort')withdraw()
  if(cmd==='ghost'){ghostOn=!ghostOn;saveResults()}
  if(cmd==='export'&&best[c.id]){
   box.value=JSON.stringify(best[c.id]);box.focus();box.select();return
  }
  if(cmd==='import'&&box&&!run&&!guidance&&mode!=='eva'){
   let replay
   try{replay=JSON.parse(box.value.slice(0,64000))}catch{}
   if(verify(replay,c)){
    enter(c);reference=replay;ghostOn=true
    notify('Ghost loaded  /  '+clock(replay.time)+'  /  '+fleet[replay.ship].name,5)
    return
   }
   signal='Replay unavailable. Check the course and world code '+seedTag+'.'
  }
  if(cmd.startsWith('view ')){
   const id=Number(cmd.slice(5))
   if(courses[id]&&!run?.grid)display=id
  }
  F.open('races');panel.scrollTop=0
 }
 function key(key){
  if(key==='KeyZ'){
   if(!run&&(held('ShiftLeft')||held('ShiftRight')))display=nearestRace(true).id
   else if(course)display=course.id
   else if(lastCourse()!=null)display=lastCourse()
   else if(pilot()&&!guidance){
    const nearby=nearestRace(false)
    if(same(nearby)||home(nearby)){enter(nearby);return true}
    display=nearestRace(true).id
   }
   signal='';F.open('races');return true
  }
  if(run&&pilot()&&!guidance&&['KeyF','KeyL','KeyJ','KeyT','KeyE'].includes(key)){
   if(key==='KeyF'&&run.docking){
    target=course.st;itinerary=[];telemetry();portAction()
   }else notify('Trial active  /  Z to withdraw',2)
   return true
  }
 }
 function intercept(code){
  // Keep the pilot presets available while campaign actions are locked out.
  if((raceMode||run?.grid)&&powerShortcut(code))return true
  if(raceMode){
   if(['KeyZ','KeyB','Escape'].includes(code)){
    if(code==='Escape'&&locked())return false
    F.open('races');return true
   }
   if(code==='KeyF'&&run?.docking&&!guidance)return key(code)
   if(['KeyV','KeyH','Home'].includes(code)||code==='KeyX'&&!inJump())return false
   return true
  }
  if(!run?.grid)return false
  if(code==='KeyZ'||code==='KeyB'){key('KeyZ');return true}
  if(['KeyV','KeyH','Escape','Home'].includes(code))return false
  if(code==='KeyX'&&!guidance)return false
  if(['KeyM','KeyF','KeyE','KeyJ','KeyL','Enter','KeyG','KeyX'].includes(code))notify('Grand Prix  /  Press Z to pause or withdraw',2)
  return true
 }
 function racePrompt(){
  if(raceMode&&!course?.circuit){
   if(!course||guidance)return [null,'']
   if(run?.docking)return ['F','DOCK TO FINISH','KeyF',amber]
   return run?[null,'']:['W','FLY THROUGH THE START GATE','',amber]
  }
  if(!course?.circuit||!pilot())return
  if(!run)return !guidance&&same(course)&&!dock?['Z','JOIN STARTING GRID','KeyZ',amber]:null
  if(!run.countdown&&!held('KeyW')&&(inJump()?!held('Space')&&guidance.remaining>1.6:throttle<.05))
   return ['W',inJump()?'HOLD FOR FULL WARP':'THROTTLE','',amber]
  return [null,'']
 }
 F.add('races',{title:'Racing',subtitle:'Shift + Z  /  Grand Prix     ·     Z  /  Local time trial or race details',
  tracks,teleport(id){if(dialog==='help')relocate(courseFor(id),false)},
  playback(c,r){
   if(!captureMode)return
   course=r?c:null;run=r;reference=result=null
   if(!r)M.grid.hide()
  },
  gridTime:()=>run?.grid?run.elapsed-run.countdown:null,
  showBoard,keepMenu,intercept,racePrompt,racing:()=>!!run,countdown:()=>run?.countdown||0,engine:()=>run?.engine,circuit:()=>!!course?.circuit,
  resetAt:()=>run?.resetAt,
  finishGate:()=>run?.grid&&run.splits.length===course.gates.length-1?course.gates.at(-1):null,
  captureProgress(){
   if(!captureMode)return
   if(!course)return result?.id!=null?{finished:true,place:result.place,time:result.time,resets:result.resets,
    lapTimes:result.lapTimes,lap:result.lapTimes.length,laps:result.lapTimes.length}:undefined
   const passed=run?.splits.length||0,g=course.gates[passed]
   const data={passed,penalty:run?.penalty||0,remaining:g?.pos.clone().sub(pos).toArray()}
   if(run?.grid)Object.assign(data,{course:course.title,phase:inJump()?'warp':g.phase,place:run.grid.place,
    lap:1+Math.floor(passed/course.lapSize),laps:course.laps,gate:passed%course.lapSize+1,lapSize:course.lapSize,
    planet:g.planet?.name,flyby:guidance?.race?.flyby?.name,sling:guidance?.sling||0,
    elapsed:run.elapsed,countdown:run.countdown,assist:run.engine.boost,stream:guidance?.boost||0,resets:run.resets})
   return data
  },
  assignment(){
   if(!course)return
   const passed=run?.splits.length||0,n=course.gates.length
   let goal
   if(course.circuit&&!run)goal=same(course)?'Press Z to join the grid at '+course.st.name:'Fly to '+course.st.name+' for the starting grid'
   else if(run?.docking)goal='Press F to dock at '+course.st.name+' and stop the clock'
   else if(run)goal='Fly through '+(passed===n-1?'the finish':'gate '+(passed+1)+' of '+n)
   else if(!home(course)&&!same(course))goal='Fly to '+course.st.name+' · Press Z for trial details'
   else goal=dock?'Press F to launch, then fly through the amber start gate':'Fly through the amber start gate'
   return {title:course.title,goal,step:course.id+'-'+passed,ready:run?.docking,matches:target===course.st}
  },
  summary:()=>course?course.title+'  ·  '+(run?'On the clock':'Staged'):'Shift + Z  /  '+planets.length+' Grand Prix races  ·  Z for trials',
  init,state,stats,html,action,tick,hud,draw,key,touchdown,status,hidePort})
})()
