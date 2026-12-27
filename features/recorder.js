// Grand Prix telemetry stays in this tab, outside the save and ghost data.
// Paged doubles preserve centimetres at system scale. Only the download or
// capture API expands them into JSON rows. At 60 Hz a 3 min race uses ~9 MB.
;(()=>{
 const pageSize=256,limit=72000,warpAt=25,rivalAt=warpAt+23,pilotWidth=14
 const stride=rivalAt+4*pilotWidth+1
 let current,last,drawPage,drawOffset
 function begin(c,r){
  const {color,wear,id,mods}=F.modules.hangar.state().active
  const gates=c.gates.map(g=>({
   pos:g.pos.toArray(),dir:g.dir.toArray(),q:g.q.toArray(),up:g.up.toArray(),
   radius:g.radius,phase:g.phase,seconds:g.seconds,speed:g.speed,planet:g.planet.id,
   flyby:g.drive?.flyby?.id,flybyTime:g.flybyTime
  }))
  const meta={
   format:'meridian-race',version:1,world:worldCode(seed),legacy:legacyWorld,sun:sunDir.toArray(),
   course:{id:c.id,title:c.title,station:c.st.id,destination:c.destination.id,
    laps:c.laps,lapSize:c.lapSize,lightStep:F.modules.grandprix.lightStep,worlds:c.worlds.map(({id,name})=>({id,name})),
    warpIndex:c.warpIndex,grid:c.grid.toArray(),gates},
   ship:{model:tier,color,wear,id,mods:mods.slice(),cargo:cargo.slice()},
   rivals:r.grid.rivals.map(({id,name,skill,color})=>({id,name,skill,color})),
   duration:0,completed:false,truncated:false,events:[{t:0,type:'grid'}]
  }
  current={meta,pages:[],count:0,clock:0,next:0,countdown:r.countdown,passed:0,place:r.grid.place,resets:0}
  sample(r,0)
 }
 function moments(rec,r,t){
  const {events,course}=rec.meta,passed=r.splits.length,place=r.grid.place
  if(rec.countdown>0&&!r.countdown)events.push({t,type:'go'})
  if(passed>rec.passed){
   const gate=passed,prev=course.gates[gate-1],next=course.gates[gate]
   const point={t,gate,planet:prev.planet,lap:Math.ceil(gate/course.lapSize)}
   events.push({...point,type:'gate'})
   if(gate%course.lapSize===0){
    const lapTime=r.elapsed-(r.splits[gate-course.lapSize-1]??0)
    events.push({...point,type:'lap',lapTime})
   }
   if(!next)events.push({...point,type:'finish'})
   else if(prev.phase==='warp'){
    // The pilot's line through the gate can change the survey time.
    // Preserve each actual flight separately, even on repeated laps.
    next.flybyTime=guidance.flybyTime
    next.flyby=guidance.race.flyby?.id
    events.push({...point,type:'warp',destination:next.planet,flyby:next.flyby})
   }
   else if(course.gates[gate-2]?.phase==='warp')events.push({...point,type:prev.phase==='entry'?'entry':'return'})
   else if(next.phase==='pass'&&prev.phase!=='pass')events.push({...point,type:'pass',gate:gate+1})
  }
  const lap=Math.min(course.laps,1+Math.floor(passed/course.lapSize))
  if(r.resets>rec.resets)events.push({t,type:'reset',gate:passed+1,lap})
  if(place!==rec.place)events.push({t,type:'overtake',from:rec.place,place,lap})
  rec.countdown=r.countdown;rec.passed=passed;rec.place=place;rec.resets=r.resets
 }
 function sample(r,dt){
  const rec=current
  if(!rec||rec.count&&dt<=0)return
  if(rec.count>=limit){rec.meta.truncated=true;return}
  // Leave room for full multi-world races even on 240 Hz displays.
  // Keep the real tick times and every transition, including the finish.
  const t=rec.clock+=dt,gate=r.splits.length
  const sling=inJump()&&guidance.race.flyby&&guidance.travel>=guidance.flybyTime&&rec.slung!==gate
  if(t+1e-8>=rec.next)rec.next=Math.max(t,rec.next+1/120)
  else if(!sling&&gate===rec.passed&&r.resets===rec.resets&&r.grid.place===rec.place&&
   !!r.countdown===!!rec.countdown)return
  rec.meta.duration=t
  moments(rec,r,t)
  if(sling){
   rec.slung=gate
   const {course,events}=rec.meta
   events.push({t,type:'slingshot',gate,lap:Math.ceil(gate/course.lapSize),
    planet:guidance.race.flyby.id,planetName:guidance.race.flyby.name,destination:course.gates[gate].planet})
  }
  const offset=(rec.count++%pageSize)*stride
  if(!offset)rec.pages.push(new Float64Array(pageSize*stride))
  const data=rec.pages.at(-1),g=guidance
  let i=offset
  data[i++]=t;data[i++]=time;data[i++]=orbitalClock
  data[i++]=r.elapsed;data[i++]=r.countdown;data[i++]=r.splits.length
  data[i++]=r.grid.place;data[i++]=r.resets;data[i++]=r.engine.boost
  pos.toArray(data,i);i+=3;rot.toArray(data,i);i+=4;vel.toArray(data,i);i+=3
  data[i++]=throttle;data[i++]=heat;data[i++]=charge;data[i++]=power
  drawPage=data;drawOffset=i
  data[i++]=fire;data[i++]=flash
  if(inJump()){
   data[i++]=g.clock;data[i++]=g.charge;data[i++]=g.end;data[i++]=g.stop
   data[i++]=g.travel;data[i++]=g.stress;data[i++]=g.boost;data[i++]=g.visibility
   data[i++]=g.surge;data[i++]=g.phase;data[i++]=g.lane.x;data[i++]=g.lane.y
   g.flow.toArray(data,i);i+=4
   data[i++]=g.current.x;data[i++]=g.current.y;data[i++]=g.factor
   data[i++]=g.remaining;data[i++]=g.progress;data[i++]=g.lateral.x;data[i++]=g.lateral.y
  }else data[i]=NaN
  i=offset+rivalAt
  for(const p of r.grid.rivals){
   p.pos.toArray(data,i);i+=3;p.rot.toArray(data,i);i+=4
   data[i++]=p.scale;data[i++]=p.thrust;data[i++]=p.passed;data[i++]=p.progress
   data[i++]=p.finish??-1;data[i++]=p.fraction;data[i++]=p.boost
  }
  data[i]=(held('KeyW')||held('Space')?1:0)|(held('ShiftLeft')?2:0)|(r.miss?4:0)|(r.wide?8:0)
 }
 // moveHead updates these two values after the simulation tick. Patch the
 // matching row on its first draw only, even when a menu redraws the scene.
 function draw(){
  if(!drawPage)return
  drawPage[drawOffset]=fire;drawPage[drawOffset+1]=flash
  drawPage=null
 }
 function complete(){
  if(!current)return
  current.meta.completed=!current.meta.truncated
  last=current;current=null
 }
 function cancel(){current=drawPage=null}
 function recording(previous){return previous?last:current||last}
 function info(previous=false){
  const rec=recording(previous)
  if(!rec)return
  const {course,duration,truncated}=rec.meta
  return {title:course.title,duration,truncated,ready:rec.count>=2}
 }
 function rows(rec,start,end){
  const out=[]
  for(let n=start;n<end;n++){
   const data=rec.pages[Math.floor(n/pageSize)],offset=(n%pageSize)*stride
   const slice=(a,b)=>Array.from(data.subarray(offset+a,offset+b))
   const row=slice(0,warpAt)
   row.push(Number.isNaN(data[offset+warpAt])?null:slice(warpAt,rivalAt))
   for(let j=rivalAt;j<stride-1;j+=pilotWidth){
    const p=slice(j,j+pilotWidth)
    if(p[11]<0)p[11]=null
    row.push(p)
   }
   row.push(data[offset+stride-1])
   out.push(row)
  }
  return out
 }
 function exportRace(previous=false){
  const rec=recording(previous)
  if(!rec||rec.count<2)return
  return {...rec.meta,events:rec.meta.events.slice(),samples:rows(rec,0,rec.count)}
 }
 function download(previous=false){
  const rec=recording(previous)
  if(!rec||rec.count<2)return
  const {meta,count}=rec
  // Materialize a page at a time to keep the export's peak heap bounded.
  const parts=[JSON.stringify(meta).slice(0,-1)+',"samples":[']
  for(let n=0;n<count;n+=pageSize){
   const page=rows(rec,n,Math.min(n+pageSize,count))
   parts.push(new Blob([(n?',':'')+JSON.stringify(page).slice(1,-1)]))
  }
  parts.push(']}')
  const link=document.createElement('a'),url=URL.createObjectURL(new Blob(parts,{type:'application/json'}))
  link.download=meta.course.title.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+meta.world+
   (meta.completed?'':'-partial')+'.meridian-race.json'
  link.href=url
  try{link.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}
 }
 F.add('recorder',{begin,sample,complete,cancel,info,download,exportRace,draw,events:()=>current?.meta.events})
})()
