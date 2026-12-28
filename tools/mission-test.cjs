// Run with a local playwright-core install and optional CHROMIUM_PATH.
// Use a private browser profile. Retain the actual URL, save guards, feature
// boot, chapter director and commands. Skip GPU warm-up and the real-time loop.
const {chromium,executablePath}=require('./browser.cjs')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const source=resolve(__dirname,'../meridian.html')
const url=pathToFileURL(source)
const html=readFileSync(source,'utf8').replace('\nprepareFlight()\n','\npreflight.remove()\n')
async function test(){
 const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
 try{
  const context=await browser.newContext({viewport:{width:920,height:690}})
  const failures=[]
  context.on('page',p=>{
   p.on('pageerror',e=>failures.push(e.stack))
   p.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
  })
  await context.route('**/meridian.html*',route=>route.fulfill({contentType:'text/html',body:html}))
  const page=await context.newPage()
  const check=async (fn,data)=>{const result=await page.evaluate(fn,data);if(failures.length)throw Error(failures.join('\n'));return result}
  await page.goto(url.href)
  const before=await check(()=>{
   if(!F.ready)throw Error('Missing boot')
   credits=37129
   save(true)
   command('KeyH')
   const tools=panel.querySelector('#developer-tools')
   if(!tools||tools.offsetWidth||tools.querySelectorAll('#mission-chapter option').length!==12)throw Error('Unexpected chapter selector')
   if(tools.querySelectorAll('#preview-scene option').length!==18)throw Error('Missing scene selector')
   return JSON.stringify({...localStorage})
  })
  if(!before.includes('37129'))throw Error('Expected normal checkpoint')
  await page.click('#tab-developer')
  await page.selectOption('#dev-weather','storm')
  await page.selectOption('#dev-hour','0')
  await check(before=>{
   const home=nearWorld,other=planets.find(p=>p.type===1)
   const here=pos.clone(),clock=time
   if(sunDir.dot(groundNormal)>-.9999||!previewPending)throw Error('Missing local midnight')
   const sample=()=>{
    const site=nearWorld.hub
    cosmos.update(site.pos.clone().addScaledVector(site.normal,4),camera,time,false)
    return scene.userData.weather
   }
   const select=(name,value)=>{
    const input=panel.querySelector('#dev-'+name)
    input.value=value
    input.dispatchEvent(new Event('change',{bubbles:true}))
   }
   if(sample().rain<.9)throw Error('Missing surface rain')
   pos.copy(other.hub.pos);telemetry()
   if(nearWorld!==other||F.modules.developer.weather(nearWorld))throw Error('Weather leaked across planets')
   const natural=sunDir.clone()
   for(const p of planets.filter(p=>p.type)){
    pos.copy(p.hub.pos);telemetry()
    select('weather','storm')
    const weather=sample()
    if(p.type===2?weather.label!=='SNOW':weather.dust<=.36||weather.rain!==0)throw Error('Wrong storm for '+p.name)
    select('weather','')
   }
   pos.copy(here);telemetry()
   if(sunDir.dot(groundNormal)>-.9999||sample().rain<.9)throw Error('Lost environment on return')
   select('weather','clear')
   if(sample().rain||sample().label!=='CLEAR'||cosmos.mapUniforms.deckBias.value<1)throw Error('Missing clear sky')
   select('hour','6')
   if(Math.abs(sunDir.dot(groundNormal))>.0001)throw Error('Invalid sunrise')
   select('hour','12')
   if(sunDir.dot(groundNormal)<.9999)throw Error('Invalid noon')
   panel.querySelector('[data-do="feature developer natural"]').click()
   if(!sunDir.equals(natural)||F.modules.developer.weather(home)||time!==clock||
      JSON.stringify({...localStorage})!==before)throw Error('Environment reset or save isolation failed')
  },before)
  await page.selectOption('#mission-chapter','5')
  const opened=context.waitForEvent('page')
  await page.click('[data-do="feature developer launch"]')
  const preview=await opened
  await preview.waitForLoadState()
  await preview.evaluate(()=>{
   if(devChapter!==5||restoredCheckpoint||!dock)throw Error('Chapter did not open in isolated tab')
   command('KeyH')
   panel.querySelector('[data-do="feature developer return"]').click()
  })
  if(!preview.isClosed())await preview.waitForEvent('close')
  await check(()=>{
   if(dialog!=='help'||credits!==37129)throw Error('Launching a chapter modified the original tab')
  })
  for(let n=1;n<=12;n++){
   url.searchParams.set('chapter',String(n))
   await page.goto(url.href)
   const result=await check(({n,before})=>{
    const M=F.modules,S=M.story
    const ensure=(ok,what)=>{if(!ok)throw Error('Chapter '+n+' · '+what)}
    const unchanged=()=>ensure(JSON.stringify({...localStorage})===before,'checkpoint or preferences changed')
    ensure(devChapter===n&&!restoredCheckpoint&&!legacyWorld&&M.developer.active(),'isolation')
    // No rendering. Only advance the state machine under test.
    drawWorld=renderEnvironment=()=>{}
    startFlight()
    ensure(M.cinematics.current()?.id===n&&dialog==='cutscene','opening')
    command('Escape')
    const brief=S.brief(),state=S.state()
    ensure(!dialog&&state.chapter===n&&brief&&!brief.ready&&!state.complete,'wrong objective')
    ensure(M.objectives.read().main?.chapter===n,'missing HUD objective')
    M.objectives.display()
    const goal=document.querySelector('#objectives .goal')
    if(n===12)ensure(!goal.querySelector('kbd'),'gate numbers are not keyboard shortcuts')
    ensure(M.coolant.state().delivered===(n>1),'delivery')
    ensure(!!M.rescue.state().rescued===(n>2),'rescue')
    ensure(M.expeditions.done(0)===(n>3)&&M.eva.state().ships[0].record===(n>3),'coastguard and EVA')
    ensure(M.relays.done(0)===(n>4)&&(M.survey.state().records.length>=2)===(n>4)&&!!M.skies.state().count===(n>4),'charts')
    ensure(!!M.jobs.state().flights[0]===(n>5),'freight')
    ensure((M.pilots.stats().met>=2)===(n>6),'pilots')
    ensure(M.relays.done(1)===(n>7)&&!!M.races.stats().finished===(n>7),'Mouth')
    ensure(M.expeditions.done(1)===(n>8)&&!!M.settlement.state().towns[0]?.stage===(n>8),'settlement')
    ensure(!!M.mystery.state().awakened===(n>9),'choir')
    ensure(M.relays.done(2)===(n>10)&&S.relayReady(10)===(n>10),'Loom')
    ensure(M.pip.state().comforted===(n>11),'Pip')
    if(n===8)ensure(count(1)===2&&count(3)===1,'building supplies')
    if([5,7,10].includes(n))ensure(dock?.yard&&gear,'station')
    command('KeyH')
    const tools=panel.querySelector('#developer-tools')
    ensure(tools?.offsetWidth&&tools.innerText.includes(S.sceneTitle(n))&&!panel.querySelector('[data-do=reset]'),'preview controls')
    const balance=credits
    panel.querySelector('[data-do=funds]').click()
    ensure(credits===balance+1000000&&tools.querySelector('#dev-credits').value===money(credits)+' CR','preview wallet')
    closeDialog()
    save(true);savePreferences();unchanged()
    if(n===1){command('KeyF');ensure(guidance?.type==='dock','docking')}
    if(n===2){
     command('KeyN');ensure(M.rescue.state().active,'emergency call')
     // Replay the delivery handoff with each possible previous rescue state.
     const search=M.rescue.state()
     for(const [stage,rescue,words] of [
       ['search',search,'picked up the call'],
       ['aboard',{...search,active:{...search.active,aboard:true}},'They’re aboard'],
       ['safe',{rescued:1,lastPilot:'Ari Leto'},'Ari Leto']
     ]){
      S.init({chapter:1});M.rescue.init(rescue)
      command('Enter')
      ensure(M.cinematics.current()?.id===2&&S.state().rescueAtCall===stage,'early rescue · '+stage)
      ensure(S.script(2).some(l=>l[1].includes(words)),'radio handoff · '+stage)
      command('Escape')
     }
    }
    if(n===3||n===4||n===8){
     ensure(goal.querySelector('kbd')?.textContent==='Enter','explicit plot key')
     command('Enter')
     ensure(M.objectives.state().source===(n===4?'relays':'expeditions'),'encounter route')
     if(n===3){
      dock=ports.find(st=>st.name==='Serac Labs')||ports[0]
      time+=.2;M.objectives.display()
      ensure(goal.textContent==='Press F to launch from '+dock.name&&goal.querySelector('kbd')?.textContent==='F','explicit launch key')
      ensure(goal.scrollWidth<=goal.clientWidth,'objective fits HUD')
     }
    }
    if(n===5||n===10){
     command('Enter')
     ensure(dialog==='ops'&&F.page===(n===5?'jobs':'hangar'),'mission entry')
    }
    if(n===6){
     M.pilots.tick(.05)
     for(let i=0;i<3&&!S.caller();i++)command('KeyU')
     ensure(S.caller(),'pilot contact')
    }
    if(n===7){command('KeyZ');ensure(M.races.state().staged!=null,'race')}
    if(n===9){command('KeyK');ensure(F.tracking('mystery'),'choir')}
    if(n===11){
     command('Enter')
     ensure(M.pip.state().comforted&&S.caller(),'answer Pip')
     command('Enter')
     ensure(M.cinematics.current()?.id===12,'chapter continuation')
     command('Escape')
    }
    if(n>=11){
     const t=M.settlement.state().towns[state.home],base=M.settlement.surface.decode(t.planet,t.xyz)
     ensure(pos.distanceTo(base.pos)<1700&&alt>50&&S.state().gates===0,'staged approach')
     let height=0
     for(const [x,z] of [[-112,352],[44,876],[186,1400]]){
      height=Math.max(height+93,groundAt(base,x,z)+238)
      pos.copy(world(base,x,height,z));telemetry();S.tick(.05)
     }
     ensure(S.state().gates===3&&S.caller(),'crossing')
     command('Enter')
     const choice=n===11?'bridge':'harbour'
     panel.querySelector('[data-do="feature story finish '+choice+'"]').click()
     ensure(S.state().complete&&M.settlement.state().towns[state.home].welcome===choice,'ending')
     time+=18;S.tick(.05)
     ensure(M.cinematics.current()?.id===13,'epilogue')
    }
    unchanged()
    return brief.title+' · '+brief.goal
   },{n,before})
   console.log(n,result)
  }
  await Promise.all([page.waitForNavigation(),page.evaluate(()=>F.modules.developer.returnToGame())])
  await check(()=>{
   if(!restoredCheckpoint||credits!==37129||devChapter!==0)throw Error('Failed to restore normal game')
  })
  // Single-scene links return to the scene selector when skipped or finished.
  for(const [scene,key,value] of [
    ...Array.from({length:12},(_,i)=>[i+1]),[13,'ending','bridge'],[13,'ending','harbour'],[14],
    [15,'shield','city'],[15,'shield','ship'],[16],[17],[18]
  ]){
   url.search='?scene='+scene
   if(key)url.searchParams.set(key,value)
   await page.goto(url.href)
   await check(({scene,before,value})=>{
    const M=F.modules,S=M.story
    const ensure=(ok,what)=>{if(!ok)throw Error('Scene '+scene+' · '+what)}
    renderEnvironment=()=>{}
    drawWorld=()=>{eye.copy(F.point());M.expeditions.draw()}
    startFlight()
    ensure(devChapter===M.developer.sceneChapter(scene)&&M.cinematics.current()?.id===scene,'scene start')
    if(scene===13)ensure(S.state().ending===value,'epilogue')
    if(scene===15)ensure(M.relays.state().choice===value,'city decision')
    if(scene>=14&&scene<=16)ensure(M.relays.focus(scene-14).distanceTo(pos)<3600,'orbital location')
    if(scene>=17)ensure(mode==='wild'&&M.expeditions.close(scene-17).distanceTo(eye)<4,'evidence location')
    command('Escape')
    ensure(dialog==='help'&&panel.querySelector('#preview-scene').offsetWidth&&Number(panel.querySelector('#preview-scene').value)===scene,'return to scene tools')
    panel.querySelector('[data-do="feature developer scene"]').click()
    ensure(M.cinematics.current()?.id===scene,'scene replay')
    for(let i=0;i<20&&M.cinematics.current();i++)command('Space')
    ensure(dialog==='help'&&JSON.stringify({...localStorage})===before,'scene changed checkpoint')
   },{scene,before,value})
  }
  console.log('All 12 previews, continuation, both endings, scene links and save isolation passed')
  // Load an old flight and the original summit landing through the
  // normal boot path. The new rock bed crosses the old hull position.
  await page.goto(pathToFileURL(source).href+'?world=1A002956')
  await check(()=>{
   save(true)
   const s=JSON.parse(localStorage.getItem(saveKey)),p=planets[0]
   s.terrainVersion=4
   s.flight=[p.hub.normal.clone().multiplyScalar(p.radius-50).add(p.pos).toArray(),p.hub.rot.toArray()]
   localStorage.setItem(saveKey,JSON.stringify(s))
  })
  await page.reload()
  await check(()=>{
   if(!restoredCheckpoint||dock||Math.abs(alt-60)>.001)throw Error('Legacy flight clearance')
   const s=JSON.parse(localStorage.getItem(saveKey)),p=planets[0]
   s.terrainVersion=4
   s.flight=null
   s.site=[p.id,[94504.95909268712,1466205.2451884388,-2491225.570022467],
    [-.401571232531,-.302656848792,.251241192587,.827053347874]]
   localStorage.setItem(saveKey,JSON.stringify(s))
  })
  await page.reload()
  await check(()=>{
   const saved=JSON.parse(localStorage.getItem(saveKey))
   if(!refitBerth||!dock?.wild||!dock.pads.every(h=>h<0)||saved.terrainVersion!==terrainVersion||
      !dock.offset.equals(V().fromArray(saved.site[1])))throw Error('Legacy surface refit')
  })
  console.log('Legacy flight and wilderness checkpoints cleared the new surface')
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
