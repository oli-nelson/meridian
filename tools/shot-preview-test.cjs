// Exercise the packed browser player without a server or a player profile.
const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium,executablePath}=require('./browser.cjs')

async function test(){
 const args=process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:[]
 const browser=await chromium.launch({executablePath,args})
 try{
  const page=await browser.newPage({viewport:{width:1152,height:720}})
  const game=resolve(__dirname,'../meridian.html')
  const shot=name=>resolve(__dirname,'shots',name+'.json')
  const errors=[]
  page.on('pageerror',error=>{console.error(error);errors.push(error.message)})
  const base='http://localhost/meridian.html'
  await page.route('http://localhost/**',route=>{
   const path=new URL(route.request().url()).pathname
   if(path==='/meridian.html')return route.fulfill({path:game})
   const match=path.match(/^\/tools\/shots\/(vista|ground|summit)\.json$/)
   if(match)return route.fulfill({path:shot(match[1])})
   return route.fulfill({status:404})
  })
  const wait=frame=>page.waitForFunction(n=>window.MeridianCapture?.inspect().frame===n+1,frame)
  await page.goto(base+'?shot=vista&frame=89')
  await page.waitForSelector('#shot-play:enabled')
  await wait(89)
  assert.equal(await page.textContent('#shot-play'),'Play')
  await page.keyboard.press('ArrowRight')
  await wait(90)
  assert.equal(await page.textContent('#shot-play'),'Replay')
  assert.deepEqual(await page.evaluate(()=>[space.width,space.height]),[1920,1080])
  await page.keyboard.press('h')
  assert.equal(await page.isVisible('#shot-preview'),false)
  await page.keyboard.press('h')
  const before=await page.evaluate(()=>MeridianCapture.inspect().walker)
  await page.click('#shot-explore')
  await page.keyboard.down('w')
  await page.waitForFunction(p=>MeridianCapture.inspect().walker[2]!==p[2],before)
  await page.keyboard.up('w')
  const angle=await page.evaluate(()=>yaw)
  await page.keyboard.down('ArrowLeft')
  await page.waitForFunction(a=>yaw!==a,angle)
  await page.keyboard.up('ArrowLeft')
  assert.equal(await page.evaluate(()=>localStorage.length),0)
  console.log('Vista frame, step, hide, walk and turn verified')

  await page.goto(pathToFileURL(game).href+'?shot=ground')
  const picker=page.locator('#shot-preview input[type=file]')
  await picker.setInputFiles(shot('vista'))
  assert.ok(await page.isVisible('#shot-preview input[type=file]'))
  await picker.setInputFiles(shot('ground'))
  await page.waitForSelector('#shot-play:enabled')
  await wait(90)
  assert.equal(await page.evaluate(()=>MeridianCapture.inspect().mode),'wild')
  console.log('Direct-file ground preview verified')

  await page.goto(base+'?shot=summit&frame=0')
  await page.waitForSelector('#shot-play:enabled')
  await wait(0)
  await page.click('#shot-play')
  await page.waitForFunction(()=>MeridianCapture.inspect().frame>5)
  await page.keyboard.press('Space')
  const paused=await page.evaluate(()=>MeridianCapture.inspect().frame)
  await page.click('#shot-step')
  await wait(paused)
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>MeridianCapture.inspect().mode==='wild',null,{timeout:60000})
  assert.equal(await page.evaluate(()=>localStorage.length),0)
  console.log('Summit pause, step and scripted walk verified')

  // The atlas is packed with the game, including the two shore tripods.
  // A direct file launch should need neither a web server nor a picker.
  await page.goto(pathToFileURL(game).href+'?shot=swamp-ground&frame=8')
  await page.waitForSelector('#shot-play:enabled',{timeout:60000})
  await wait(8)
  const atlas=await page.evaluate(()=>({
   shots:atlasShots,code:worldCode(seed),names:planets.slice(0,4).map(p=>p.biome),
   low:worldCode(readCode('b-00000000')),high:worldCode(readCode('B-ffffffff')),
   seedKeys:[seed,seed>>>0].map(checkpointKey),
   original:systemPlan(seed>>>0).every(p=>p.habitat===0),
   invalid:readCode('B-1234')
  }))
  assert.equal(atlas.code,'B-1A002956')
  assert.equal(atlas.low,'B-00000000')
  assert.equal(atlas.high,'B-FFFFFFFF')
  assert.equal(atlas.invalid,null)
  assert.equal(atlas.original,true)
  assert.notEqual(...atlas.seedKeys)
  assert.deepEqual(atlas.names,['Forest','Jungle','Snowfields','Swamp'])
  assert.equal(Object.keys(atlas.shots).length,8)
  for(const [name,plan] of Object.entries(atlas.shots))assert.deepEqual(plan,require(shot(name)))
  const [x,,z]=atlas.shots['swamp-ground'].dolly.eye[0][1]
  await page.click('#shot-explore')
  const at=await page.evaluate(()=>MeridianCapture.inspect().walker)
  assert.ok(Math.hypot(at[0]-x,at[2]-z)<.01,'Explore must start at the photographed bank')
  await page.keyboard.down('w')
  await page.waitForFunction(p=>MeridianCapture.inspect().walker[2]!==p[2],at)
  await page.keyboard.up('w')
  assert.equal(await page.evaluate(()=>localStorage.length),0)
  console.log('Atlas codes, biospheres, offline plans and walking from a tripod verified')
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
