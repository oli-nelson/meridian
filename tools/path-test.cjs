// Exercise the shared race drive, including roll and slipstream steering,
// without rendering thousands of intermediate frames. Supply extra seeds
// on the command line to survey other systems.
const {chromium,executablePath}=require('./browser.cjs')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')

async function test(){
 const file=resolve(__dirname,'../meridian.html')
 const html=readFileSync(file,'utf8').replace('\nprepareFlight()\n','\npreflight.remove()\n')
 const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  await page.route('**/meridian.html*',route=>route.fulfill({contentType:'text/html',body:html}))
  const worlds=process.argv.slice(2)
  if(!worlds.length)worlds.push('1A040262')
  for(const world of worlds){
   await page.goto(pathToFileURL(file).href+'?capture=1&world='+encodeURIComponent(world))
   const result=await page.evaluate(()=>{
    let count=0,low=0,maxTurn=0,skim=Infinity,fastest=Infinity,slowest=0
    let firstTick=0,maxPathTurn=0
    const dt=1/120
    // A port diversion should roll toward the turn relative to the pilot,
    // then keep that bank along the new heading. Mirror a tilted departure
    // so using world up or always banking to one side cannot pass.
    for(const side of [-1,1]){
     const initial=Q().setFromAxisAngle(ahead,side*.73)
     const start=V(2e10,4e10,6e10),elbow=start.clone().addScaledVector(ahead,300000)
     const dir=V(side,0,0).applyQuaternion(initial)
     const end=elbow.clone().addScaledVector(dir,300000)
     const legs=[leg(elbow,0,'Turn',aim(ahead),true),leg(end,0,'Approach',aim(dir),true)]
     const g={initial,start,legs}
     prepareTransit(g,aim(dir))
     const p=V(),frame=Q(),held=Q()
     if(initial.angleTo(g.flow)>1e-6)throw Error('Diversion lost the incoming bank')
     courseSample(g,legs[1].begin+.65*legs[1].seconds,p,frame)
     courseSample(g,legs[1].begin+.93*legs[1].seconds,p,held)
     const inside=ahead.clone().negate()
     if(up.clone().applyQuaternion(frame).dot(inside)<.35)throw Error('Did not lean into the diversion')
     if(held.angleTo(frame)>1e-6)throw Error('Unbanked on a straight')
    }
    for(const c of F.modules.circuits.list()){
     F.modules.grandprix.prepare(c)
     if(!c.timed)throw Error(c.title+' has no safe route')
     for(let i=0;i<c.lapSize;i++){
      const a=c.gates[i],b=c.gates[i+1]
      if(a.phase!=='warp')continue
      const check=(test,why)=>{if(!test)throw Error(worldCode(seed)+' '+c.title+' gate '+i+' '+why)}
      const {flyby}=b.drive
      const closest=p=>{
       const axis=b.pos.clone().sub(a.pos),to=p.pos.clone().sub(a.pos)
       return to.addScaledVector(axis,-sat(to.dot(axis)/axis.lengthSq())).length()-p.radius
      }
      const others=planets.filter(p=>p!==a.planet&&p!==b.planet)
      check(others.includes(flyby)&&others.every(p=>closest(p)>=closest(flyby)),'wrong gravity assist')
      if(a.pos.distanceTo(a.planet.pos)-a.planet.radius<atmosphereTop)low++
      let regular
      for(const [boost,bank] of [[1,0],[1.85,0],[1.85,70]]){
       // Sweep through the gate at speed, exercising the actual handoff to
       // guidance. Include a boosted approach faster than the gate's par.
       // A race warp should also take over if the pilot lets go of W.
       keys.delete('KeyW')
       const entry=a.speed*(boost>1?1.18:1)
       vel.copy(a.dir).multiplyScalar(entry)
       pos.copy(a.pos).addScaledVector(vel,dt*.5)
       rot.copy(a.q)
       // A pilot can still be steeply banked and slightly off heading
       // after the last station turn. The drive should keep that bank.
       if(bank)rot.multiply(Q().setFromAxisAngle(ahead,bank*PI/180))
         .multiply(Q().setFromAxisAngle(up,8*PI/180))
       throttle=1;telemetry()
       const run={elapsed:1,splits:Array(i).fill(0),last:pos.clone().addScaledVector(vel,-dt),
        grid:{boost,update(){}},engine:{boost,limit:a.speed}}
       F.modules.grandprix.advance(c,run,dt)
       const g=guidance
       check(g?.race&&run.splits.length===i+1,'warp gate did not engage')
       check(Math.abs(vel.length()-entry)<.01,'gate changed speed before first warp tick')
       check(rot.angleTo(g.flow)<8.01*PI/180,'warp discarded the incoming bank')
       for(const {spline:{a,b}} of g.legs){
        if(b.shoulder)break
        const side=right.clone().applyQuaternion(a.q).dot(b.dir)
        const before=up.clone().applyQuaternion(a.q).applyQuaternion(Q().setFromUnitVectors(a.dir,b.dir))
        const bank=before.angleTo(up.clone().applyQuaternion(b.q))
        if(Math.abs(side)>.001){
         const toward=right.clone().applyQuaternion(b.q).dot(before)
         check(toward*side<0&&bank>.25*Math.abs(side),'banked away from a turn')
        }else if(a.dir.angleTo(b.dir)<1e-6)check(bank<1e-5,'straight changed the bank')
       }
       if(b.phase==='entry'){
        const top=g.legs.find(l=>l.spline.b.descent)?.spline.b
        check(top&&up.clone().applyQuaternion(top.q).dot(top.at.clone().sub(b.planet.pos).normalize())>.999,
         'up vector was not aligned with the local horizon before the dive')
       }
       const p=V(),q=Q()
       courseSample(g,courseTime(g,g.flybyTime),p,q)
       const normal=p.clone().sub(flyby.pos)
       check(Math.abs(normal.length()-flyby.radius-64000)<.01,'periapsis')
       const radial=normal.normalize().applyQuaternion(q.invert())
       check(Math.abs(radial.z)<.001&&Math.abs(radial.x)>.69,'expected banked tangent at periapsis')
       let duration=0,air=0,min=Infinity,peak=0
       const last=Q(),frame=Q(),previous=V()
       while(guidance&&duration<50){
        // This isolated flight holds the largest possible gap. Apply the
        // same turn and exit limits that a racing grid would impose.
        g.race.boost=F.modules.grid.warpGain(boost,g.clock,g.end,g.flybyTime,g.boost)
        if(duration>=1)keys.add('KeyW')
        const stick=currentAt(g,g.travel+.27,V()).sub(g.lane).multiplyScalar(5).sub(g.lateral).clampLength(0,1)
        dragX=stick.x;dragY=-stick.y
        const before=vel.length()
        last.copy(rot);frame.copy(g.flow);previous.copy(pos)
        driveStep(g,dt);duration+=dt;telemetry()
        const turn=last.angleTo(rot)/dt,curve=frame.angleTo(g.flow)/dt
        check(curve<=38.01*PI/180,'spline turned too fast at '+duration+' s')
        check(turn<=42.01*PI/180,'ship turned too fast at '+duration+' s')
        if(duration===dt)check(turn<3*PI/180,'snapped onto the warp heading')
        maxTurn=Math.max(maxTurn,turn)
        maxPathTurn=Math.max(maxPathTurn,curve)
        check(alt>80&&Number.isFinite(speed)&&speed>0,'terrain clearance or speed')
        if(duration<=1){
         const forward=previous.subVectors(pos,previous).dot(a.dir)/dt
         check(forward>entry*.75,'lost forward motion '+duration+' s after gate')
         if(duration===dt){
          firstTick=Math.max(firstTick,Math.abs(speed/entry-1))
          check(firstTick<.08,'first warp step jumped to '+speed+' m/s from '+entry)
         }
         // At orbital speed a bend can already be easing the ship back.
         check(speed>=entry*.90&&speed>=before*(before>entry*2?.92:.95),'warp entry dropped from '+before+' to '+speed+' m/s at '+duration+' s')
        }
        if(!guidance)check(Math.abs(before/b.speed-1)<.15,'abrupt exit from '+before+' m/s into '+b.speed)
        if(nearWorld===flyby){
         min=Math.min(min,alt)
         if(alt<atmosphereTop)air+=dt
         peak=Math.max(peak,g.sling)
        }
       }
       check(!guidance,'timeout')
       check(peak>.99&&air>.8&&Math.abs(min-64000)<100,'missed slingshot')
       check(pos.distanceTo(b.pos)<.01&&rot.angleTo(b.q)<.00001&&Math.abs(speed-b.speed)<.01,'exit handoff')
       check(vel.dot(b.dir)>b.speed*.999,'velocity not aligned with the exit gate')
       F.modules.grandprix.advance(c,run,dt)
       check(run.splits.length===i+2&&!guidance,'arrival gate did not return control')
       if(boost===1)regular=duration
       else if(!bank)check(duration<regular*.95,'insufficient catch-up through warp '+duration+' vs '+regular)
       skim=Math.min(skim,air)
       fastest=Math.min(fastest,duration);slowest=Math.max(slowest,duration)
      }
      count++
     }
    }
    if(!low||low===count)throw Error('Missing atmospheric or orbital warp entry coverage')
    return count+' flying starts ('+low+' in atmosphere) with normal, boosted and banked approaches · '+fastest.toFixed(1)+'–'+slowest.toFixed(1)+' s · min skim '+skim.toFixed(2)+' s · peak spline '+(maxPathTurn*180/PI).toFixed(1)+'°/s · peak ship '+(maxTurn*180/PI).toFixed(1)+'°/s · peak first-step speed change '+(firstTick*100).toFixed(1)+'%'
   })
   console.log(world,result)
  }
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
