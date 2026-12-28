// Exercise the real title-screen player in an isolated browser. The music
// keeps its own clock even when the headless browser's output is muted.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium,executablePath}=require('./browser.cjs')

// On this machine the audio clock advances in short steps and catches
// up with a long step about every eight frames. Reproduce that pattern
// without relying on the audio hardware or the test runner's frame rate.
function checkClock(hz){
 const events={},song={playbackRate:1,duration:180,addEventListener:(name,f)=>events[name]=f}
 const read=tourPlayhead(song)
 let time=0,previous,maxTrim=0,drift=0
 for(let i=0;i<12*hz;i++){
  const step=(i===5*hz?4:1)/hz
  time+=step
  song.currentTime=20+time*1.001-(i%8)*.00135
  const now=read(time*1000)
  if(i)maxTrim=Math.max(maxTrim,Math.abs((now-previous)/step-1))
  drift=Math.max(drift,Math.abs(now-song.currentTime))
  previous=now
 }
 // Even a small backwards seek must take effect on the next draw.
 events.seeking()
 song.currentTime-=.08
 return {maxTrim,drift,seek:read(time*1000+1000/hz)===song.currentTime}
}

// Inspect the instance buffers sent to the camera. The two coast views
// share a fixed origin, including when a seek skips the streaming lead-in.
function vegetation(previous){
 const result={roots:new Set(),shared:0,arriving:0,branches:0,understory:0,pads:0,snags:0}
 cosmos.environment()[3].traverseVisible(mesh=>{
  if(!mesh.isMesh)return
  const d=mesh.material.defines,g=mesh.geometry,n=g.instanceCount
  if(d.COPSE)result.branches+=n
  if(d.UNDERSTORY&&!d.LITTER)result.understory+=n
  if(d.FLOATING_PADS)result.pads+=n
  if(d.SNAG)result.snags+=n
  if(!d.CANOPY)return
  const {positionSize,traits}=g.attributes
  for(let i=0;i<n;i++){
   if(traits.getW(i)>=0)result.arriving++
   if(ports[24].planet.habitat)continue
   const key=positionSize.getX(i)+','+positionSize.getY(i)+','+positionSize.getZ(i)
   result.roots.add(key)
   if(previous?.roots.has(key))result.shared++
  }
 })
 return result
}

async function main(){
 const root=join(__dirname,'..'),game=join(root,'meridian.html')
 const master=readFileSync(join(root,'music','25-Emerald-Canopy-Skyward.mp3'))
 const source=readFileSync(game,'utf8')
 const recording=source.match(/<audio id="tourScore"[^>]+base64,([^"]+)"/)
 assert.ok(recording&&Buffer.from(recording[1],'base64').equals(master),'Packed master differs from the source')
 assert.ok(!source.includes('id="drift"'),'Obsolete tour player')
 const args=process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:[]
 const browser=await chromium.launch({executablePath,args:['--mute-audio',...args]})
 try{
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
   if(m.type()==='error'||/Three\.WebGLTextures:|Shader warm-up incomplete/i.test(m.text()))errors.push(m.text())
  })
  await page.goto(pathToFileURL(game).href)
  await page.locator('#watchTour').click()
  const filmFrame=await (await page.waitForSelector('#filmFrame')).contentFrame()
  await filmFrame.waitForSelector('#tour',{timeout:180000})
  await filmFrame.waitForFunction(()=>time>.05,null,{timeout:30000})
  const audio=await filmFrame.evaluate(()=>{
   const track=document.getElementById('tourScore')
   return {volume:track.volume,duration:track.duration,title:document.querySelector('#tour .title small').textContent}
  })
  assert.equal(audio.title,'Emerald Canopy Skyward')
  assert.ok(Math.abs(audio.volume-.84*.8)<1e-6&&Math.abs(audio.duration-180)<.05)
  // Use Space twice and toggle labels while paused. A UI redraw must
  // preserve the same frame and must never resume the audio by itself.
  await page.keyboard.press('Space')
  await filmFrame.waitForFunction(()=>document.getElementById('tourScore').paused)
  const pose=()=>[time,...eye.toArray(),...camera.quaternion.toArray()]
  const paused=await filmFrame.evaluate(pose)
  for(const hz of [60,120]){
   const clock=await filmFrame.evaluate(checkClock,hz)
   assert.ok(clock.maxTrim<.012&&clock.drift<.014&&clock.seek,JSON.stringify(clock))
  }
  await page.keyboard.press('l')
  await filmFrame.waitForSelector('#captions[aria-pressed=false]',{state:'attached'})
  assert.deepEqual(await filmFrame.evaluate(pose),paused)
  await page.keyboard.press('l')
  await page.keyboard.press('Space')
  await filmFrame.waitForFunction(t=>time>t,paused[0])
  // Seek via the actual score. Rendering, exposure and captions must
  // select the correct planet and state independently of the previous cue.
  const seek=async t=>{
   await filmFrame.evaluate(t=>{document.getElementById('tourScore').currentTime=t},t)
   await filmFrame.waitForFunction(t=>time>=t&&time<t+2,t)
  }
  await filmFrame.evaluate(()=>{
   window.midflightReads=0
   const read=renderer.readRenderTargetPixelsAsync.bind(renderer)
   renderer.readRenderTargetPixelsAsync=(...args)=>{window.midflightReads++;return read(...args)}
  })
  await seek(28.9)
  const coast=await filmFrame.evaluateHandle(vegetation)
  assert.ok(await coast.evaluate(c=>c.roots.size>10000&&!c.arriving),'Coast empty or still arriving below the clouds')
  await seek(32)
  const lower=await filmFrame.evaluateHandle(vegetation,coast)
  assert.ok(await lower.evaluate(c=>c.shared>10000&&!c.arriving),'Shoreline trees changed during descent')
  await lower.dispose()
  await coast.dispose()
  for(const [t,label,habitat] of [[110,'Snowfields',5],[125,'Autumn forest',5],[142,'Jungle',5],[160,'Swamp',5],[35,'Birch Clinic',0]]){
   await seek(t)
   const cue=await filmFrame.evaluate(()=>{
    const card=document.querySelector('#tour .card'),gl=renderer.getContext()
    return [card.querySelector('h1').textContent,+card.style.opacity,ports[24].planet.habitat,gl.getError(),gl.isContextLost()]
   })
   assert.deepEqual(cue,[label,1,habitat,0,false])
   if(t===125||t===142||t===160){
    const plants=await filmFrame.evaluate(vegetation)
    assert.ok(plants.branches&&!plants.arriving,label+' lost established branches')
    if(t===160)assert.ok(plants.pads&&plants.snags,'Missing mid-distance lily pads or snags')
    else assert.ok(plants.understory,label+' lost its understory')
   }
  }
  assert.equal(await filmFrame.evaluate(()=>window.midflightReads),0,'Terrain readback during the flight')
  await seek(175)
  assert.equal(await filmFrame.evaluate(()=>document.querySelector('#tour .title').style.opacity),'1')
  await filmFrame.evaluate(()=>{document.getElementById('tourScore').currentTime=179.8})
  await filmFrame.waitForFunction(()=>document.querySelector('#tour .play').textContent.includes('Replay'))
  await filmFrame.locator('#tour .play').click()
  await filmFrame.waitForFunction(()=>time>.05&&time<3&&!document.getElementById('tourScore').paused)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#filmFrame',{state:'detached'})
  assert.ok(await page.evaluate(()=>!preflight.inert&&document.activeElement.id==='watchTour'&&time===0))
  // The recorder should create the same captions with no buttons,
  // playback bar, speed or distance displays, even over a bright sky.
  const exportURL=pathToFileURL(game)
  exportURL.search='?capture=1&cinematic=capture'
  await page.goto(exportURL.href)
  const exported=await page.evaluate(async()=>{
   await MeridianCapture.setup({tour:104.5,frames:2,fps:24,tourLabels:true,tourSamples:2})
   await MeridianCapture.step('screen')
   const {state}=await MeridianCapture.step('screen')
   const layer=document.getElementById('tour')
   return [state.label,layer.querySelector('.card h1').textContent,
    layer.querySelector('.card').style.opacity,!!layer.querySelector('button,.tools,.bar,.readings')]
  })
  assert.deepEqual(exported,['Snowfields','Snowfields','1',false])
  assert.deepEqual(errors,[])
  console.log('Cinematic tour passed. Embedded master, 60/120 Hz pacing, playback, stable vegetation, terrain preloading, labels, valley, end title, replay and return to menu.')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
