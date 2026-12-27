// Run with a local playwright-core install and CHROMIUM_PATH (optional).
// Intercept only this test page's startup. Advance the same simulation in
// fixed steps, avoiding GPU warmup and keeping tests independent of refresh rate.
const { chromium, executablePath } = require('./browser.cjs')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const path = resolve(__dirname, '../meridian.html')

async function test(){
 const browser = await chromium.launch({
  executablePath,
  args:['--enable-unsafe-swiftshader']
 })
 try{
  const page=await browser.newPage({viewport:{width:1366,height:840}})
  // Software WebGL can still be draining a long cutscene during a reload.
  page.setDefaultNavigationTimeout(180000)
  const failures=[]
  page.on('pageerror',err=>failures.push(err.stack))
  page.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
  const html=readFileSync(path,'utf8').replace('\nprepareFlight()\n',`
   if(sessionStorage.getItem('test-flight'))preflight.remove()
   else selectMode().then(()=>{sessionStorage.setItem('test-flight','1');preflight.remove()})
  `)
  await page.route('**/meridian.html*',route=>route.fulfill({contentType:'text/html',body:html}))
  const check=async fn=>{
   const result=await page.evaluate(fn)
   if(failures.length)throw Error(failures.join('\n'))
   console.log(result)
  }
  await page.goto(pathToFileURL(path).href)
  await check(()=>{
   if(seed!==defaultSeed||planets[0].type!==0||planets[0].name!=='Kestia')throw Error('Fresh flight should start over Kestia')
   const modes=[...preflight.querySelectorAll('nav button')].filter(b=>b.offsetWidth).map(b=>b.id)
   if(F.modules.story.state().started||time||modes.join()!=='playGame,playRacing,watchTour')
    throw Error('Expected game, racing and tour choices before campaign')
   return 'Boot menu and Earth-like default passed'
  })
  await page.locator('#playGame').click()
  await page.waitForSelector('#preflight',{state:'detached'})
  await check(()=>{
   if(!F.ready)throw Error('Missing feature boot')
   renderPercent=30;resizeScene();savePreferences()
   window.ensure=(value,why)=>{if(!value)throw Error(why)}
   window.stepGame=(n=1)=>{
    for(let i=0;i<n;i++){
     time+=.05;advanceOrbitals(.05);simulate(.05);telemetry();F.call('tick',.05)
    }
   }
   window.drawFeatures=()=>{
    eye.copy(F.point());camera.quaternion.copy(rot)
    F.call('camera',.05);F.call('draw',.05);drawHud()
   }
   window.landAt=s=>{
    mode='flight';guidance=null;dock=null;pos.copy(s.pos);rot.copy(s.rot);vel.set(0,0,0)
    telemetry();if(!s.wild)portModel(s);touchdown(s)
   }
   const where=pos.clone(),clock=time
   startFlight()
   const {story,cinematics}=F.modules
   ensure(story.state().started&&dialog==='cutscene'&&cinematics.current()?.id===1,'Automatic introduction')
   const opening=story.script(1).map(l=>l[1]).join(' ')
   ensure([ports[0].name,planets[0].hub.name,'coolant','vaccine','missed check-in','450'].every(word=>opening.includes(word)),'Dispatch explains the clinic run')
   ensure(!/knock|bells|convoy|Lightkeeper/i.test(opening),'Keep the first delivery grounded')
   ensure(!document.getElementById('soundtrack')&&F.modules.score.now()?.scene===1,'Opening score replaces the old loop')
   command('Digit2');ensure(story.state().channel==='private','Private reply')
   command('Digit1');ensure(story.state().channel==='open','Public reply')
   ensure(power===0,'Dialogue changed ship power')
   command('Escape')
   ensure(!dialog&&!cinematics.current()&&time===clock&&pos.equals(where),'Resume live flight')
   for(const prefix of ['Digit','Numpad'])for(const i of [3,1,1,2,4]){
    const code=prefix+i
    window.dispatchEvent(new KeyboardEvent('keydown',{code}))
    window.dispatchEvent(new KeyboardEvent('keyup',{code}))
    ensure(power===(i===4?0:i),'Select power directly with '+code)
   }
   command('KeyP');ensure(power===1,'Cycle power from balanced')
   command('Digit4')
   stepGame();drawFeatures()
   command('Slash')
   ensure(!document.querySelector('#flight-tip').hidden,'Context help')
   command('Slash')
   ensure(!story.relayReady(7)&&!story.relayReady(10),'Signals should need race timing and a fitted vessel')
   command('KeyH')
   const find=selector=>panel.querySelector(selector)
   const general=find('#prefs-general')
   ensure(find('h1').textContent==='Settings'&&general.offsetWidth,'Open General settings')
   ensure(general.scrollWidth<=general.clientWidth&&general.scrollHeight<=general.clientHeight,'Fit desktop settings')
   ensure(!find('#bloomScale,[data-do=quality],[data-do=ops]')&&panel.querySelectorAll('[data-do=close]').length===1,'No duplicated actions')
   find('#tab-general').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))
   ensure(find('#prefs-shortcuts').offsetWidth&&document.activeElement.id==='tab-shortcuts','Keyboard tab selection')
   ensure(find('#prefs-shortcuts').textContent.includes('Ship power'),'Missing power shortcuts')
   command('Digit1');ensure(power===0,'Settings changed ship power')
   find('#tab-general').click()
   const hints=find('[data-do=hints]'),original=flightHints
   hints.focus();hints.click()
   ensure(flightHints!==original&&JSON.parse(localStorage.getItem(prefKey)).flightHints===flightHints,'Save settings')
   ensure(hints===document.activeElement&&hints.getAttribute('aria-checked')===String(flightHints),'Preserve focus and switch state')
   hints.click()
   const instant=find('[data-do=instant]'),motionToggle=find('[data-do=motion]')
   motionToggle.click()
   ensure(!motion&&instant.disabled&&instant.getAttribute('aria-checked')==='true','Instant text follows reduced motion')
   motionToggle.click()
   ensure(motion&&!instant.disabled&&instant.getAttribute('aria-checked')===String(instantText),'Restore text preference')
   find('[data-do=audio]').click()
   ensure(find('#chirpGain').disabled&&find('[data-do=testpip]').disabled,'Character sound switch')
   const musicGain=find('#musicGain'),musicSwitch=find('[data-do=music]')
   ensure(!musicGain.disabled&&musicGain.value==='80'&&find('#musicValue').value==='80%','Independent music volume')
   find('[data-do=audio]').click()
   const previousSpeech=speechLevel
   musicGain.value=37;musicGain.dispatchEvent(new Event('input',{bubbles:true}))
   ensure(musicLevel===.37&&find('#musicValue').value==='37%'&&speechLevel===previousSpeech,'Set music level only')
   musicSwitch.click()
   ensure(!music&&musicGain.disabled&&JSON.parse(localStorage.getItem(prefKey)).musicLevel===.37,'Mute keeps music level')
   musicSwitch.click()
   ensure(music&&!musicGain.disabled&&musicGain.value==='37','Unmute at saved level')
   const bloom=picture.bloomPercent
   find('[data-do=graphics]').click()
   const slider=document.querySelector('#gfx-bloomPercent')
   slider.value=100;slider.dispatchEvent(new Event('input',{bubbles:true}))
   ensure(picture.bloomPercent===100,'Preview bloom in Graphics')
   document.querySelector('#cancelGrade').click()
   ensure(picture.bloomPercent===bloom&&general.offsetWidth,'Return to Settings from Graphics')
   panel.querySelector('[data-do=reset]').click()
   const chosen=()=>panel.querySelector('#worldSeed').value
   ensure(chosen()===worldCode(defaultSeed),'Preselect default system')
   panel.querySelector('#rollSeed').click()
   ensure(chosen()!==worldCode(defaultSeed),'Random world')
   panel.querySelector('#useDefaultSeed').click()
   ensure(chosen()===worldCode(defaultSeed)&&panel.querySelector('.seedFacts').textContent.includes(planets[0].name),'Restore default preview')
   const saved=localStorage.getItem(saveKey)
   panel.querySelector('#startSeed').click()
   ensure(saved&&panel.querySelector('#seedConfirm').open,'Confirm before replacing save')
   panel.querySelector('#cancelRestart').click()
   ensure(localStorage.getItem(saveKey)===saved,'Keep the flight on cancellation')
   closeDialog()
   command('KeyB')
   ensure(dialog==='ops','Operations shortcut')
   for(const id of Object.keys(F.modules).filter(id=>F.modules[id].html)){
    F.open()
    const tile=panel.querySelector('[data-do="ops '+id+'"]')
    ensure(tile,'Missing '+id)
    tile.click()
    ensure(F.page===id&&panel.querySelector('.op-main').innerText.trim().length>20,id+' failed to open')
    ensure(panel.scrollWidth<=panel.clientWidth+1,id+' panel too wide')
   }
   command('Escape')
   return 'Operations, scene and HUD initialized for '+Object.keys(F.modules).join(', ')
  })
  await check(()=>{
   closeDialog()
   const {pip,story,cinematics}=F.modules
   command('Equal')
   ensure(F.getLine()?.kind==='pip','Companion dialogue')
   F.dismiss()
   F.open('pip');pip.action('pet')
   ensure(pip.state().conversations===2,'Conversation history')
   command('Backquote')
   story.action('film')
   ensure(dialog==='cutscene'&&cinematics.current()?.id===1,'Opening cinematic')
   const start=time
   command('Space')
   ensure(F.getLine()?.name==='You','Pilot in scene')
   const caption=document.querySelector('#transmission')
   ensure(caption.dataset.speaker==='pilot'&&caption.querySelector('small').textContent==='Freight pilot','Identify pilot')
   command('Space')
   ensure(F.getLine()?.name==='Pip','Pip in scene')
   command('ArrowLeft');ensure(cinematics.current()?.shot===1,'Rewind')
   for(let i=0;i<4;i++)command('Space')
   ensure(caption.dataset.speaker==='nia'&&caption.querySelector('small').textContent==='Station radio operator','Identify radio operator')
   command('KeyP');F.pulse(15)
   ensure(cinematics.paused()&&F.getLine()?.name==='Nia Venn','Read a paused transmission')
   command('KeyP')
   ensure(!cinematics.paused(),'Resume dialogue')
   command('Escape')
   ensure(!cinematics.current()&&dialog==='ops'&&F.page==='story'&&time===start,'Skip returns to chapter')
   story.action('pause')
   ensure(story.state().paused,'Pause')
   story.action('pause');story.action('film')
   ensure(cinematics.current()?.id===1,'Replay')
   command('Escape');closeDialog()
   return 'Pip, automatic start, replies, pause, replay and scene controls passed'
  })
  await check(()=>{
   const p=F.modules.pilots
   command('KeyI')
   drawFeatures()
   const before=credits
   command('KeyI')
   ensure(credits===before&&F.modules.survey.state().records.length===1,'Scan pays only once')
   drawFeatures()
   command('KeyU')
   ensure(!dialog,'Pilot hail should stay in flight')
   command('KeyU')
   if(p.stats().met===0)throw Error('Missing local traffic')
   ensure(F.getLine()||F.modules.comms.state().length,'Missing radio dialogue')
   closeDialog();F.dismiss()
   return 'Survey, pilot hail and radio passed'
  })
  await check(()=>{
   command('KeyO')
   if(dialog)closeDialog()
   mode='ship';walker.set(0,2.89,ship.exit.z-5);command('KeyE')
   ensure(mode==='eva','Can exit at initial salvage buoy')
   stepGame(2);drawFeatures()
   const recovered=[]
   for(let i=0;i<150&&recovered.length<3;i++){
    command('KeyO');keys.add('KeyW')
    for(let j=0;j<14;j++){
     stepGame()
     const [key,label]=prompt()
     if(key==='E'&&label!=='REBOARD'){
      recovered.push(label);command('KeyE');break
     }
    }
    keys.clear()
   }
   ensure(recovered.length===3,'Wreck interaction failed '+recovered+' '+prompt())
   command('KeyF');stepGame(320)
   ensure(mode==='ship'&&F.modules.eva.state().ships[0].record&&cargo.length===1,'Tether returned salvage to ship')
   mode='flight';walker.set(0,0,0)
   command('KeyZ')
   const m=F.modules.races
   ensure(!dialog,'Starting gate should stay in flight')
   ensure(m.hidePort()&&prompt()[2]==='KeyZ','Trial must own the approach prompt')
   // Fly the starter Kestrel through the orbital circuit using held keys.
   keys.add('KeyW');keys.add('KeyA');keys.add('Space')
   for(let i=0;i<510;i++){
    if(i===96)keys.delete('Space')
    if(i===354){keys.delete('KeyA');keys.add('KeyD')}
    time+=1/60;advanceOrbitals(1/60);simulate(1/60);telemetry();F.call('tick',1/60)
   }
   keys.clear()
   command('KeyF')
   for(let i=0;guidance&&i<1200;i++)stepGame()
   ensure(dock===ports[0],'First docking')
   ensure(m.stats().finished===1&&m.state().best[0]?.splits.length===6,'Race or ghost missing')
   F.open('races');m.action('export')
   const input=panel.querySelector('#race-replay'),ghost=JSON.parse(input.value)
   input.value=JSON.stringify({...ghost,system:'other'})
   m.action('import')
   ensure(m.state().staged==null&&panel.innerText.includes('Replay unavailable'),'Wrong world replay')
   panel.querySelector('#race-replay').value=JSON.stringify(ghost);m.action('import')
   ensure(m.state().staged===0,'Ghost import')
   F.open('races');m.action('abort');closeDialog()
   return 'EVA, return tether, piloted time trial, guided docking and ghost exchange passed'
  })
  await check(()=>{
   const broker=dock.model.vendors[0]
   mode='deck';walker.set(broker.x,1.65,broker.z-1)
   command('KeyF');F.pulse(.1)
   ensure(F.getLine()?.kind==='crew'&&F.getLine().name===broker.name,'Broker conversation')
   ensure(document.querySelector('#transmission p').textContent.length,'Subtitle clock')
   F.dismiss()
   mode='flight';walker.set(0,0,0)
   const m=F.modules.hangar
   credits=50000;F.open('hangar')
   panel.querySelector('#vesselLabel').value='Bluebird'
   m.action('rename');m.action('paint 2');m.action('mod 1')
   ensure(hold()===5&&m.cooling()>1&&m.name()==='Bluebird','Hangar configuration')
   m.action('buy 1');m.action('swap 0')
   ensure(tier===1&&hold()===16,'Fleet swap')
   m.action('swap 0')
   ensure(tier===0&&hold()===5&&m.name()==='Bluebird','Parked vessel restored')
   ensure(F.modules.story.relayReady(7)&&F.modules.story.relayReady(10),'Timing data and relay available')
   closeDialog()
   return 'Station conversation, ship fitting and swaps passed'
  })
  await check(()=>{
   const broker=portModel(dock).vendors.find(v=>v.role==='trade')
   mode='deck';walker.set(broker.x,1.65,broker.z)
   interact()
   qty=1;trade(cargo[0],false)
   ensure(!cargo.length,'Sale of salvage')
   const start=credits,stock=F.modules.markets.limit(dock,2,true)
   closeDialog();stepGame(4);drawFeatures()
   command('Enter')
   ensure(credits<start&&count(2)===1&&F.modules.markets.limit(dock,2,true)===stock-1,'Stock decreases')
   command('Enter')
   ensure(count(2)===1&&!dialog&&!F.modules.story.state().sold,'Source cannot be the receiver')
   qty=1;trade(2,false)
   ensure(credits<start&&cargo.length===0&&!F.modules.story.state().sold,'Selling back must not progress chapter 1')
   closeDialog();command('Enter');command('Enter')
   const receiver=target
   ensure(receiver===planets[0].hub&&receiver!==dock&&F.modules.coolant.state().loaded,'Ground delivery plotted')
   ensure(F.modules.objectives.read().course.label.includes('Clinic delivery'),'Ground delivery belongs to the clinic')
   stepGame(4);drawFeatures()
   const hud=document.querySelector('#objectives')
   ensure(hud.querySelector('.destination').textContent===receiver.name&&hud.querySelector('.mission p').textContent.includes(receiver.name),'Show destination and explain delivery')
   ensure(hud.querySelector('.mission.updated'),'Indicate objective change')
   const incoming=document.querySelector('#incoming-call')
   ensure(incoming.hidden,'A delivery still in progress is not a call')
   landAt(receiver)
   const ground=portModel(dock).vendors.find(v=>v.role==='trade')
   mode='deck';walker.set(ground.x,1.65,ground.z)
   command('Enter')
   ensure(!dialog&&F.modules.story.state().sold&&count(2)===0,'Delivered to a different broker')
   ensure(F.modules.objectives.read().course.kind==='story','Show the delivery until Nia’s call')
   stepGame(4);drawFeatures()
   ensure(!incoming.hidden&&incoming.innerText.includes('Nia Venn')&&incoming.querySelector('kbd').textContent.includes('Enter'),'Show the caller and explicit answer key')
   ensure(hud.querySelector('.goal kbd')?.textContent==='Enter','Highlight the answer key in the objective')
   F.dismiss();time+=15;drawFeatures()
   ensure(!incoming.hidden,'Answer invitation outlives the notification')
   const balance=credits
   command('Enter')
   ensure(credits===balance+450&&F.modules.story.state().chapter===2&&F.modules.cinematics.current()?.id===2,'Clinic fee and follow-up')
   const followUp=F.modules.story.script(2).map(l=>l[1]).join(' ')
   ensure(followUp.includes('vaccines are safe')&&followUp.includes('mayday')&&!/bells|convoy|knock/i.test(followUp),'Missing pilot leads to the rescue')
   command('Escape')
   stepGame(4);drawFeatures()
   ensure(incoming.hidden,'Remove answered call')
   F.open('jobs')
   const click=cmd=>panel.querySelector('[data-do="feature jobs '+cmd+'"]').click()
   click('review 1');click('sign 1')
   ensure(cargo.length===4&&count(4)===0&&saleAmount(4,false)===0,'Sealed cargo excluded')
   closeDialog();time+=1;drawFeatures()
   const dest=target
   ensure(F.modules.objectives.read().course.kind==='side','Contract route classification')
   ensure(F.modules.objectives.state().focus==='jobs','New assignment in focus')
   ensure(hud.querySelector('.goal kbd')?.textContent==='F','Highlight the docking key on side missions')
   command('Tab')
   ensure(F.modules.objectives.state().focus==='story'&&target===dest,'Change focus without rerouting')
   return 'Broker, stock, spread and freight seals passed'
  })
  await page.reload()
  await check(()=>{
   const start=credits
   if(musicLevel!==.37||!music)throw Error('Music volume lost after reload')
   if(!dock||cargo.length!==4||count(4)!==0||!F.modules.jobs.state().active)throw Error('Failed to restore contract')
   if(F.modules.story.state().chapter!==2||F.modules.pip.state().conversations!==2||!F.modules.races.state().best[0])throw Error('Persistent progress')
   if(F.modules.objectives.state().focus!=='story')throw Error('Lost objective focus')
   const st=target
   portModel(st);pos.copy(st.pos);rot.copy(st.rot);telemetry();touchdown(st)
   if(credits<=start||cargo.length!==0||F.modules.jobs.state().active)throw Error('Job payment')
   const paid=credits
   touchdown(st)
   if(credits!==paid)throw Error('Duplicate payment')
   return 'Save recovery, delivery and single settlement passed'
  })
  await check(()=>{
   const {rescue,comms,speech}=F.modules
   const key=document.querySelector('#transmission kbd'),tones=chatter
   F.dismiss();time=Math.max(time,38);until=0
   speech.setChatter(false);rescue.tick(0);F.pulse(.25)
   if(!F.getLine()?.text.startsWith('Mayday,')||!key.offsetWidth||key.textContent!=='N'||
      !key.parentElement.innerText.includes('to respond'))throw Error('Show the live Mayday key even with chatter muted')
   speech.setChatter(tones)
   command('KeyM');F.pulse(0)
   if(key.offsetWidth)throw Error('Hide the response key when map input takes priority')
   command('Escape');F.pulse(0)
   if(!key.offsetWidth)throw Error('Restore the live response key after closing the map')
   command('KeyN');F.pulse(0)
   if(!F.tracking('rescue'))throw Error('No custom route')
   if(key.offsetWidth)throw Error('Clear the Mayday response key after answering')
   comms.action('replay 0');F.pulse(0)
   if(!F.getLine()?.text.startsWith('Mayday,')||key.offsetWidth)throw Error('A replayed Mayday cannot be answered')
   F.dismiss()
   command('KeyM')
   if(chart.focus!==target||stageRoute()[0]!==target||!panel.querySelector('.plot-label').innerText.includes('Main story'))throw Error('Map should locate the actual rescue waypoint')
   chartPick(F.chartPort())
   if(!panel.querySelector('select'))throw Error('Map should retain port previews')
   panel.querySelector('.plot-label button').click()
   if(chart.focus!==target||!panel.querySelector('.mapCommit [data-do="close"]'))throw Error('Map should return to surface waypoint')
   command('Escape')
   const {planet,xyz}=F.modules.rescue.state().active
   const p=planets[planet],r=V().fromArray(xyz),n=r.clone().normalize()
   const q=aim((Math.abs(n.y)>.97?right:up).clone().projectOnPlane(n).normalize(),n)
   const spot=(x,y,z)=>V(x,y,z).applyQuaternion(q).add(r).add(p.pos)
   dock=null;pos.copy(spot(500,225,0));telemetry();command('KeyN')
   pos.copy(spot(0,225,500));telemetry();command('KeyN')
   if(!F.modules.rescue.state().active.locked)throw Error('Triangulation failed')
   eye.copy(pos);F.call('draw',0);drawHud()
   const dry=scanSurface(p,spot(50,0,0).sub(p.pos).normalize())
   pos.copy(dry.pos);rot.copy(dry.rot);telemetry();touchdown(dry)
   mode='wild';walker.copy(local(dry,spot(0,0,7)));walker.y=1.65+wildLevel(walker.x,walker.z)
   command('KeyE')
   if(!F.modules.rescue.state().active.aboard)throw Error('Evacuation failed')
   mode='flight';portAction()
   const clinic=target
   guidance=null;pos.copy(clinic.pos);rot.copy(clinic.rot);telemetry();touchdown(clinic)
   if(!F.modules.rescue.state().rescued)throw Error('Medical delivery failed')
   return 'Mayday response hint, triangulation, survivor and evacuation passed'
  })
  await check(()=>{
   const p=planets.find(s=>s.type===1)
   const dry=scanSurface(p,V(.6,.35,.15).normalize())
   pos.copy(dry.pos);rot.copy(dry.rot);telemetry();touchdown(dry)
   // Compare the actual rendered positions aboard ship with the sample
   // targets reported after walking down the ramp.
   mode='ship';eye.copy(pos);F.modules.survey.draw(.05)
   const aboard=scene.children.filter(o=>o.visible).map(o=>o.position.clone().add(eye))
   mode='wild';walker.set(5,1.65+wildLevel(5,25),25);eye.copy(F.point());camera.quaternion.copy(dry.rot)
   F.modules.survey.draw(.05)
   const samples=F.modules.survey.pois().filter(o=>o.id.startsWith('sample-'))
   if(!samples.length||samples.some(o=>!aboard.some(pt=>pt.distanceTo(o.point)<1)))throw Error('Survey props appeared at disembarkation')
   const tools=F.modules.equipment
   for(const i of [1,2,3]){
    command('Digit'+i);time+=.5
    if(tools.held()!==i||dialog)throw Error('Equip tool '+i)
    command('Digit'+i)
    if(tools.held()!==0)throw Error('Holster tool '+i)
    command('Digit'+i)
    F.call('draw',.05);drawHud()
   }
   command('KeyG')
   if(!tools.state().pin)throw Error('No survey stake')
   command('Digit3')
   if(!tools.state().pin||tools.held())throw Error('Stowing should preserve a placed stake')
   if(power!==0)throw Error('Field tools changed ship power')
   // A placed stake normally uses Shift+3. During a burn, 3 still cools.
   const routeBefore=target
   mode='flight';dock=null;gear=false;throttle=1;heat=20;charge=1
   keys.add('ShiftLeft');command('Digit3')
   if(power!==3||target!==routeBefore)throw Error('Boost intercepted cooling preset')
   heat=95;charge=0;command('Digit4');command('Digit3')
   if(power!==3||target!==routeBefore)throw Error('Overheated boost intercepted cooling preset')
   heat=20;charge=1
   throttle=0;gear=true;dock=dry;command('Digit4');command('Digit3')
   if(!F.tracking('equipment')||power!==0)throw Error('Stake shortcut from the pilot seat')
   mode='wild';keys.add('ShiftLeft');command('Digit3');keys.clear()
   if(tools.state().pin||tools.held())throw Error('Retrieve and stow')
   mode='flight'
   F.open('settlement')
   panel.querySelector('#colony-name').value='Blue Haven'
   const m=F.modules.settlement
   m.action('found')
   for(const crates of [[1,1,3],[0,0,2,4],[1,1,1,3,3,5]]){
    cargo=crates.slice();m.action('supply')
    eye.copy(pos);F.call('draw',.01)
   }
   if(m.state().towns[0].stage!==3||cargo.length)throw Error('Colony build failed')
   F.save()
   return 'Wilderness settlement, all build stages and 3D assets passed'
  })
  await page.reload()
  await check(()=>{
   if(F.modules.settlement.state().towns[0]?.stage!==3||!dock?.wild)throw Error('Lost settlement')
   F.open('settlement')
   if(!panel.textContent.includes('Blue Haven'))throw Error('Missing colony')
   return 'Settlement and terrain checkpoint passed'
  })
  await check(()=>{
   closeDialog()
   const m=F.modules.mystery
   for(let i=0;i<3;i++){
    F.open('mystery');m.action('plot '+i)
    if(!F.tracking('mystery'))throw Error('Archive route missing')
    const p=target.planet,v=target.pos.clone().sub(p.pos).normalize()
    const dry=scanSurface(p,v)
    pos.copy(dry.pos);rot.copy(dry.rot);telemetry();touchdown(dry)
    const centre=target.pos.clone().addScaledVector(ahead.clone().applyQuaternion(target.rot),49)
    mode='wild';walker.copy(local(dry,centre));walker.y=1.65+wildLevel(walker.x,walker.z)
    eye.copy(F.point());F.call('tick',.05);F.call('draw',.05);drawHud()
    command('KeyK')
    if(!m.listening()||dialog)throw Error('Should be playing the physical archive')
    const preview=document.createElement('div')
    preview.innerHTML=m.html()
    const notes=[...preview.querySelectorAll('.fx-grid section:first-child p:first-of-type strong')].map(e=>['◒','△','◇'].indexOf(e.textContent[0]))
    if(notes.length!==3+i)throw Error('Archive approach '+i+' '+panel.innerText.slice(-280))
    if(i===1)notes.reverse()
    for(const n of notes)command('Digit'+(1+(i===2?2-n:n)))
    if(m.state().step!==i+1)throw Error('Incorrect archive state')
    mode='flight';dock=null;F.dismiss()
   }
   if(!m.state().awakened)throw Error('Missing final echo')
   return 'Three playable archive puzzles passed'
  })
  await check(async()=>{
   if(dialog)closeDialog()
   // Sample the atmosphere at this archive, then observe the moving sky.
   pos.addScaledVector(groundNormal,1000);telemetry();eye.copy(pos)
   command('KeyI')
   F.open('skies');F.modules.skies.action('see eclipse')
   await new Promise(resolve=>requestAnimationFrame(resolve))
   if(!F.modules.skies.state().count)throw Error('Missing telescope observation')
   closeDialog();F.dismiss()
   const M=F.modules,m=M.story,film=M.cinematics
   function scene(id){
    if(film.current()?.id!==id)throw Error('Missing scene '+id+' / '+panel.innerText.slice(-340))
    if(M.score.now()?.scene!==id)throw Error('Missing story score for scene '+id)
    const here=F.point(),clock=time
    film.drawFrame(.1);command('Escape')
    if(dialog||time!==clock||!here.equals(F.point()))throw Error('Lost position in scene '+id)
   }
   function walk(i){
    command('Enter')
    if(!F.tracking('expeditions'))throw Error('No expedition bearing')
    const p=target.planet,v=target.pos.clone().sub(p.pos).normalize()
    const dry=scanSurface(p,v),site=M.expeditions.frame(i)
    pos.copy(dry.pos);rot.copy(dry.rot);telemetry();touchdown(dry)
    mode='wild';command('Digit1')
    for(let n=0;n<3;n++){
     const item=M.expeditions.readout()
     if(!item)throw Error('Lost expedition marker')
     walker.copy(local(dry,item.point.clone().addScaledVector(site.pos.clone().sub(dry.pos).normalize(),-2)))
     walker.y=1.65+wildLevel(walker.x,walker.z)
     time+=.5;eye.copy(F.point());camera.quaternion.copy(aim(item.point.clone().sub(eye),dry.normal))
     F.call('draw',.05);drawHud()
     if(!F.pois().find(p=>p.label===item.label))throw Error('Pip missed '+item.label)
     command('KeyG')
     if(M.expeditions.state().steps[i]!==n+1)throw Error('Scan '+item.label)
     if(!i&&!n)window.midWalk=localStorage.getItem(saveKey)
    }
    scene(17+i)
    command('Digit0');mode='flight';dock=null
   }
   function relay(i){
    command('Enter')
    if(i===1)window.beforePulse=localStorage.getItem(saveKey)
    mode='flight';dock=null;guidance=null;gear=false;vel.set(0,0,0)
    pos.copy(world(target,0,250,-1120));rot.copy(aim(target.pos.clone().sub(pos),target.normal))
    telemetry();eye.copy(pos);camera.quaternion.copy(rot)
    M.relays.tick(.05);command('KeyI')
    if(i===1){command('Digit1');keys.add('KeyW')}
    for(let j=0;j<600&&!dialog;j++){
     if(i!==1&&j%11===0)command('KeyI')
     time+=.05
     if(i===1)simulate(.05)
     telemetry();M.relays.tick(.05)
    }
    keys.clear()
    if(i===1&&M.markets.grid()!=='saved')throw Error('City protection failed')
    scene(14+i)
   }
   for(let chapter=2;chapter<12;chapter++){
    if(chapter===3||chapter===8)walk(chapter===3?0:1)
    if([4,7,10].includes(chapter))relay((chapter-4)/3)
    if(chapter===8){m.action('base 0');closeDialog()}
    if(chapter===11)command('Enter')
    command('Enter')
    if(m.state().chapter!==chapter+1){
     F.open('story')
     throw Error('Missing chapter '+chapter+' handoff '+panel.innerText.slice(-370))
    }
    scene(chapter+1)
   }
   const t=F.modules.settlement.state().towns[0]
   const frame=F.modules.settlement.surface.decode(t.planet,t.xyz)
   let elevation=0
   for(const [x,z] of [[-112,352],[44,876],[186,1400]]){
    elevation=Math.max(elevation+93,groundAt(frame,x,z)+238)
    pos.copy(world(frame,x,elevation,z));eye.copy(pos);telemetry()
    m.tick();m.draw();drawHud()
   }
   if(m.state().gates!==3)throw Error('Thresholds not crossed')
   F.open('story')
   return 'Activity handoffs, telescope, chapters 2–12 and three thresholds passed'
  })
  const {fork,walk,pulse}=await page.evaluate(()=>({fork:localStorage.getItem(saveKey),walk:window.midWalk,pulse:window.beforePulse}))
  for(const ending of ['bridge','harbour']){
   await page.evaluate(data=>localStorage.setItem(saveKey,data),fork)
   await page.reload()
   const result=await page.evaluate(choice=>{
    const m=F.modules.story,film=F.modules.cinematics
    F.open('story')
    const option=panel.querySelector('[data-do="feature story finish '+choice+'"]')
    if(!option||option.disabled)throw Error('Ending unavailable at reload')
    option.click();eye.copy(pos);m.draw()
    const payout=credits
    if(m.state().ending!==choice)throw Error('Incorrect branch')
    time+=18;m.tick()
    if(film.current()?.id!==13)throw Error('Missing epilogue')
    for(let i=0;i<10&&film.current();i++){
     F.pulse(16);film.drawFrame(16)
    }
    if(film.current()||dialog)throw Error('Natural playback exit')
    m.action('finish '+choice)
    if(credits!==payout||m.state().ending!==choice)throw Error('Ending reward repeated')
    return m.state().ending
   },ending)
   await page.reload()
   await check(()=>{
    const s=F.modules.story.state(),town=F.modules.settlement.state().towns[0]
    if(!s.complete||s.ending!==town.welcome)throw Error('Missing settlement outcome')
    F.open('story')
    for(const i of [3,8]){
     F.modules.story.action('past '+i)
     panel.querySelector('[data-do^="feature story revisit "]').click()
     if(dialog||!F.tracking('expeditions')||target.planet!==planets[i===3?0:2])throw Error('Failed to revisit '+i)
    }
    return 'Convoy, final scene and settlement outcome saved for '+s.ending
   })
   if(result!==ending)throw Error('Incorrect branch')
  }
  await page.evaluate(data=>localStorage.setItem(saveKey,data),walk)
  await page.reload()
  await check(()=>{
   const {story,expeditions}=F.modules
   if(!dock?.wild||story.state().chapter!==3||expeditions.state().steps[0]!==1)throw Error('Missing ground progress')
   mode='wild';eye.copy(F.point())
   if(expeditions.readout()?.label!=='Yellow raincoat')throw Error('Incorrect clue on resume')
   story.action('pause');expeditions.draw()
   if(!expeditions.visible(0)||expeditions.readout())throw Error('Pausing must preserve the wreck and hide the mission')
   story.action('pause');closeDialog()
   if(expeditions.readout()?.label!=='Yellow raincoat')throw Error('Incorrect clue after pause')
   return 'Resumed crash investigation at second clue'
  })
  await page.evaluate(data=>localStorage.setItem(saveKey,data),pulse)
  await page.reload()
  await check(()=>{
   const {relays,markets}=F.modules
   dock=null;mode='flight';guidance=null
   pos.copy(world(target,0,250,-1120));telemetry();relays.tick(.05)
   command('KeyI');command('Digit2')
   if(relays.state().choice!=='ship'||markets.grid()!=='dark'||power!==0)throw Error('Failed to shield ship')
   return 'Protecting the ship switches off the city grid'
  })
  await page.reload()
  await check(()=>{
   const {relays,markets}=F.modules,city=planets.at(-1).hub
   if(relays.state().choice!=='ship'||markets.relief()!==2)throw Error('Decision lost on reload')
   const broker=portModel(city).vendors.find(v=>v.role==='trade')
   pos.copy(city.pos);rot.copy(city.rot);telemetry();touchdown(city)
   mode='deck';walker.set(broker.x,1.65,broker.z)
   cargo=[3,3];qty=1;trade(3,false)
   if(markets.relief()!==1)throw Error('Missing relief credit')
   const before=credits,price=markets.total(city,3,false,1)
   trade(3,false)
   if(markets.grid()!=='restored'||credits!==before+price+280)throw Error('Power restoration or bonus')
   return 'Power restored after two separate relief deliveries'
  })
  await page.evaluate(()=>{
   localStorage.setItem(saveKey,JSON.stringify({generator:2,id:0,tier:0,credits:937,cargo:[2],target:1,orbitalClock:4}))
  })
  await page.reload()
  await check(()=>{
   startFlight()
   if(dialog||!legacyWorld||dock!==ports[0]||target!==ports[1]||credits!==937||count(2)!==1||F.modules.story.state().started)throw Error('Legacy world migration')
   F.open('story');F.modules.story.action('start private');command('Escape')
   if(JSON.parse(localStorage.getItem(saveKey)).generator!==2)throw Error('World changed on save')
   return 'Legacy checkpoint and private channel passed'
  })
  await check(()=>{
   closeDialog();command('KeyF')
   for(let i=0;guidance&&i<200;i++){simulate(.05);telemetry()}
   const p=planets[1],point=p.pos.clone().addScaledVector(up,p.radius+levelAt(p,up))
   F.travel('survey',p,point,'Survey site')
   command('KeyJ')
   if(!inJump())throw Error('Missing transit')
   command('Digit2')
   if(power!==2||!inJump())throw Error('Warp power shortcut')
   command('Digit4')
   keys.add('KeyW')
   for(let i=0;i<60;i++){simulate(.05);telemetry()}
   keys.clear()
   if(!inJump())throw Error('Test transit too short')
   F.save()
   const s=JSON.parse(localStorage.getItem(saveKey))
   if(!s.flight||pos.distanceTo(V().fromArray(s.flight[0]))>1)throw Error('Lost transit position')
   return 'Flight checkpoint written during transit'
  })
  await page.reload()
  await check(()=>{
   if(dock||guidance||speed||!F.tracking('survey')||F.modules.story.state().channel!=='private')throw Error('Bad flight restore')
   command('KeyJ')
   if(!inJump())throw Error('Unable to resume transit')
   return 'Mid-flight restore, custom waypoint and drive restart passed'
  })
  await page.keyboard.press('h')
  await page.waitForFunction(()=>audio?.state==='running')
  await check(()=>{
   const create=audio.createBufferSource,nodes=[]
   audio.createBufferSource=function(){
    const node=create.call(this)
    nodes.push(node)
    return node
   }
   try{
    const signatures=new Set()
    for(const [name,kind] of [['Nia Venn','radio'],['Ivo Venn','radio'],['Pip','pip'],['You','crew']]){
     F.dismiss();nodes.length=0
     F.say(name,'Look at the stars.',kind,'curious')
     F.pulse(.05)
     const clip=nodes[0]?.buffer
     if(!clip||clip.duration>.15||clip===sounds.voice)throw Error('Missing generated syllable for '+name)
     const data=clip.getChannelData(0)
     if(data.some(n=>!Number.isFinite(n)||Math.abs(n)>1)||!data.some(n=>Math.abs(n)>.01))throw Error('Invalid character sound')
     signatures.add(data.slice(100,114).join())
    }
    if(signatures.size!==4)throw Error('Matching character sounds')
    F.dismiss();nodes.length=0
    const slider=panel.querySelector('#chirpGain')
    const toggle=panel.querySelector('[data-do=chatter]'),level=speechLevel
    toggle.click();nodes.length=0
    if(!sound||!music||!slider.disabled||JSON.parse(localStorage.getItem(prefKey)).chatter!==false)throw Error('Chatter preference')
    F.say('Nia Venn','Silent radio.','radio','calm');F.pulse(.1)
    if(nodes.length||!document.querySelector('#transmission p').textContent)throw Error('Chatter mute must preserve captions')
    toggle.click();nodes.length=0;F.pulse(.12)
    if(!nodes.length||slider.disabled||speechLevel!==level||JSON.parse(localStorage.getItem(prefKey)).chatter!==true)throw Error('Restore chatter mid-line at the saved level')
    F.dismiss();nodes.length=0
    slider.value=0;slider.dispatchEvent(new Event('input',{bubbles:true}))
    F.say('Pip','Can you see this?','pip');F.pulse(.05)
    if(nodes.length||!document.querySelector('#transmission p').textContent)throw Error('Muted dialogue')
   }finally{audio.createBufferSource=create}
   return 'Distinct generated chirps, chatter toggle, volume and silent captions passed'
  })
  await check(async()=>{
   closeDialog()
   const {score,races}=F.modules,seen=new Set(),create=audio.createBufferSource,nodes=[]
   const racing=races.racing
   audio.createBufferSource=function(){
    const node=create.call(this);nodes.push(node);return node
   }
   try{
    for(let id=1;id<=18;id++){
     score.scene(id)
     for(let i=0;i<150&&!score.now()?.playing;i++)await new Promise(r=>setTimeout(r,20))
     const clip=score.now(),source=nodes.at(-1)
     if(!clip?.playing||source.loop||source.buffer.duration<29)throw Error('Missing one-shot music for scene '+id)
     seen.add(clip.title)
     score.endScene()
     if(score.now())throw Error('Skipped cue outlived its scene')
    }
    races.racing=()=>true
    score.update();await score.ready()
    const race=nodes.at(-1),clip=score.now()
    if(!race.loop||clip?.title!=='Hyperdrive_Grand_Prix'||!clip.playing||Math.abs(race.loopStart-39.731)>.001||Math.abs(race.loopEnd-112.559)>.001||race.loopEnd>race.buffer.duration)
     throw Error('Missing race loop')
    const rate=race.buffer.sampleRate,a=Math.round(rate*race.loopStart),b=Math.round(rate*race.loopEnd)
    for(let i=0;i<race.buffer.numberOfChannels;i++){
     const data=race.buffer.getChannelData(i)
     if(Math.abs(data[a-1]-data[b-1])>.001||!data.subarray(a,a+rate*.04).some(v=>Math.abs(v)>.23))
      throw Error('Expected smooth pickup before the strings return')
    }
    seen.add(clip.title)
    races.racing=racing;score.update()
    if(score.now())throw Error('Score outlived the race')
    const embedded=document.querySelectorAll('script[id^="cue-"]')
    if(embedded.length!==8||![...embedded].every(node=>seen.has(node.id.slice(4))))throw Error('Unexpected or unused recording')
    time+=90;score.play('warp')
    if(score.now()?.title!=='Cosmic_Threshold')throw Error('Missing warp crescendo')
    await score.ready()
    const drive=nodes.at(-1)
    score.arrive(planets[0],planets[1]);score.play('entry')
    await score.ready()
    if(nodes.at(-1)!==drive||score.now().event!=='warp')throw Error('Rapid approach cut off the drive music')
    time+=16;score.play('entry');await score.ready()
    if(score.now()?.title!=='Cosmic_Loneliness'||!score.now().playing)throw Error('Missing atmospheric entry')
    music=false;score.update();score.play('eva')
    if(score.now())throw Error('Muted score still active')
    music=true;score.update()
   }finally{races.racing=racing;audio.createBufferSource=create}
   return 'All eight music recordings, race loop, scene release, uninterrupted warp, entry and mute passed'
  })
  await check(()=>{
   const p=planets[0],st=p.hub,r=p.radius
   const n=st.pos.clone().sub(p.pos).normalize(),side=V().crossVectors(n,up).normalize()
   const at=(height,offset=0)=>p.pos.clone().addScaledVector(n,r+height).addScaledVector(side,offset)
   if(planetBlocker(at(300000),st.pos)||planetBlocker(at(10),at(-50))||
      planetBlocker(at(0,-r),at(0,r))||planetBlocker(at(100),at(100)))throw Error('Near-side or grazing contact marked blocked')
   if(planetBlocker(at(20000),at(-2*r))!==p||planetBlocker(at(20000),at(-3*r))!==p)
    throw Error('Far-side ground and orbital destinations need warnings')
   const end=planets[1].pos,axis=end.clone().sub(p.pos).normalize()
   if(planetBlocker(p.pos.clone().addScaledVector(axis,-2*r),end)!==p)throw Error('Intervening planet missed')
   dock=null;guidance=null;mode='flight';target=st;heat=20
   const card=document.querySelector('#objectives .course')
   const labels=[],draw=ctx.fillText
   ctx.fillText=(text,...args)=>{labels.push(text);draw.call(ctx,text,...args)}
   function view(point,yaw=0,pitch=0){
    labels.length=0;time+=.2;pos.copy(point);eye.copy(pos);telemetry()
    camera.quaternion.copy(aim(st.pos.clone().sub(pos),side))
    camera.rotateY(yaw);camera.rotateX(pitch)
    ctx.clearRect(0,0,W,H)
    F.modules.objectives.display();beacon(ctx)
   }
   function edge(point,yaw,pitch){
    view(point,yaw,pitch)
    // Sample the beacon alone, including any leader that crosses the climb prompt.
    const {width:w,height:h}=ctx.canvas
    const ink=(x,y,a,b)=>new Uint32Array(ctx.getImageData(x*w,y*h,a*w,b*h).data.buffer).some(Boolean)
    if(labels.length||ink(.35,.42,.3,.22)||!ink(0,0,1,1))
     throw Error('Expected only a peripheral destination symbol at yaw '+yaw+', pitch '+pitch)
   }
   try{
    const warning='BLOCKED BY '+p.name.toUpperCase()
    view(at(-2*r-40000))
    F.mark('test',st.pos,'Signal')
    if(!card.classList.contains('blocked')||!card.innerText.includes('82 km')||!labels.includes(warning)||
       !labels.some(t=>t.includes('SIGNAL')&&t.includes(warning)))throw Error('Missing atmospheric route or contact warning')
    edge(at(-2*r-64000),0,PI/2)
    edge(at(-2*r-64000),PI,0)
    edge(at(-2*r-300000),2,0)
    if(!card.querySelector('.place').textContent.toUpperCase().includes(warning)||!card.innerText.includes('route around')||card.querySelector('.detour kbd')?.textContent!=='J')
     throw Error('Off-screen route needs an orbital detour')
    command('KeyJ')
    if(!inJump())throw Error('Advertised detour unavailable')
    keys.add('KeyW')
    for(let i=0;i<2000&&inJump();i++){
     simulate(.05);telemetry()
     if(alt<atmosphereTop)throw Error('Detour entered the atmosphere')
    }
    if(inJump()||courseBlocker()||!onApproach())throw Error('Detour failed to reach the visible side')
    edge(pos.clone(),0,PI/2)
    view(pos.clone())
    if(card.classList.contains('blocked')||card.querySelector('.detour').textContent||labels.some(t=>t.includes(warning))||
       !labels.includes(st.name.toUpperCase())||!onApproach())throw Error('Clear destination did not resume normal approach')
   }finally{ctx.fillText=draw}
   return 'Planet obstruction, edge markers, mission contacts and clear approaches passed'
  })
  // Drive the real keyboard handlers. A manual clock keeps the one-second
  // threshold independent of software rendering speed on the test runner.
  await page.goto(pathToFileURL(path).href+'?world=00CA11AB')
  await page.keyboard.press('t')
  await check(()=>{
   const {recall}=F.modules,button=document.querySelector('#ship-recall'),fade=document.querySelector('#recall-fade')
   if(target!==ports[1]||recall.active())throw Error('T must still cycle ports in flight')
   let clock=Math.floor(performance.now())
   const key=(down,code='KeyT')=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,cancelable:true}))
   const wait=ms=>{clock+=ms;recall.frame(ms/1000)}
   function transfer(){
    const from=mode,berth=dock,dest=target,where=pos.clone()
    wait(0)
    if(button.hidden)throw Error('Missing recall control in '+from)
    key(true);wait(999)
    if(mode!==from||recall.active()||!fade.hidden)throw Error('Recall fired early')
    wait(1);key(false);key(true,'KeyW')
    if(!recall.active()||keys.size||mode!==from)throw Error('Recall must lock input before transfer')
    wait(300)
    if(mode!=='ship'||fade.hidden||+fade.style.opacity!==1)throw Error('Recall outside blackout from '+from)
    wait(500);key(false,'KeyW')
    if(recall.active()||!fade.hidden||swimming||!ship.walk(walker.x,walker.z)||walker.z>2.2||
       dock!==berth||target!==dest||!pos.equals(where))throw Error('Unsafe return from '+from)
   }
   performance.now=()=>clock
   try{
    command('KeyO');mode='ship';walker.set(0,2.89,ship.exit.z-5);command('KeyE')
    if(mode!=='eva')throw Error('Recall test could not start EVA')
    transfer()
    const p=planets[0],site=fieldSite(p,up.clone().multiplyScalar(p.radius+levelAt(p,up)),Q(),0)
    for(const [place,st] of [['deck',ports[0]],['field',p.hub],['wild',site]]){
     dock=st;pos.copy(st.pos);rot.copy(st.rot);mode=place
     walker.set(0,1.65,place==='deck'?54:40000);swimming=place==='wild'
     key(true);wait(999);key(false);wait(200)
     if(recall.active()||mode!==place)throw Error('Short press did not cancel')
     key(true);wait(500);window.dispatchEvent(new Event('blur'));wait(600);key(false)
     if(recall.active()||mode!==place)throw Error('Blur did not cancel recall')
     transfer()
    }
   }finally{delete performance.now}
   return 'Hold to return, cancellation, input lock, blackout and safe arrival passed'
  })
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
