// Run the manual flight model at fixed throttle and height.
// The wind tunnel resets position each frame, never attitude or spin.
const {chromium,executablePath}=require('./browser.cjs')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')

async function test(){
 const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  await page.goto(pathToFileURL(resolve(__dirname,'../meridian.html')).href+'?capture=1&world=1A040262')
  console.log(await page.evaluate(()=>{
   F.boot()
   const check=(ok,message)=>{if(!ok)throw Error(message)}
   const port=planets[0].hub,deg=180/PI
   // Hold hull velocity fixed to separate the boost cue from the existing
   // acceleration spring, air buffeting and speed-dependent field of view.
   function view(hz,frames=1){
    for(let i=0;i<frames;i++){
     eye.copy(ship.seat).applyQuaternion(rot).add(pos)
     camera.quaternion.copy(rot)
     moveHead(1/hz)
    }
    return {fov:camera.fov-baseFov,z:eye.clone().sub(pos).applyQuaternion(rot.clone().invert()).z-ship.seat.z}
   }
   rot.copy(port.rot);alt=100000;gear=false;throttle=1
   lastVelocity.copy(vel);motion=true;keys.add('ShiftLeft')
   const onset=view(60),heldView=view(60,29)
   check(onset.z>0&&onset.z<.04&&onset.fov>0&&onset.fov<1,'Boost snapped on')
   check(heldView.z>.075&&heldView.z<.13&&heldView.fov>4&&heldView.fov<6,'Cockpit boost framing')
   keys.clear()
   const release=view(60),rest=view(60,89)
   check(release.z>0&&release.z<heldView.z&&release.fov<heldView.fov&&release.fov>4,'Boost release')
   check(rest.z<.001&&rest.fov<.01,'Boost lingered')
   keys.add('ShiftLeft')
   const fastView=view(120,60)
   check(Math.abs(heldView.fov-fastView.fov)<.01&&Math.abs(heldView.z-fastView.z)<.001,'Frame dependent boost')
   orbit.active=true
   check(view(60).fov===0,'Cockpit boost reached the chase camera')
   orbit.active=false;charge=0
   check(view(60).fov===0,'Empty boost reserve')
   charge=1;motion=false
   check(view(60).fov===0,'Boost ignored reduced motion')
   keys.clear()
   const clear={storm:0,rain:0,cloud:0,wind:0}
   const storm={storm:1,rain:1,cloud:0,wind:24}
   function fly({height=600,wind=clear,hz=60,mps=340,seconds=20,brake=false,landing=false,racing=false,steer=false}={}){
    const start=port.pos.clone().addScaledVector(port.normal,height)
    const dt=1/hz,initial=port.rot.clone(),last=Q()
    Object.assign(scene.userData.weather,wind)
    keys.clear()
    if(brake)keys.add('KeyX')
    if(steer)keys.add('ArrowLeft')
    gear=landing
    throttle=racing?1:mps/fleet[tier].speed
    if(racing)F.modules.races.playback({}, {engine:{limit:mps}})
    rot.copy(initial);turn.set(0,0,0)
    vel.copy(ahead).applyQuaternion(rot).multiplyScalar(mps)
    let peak=0,sum=0,cross=0
    for(let n=1;n<=seconds*hz;n++){
     pos.copy(start);telemetry()
     last.copy(rot)
     time=n*dt
     simulate(dt)
     peak=Math.max(peak,initial.angleTo(rot)*deg)
     sum+=(last.angleTo(rot)*deg/dt)**2
     const v=vel.clone().applyQuaternion(rot.clone().invert())
     cross=Math.max(cross,Math.hypot(v.x,v.y))
    }
    if(racing)F.modules.races.playback(null,null)
    return {rms:Math.sqrt(sum/(seconds*hz)),peak,cross,angle:rot.clone(),response:turn.y}
   }
   const orbital={height:100000,mps:180}
   const calm=fly(),rough=fly({wind:storm}),space=fly(orbital)
   const slow=fly({hz:30}),fast=fly({hz:120}),race=fly({racing:true,mps:880})
   const high={height:2200,mps:180}
   const cloud=fly({...high,wind:{...clear,cloud:1}})
   check(calm.rms>2&&calm.rms<6&&calm.peak<7&&calm.cross>5,'Clear air response')
   check(rough.rms>1.5*calm.rms&&rough.peak<13&&rough.cross>calm.cross,'Storm response')
   check(cloud.rms>1.5*fly(high).rms,'Cloud layer')
   check(space.rms>.05&&space.rms<.3&&space.peak<.4,'Impulse jet imbalance')
   check(race.rms>calm.rms&&race.peak<10,'Race speed pressure')
   check(slow.angle.angleTo(fast.angle)*deg<.01,'Frame rate dependent drift')
   const command={steer:true,seconds:.25,mps:180}
   const steer=fly(command),vacuum=fly({...command,...orbital}),inStorm=fly({...command,wind:storm})
   check(steer.response<vacuum.response&&inStorm.response<steer.response&&
    inStorm.response>.7*vacuum.response,'Steering authority')
   for(const test of [{mps:0},{mps:45},{brake:true},{landing:true}]){
    const stable=fly({...test,seconds:1,wind:storm})
    check(stable.peak<.001&&stable.cross<.001,'Low speed, braking or landing disturbance')
   }
   const rate=x=>x.rms.toFixed(2)+'°/s'
   return 'RMS angular speed · clear '+rate(calm)+' · storm '+rate(rough)+' · race '+rate(race)+' · orbit '+rate(space)
  }))
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
