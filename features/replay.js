// A replay only drives a fresh capture page. It never simulates inputs,
// runs opponents, awards prizes, or restores a player's saved game.
;(()=>{
 if(!captureMode)return
 const M=F.modules
 const finite=x=>Number.isFinite(x)&&Math.abs(x)<1e14
 const vector=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(finite)
 const unit=(v,i)=>Math.abs(Math.hypot(v[i],v[i+1],v[i+2],v[i+3])-1)<.01
 const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
 function create(take,check){
  const {data,from=0,rate=1}=take.replay
  const last=from+(take.frames-1)*rate/(take.fps??60)
  check(data?.format==='meridian-race'&&data.version===1,'unsupported race replay')
  check(data.world===worldCode(seed)&&data.legacy===legacyWorld,'replay world or generator mismatch')
  check(!cinematic&&!devChapter&&take.inputs==null&&Object.keys(take.start||{}).every(k=>k==='orbit'),
   'a replay supplies the world, ship and flight')
  const {samples,duration,course,ship:hull,rivals,sun}=data
  check(Array.isArray(samples)&&samples.length>=1&&samples.length<=72000&&finite(duration)&&duration>=0&&
   samples[0]?.[0]===0&&samples.at(-1)?.[0]===duration,'invalid replay timeline')
  check(finite(from)&&from>=0&&finite(rate)&&rate>=.05&&rate<=4&&last<=duration+1e-8,'shot outside replay or unsupported rate')
  check(integer(hull?.model,fleet.length-1)&&Array.isArray(hull.cargo)&&hull.cargo.length<=fleet[hull.model].capacity&&
   hull.cargo.every(k=>integer(k,goods.length-1))&&vector(sun)&&Math.abs(V(...sun).length()-1)<.01,'invalid replay ship or sun')
  check(Array.isArray(rivals)&&rivals.length===M.grid.roster.length&&rivals.every((p,i)=>
   p?.id===i&&p.name===M.grid.roster[i].name),'unknown replay roster')
  // Load the surveyed rings from the recording. Keep names and object
  // references local so a file cannot supply UI markup or feature state.
  const c=M.circuits.list().find(x=>x.id===course?.id)
  check(c&&c.st.id===course.station&&integer(course.destination,planets.length-1)&&Array.isArray(course.gates)&&
   course.gates.length>=4&&course.gates.length<=1024&&integer(course.warpIndex,course.gates.length-3),'invalid replay course')
  // Original v1 races were a one-way trip. Always use the recording's
  // layout, even if the calendar or the surveyed line has since changed.
  const n=course.gates.length
  c.laps=course.laps??1;c.lapSize=course.lapSize??n
  check(integer(c.laps,n)&&integer(c.lapSize,n)&&c.laps*c.lapSize===n,'invalid replay lap count')
  c.destination=planets[course.destination]
  c.worlds=[c.p,c.destination]
  if(course.laps!=null){
   check(Array.isArray(course.worlds)&&course.worlds.length>=2&&course.worlds.length<=planets.length&&
    course.worlds.every(p=>integer(p?.id,planets.length-1))&&course.worlds[0].id===c.p.id&&
    course.worlds[1].id===course.destination,'invalid replay worlds')
   c.worlds=course.worlds.map(p=>planets[p.id])
  }
  c.warpIndex=course.warpIndex
  c.gates=course.gates.map((g,i)=>{
   check(vector(g?.pos)&&vector(g.q,4)&&unit(g.q,0)&&finite(g.radius)&&g.radius>0&&g.radius<10000&&
    ['station','warp','entry','pass'].includes(g.phase),'invalid replay gate')
   const planet=course.laps==null?(i>c.warpIndex?c.destination:c.p):c.worlds.find(p=>p.id===g.planet)
   check(planet,'invalid replay gate world')
   if(g.flyby!=null)check(integer(g.flyby,planets.length-1)&&finite(g.flybyTime)&&g.flybyTime>0,'invalid replay flyby')
   return {pos:V(...g.pos),q:Q().fromArray(g.q).normalize(),radius:g.radius,phase:g.phase,planet,
    flyby:planets[g.flyby],flybyTime:g.flybyTime}
  })
  const targets=new Map([[c.p,c.st]])
  for(const p of c.worlds.slice(1)){
   const end=course.laps==null?c.gates.at(-1):c.gates.find(g=>g.planet===p&&g.phase==='warp')
   check(end,'missing replay warp gate')
   targets.set(p,F.fix('races',p,end.pos,course.laps==null?c.title+' finish':p.name+' warp gate'))
  }
  // Recover the exact clock at every gate so a direct cut into a later
  // lap has the same current and previous lap times as the live HUD.
  const splits=[],lapTimes=[]
  for(let i=0;i<samples.length;i++){
   const a=samples[i]
   check(Array.isArray(a)&&a.length===31&&a.slice(0,25).every(finite)&&unit(a,12)&&
    (!i||a[0]>samples[i-1][0])&&integer(a[5],n)&&integer(a[6]-1,rivals.length)&&integer(a[7],i)&&
    integer(a[22],3)&&integer(a[30],15),'invalid replay sample '+i)
   if(a[5]!==splits.length){
    check(a[5]===splits.length+1,'invalid replay gate order')
    splits.push(a[3])
    if(a[5]%c.lapSize===0)lapTimes.push(a[3]-(splits[a[5]-c.lapSize-1]??0))
   }
   const w=a[25]
   // Flying entries start at zero. Earlier recordings include a spool
   // interval from -charge up to the punch at drive clock zero.
   check(w===null||vector(w,23)&&unit(w,12)&&w[1]>=0&&w[0]>=-w[1],'invalid replay drive '+i)
   for(let j=26;j<30;j++){
    const p=a[j]
    check(Array.isArray(p)&&p.length===14&&p.every((v,k)=>finite(v)||k===11&&v===null)&&unit(p,3)&&
     p[7]>=0&&p[7]<=1.001&&integer(p[9],n),'invalid replay rival '+i)
   }
  }
  const start={ship:hull.model,cargo:hull.cargo,features:{hangar:{active:hull}},orbit:!!(take.dolly||take.start?.orbit)}
  const grid={rivals:[],draw:()=>M.grid.render(grid.rivals,c,mountedPilot)}
  // Earlier v1 recordings started directly on 3, with equally spaced lights.
  const lightStep=course.lightStep??(samples[0][4]/3||M.grandprix.lightStep)
  check(finite(lightStep)&&lightStep>0&&lightStep<10,'invalid race light timing')
  const run={grid,engine:{},splits:[],penalty:0,lightStep}
  const dolly=take.dolly||{},subject=dolly.subject??'player',look=dolly.lookAtSubject??subject
  const mountedPilot=subject!=='player'&&dolly.anchor==null&&!dolly.elasticity&&!dolly.studio?subject:null
  const valid=name=>name==='player'||rivals.some(p=>p.name===name)
  check(valid(subject)&&valid(look),'unknown replay pilot')
  let anchor,now,previous,finished
  function pilotFrame(s,name){
   if(name==='player')return s
   const p=s.rivals.find(x=>x.name===name)
   check(p.scale>.001,name+' is outside the visible race segment at '+s.t.toFixed(3)+'s')
   return p
  }
  if(dolly.anchor!=null){
   check(finite(dolly.anchor)&&dolly.anchor>=0&&dolly.anchor<=duration,'anchor outside replay')
   anchor=pilotFrame(sample(dolly.anchor),subject)
  }
  function sample(t){
   // Find the actual surrounding ticks even on a variable-refresh display.
   let lo=0,hi=samples.length
   while(lo+1<hi){
    const mid=(lo+hi)>>1
    if(samples[mid][0]<=t+1e-9)lo=mid
    else hi=mid
   }
   const a=samples[lo],b=samples[hi]||a
   // Accumulation error below a nanosecond is still metres at warp.
   const f=a===b||t-a[0]<=1e-9?0:sat((t-a[0])/(b[0]-a[0]))
   // A marshal reset is an instantaneous cut. Never draw the shortcut
   // through terrain between the two recorded ship locations.
   const u=a[7]===b[7]?f:0
   const value=(i,k=u)=>a[i]+(b[i]-a[i])*k
   const rotation=(x,y,i,k)=>Q().fromArray(x,i).slerp(Q().fromArray(y,i),k).normalize()
   const at=V(value(9),value(10),value(11))
   const field=a[25],next=b[25]||field
   let warp=null
   if(field){
    const w=i=>field[i]+(next[i]-field[i])*f
    // The flyby countdown runs on drive time. Reconstruct effective thrust
    // from neighbouring drive clocks without changing the v1 sample format.
    const thrust=next!==field&&next[18]>.01?(next[0]-field[0])/((b[0]-a[0])*next[18]):1
    warp={type:'transit',race:run.engine,clock:w(0),charge:w(1),end:w(2),stop:w(3),travel:w(4),
     atGate:f===0&&!samples[lo-1]?.[25],
     stress:w(5),boost:w(6),visibility:w(7),surge:w(8),phase:w(9),lane:V(w(10),w(11),0),thrust:Math.max(1,thrust),
     flow:rotation(field,next,12,f),current:V(w(16),w(17),0),factor:w(18),remaining:w(19),
     progress:w(20),lateral:V(w(21),w(22),0)}
   }
   const ships=M.grid.roster.map(({name,color,skill},id)=>{
    const x=a[26+id],y=b[26+id]
    // Tunnel coordinates are compressed around the player. A ship that
    // enters or leaves this frame must not streak across the solar system.
    const k=x[7]&&y[7]&&!!a[25]===!!b[25]?f:0
    const blend=i=>x[i]+(y[i]-x[i])*k
    return {name,color,skill,id,pos:V(blend(0),blend(1),blend(2)),rot:rotation(x,y,3,k),
     scale:blend(7),thrust:blend(8),passed:x[9],progress:blend(10),finish:x[11],fraction:x[12],boost:blend(13)}
   })
   return {t,time:value(1,f),clock:value(2,f),elapsed:value(3,f),countdown:value(4,f),passed:a[5],place:a[6],
    resets:a[7],assist:value(8),pos:at,rot:rotation(a,b,12,u),vel:V(value(16),value(17),value(18)),
    throttle:value(19),heat:value(20),charge:value(21),power:a[22],fire:value(23),flash:value(24),warp,rivals:ships,flags:a[30]}
  }
  function apply(s){
   now=s
   time=s.time;orbitalClock=s.clock;advanceOrbitals(0,true)
   pos.copy(s.pos);rot.copy(s.rot);vel.copy(s.vel)
   throttle=s.throttle;heat=s.heat;charge=s.charge;power=s.power;fire=s.fire;flash=s.flash
   const gate=c.gates[Math.min(n-1,s.passed)]
   guidance=s.warp;target=targets.get(gate.planet)
   if(guidance){
    run.engine.planet=gate.planet;run.engine.flyby=gate.flyby
    guidance.flybyTime=gate.flybyTime
    guidance.sling=gate.flyby?M.grandprix.sling(guidance):0
   }
   keys.clear()
   if(s.flags&1)keys.add('KeyW')
   if(s.flags&2)keys.add('ShiftLeft')
   grid.rivals=s.rivals;grid.boost=s.assist;grid.place=s.place
   if(run.splits.length!==s.passed)run.splits=splits.slice(0,s.passed)
   run.elapsed=s.elapsed;run.countdown=s.countdown
   run.engine.boost=s.assist;run.resets=s.resets;run.miss=s.flags&4;run.wide=s.flags&8
   if(previous&&previous.resets!==s.resets){run.resetAt=time;lastVelocity.copy(vel)}
   finished=s.passed===n?{finished:true,time:s.elapsed,resets:s.resets,place:s.place,
    ...(course.laps==null?{}:{laps:c.laps,lap:c.laps,lapTimes})}:null
   M.races.playback(c,run)
   telemetry()
  }
  function cues(s){
   const lights=v=>M.grandprix.lightStage(v.countdown,lightStep)
   // Include cuts starting exactly on a warp gate, but never retrigger
   // an entry sound when the take starts partway through the tunnel.
   if(s.warp&&!previous?.warp&&(previous||s.warp.atGate))soundCue(s.warp.clock<0?'spool':'punch')
   if(!previous){
    if(s.t===0&&lights(s)===3)M.grandprix.countIn()
    return
   }
   if(previous.countdown&&!s.countdown)M.grandprix.greenLight()
   else if(lights(previous)>lights(s))M.grandprix.countIn()
   if(s.resets>previous.resets)tone(284,.23)
   if(s.passed>previous.passed&&!s.warp&&!previous.warp){
    if(s.passed<n&&s.passed%c.lapSize===0){
     bend(660,880,.19,.05);bend(990,1320,.26,.055,.008,.13)
    }else M.grandprix.gateChime(s.passed-1)
   }
   if(previous.warp?.clock<0&&s.warp?.clock>=0)soundCue('punch')
   if(previous.warp?.remaining>.27&&(s.warp?.remaining??0)<=.27)soundCue('drop')
  }
  function prime(){
   sunDir.copy(V(...sun).normalize())
   apply(sample(from))
   lastVelocity.copy(vel)
   // Settle the terrain cache on a direct cut into the mountain section.
   // These passes consume neither recorded time nor offline audio.
   instruments()
   // A tripod among trees needs the canopy's fade-in to finish even if
   // the ship is still in the upper atmosphere. Only pre-age scenery.
   if(dolly.ground){
    const clock=time
    try{
     time=clock-.8
     for(let i=0;i<24;i++)drawWorld(0)
    }finally{time=clock}
   }
   for(let i=0;i<(dolly.ground||alt<40000?12:1);i++)drawWorld(0)
   M.vortices.prime(from,sample)
  }
  function render(index,fps){
   apply(sample(Math.min(duration,from+index*rate/fps)))
   frame++
   if(sound){cues(now);audioStep()}
   instruments();drawWorld(rate/fps)
   if(glare)finish()
   if(finished)M.races.playback(null,null)
   if(take.hud)drawHud()
   previous=now
  }
  const pose=p=>({position:p.pos.toArray(),rotation:p.rot.toArray()})
  return {start,prime,render,get t(){return now?.t},get resets(){return now?.resets},finish:()=>finished,
   // The recorder samples both effects after moveHead has integrated them.
   restoreFx(){fire=now.fire;flash=now.flash},
   eyeFrame:()=>anchor||pilotFrame(now,subject),lookFrame:()=>pilotFrame(now,look),
   inspect:()=>({t:now.t,...pose(now),rivals:now.rivals.map(p=>({name:p.name,scale:p.scale,passed:p.passed,...pose(p)}))})}
 }
 F.add('replay',{create})
})()
