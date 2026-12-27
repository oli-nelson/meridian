// Take the title route and actual menu actions, skipping only GPU warm-up
// and real-time rendering while the simulation runs at fixed intervals.
const {chromium,executablePath}=require('./browser.cjs')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const path=resolve(__dirname,'../meridian.html')

async function test(){
 const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.stack))
  const html=readFileSync(path,'utf8').replace('\nprepareFlight()\n',`
   if(raceMode){preflight.remove();startFlight()}
   else selectMode().then(()=>{preflight.remove();startFlight()})
  `)
  await page.route('**/meridian.html*',route=>route.fulfill({contentType:'text/html',body:html}))
  await page.goto(pathToFileURL(path).href)
  await page.evaluate(()=>{
   localStorage.setItem(activeWorldKey,'00000001')
   localStorage.setItem(checkpointKey(1),JSON.stringify({generator:3,walletOnly:true,credits:6517}))
   localStorage.setItem(checkpointKey(defaultSeed),JSON.stringify({generator:2,walletOnly:true,credits:7902}))
  })
  await page.reload()
  await page.locator('#playRacing').click()
  await page.waitForSelector('.race-header')
  console.log(await page.evaluate(()=>{
   const {races,story,recorder,circuits,score,grandprix}=F.modules
   const check=(v,why)=>{if(!v)throw Error(why)}
   const find=cmd=>panel.querySelector('[data-do="feature races '+cmd+'"]')
   const click=cmd=>{
    const button=find(cmd)
    check(button&&!button.disabled,'Missing or disabled '+cmd)
    button.click()
   }
   function step(dt=1/60){
    time+=dt;advanceOrbitals(dt);simulate(dt);telemetry();F.call('tick',dt)
   }
   const board=()=>dialog==='ops'&&F.page==='races'&&!!panel.querySelector('.race-header')
   check(raceMode&&seed===defaultSeed&&!legacyWorld&&!restoredCheckpoint&&!story.state().started,'Isolated start')
   check(board()&&panel.querySelectorAll('.gp-event').length===7,'Grand Prix picker')
   command('Escape');command('KeyM')
   check(board(),'Left picker for free flight')
   click('settings')
   check(dialog==='help'&&panel.querySelector('#musicGain')&&!panel.querySelector('#tab-developer,[data-do=reset]'),'Race settings')
   check(panel.querySelector('#prefs-shortcuts').textContent.includes('Ship power'),'Race power shortcuts')
   check(!panel.querySelector('.character-tones')?.offsetWidth,'Campaign settings in Racing')
   command('Escape')
   check(board(),'Settings should return to picker')
   const wallet=credits
   for(const c of circuits.list().map(grandprix.prepare)){
    if(races.state().selected!==c.id)click('view '+c.id)
    click('stage')
    check(!dialog&&races.racing()&&pos.equals(c.grid)&&races.countdown()>3,'Direct start '+c.title)
    for(const i of [1,3,2,4]){
     command('Digit'+i)
     check(power===(i===4?0:i),'Race grid power shortcut '+i)
    }
    command('KeyM');command('KeyE');command('Enter')
    check(!dialog&&pilot(),'Campaign controls escaped race')
    step();score.update()
    check(score.now()?.event==='race','Race music')
    command('KeyZ')
    check(board()&&recorder.info().ready&&find('replay'),'Pause with replay')
    click('restart')
    check(!dialog&&pos.equals(c.grid)&&races.countdown()===grandprix.lights,'Grid restart')
    command('Escape');click('abort')
    check(board()&&!races.racing()&&!guidance,'Withdrawal')
   }
   click('trials')
   check(panel.querySelectorAll('.gp-event').length===14,'Time trials picker')
   click('view 13');click('stage')
   check(!dialog&&nearWorld===planets.at(-1)&&races.stats().staged===13,'Remote surface trial')
   command('KeyZ');click('restart');command('KeyZ');click('abort')
   click('view 0');click('stage')
   check(!dialog&&pos.equals(origin)&&races.stats().staged===0,'Orbital trial grid')
   keys.add('KeyW');keys.add('KeyA');keys.add('Space')
   for(let i=0;i<510;i++){
    if(i===96)keys.delete('Space')
    if(i===354){keys.delete('KeyA');keys.add('KeyD')}
    step()
   }
   keys.clear()
   command('KeyF')
   for(let i=0;guidance&&i<1200;i++)step(.05)
   check(board()&&dock===ports[0]&&races.state().best[0]?.splits.length===6&&find('restart'),'Automatic trial results')
   check(credits===wallet&&!story.state().started,'Campaign reward or story in racing')
   click('restart');command('KeyZ');click('abort')
   save(true)
   return 'Standalone grid starts, settings, race music, pause, replay, restart, withdrawal and trial finish passed'
  }))
  await page.reload()
  await page.waitForSelector('.race-header')
  await page.evaluate(()=>{
   const {best,staged}=F.modules.races.state()
   if(!best[0]||staged!=null||localStorage.getItem(activeWorldKey)!=='00000001'||
      localStorage.getItem(checkpointKey(defaultSeed))!==JSON.stringify({generator:2,walletOnly:true,credits:7902}))
    throw Error('Racing records or checkpoint isolation')
  })
  await page.locator('[data-do="feature races title"]').click()
  await page.waitForSelector('#playGame')
  await page.locator('#playGame').click()
  await page.waitForSelector('#preflight',{state:'detached'})
  await page.evaluate(()=>{
   if(raceMode||!restoredCheckpoint||credits!==6517||seed!==1||F.modules.races.stats().finished)throw Error('Campaign restore')
   F.open('races')
   if(!panel.querySelector('.gp-calendar,[data-do="feature races prix"]'))throw Error('Missing in-world race menu')
  })
  if(errors.length)throw Error(errors.join('\n'))
  console.log('Racing records, campaign saves and return to normal play passed')
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
