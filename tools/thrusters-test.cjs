// Render the exterior mix in a real Web Audio graph without playing it aloud.
const {chromium,executablePath}=require('./browser.cjs')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')

async function test(){
 const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  await page.goto(pathToFileURL(resolve(__dirname,'../meridian.html')).href+'?capture=1&world=1A040262')
  console.log(await page.evaluate(async()=>{
   F.boot()
   const check=(ok,message)=>{if(!ok)throw Error(message)}
   const m=F.modules.thrusters,hz=48000,fps=50,seconds=7
   audio=new OfflineAudioContext(2,hz*seconds,hz)
   sfx=gainTo(audio.destination,1)
   const create=audio.createBufferSource,nodes=[]
   audio.createBufferSource=function(){
    const node=create.call(this)
    nodes.push(node)
    return node
   }
   voice=music=false;sound=true;mode='flight';dock=null;gear=false;alt=500
   pos.set(0,0,0);rot.identity();eye.set(0,9,34);camera.quaternion.identity()
   const racer={id:0,scale:1,thrust:1,passed:0,pos:V(),rot:Q().setFromAxisAngle(up,PI/2)}
   let result,approach,recede
   for(let i=0;i<seconds*fps;i++){
    frame++;time=i/fps
    throttle=time<1?0:1;speed=throttle*610
    if(time>=1.7)keys.add('ShiftLeft')
    orbit.active=time>=.4&&time<2.4
    if(time>=3){
     mode='field';eye.set(0,0,0)
     if(time<5){
      racer.pos.set((4-time)*360,0,-18)
      F.modules.grid.render([racer],{gates:[]})
      if(time===3.8)approach=nodes.at(-1).playbackRate.value
      if(time===4.2)recede=nodes.at(-1).playbackRate.value
     }else{
      if(time===5.6){dialog='ops';audioStep(true)}
      if(time>=6){dialog='';sound=false}
      if(time>=6.5){mode='eva';sound=true}
      m.traffic({id:0,pos:V(25),rot:Q(),type:0},1,1)
      m.shuttle(0,{pos:V(-25),rot:Q()},{position:V(),quaternion:Q()})
     }
    }
    if(!dialog)m.draw()
    if(time===2)check(m.cabin('drive')<.5,'Chase camera still hears cabin mix')
    if(time===2.6)check(m.cabin('drive')===1,'Changed cockpit mix')
    if(i===seconds*fps-1)break
    const wait=audio.suspend((i+1)/fps)
    if(!result)result=audio.startRendering()
    else await audio.resume()
    await wait
   }
   await audio.resume()
   const rendered=await result
   function rms(start,end,channel=0){
    const samples=rendered.getChannelData(channel)
    let power=0
    for(let i=Math.round(start*hz);i<Math.round(end*hz);i++)power+=samples[i]**2
    return Math.sqrt(power/((end-start)*hz))
   }
   check(nodes.length===2*ship.wake.drives.length+3,'Unexpected emitter count')
   check(!rms(0,.35)&&!rms(2.7,3),'External drive audible in cockpit')
   const idle=rms(.6,.95),full=rms(1.3,1.65),boost=rms(2,2.4)
   check(idle>.005&&full>3*idle&&boost>1.1*full,'Idle, power and boost dynamics')
   check(approach>recede*1.5,'Missing flyby Doppler shift')
   check(rms(3.7,3.9,1)>3*rms(3.7,3.9)&&rms(4.1,4.3)>3*rms(4.1,4.3,1),'Flyby panning')
   check(rms(4,4.2)>3*rms(4.7,4.9),'Missing distance attenuation')
   check(rms(5.3,5.6)>.01&&!rms(5.9,7),'Traffic, pause, effects mute and EVA')
   return 'Exterior thrusters, boost, spatial flybys and audio controls passed'
  }))
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
