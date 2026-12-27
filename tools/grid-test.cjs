// Run with node tools/grid-test.cjs. Exercise the packed simulation at
// multiple frame rates without a real-time flight or changes to a save.
const {chromium,executablePath}=require('./browser.cjs')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')

async function test(){
 const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  await page.goto(pathToFileURL(resolve(__dirname,'../meridian.html')).href+'?capture=1&world=1A040262')
  console.log(await page.evaluate(()=>{
   const check=(ok,message)=>{if(!ok)throw Error(message)}
   F.boot()
   const {grid,circuits,grandprix,races}=F.modules,courses=circuits.list()
   // A narrow lens can fill the frame with a distant rival. Portrait
   // captures must always borrow the detailed hull, without the plumes.
   const field=grid.roster.map((p,id)=>({id,pos:V(),rot:Q(),passed:0,scale:1,thrust:.7}))
   const initial=camera.fov
   function view(distance,fov){
    for(const p of field)p.pos.copy(eye).addScaledVector(ahead,distance)
    camera.fov=fov;camera.updateProjectionMatrix()
    grid.render(field,{gates:[]})
   }
   view(36,54)
   const close=field.map(p=>grid.captureHull(p.id))
   const triangles=meshes=>meshes.reduce((n,m)=>n+m.geometry.index.count/3,0)
   for(const hull of close){
    check(hull.length===2&&hull.every(m=>m.visible)&&triangles(hull)<20000,'Close hull batch budget')
    for(const m of hull)for(const a of Object.values(m.geometry.attributes))
     check(a.count===m.geometry.attributes.position.count&&a.array.every(Number.isFinite),'Rival mesh attributes')
   }
   view(1100,54)
   for(const [id,hull] of close.entries()){
    const distant=hull[0].parent.children.filter(m=>m.isMesh&&m.visible&&!m.material.transparent)
    check(distant.length===2&&triangles(distant)<triangles(hull)/3,'Distant hull budget')
    check(!hull[0].visible&&grid.captureHull(id)===hull,'Studio lost the detailed model')
   }
   view(1100,1.5)
   check(close.flat().every(m=>m.visible),'Telephoto lens did not restore hull detail')
   grid.hide()
   check(close.every(h=>!h[0].parent.visible),'Rival remained after race')
   camera.fov=initial;camera.updateProjectionMatrix()
   function launch(c,hz){
    // Hold W in the starter ship. Measure from each racer's own grid
    // slot, so the stagger can't hide a slow launch or a jump start.
    const r=grandprix.start(c),dt=1/hz
    races.playback(c,r)
    const starts=r.grid.rivals.map(p=>p.pos.clone())
    keys.add('KeyW')
    function step(){simulate(dt);telemetry();grandprix.advance(c,r,dt)}
    while(r.countdown)step()
    check(pos.equals(c.grid)&&r.grid.rivals.every((p,i)=>p.pos.equals(starts[i])),'Moved before GO')
    for(let n=1;n<=hz/2;n++){
     step()
     const player=pos.distanceTo(c.grid)
     check(player>0,'Player failed to launch')
     for(const [i,p] of r.grid.rivals.entries()){
      const travelled=p.pos.distanceTo(starts[i])
      check(Math.abs(travelled-player)<player*.03,
       c.title+' at '+hz+' Hz, frame '+n+' · '+p.name+' travelled '+travelled+' m vs player '+player+' m')
     }
    }
    keys.delete('KeyW')
    races.playback(null,null)
   }
   function simulateGrid(c,hz,leading){
    const race=grid.create(c),passed=leading?c.gates.length-1:0
    const size=race.rivals.length+1,dt=1/hz
    check(size===5&&race.place===size,'Staggered grid')
    check(new Set(race.rivals.map(p=>p.skill)).size===size-1,'Varied skills')
    const seen=new Set(),catching=new Set()
    for(let i=0;i<2*c.par*hz;i++){
     race.update(dt,passed,0)
     check(race.boost===1,'Manual flight received catch-up')
     for(const p of race.rivals){
      check(p.boost>=1&&p.boost<=1.85,'Rival boost limits')
      if(p.boost>1){
       catching.add(p.name)
       check(c.gates[p.passed]?.drive,'Rival gained thrust outside warp')
       const ahead=race.rivals.filter(other=>other!==p&&other.progress>=p.progress)
       check(leading||ahead.length,'Boosted leader')
       check(ahead.every(q=>q.progress-p.progress>.4),'Boosted within passing distance')
       const remaining=(1-p.fraction)*c.gates[p.passed].seconds
       check(remaining>2,'Carried catch-up into exit')
      }
      if(p.finish!==null)continue
      if(c.gates[p.passed].drive){
       if(p.stream>.5)seen.add(p.name)
       continue
      }
      const start=c.gates[p.passed-1]?.pos||c.grid,end=c.gates[p.passed].pos
      const axis=V().subVectors(end,start)
      const center=start.clone().lerp(end,sat(V().subVectors(p.pos,start).dot(axis)/axis.lengthSq()))
      check(p.pos.distanceTo(center)<125,'Rival left the safe corridor at '+c.title+' gate '+p.passed)
      check(Math.abs(1-p.rot.length())<1e-6,'Invalid ship orientation')
     }
     if(i===14*hz){
      check(race.place===(leading?1:size),'Live running order')
      const pending=race.standings(14)
      check(pending[0].name==='You'&&pending[1].time===null,'No invented finish times')
     }
     if(race.rivals.every(p=>p.finish!==null))break
    }
    const finish=race.standings(2*c.par)
    check(seen.size===size-1,'All rivals steer through the current')
    check(catching.size>=size-2,'Trailing rivals did not receive assistance')
    check(finish.at(-1).name==='You'&&finish.every((p,i)=>!i||p.time>finish[i-1].time),'Finish order')
    check(finish[0].skill==='Ace'&&finish[size-2].skill==='Rookie','Skill spread')
    return race.rivals.map(p=>p.finish)
   }
   function chase(c,hz){
    // Two ships have matching unassisted speed, with another racer far
    // up the road. Only the ship behind may close the gap. It must then
    // fly the last part unaided, even if it falls back in the same warp.
    const race=grid.create(c),dt=1/hz,i=c.warpIndex+1
    const start=c.gates.slice(0,i).reduce((sum,g)=>sum+g.seconds,0)
    const span=c.gates[i].seconds,[front,near]=race.rivals
    function set(p,t){
     p.passed=i;p.progress=start+t;p.fraction=t/span;p.pace=1
    }
    let gap=3.5,peak=1
    function step(t){
     set(front,t+8)
     set(near,t+gap)
     race.update(dt,i,t/span)
     return race.boost
    }
    for(let n=0;n<6*hz;n++){
     const boost=step(2+n*dt)
     peak=Math.max(peak,boost)
     gap-=(boost-1)*dt
     check(gap>=.4,'Free pass against a matched ship')
    }
    check(peak>1.25&&gap<1.6,'Did not move into contention '+gap)
    gap=.2
    check(step(8)===1,'Still receiving help behind the second ship')
    gap=3
    check(step(8.1)===1,'Rearmed after closing the gap')
    check(grid.warpGain(1.85,0,span,5,1)===1&&grid.warpGain(1.85,span-1,span,5,1)===1,'Boost on handoff')
   }
   for(const c of courses){
    grandprix.prepare(c)
    check(c.timed,'Missing warp timing')
    for(const hz of [30,60,120,240])launch(c,hz)
    if(c===courses[0])for(const hz of [30,120])chase(c,hz)
    const slow=simulateGrid(c,30,false),fast=simulateGrid(c,120,false),boosted=simulateGrid(c,30,true)
    check(slow.every((t,i)=>Math.abs(t-fast[i])<.12),'Frame rate changed a finish by over 120 ms')
    check(boosted[0]<slow[0]&&boosted.every((t,i)=>t<=slow[i]+.12),'Gaps to a leading player')
    // A backmarker can already be at maximum assistance in either field.
    // Compare the same pilot and line to a clear track with no ship ahead.
    const solo=grid.create(c),rook=solo.rivals.at(-1)
    solo.rivals.splice(0,solo.rivals.length-1)
    for(let i=0;i<60*c.par&&rook.finish===null;i++){
     solo.update(1/30,0,0)
     check(rook.boost===1,'Assisted a solo ship')
    }
    check(rook.finish>slow.at(-1)+1,'No time recovered by the rookie')
   }
   return courses.length+' grids passed, including 30–240 Hz launch parity, bends, warp, catch-up and 30/120 Hz timing'
  }))
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
