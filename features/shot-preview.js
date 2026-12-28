// Browser transport for the external surface walks. The offline recorder
// drives MeridianCapture itself and never starts this player.
async function previewShot(){
 const names=['vista','ground','summit',...Object.keys(atlasShots)]
 const bar=document.createElement('section')
 bar.id='shot-preview'
 bar.setAttribute('aria-label','Shot preview')
 document.body.classList.add('previewing-shot')
 document.body.append(bar)
 game.inert=true
 const status=document.createElement('p')
 bar.append(status)
 function fail(error){
  status.textContent=error.message
  const retry=document.createElement('a')
  retry.href=location.href
  retry.textContent='Reload'
  bar.replaceChildren(status,retry)
 }
 if(!names.includes(shotName)){
  status.textContent='Unknown shot. Choose a preview.'
  for(const name of names){
   const link=document.createElement('a')
   link.href='?shot='+name
   link.textContent=name
   bar.append(link)
  }
  return
 }
 const path='tools/shots/'+shotName+'.json'
 document.title='Meridian · '+shotName+' preview'
 async function load(){
  if(Object.hasOwn(atlasShots,shotName))return atlasShots[shotName]
  if(location.protocol!=='file:'){
   const response=await fetch(path,{cache:'no-store'})
   if(!response.ok)throw Error('Could not load '+path+' ('+response.status+')')
   return response.json()
  }
  // Browsers restrict file:// reads of adjacent files. Ask for this file
  // explicitly and keep it in memory only for the lifetime of the take.
  status.textContent='Choose '+path+' to preview this shot.'
  const picker=document.createElement('input')
  picker.type='file'
  picker.accept='.json'
  picker.setAttribute('aria-label','Choose '+shotName+'.json')
  bar.append(picker)
  const file=await new Promise(resolve=>{
   picker.onchange=()=>{
    const file=picker.files[0]
    if(file?.name===shotName+'.json')resolve(file)
    else status.textContent='This shot needs '+path+'. Choose that file to continue.'
   }
  })
  picker.remove()
  return JSON.parse(await file.text())
 }
 // Keep physical input out of the scripted walk, including while paused.
 // The capture director dispatches its own key events for the summit ramp.
 function keyboard(e){
  if(!e.isTrusted||e.metaKey||e.ctrlKey||e.altKey)return
  if(exploringShot&&/^(Key[WASD]|ShiftLeft|Arrow\w+|Escape)$/.test(e.code))return
  e.stopImmediatePropagation()
  if(e.type!=='keydown'||!shotPlan)return
  if(e.code==='KeyH'&&!e.repeat)bar.hidden=!bar.hidden
  if(exploringShot||!play)return
  if(e.code==='Space'||e.code==='ArrowRight'){
   e.preventDefault()
   if(e.code==='ArrowRight')step.click()
   else if(!e.repeat)play.click()
  }
 }
 let play,step
 window.addEventListener('keydown',keyboard,true)
 window.addEventListener('keyup',keyboard,true)
 try{
  status.textContent='Loading '+path
  const plan=await load()
  if(!plan.start?.walk||!plan.start.surface||plan.replay||plan.dolly&&!Object.hasOwn(atlasShots,shotName)||
     ![plan.width,plan.height].every(n=>Number.isInteger(n)&&n>0&&n<=4096))
   throw Error('Expected a surface walk in '+path)
  if(readCode(plan.world)!==seed)throw Error('Use ?shot='+shotName+'&world='+plan.world)
  status.textContent='Preparing '+shotName+'…'
  shotPlan=plan
  resize()
  await MeridianCapture.setup({...plan,effects:false,score:false})
 }catch(error){fail(error);return}

 const {frames,fps=60}=shotPlan
 const end=frames-1
 const target=clamp(parseInt(shotQuery.get('frame'),10)||0,0,end)
 let current=-1,playing=!shotQuery.has('frame'),single=false,next=0
 bar.innerHTML=`
  <div class="shot-title"><small>Meridian · Shot</small><strong>${shotName.replace('-',' · ')}</strong></div>
  <div class="shot-timeline"><output></output><progress aria-label="Shot progress" max="${frames}"></progress></div>
  <div class="shot-actions">
   <button id="shot-restart" title="Start over">Restart</button>
   <button id="shot-play" title="Play or pause (Space)">Pause</button>
   <button id="shot-step" title="Advance one frame (Right arrow)">Step +1</button>
   <button id="shot-explore">Explore</button>
  </div>
  <button id="shot-hide" title="Press H to show or hide controls">Hide · H</button>`
 const output=bar.querySelector('output'),progress=bar.querySelector('progress')
 play=bar.querySelector('#shot-play')
 step=bar.querySelector('#shot-step')
 const restart=bar.querySelector('#shot-restart'),explore=bar.querySelector('#shot-explore')
 function update(){
  output.textContent='Frame '+Math.max(current,0)+' / '+end
  progress.value=current+1
  play.textContent=current===end?'Replay':playing?'Pause':'Play'
  play.disabled=explore.disabled=current<target
  step.disabled=current<target||current===end
 }
 function rewind(){
  const url=new URL(location.href)
  url.searchParams.delete('frame')
  location.replace(url)
 }
 restart.onclick=rewind
 play.onclick=()=>{
  if(current===end)return rewind()
  playing=!playing
  next=0
  update()
 }
 step.onclick=()=>{playing=false;single=true}
 bar.querySelector('#shot-hide').onclick=()=>{bar.hidden=true}
 explore.onclick=()=>{
  if(shotPlan.dolly){
   // The tripod and the landed pilot share the hull's local frame.
   // Step down to the bank beneath the camera and keep its heading.
   const inverse=rot.clone().invert()
   const {x,z}=eye.clone().sub(pos).applyQuaternion(inverse)
   const dir=ahead.clone().applyQuaternion(camera.quaternion).applyQuaternion(inverse)
   walker.set(x,1.65+wildLevel(x,z),z)
   yaw=Math.atan2(-dir.x,-dir.z)
   pitch=clamp(Math.asin(clamp(dir.y,-1,1)),-1.47,1.47)
  }
  exploringShot=true
  releaseControls()
  game.inert=false
  game.focus()
  play.remove()
  step.remove()
  explore.remove()
  bar.querySelector('.shot-timeline').textContent='WASD to walk · Drag to look · Shift to run'
  last=performance.now()
  requestAnimationFrame(loop)
 }
 update()
 // Cap playback at the plan rate. Never skip simulation frames to catch up.
 async function tick(now){
  if(exploringShot)return
  if(!document.hidden&&(current<target||single||(playing&&now>=next))){
   single=false
   try{await MeridianCapture.step('skip')}catch(error){fail(error);return}
   current++
   if(current===end)playing=false
   next=Math.max(next+1000/fps,now)
   update()
  }
  requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
