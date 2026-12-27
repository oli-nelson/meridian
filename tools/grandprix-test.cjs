// Take the starter ship all the way through each default Grand Prix with
// ordinary virtual-stick deflections and the real substepped flight model.
const {chromium,executablePath}=require('./browser.cjs')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')

async function test(){
 const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const failures=[]
  page.on('pageerror',error=>failures.push(error.stack))
  await page.goto(pathToFileURL(resolve(__dirname,'../meridian.html')).href+'?capture=1&world=1A040262')
  const results=await page.evaluate(async()=>{
   await MeridianCapture.setup({fps:60,frames:12,hud:true,motion:false,scale:25})
   const check=(ok,message)=>{if(!ok)throw Error(message)}
   const M=F.modules,m=M.races,progress=m.captureProgress,dt=1/30
   const courses=M.circuits.list().map(M.grandprix.prepare)
   const output=[]
   const click=cmd=>{
    const button=panel.querySelector('[data-do="feature races '+cmd+'"]')
    check(button&&!button.disabled,'Button unavailable '+cmd)
    button.click()
   }
   function step(){
    time+=dt;advanceOrbitals(dt);simulate(dt);telemetry();F.call('tick',dt)
    return progress()
   }
   function checkGrid(c){
    const r=progress()
    check(!dialog&&m.racing()&&!guidance&&r.place===5&&r.elapsed===0&&r.passed===0&&
     r.countdown>3&&r.resets===0&&pos.equals(c.grid)&&speed===0&&target===c.st,'Bad grid for '+c.title)
   }
   function stage(c,retry){
    if(retry){
     const before=credits,previous=M.recorder.info()
     command('KeyZ')
     window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR'}))
     check(credits===before&&M.recorder.info(true)?.duration===previous.duration&&M.recorder.info().duration===0,'Results retry')
    }else{
     // Position at each event's harbour. Once on the grid use flight controls only.
     pos.copy(c.st.pos);pos.addScaledVector(c.st.normal,1300);telemetry()
     keys.add('ShiftLeft');command('KeyZ')
     check(dialog==='ops'&&m.state().selected===c.id,'Wrong home race')
     click('stage')
    }
    checkGrid(c)
    keys.add('KeyW')
    const start=pos.clone()
    while(m.countdown()>0)step()
    check(start.equals(pos)&&speed===0,'Launch before lights')
   }
   function steer(c,r,ride){
    if(inJump()){
     const g=guidance
     const f=currentAt(g,g.travel+.27,V()).sub(g.lane).multiplyScalar(5).sub(g.lateral).clampLength(0,1)
     dragX=ride?f.x:0;dragY=ride?-f.y:0
    }else{
     // Turn into the exit just before the hoop, following the rim arrows.
     const next=c.gates[r.passed+1],heading=c.gates[r.passed].pos.clone().sub(pos)
     if(next&&c.gates[r.passed].phase!=='warp'&&heading.length()<speed*.36)heading.copy(next.pos).sub(pos)
     heading.normalize().applyQuaternion(rot.clone().invert())
     const stick=V(heading.x*3+turn.y*.45,-heading.y*3+turn.x*.45,0).clampLength(0,1)
     dragX=stick.x;dragY=stick.y
    }
   }
   function checkPreview(c,passed){
    m.draw()
    const [target,preview,distant]=scene.children.find(o=>o.name==='Race gates').children
    const gate=c.gates[passed],following=c.gates[passed+1]
    const pink=ring=>ring.material.uniforms.ink.value.equals(V(1,.2,.63))
    check(target.visible&&!pink(target),'Preview stayed pink after promotion')
    check(preview.visible===(following?.planet===gate.planet),'Wrong preview visibility at '+passed)
    if(preview.visible){
     check(pink(preview)&&preview.position.equals(following.pos.clone().sub(eye)),'Wrong preview at '+passed)
     check(!distant.visible||!pink(distant),'Multiple pink gates')
    }
   }
   function race(c,ride=true,exit=''){
    stage(c,exit==='retry')
    const before=credits
    let r=progress(),entered=0,warp=0,seen=0,skims=0,jumps=0,drift=0,peak=0
    const laps=[]
    checkPreview(c,0)
    while(!r.finished&&r.elapsed<c.par*1.6){
     steer(c,r,ride)
     const old=r
     r=step()
     check(r&&r.resets===0,c.title+' unexpected reset at '+old.passed)
     if(!r.finished)check(r.passed===old.passed||r.passed===old.passed+1,'Skipped a gate')
     if(!r.finished&&r.passed!==old.passed)checkPreview(c,r.passed)
     if(!r.finished&&r.lap!==old.lap){
      check(r.lap===old.lap+1&&r.gate===1&&credits===before&&nearWorld===c.p,'Lap rollover')
      laps.push(r.elapsed)
     }
     if(inJump()){
      const arrival=c.gates[r.passed]
      check(guidance.race&&target.pos.equals(arrival.target.pos)&&target.planet===arrival.planet,'Race corridor')
      if(!entered){
       entered=r.elapsed
       peak=0
       check(guidance.legs.at(-1).to.equals(arrival.pos),'Missing arrival')
       check(guidance.race.flyby!==arrival.planet&&guidance.race.flyby!==c.gates[r.passed-1].planet,'Invalid flyby')
       command('Digit2');check(power===2,'Grand Prix warp preset')
       command('Digit4');check(power===0,'Grand Prix balanced preset')
       command('KeyZ')
       if(exit==='restart'){
        click('restart');checkGrid(c)
        check(credits===before&&!M.recorder.info().ready,'Warp retry')
        command('KeyZ');click('abort');closeDialog()
        return
       }
       if(exit==='withdraw'){
        click('abort');closeDialog()
        check(!m.racing()&&!guidance&&!target.custom&&credits===before,'Warp withdrawal')
        return
       }
       click('resume');keys.add('KeyW')
      }
      if(r.sling>peak){
       if(peak<.999&&r.sling>=.999){
        check(nearWorld===guidance.race.flyby&&alt>4200&&alt<atmosphereTop,'Missed atmospheric skim')
        skims++
       }
       peak=r.sling
      }
      seen=Math.max(seen,r.stream)
     }else if(entered){
      warp+=r.elapsed-entered;entered=0;jumps++
      const entry=c.gates[old.passed],height=pos.distanceTo(entry.planet.pos)-entry.planet.radius
      const flying=entry.phase==='station'?height>atmosphereTop&&speed>600:height>8000&&height<13000&&speed>4000
      check(flying&&held('KeyW'),'Flying exit '+height+' m at '+speed+' m/s')
      check(ahead.clone().applyQuaternion(rot).dot(entry.dir)>.999,'Warp exit orientation')
     }else if(speed>500&&speed<1000){
      const path=vel.clone().applyQuaternion(rot.clone().invert())
      drift=Math.max(drift,Math.abs(path.x)/speed)
     }
    }
    check(drift>.06&&drift<.32,'Unexpected cornering slip '+drift)
    check(jumps===c.laps*c.worlds.length&&skims===jumps&&(!ride||seen>.85)&&r.finished,c.title+' incomplete '+JSON.stringify(r))
    laps.push(r.time)
    check(r.lapTimes.length===c.laps&&r.lapTimes.every((t,i)=>Math.abs(t-laps[i]+(laps[i-1]||0))<.001),'Wrong lap times')
    check(!m.racing()&&!m.engine()&&!guidance&&!target.custom&&m.state().records[c.id],'Race cleanup')
    check(credits>=before&&r.place>=1&&r.place<=5,'Payout or placing')
    command('KeyZ')
    check(panel.querySelector('.gp-results'),'Missing finish sheet')
    closeDialog()
    output.push(c.title+' · '+c.gates.length+' gates · P'+r.place+' · '+r.time.toFixed(2)+'s · '+jumps+' assists · mean warp '+(warp/jumps).toFixed(2)+'s · drift '+(Math.asin(drift)*180/PI).toFixed(1)+'°')
    return warp
   }
   const first=courses[0]
   // Compare the same sustained turn at the same speed. Station and
   // mountain courses alone exercise different headings and turn radii.
   function slide(height){
    const world=first.destination,n=first.gates[first.warpIndex+1].up
    const tangential=V().crossVectors(n,Math.abs(n.y)>.9?right:up).normalize()
    pos.copy(world.pos).addScaledVector(n,world.radius+height)
    rot.copy(aim(tangential,n));turn.set(0,0,0);throttle=1
    vel.copy(tangential).multiplyScalar(m.engine().limit);telemetry()
    keys.add('ArrowLeft')
    for(let i=0;i<120;i++){pilotShip(1/120);telemetry()}
    keys.delete('ArrowLeft')
    const angle=vel.angleTo(ahead.clone().applyQuaternion(rot))*180/Math.PI
    keys.add('KeyX')
    for(let i=0;i<36;i++){pilotShip(1/120);telemetry()}
    keys.delete('KeyX')
    check(speed<1,'Brakes did not cancel drift')
    return angle
   }
   stage(first)
   const space=slide(atmosphereTop+30000),air=slide(5900)
   check(air>11&&space>air*1.65&&space<45,'Cornering drift '+space+' / '+air)
   output.push('Matched turns · '+space.toFixed(1)+'° in orbit · '+air.toFixed(1)+'° in atmosphere')
   command('KeyZ');click('abort');closeDialog()
   stage(first)
   keys.add('ArrowUp')
   let r
   for(let i=0;i<240&&!r?.resets;i++)r=step()
   check(r?.resets===1&&r.passed===0&&pos.distanceTo(first.grid)<955,'Return to missed gate')
   keys.delete('ArrowUp')
   check(ahead.clone().applyQuaternion(rot).dot(first.gates[0].pos.clone().sub(pos).normalize())>.99,'Recovery heading')
   for(let i=0;i<180&&!r.passed;i++)r=step()
   check(r.passed===1,'Unable to race after recovery')
   command('KeyZ');click('abort');closeDialog()
   race(first,true,'withdraw')
   race(first,true,'restart')
   const quick=race(first)
   const paid=credits
   const slow=race(first,false,'retry')
   check(slow>quick+3&&credits===paid,'Slipstream advantage or repeat award '+quick+' vs '+slow)
   for(const c of courses.slice(1))race(c)
   check(m.stats().finished===courses.length+1&&Object.keys(m.state().records).length===courses.length,'Season records')
   // The race exception must never leak to a normal plot.
   pos.copy(first.gates[first.warpIndex+1].pos)
   target=ports[0];telemetry();command('KeyJ')
   check(!guidance&&alt<atmosphereTop,'Unlocked free-flight warp below 82 km')
   const balance=credits,tracks=m.tracks()
   for(const {id,label} of tracks){
    command('KeyH')
    panel.querySelector('#tab-developer').click()
    const picker=panel.querySelector('#dev-track')
    check(picker.options.length===courses.length*3&&picker.querySelectorAll('optgroup').length===3,'Missing race choices')
    picker.value=String(id)
    panel.querySelector('[data-do="feature developer track"]').click()
    check(dialog==='ops'&&pilot()&&!dock&&!m.racing()&&!guidance&&m.state().staged===id&&m.state().selected===id,'Teleport '+label)
    const start=pos.clone(),c=courses.find(c=>c.id===id)
    click('stage')
    if(c){
     checkGrid(c)
     command('KeyZ');click('restart');checkGrid(c)
    }else{
     keys.add('KeyW')
     for(let i=0;i<150&&!m.racing();i++)step()
     check(m.racing()&&progress().passed===1,'Trial start '+label)
     command('KeyZ');click('restart')
     check(!dialog&&!m.racing()&&progress().passed===0&&pos.equals(start)&&speed===0,'Trial restart '+label)
    }
   }
   check(balance===credits&&m.stats().finished===courses.length+1,'Unexpected payout on restart')
   output.push('Checked teleport and restart for '+tracks.length+' tracks')
   return output
  })
  if(failures.length)throw Error(failures.join('\n'))
  console.log(results.join('\n'))
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
