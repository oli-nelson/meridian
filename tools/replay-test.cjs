// Fly two real races in an isolated browser. An optional output filename
// keeps the clean UI download as a fixture for camera rehearsals.
const assert=require('node:assert/strict')
const {readFileSync,writeFileSync,mkdtempSync,rmSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {loadShot,timeline}=require('./race-replay.cjs')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium,executablePath}=require('./browser.cjs')
const url=pathToFileURL(resolve(__dirname,'../meridian.html')).href+'?capture=1&world=1A040262'
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const aligned=(q,r)=>Math.abs(q.reduce((sum,x,i)=>sum+x*r[i],0))>.9999999

function scout(json){
 const dir=mkdtempSync(resolve(tmpdir(),'meridian-scout-'))
 try{
  const file='circuit.meridian-race.json',path=resolve(dir,file),shot=resolve(dir,'shot.json')
  writeFileSync(path,json)
  const full=timeline(loadShot(path,true))
  assert.equal(full.take.frames,full.samples,'Lost last tick of a 60 Hz recording')
  assert.equal(full.events.find(e=>e.type==='finish').frame,full.samples-1)
  assert.ok(full.cast.length===5&&full.cast.every(p=>p.available[0][0]===0))
  const {laps,lapSize,worlds,warpGates}=full.course
  assert.equal(laps,3)
  assert.equal(worlds.length,3)
  assert.equal(full.final.passed,laps*lapSize)
  assert.deepEqual(full.events.filter(e=>e.type==='warp').map(e=>e.gate),warpGates)
  for(let i=1;i<=laps;i++){
   const events=full.events.filter(e=>e.lap===i)
   const warps=events.filter(e=>e.type==='warp')
   assert.deepEqual(warps.map(e=>e.destination),[worlds[1].id,worlds[2].id,worlds[0].id])
   assert.deepEqual(events.filter(e=>e.type==='slingshot').map(e=>e.planet),warps.map(e=>e.flyby))
   assert.ok(events.filter(e=>e.type==='slingshot').every(e=>e.planetName))
   assert.deepEqual(events.filter(e=>e.type==='entry').map(e=>e.planet),worlds.slice(1).map(w=>w.id))
   assert.equal(events.filter(e=>e.type==='return').length,1)
   assert.equal(events.find(e=>e.type==='lap').gate,i*lapSize)
  }
  const total=full.events.filter(e=>e.type==='lap').reduce((sum,e)=>sum+e.lapTime,0)
  assert.ok(Math.abs(total-full.final.elapsed)<1e-8,'Lap clocks did not sum to elapsed time')
  const from=full.events.find(e=>e.type==='warp').t
  const plan={replay:{file,from,rate:.5},frames:120,fps:60}
  writeFileSync(shot,JSON.stringify(plan))
  const cut=timeline(loadShot(shot,true))
  assert.equal(cut.events.find(e=>e.type==='warp').frame,0)
  assert.equal(cut.events.find(e=>e.type==='entry').frame,null)
  assert.ok(Math.abs(cut.take.last-from-119/120)<1e-8)
  for(const dolly of [{lockAim:true},{lockAim:true,anchor:from,lookAtSubject:'player'},{lockAim:1,anchor:from}]){
   writeFileSync(shot,JSON.stringify({...plan,dolly}))
   assert.throws(()=>loadShot(shot),/lockAim/)
  }
  const rail={tourSpline:true,anchor:from,lockAim:true,eye:[[0,[5,6,40]],[15,[20,6,40]]],
   lookAt:[[0,[0,0,0]],[15,[0,0,0]]]}
  for(const extra of [{tourSpline:1},{lockAim:false},{anchor:null},{lookAt:[[0,[0,0,0]]]},
   {eye:[[0,[5,6,40]],[15,[5,6,40]]]},{lookAt:rail.eye}]){
   writeFileSync(shot,JSON.stringify({...plan,dolly:{...rail,...extra}}))
   assert.throws(()=>loadShot(shot),/tourSpline/)
  }
  for(const [fields,error] of [
   [{dolly:{elasticity:-.5}},/elasticity/],
   [{dolly:{linear:'true'}},/linear/],
   [{dolly:{ground:true,eye:[[0,[0,2,0]]]}},/ground requires/],
   [{dolly:{ground:true,anchor:from,eye:[[0,[0,0,0]]]}},/ground requires/],
   [{dolly:{anchor:from},camera:{vibration:[[0,.1]]}},/vibration requires/],
   [{dolly:{},camera:{vibration:[[0,2.1]]}},/vibration requires/],
   [{dolly:{elasticity:.2,anchor:from}},/elasticity/],
   [{dolly:{studio:'pearl',subject:'player'}},/studio/],
   [{dolly:{studio:'black',subject:'Kite'},hud:true},/studio/],
   [{camera:{lens:[[0,1]]}},/lens/],
   [{dolly:{},camera:{glanceYaw:[[0,3]]}},/glanceYaw/],
   [{start:{orbit:true},camera:{glancePitch:[[0,3]]}},/glancePitch/],
   [{camera:{glancePitch:[[0,73]]}},/glancePitch/],
   [{dolly:{},camera:{lens:[[0,111]]}},/lens/],
   [{dolly:{},camera:{lens:[[0,.4]],fov:[[0,45]]}},/lens/]
  ]){
   writeFileSync(shot,JSON.stringify({...plan,...fields}))
   assert.throws(()=>loadShot(shot),error)
  }
  writeFileSync(shot,JSON.stringify({...plan,inputs:[]}))
  assert.throws(()=>loadShot(shot),/omit inputs/)
  writeFileSync(shot,JSON.stringify({...plan,replay:{file,from:full.duration}}))
  assert.throws(()=>loadShot(shot),/exceeds the recording/)
 }finally{rmSync(dir,{recursive:true,force:true})}
}

async function record(page,partial){
 await page.goto(url)
 const live=await page.evaluate(async partial=>{
  await MeridianCapture.setup({fps:60,frames:1,hud:true,scale:25,motion:false})
  const M=F.modules,c=M.grandprix.prepare(M.circuits.list()[0]),progress=M.races.captureProgress
  keys.add('ShiftLeft');command('KeyZ')
  panel.querySelector('[data-do="feature races stage"]').click()
  keys.add('KeyW')
  if(partial)keys.add('ArrowUp')
  const dt=partial?1/240:1/60,marks={}
  const mark=key=>{marks[key]??={time,position:pos.toArray(),rotation:rot.toArray(),race:progress(),targetId:target.planet.id,
   flyby:guidance?.race.flyby?.id,sling:guidance?.sling}}
  mark('grid')
  for(let i=0;i<900/dt;i++){
   const r=progress()
   if(!partial&&!r.countdown){
    if(inJump()){
     const g=guidance
     const stick=currentAt(g,g.travel+.27,V()).sub(g.lane).multiplyScalar(5).sub(g.lateral).clampLength(0,1)
     dragX=stick.x;dragY=-stick.y
    }else{
     const next=c.gates[r.passed+1],h=c.gates[r.passed].pos.clone().sub(pos)
     if(next&&c.gates[r.passed].phase!=='warp'&&h.length()<speed*.36)h.copy(next.pos).sub(pos)
     h.normalize().applyQuaternion(rot.clone().invert())
     const stick=V(h.x*3+turn.y*.45,-h.y*3+turn.x*.45,0).clampLength(0,1)
     dragX=stick.x;dragY=stick.y
    }
   }
   time+=dt;advanceOrbitals(dt);simulate(dt);telemetry();F.call('tick',dt)
   // Keep the actual drive flash and reentry plasma without drawing
   // thousands of frames to the GPU while recording the test race.
   moveHead(dt);M.recorder.draw()
   const next=progress()
   if(next.finished){mark('finish');break}
   if(next.resets){
    if(!partial)throw Error('Unexpected reset at '+next.passed)
    if(!marks.reset){mark('reset');keys.delete('ArrowUp')}
    if(time-marks.reset.time>.2)break
   }
   if(next.passed===3)mark('station')
   const gate=c.gates[next.passed]
   if(inJump()&&guidance.travel>=guidance.flybyTime&&gate.planet===c.worlds[2])mark('warp')
   if(next.passed===c.lapSize)mark('lap')
   if(next.passed===c.lapSize+c.warpIndex+3)mark('entry')
   if(next.passed>2*c.lapSize&&gate.planet===c.worlds[2]&&next.phase==='pass')mark('pass')
   if(next.passed===c.gates.length-1)mark('return')
  }
  if(partial?!marks.reset:!marks.finish)throw Error('Missing race outcome')
  command('KeyZ')
  return marks
 },partial)
 const [download]=await Promise.all([
  page.waitForEvent('download'),
  page.locator('[data-do="feature races replay"]').click()
 ])
 const json=readFileSync(await download.path(),'utf8')
 const data=JSON.parse(json)
 assert.equal(data.format,'meridian-race')
 assert.equal(data.version,1)
 assert.equal(data.completed,!partial)
 assert.equal(data.world,'1A040262')
 assert.equal(data.truncated,false)
 assert.equal(data.rivals.length,4)
 assert.equal(new Set(data.rivals.map(p=>p.name)).size,4)
 assert.ok(data.samples.every((s,i)=>s.length===31&&s.slice(26,30).every(p=>p.length===14)&&
  (!i||s[0]>data.samples[i-1][0])),'Missing racers or non-monotone replay')
 if(partial)assert.ok(data.samples.length<=data.duration*120+data.events.length+1,'High-refresh capture budget')
 if(!partial&&process.argv[2])writeFileSync(process.argv[2],json,{flag:'wx'})
 return {live,json,data}
}

// Each take gets its own fresh game. Seek to just the recorded frames
// under test so the regression never renders a whole race to video.
async function take(page,json,from,dolly,frames=1,effects=false){
 await page.goto(url)
 return page.evaluate(async({json,from,dolly,frames,effects})=>{
  const data=JSON.parse(json),labels=[],draw=ctx.fillText,cues=[]
  ctx.fillText=(label,...args)=>{labels.push(String(label));draw.call(ctx,label,...args)}
  await MeridianCapture.setup({fps:60,frames,hud:true,motion:false,scale:25,dolly,effects,replay:{data,from,rate:1}})
  if(effects){
   const play=soundCue
   soundCue=name=>{if(name==='spool'||name==='punch')cues.push(name);play(name)}
  }
  const shots=[]
  for(let i=0;i<frames;i++){
   labels.length=0
   const {state}=await MeridianCapture.step('skip')
   shots.push({state,labels:labels.slice(),cues:cues.splice(0),position:pos.toArray(),rotation:rot.toArray(),warp:inJump(),
    targetId:target.planet.id,flyby:guidance?.race.flyby?.id,sling:guidance?.sling})
   if(F.modules.races.stats().finished)throw Error('Replay counted as a real race')
  }
  if(dolly){
   const pilot=data.samples[0][26+data.rivals.findIndex(p=>p.name===dolly.subject)]
   const expected=V(...dolly.eye[0][1]).applyQuaternion(Q().fromArray(pilot.slice(3,7))).add(V().fromArray(pilot))
   if(eye.distanceTo(expected)>.001)throw Error('Camera did not follow '+dolly.subject)
  }
  return shots
 },{json,from,dolly,frames,effects})
}

async function warpLaunch(page,data){
 const {samples}=data
 const starts=samples.flatMap((s,i)=>s[25]&&!samples[i-1]?.[25]?[i]:[])
 assert.equal(starts.length,data.events.filter(e=>e.type==='warp').length)
 for(const i of starts){
  const a=samples[i],b=samples[i+1],w=a[25]
  assert.ok(w[0]===0&&w[1]===0&&w[18]===1,'Expected flying warp entry')
  assert.ok(Math.hypot(...a.slice(16,19))>0&&b[25][0]>0&&distance(a.slice(9,12),b.slice(9,12))>1,'Stalled at warp gate')
 }
 // Keep the first transition and only the few samples required to test the cut.
 const i=starts[0],rows=samples.slice(0,i).concat(structuredClone(samples.slice(i,i+3))),duration=rows.at(-1)[0]
 const clip={...data,duration,samples:rows,completed:false,events:data.events.filter(e=>e.t<=duration)}
 const render=from=>take(page,JSON.stringify(clip),rows[from][0],undefined,i+3-from,true)
 rows[i+1][8]=1.4
 const launch=await render(i-1)
 assert.deepEqual(launch.map(s=>s.cues),[[],['punch'],[],[]])
 assert.equal(launch[2].state.race.assist,1.4,'Lost warp catch-up boost')
 assert.deepEqual((await render(i)).flatMap(s=>s.cues),['punch'],'Cut on the gate')
 assert.deepEqual((await render(i+1)).flatMap(s=>s.cues),[],'Cut inside warp')
 // A legacy v1 drive charges first and punches as its clock crosses zero.
 for(let j=i;j<rows.length;j++){
  const w=rows[j][25]
  w[1]=1/60;w[0]=(j-i-1)/60
 }
 assert.deepEqual((await render(i-1)).map(s=>s.cues),[[],['spool'],['punch'],[]])
 rows[i][25][1]=0
 await assert.rejects(render(i),/invalid replay drive/)
}

async function trackside(page,json,anchor){
 async function pass(lockAim,shake){
  await page.goto(url)
  return page.evaluate(async({json,lockAim,shake,anchor})=>{
   const dolly={anchor,eye:[[0,[24,7,8]]],lookAt:[[0,[0,2,4]]],lockAim}
   await MeridianCapture.setup({fps:60,frames:3,scale:25,dolly,camera:shake?{shake}:{},
    replay:{data:JSON.parse(json),from:anchor-1/60}})
   const frames=[]
   for(let i=0;i<3;i++)frames.push((await MeridianCapture.step('skip')).state)
   return frames.map(s=>({eye:s.eye,q:s.viewRotation,p:s.replay.position}))
  },{json,lockAim,shake,anchor})
 }
 const steady=await pass(true),pan=await pass(false),kick=[[0,0],[1,2],[2,0]]
 const shaken=await pass(true,kick)
 assert.deepEqual(shaken,await pass(true,kick))
 assert.ok(distance(steady[0].p,steady[2].p)>1)
 assert.ok(steady.every(s=>distance(s.eye,steady[0].eye)<1e-6&&aligned(s.q,steady[0].q)))
 assert.ok(!aligned(pan[0].q,pan[2].q))
 assert.ok(!aligned(shaken[1].q,steady[1].q))
 assert.deepEqual(shaken[0],steady[0])
 assert.deepEqual(shaken[2],steady[2])
 await assert.rejects(pass(true,[[0,9]]),/shake requires/)
}

async function lenses(page,json,data){
 // Find a genuine turn before the first warp. The rig must rotate more
 // gently without damping the translation or moving the selected pilot.
 const last=data.events.find(e=>e.type==='warp').t
 const rows=data.samples.filter(s=>s[0]<last)
 let from=0,peak=0
 for(let i=0;i+15<rows.length;i++){
  const q=rows[i].slice(12,16),r=rows[i+15].slice(12,16)
  const d=1-Math.abs(q.reduce((sum,x,j)=>sum+x*r[j],0))
  if(d>peak){peak=d;from=rows[i][0]}
 }
 async function run(extra,camera={lens:[[0,36],[15,.36]]},at=from){
  await page.goto(url)
  return page.evaluate(async({json,from,extra,camera})=>{
   const dolly=extra&&{eye:[[0,[5,6,40]]],lookAt:[[0,[0,2,0]]],...extra}
   await MeridianCapture.setup({fps:60,frames:16,scale:25,dolly,camera,
    replay:{data:JSON.parse(json),from:extra?.studio?0:from}})
   const frames=[]
   for(let i=0;i<16;i++){
    const s=(await MeridianCapture.step('skip')).state
    frames.push({eye:s.eye,p:s.replay.position,q:s.viewRotation,fov:s.fov,ground:s.ground})
   }
   return frames
  },{json,from:at,extra,camera})
 }
 const rigid=await run({}),smooth=await run({elasticity:.25})
 assert.deepEqual(rigid[0],smooth[0])
 assert.deepEqual(rigid.map(s=>s.p),smooth.map(s=>s.p))
 assert.ok(smooth.every(s=>Math.abs(distance(s.eye,s.p)-Math.sqrt(1661))<.001))
 assert.ok(distance(rigid[15].eye,smooth[15].eye)>.05)
 assert.ok(!aligned(rigid[15].q,smooth[15].q))
 assert.equal(smooth[0].fov,36)
 assert.ok(Math.abs(smooth[15].fov-.36)<1e-8)
 // A rail intended to carry through a cut must already move on frame one.
 const rail=await run({linear:true,anchor:from,lockAim:true,eye:[[0,[5,6,40]],[15,[20,6,40]]]})
 for(let i=0;i<rail.length;i++){
  assert.ok(Math.abs(distance(rail[0].eye,rail[i].eye)-i)<.001)
  assert.ok(Math.abs(rail[i].fov-(36-35.64*i/15))<1e-8)
 }
 assert.ok(rigid[1].fov>rail[1].fov)
 const plan={tourSpline:true,anchor:from,lockAim:true,eye:[[0,[5,6,40]],[8,[13,6,40]],[15,[13,13,40]]],
  lookAt:[[0,[0,2,0]],[8,[0,2,0]],[15,[0,2,0]]],bank:[[0,0],[8,9],[15,0]]}
 const arc=await run(plan)
 assert.ok(distance(arc[8].eye,rail[8].eye)<.001)
 assert.ok(distance(arc[4].eye,rail[4].eye)>.2)
 assert.ok(distance(arc[0].eye,arc[1].eye)>.8&&distance(arc[14].eye,arc[15].eye)>.8)
 assert.ok(aligned(arc[0].q,rail[0].q)&&!aligned(arc[8].q,rail[8].q))
 assert.deepEqual(arc.map(f=>f.p),rail.map(f=>f.p))
 await assert.rejects(run({...plan,lookAt:plan.eye}),/tourSpline/)
 const vibration=[[0,.18],[15,.35]],mount={vibration,lens:[[0,36],[15,.36]]}
 const flex=await run({},mount)
 assert.deepEqual(flex,await run({},mount))
 assert.deepEqual(flex.map(f=>[f.eye,f.p]),rigid.map(f=>[f.eye,f.p]))
 assert.ok(flex.some((f,i)=>!aligned(f.q,rigid[i].q)))
 await assert.rejects(run({elasticity:.15},mount),/vibration requires/)
 const entry=data.events.find(e=>e.type==='entry').t
 const ground=await run({ground:true,anchor:entry+1,eye:[[0,[-6300,1.8,1700]]]},undefined,entry+.05)
 assert.ok(ground.every(f=>f.ground.height===1.8&&Number.isFinite(f.ground.elevation)&&distance(f.eye,ground[0].eye)===0))
 assert.ok(distance(ground[0].p,ground[15].p)>100&&!aligned(ground[0].q,ground[15].q))
 await assert.rejects(run({ground:true,anchor:entry,lockAim:true}),/ground requires/)
 await run({studio:'pearl',subject:'Kite'})
 await assert.rejects(run({studio:'black'}),/studio needs/)
 await assert.rejects(run({elasticity:.25,anchor:from}),/elasticity requires/)
 await assert.rejects(run({},{lens:[[0,.01]]}),/lens requires/)
 await assert.rejects(run({},{lens:[[0,.4]],fov:[[0,40]]}),/lens requires/)
 const seat=await run(null,{glanceYaw:[[0,0]]})
 const look=await run(null,{glanceYaw:[[0,0],[15,-18]],glancePitch:[[0,0],[15,5]]})
 assert.deepEqual(look[0],seat[0])
 // Race vibration is in the view frame, so the eye can shift by millimetres.
 // The ship must be in exactly the same place throughout the take.
 assert.deepEqual(look.map(f=>f.p),seat.map(f=>f.p))
 assert.ok(look.every((f,i)=>distance(f.eye,seat[i].eye)<.025))
 assert.ok(!aligned(look.at(-1).q,seat.at(-1).q))
 await assert.rejects(run(null,{glanceYaw:[[0,125]]}),/glanceYaw/)
 await assert.rejects(run({},{glancePitch:[[0,-5]]}),/glancePitch/)
}

async function test(){
 const args=process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:['--enable-unsafe-swiftshader']
 const browser=await chromium.launch({executablePath,args})
 try{
  const page=await browser.newPage({viewport:{width:1024,height:600}})
  const failures=[]
  page.on('pageerror',err=>failures.push(err.stack))
  const {live,data,json}=await record(page,false)
  scout(json)
  const go=data.events.find(e=>e.type==='go').t
  assert.ok(Math.abs(go-8*data.course.lightStep)<1/60,'Unexpected grid pickup')
  await trackside(page,json,go+.7)
  await lenses(page,json,data)
  console.log(data.course.title+' · '+data.samples.length+' samples · '+data.duration.toFixed(2)+' seconds')
  assert.ok(data.samples.some(s=>s[23]>.65)&&data.samples.some(s=>s[24]>.8)&&data.samples.at(-1)[24]<.01,'Race effects')
  for(const type of ['grid','go','gate','warp','slingshot','entry','pass','return','lap','finish'])
   assert.ok(data.events.some(e=>e.type===type),'Missing replay event '+type)
  const phases={grid:'STATION RUN',station:'STATION RUN',warp:'SLINGSHOT',lap:'STATION RUN',entry:'PLANET DIVE',
   pass:'MOUNTAIN PASS',return:'FINISH'}
  for(const [phase,label] of Object.entries(phases)){
   const original=live[phase],s=data.samples.find(row=>Math.abs(row[1]-original.time)<1e-6)
   assert.ok(s&&distance(s.slice(9,12),original.position)<.001,'Recording drift at '+phase)
   const dolly=phase==='grid'?{subject:'Vesper',eye:[[0,[5,6,40]]],lookAt:[[0,[0,0,0]]]}:undefined
   const [shot]=await take(page,json,s[0],dolly)
   const {replay,race}=shot.state
   assert.ok(Math.abs(replay.t-s[0])<1e-6&&Math.abs(shot.state.time-original.time)<1e-6,phase+' clock')
   for(const pose of [shot,replay]){
    assert.ok(distance(pose.position,original.position)<.001,phase+' player position')
    assert.ok(aligned(pose.rotation,original.rotation),phase+' player attitude')
   }
   if(phase==='grid')assert.ok(shot.labels.includes('GET READY  /  HOLD W'),'Missing grid pickup')
   assert.equal(shot.warp,phase==='warp')
   assert.equal(race.passed,original.race.passed)
   assert.equal(race.place,original.race.place)
   assert.equal(shot.targetId,original.targetId)
   const lap=1+Math.floor(race.passed/data.course.lapSize)
   assert.equal(race.lap,lap)
   assert.equal(race.planet,original.race.planet)
   assert.ok(shot.labels.includes('LAP '+lap+' / '+data.course.laps),phase+' lap')
   if(phase==='warp'){
    assert.equal(shot.flyby,original.flyby)
    assert.ok(shot.sling>.99&&Math.abs(shot.sling-original.sling)<.005,'Flyby boost')
    assert.ok(shot.labels.includes(original.race.flyby.toUpperCase())&&shot.labels.includes('+30%'),'Flyby HUD')
   }else assert.ok(shot.labels.includes(data.course.worlds.find(w=>w.id===original.targetId).name.toUpperCase()),phase+' world')
   if(phase==='lap')assert.ok(shot.labels.includes('0:00.00')&&shot.labels.some(s=>s.includes('LAST ')),phase+' split')
   assert.ok(shot.labels.some(s=>s.includes(label))&&shot.labels.includes('P'+race.place),phase+' HUD')
   assert.equal(replay.rivals.length,4)
   for(const [i,p] of replay.rivals.entries()){
    const rival=s[26+i]
    assert.equal(p.name,data.rivals[i].name)
    assert.equal(p.passed,rival[9])
    assert.ok(distance(p.position,rival)<.001&&aligned(p.rotation,rival.slice(3,7)),phase+' '+p.name)
   }
  }
  const [finish]=await take(page,json,data.duration)
  assert.deepEqual(finish.state.race,live.finish.race)
  assert.ok(distance(finish.position,live.finish.position)<.001,'Finish frame drift')
  await warpLaunch(page,data)
  const partial=await record(page,true)
  const reset=partial.data.events.find(e=>e.type==='reset')
  assert.ok(reset,'Missing recovery cut')
  const [before,after]=await take(page,partial.json,reset.t-1/120,undefined,2)
  const at=partial.live.reset.position
  assert.ok(distance(before.position,at)>500&&distance(after.position,at)<20,'Interpolated across recovery')
  assert.ok(Math.abs(after.state.replay.t-before.state.replay.t-1/60)<1e-6,'Frame interval')
  partial.data.samples[1][26]=null
  await assert.rejects(take(page,JSON.stringify(partial.data),0),/invalid replay rival/)
  assert.deepEqual(failures,[])
  console.log('Verified lap clocks, flying warp starts, legacy spool, slingshots, 240 Hz recovery, HUD, rival cameras, elastic tracking, studio, long lenses, cockpit gaze, mount vibration and ground tracking')
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
