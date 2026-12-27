// Exterior engines share a synthesized mono exhaust loop. Each nozzle has
// its own spool, sound direction and pitch relative to the moving camera.
;(()=>{
 const voices=new Map(),delta=V(),forward=V(),ear=V(),nozzle=V(),orientation=Q()
 const openAir=()=>mode==='field'||mode==='wild'||mode==='deck'&&walker.z<39
 const external=()=>pilot()&&!dock&&(orbit.active||F.modules.capture?.isDolly())
 const audible=()=>audio&&sound&&!cinematic&&!document.hidden&&!dialog&&mode!=='eva'
 let exhaust,proximity=1

 // Bake once, without fetching a sample. Split the turbulent jet into a
 // low pressure roar and a faster tearing edge. Slight shaft-speed drift
 // keeps the turbine partials from turning into steady musical tones.
 function synthesize(){
  const hz=24000,n=hz*3,overlap=hz/5,buffer=audio.createBuffer(1,n,hz)
  const data=buffer.getChannelData(0),random=randomStream(0x71cac)
  let low=0,body=0,roar=0,edge=0,gust=0,ripple=0,phase=0
  for(let i=0;i<n+overlap;i++){
   const w=random()*2-1
   low+=.009*(w-low);body+=.071*(w-body);roar+=.064*(body-low-roar)
   edge+=.32*(w-edge)
   ripple+=.028*(random()*2-1-ripple);gust+=.0018*(ripple-gust)
   const pressure=clamp(1+2.3*ripple+6*gust,.35,1.8)
   phase+=TAU*(89+43*gust+12*ripple)/hz
   const turbine=.105*Math.sin(phase)+.065*Math.sin(phase*2.03)+
    .045*Math.sin(phase*5.96)+.022*Math.sin(phase*11.87)
   const jet=2.7*roar+.7*(body-low)+.16*(edge-body)+.034*(w-edge)
   const sample=Math.tanh(pressure*jet+turbine)
   // Blend the extra tail into the head with equal power at the seam.
   if(i<n)data[i]=sample
   else{
    const j=i-n,angle=j*PI/(2*overlap)
    data[j]=Math.cos(angle)*sample+Math.sin(angle)*data[j]
   }
  }
  return buffer
 }
 function start(id,pitch){
  if(!exhaust)exhaust=synthesize()
  const node=audio.createBufferSource(),filter=audio.createBiquadFilter(),pan=audio.createStereoPanner()
  const gain=gainTo(pan)
  node.buffer=exhaust;node.loop=true;node.playbackRate.value=pitch
  node.connect(filter);filter.connect(gain);pan.connect(sfx)
  node.start(audio.currentTime,exhaust.duration*((id*.618034)%1))
  const v={node,filter,pan,gain,last:-1,offset:V()}
  voices.set(id,v)
  return v
 }
 function release(id,v){
  const t=audio.currentTime
  v.gain.gain.setTargetAtTime(0,t,.034)
  v.node.stop(t+.21)
  voices.delete(id)
 }
 function silence(){
  for(const [id,v] of voices)release(id,v)
 }
 function emit(id,pt,q,load,pitch,level){
  const d=delta.subVectors(pt,eye).length()
  if(d>=1150||level<=0)return
  const v=voices.get(id)||start(id,pitch),t=audio.currentTime
  v.seen=frame
  if(t-v.last<.014)return
  // Use range rate, not absolute velocity. A chase camera shares the
  // ship's speed. A fixed replay camera hears the whole passing sweep.
  const dt=time-v.time,reset=F.modules.races.resetAt()
  const continuous=dt>0&&dt<.2&&v.warp===inJump()&&v.reset===reset&&v.chase===external()
  const velocity=continuous?delta.distanceTo(v.offset)/dt:0
  const closing=velocity>0&&velocity<5000?(v.d-d)/dt:0
  v.d=d;v.time=time;v.last=t;v.warp=inJump();v.reset=reset;v.chase=external()
  v.offset.copy(delta)
  const air=sat(1-alt/44000),warp=guidance?.stress||0
  const shift=Math.tanh(closing/265)*(1-warp)
  const cone=delta.dot(forward.copy(ahead).applyQuaternion(q))/Math.max(d,1)
  const pan=delta.dot(ear.copy(right).applyQuaternion(camera.quaternion))/Math.max(d,10)
  const distance=sat((1150-d)/560)/Math.hypot(1,d/72)
  const outside=external()||openAir()
  // The passing blast peaks at closest approach, even as the Doppler
  // shift crosses zero. Ignore discontinuities such as camera cuts.
  const pass=velocity<5000?sat((velocity-65)/265)*sat(1-d/180)*(1-warp):0
  const direct=.79+.21*cone
  const power=(.1+.45*load)*(1+pass*(.65+.6*air))
  const volume=level*power*direct*distance*(outside?1:.42)*(1-.79*warp)
  const cutoff=(810+3450*load+1560*air+2700*pass)*direct*(outside?1:.31)/(1+d/270)
  const rate=pitch*(.62+.49*load)*Math.exp(shift*(.28+.17*air))
  v.node.playbackRate.setTargetAtTime(rate,t,.045)
  v.filter.frequency.setTargetAtTime(cutoff,t,.044)
  v.pan.pan.setTargetAtTime(clamp(pan,-.97,.97),t,.022)
  v.gain.gain.setTargetAtTime(volume,t,.033)
 }
 // Interleave keys by emitter type so each additional hull or pilot gets
 // its own stable phase, independent of which craft are in earshot.
 function rival(p){
  if(!audible()||p.scale<=0)return
  emit(4*p.id+1,p.pos,p.rot,p.thrust,.89+.073*p.id,p.scale)
 }
 function traffic(p,power,fade){
  if(!audible())return
  emit(4*p.id+2,p.pos,p.rot,.58*power,.83+.14*p.type,fade)
 }
 function shuttle(index,f,craft){
  if(!audible())return
  const pt=nozzle.copy(craft.position).applyQuaternion(f.rot).add(f.pos)
  emit(4*index+3,pt,orientation.copy(f.rot).multiply(craft.quaternion),.52,1.26,.58)
 }
 // The fleet and traffic draw callbacks have supplied their positions by
 // now. Replay cuts use the same camera transforms, even on a rival's wing.
 function draw(){
  if(!audible()){silence();return}
  proximity=1
  if(external()){
   proximity=1/Math.hypot(1,Math.max(0,eye.distanceTo(pos)-48)/85)
   const drive=Math.max(Math.abs(throttle),sat(speed/490))
   const boost=impulseBoosting()
   const load=drive+(boost?.36:0)+airLoad()*.11
   const drives=ship.wake.drives
   for(const [i,[x,,z,r,y]] of drives.entries())for(const side of [-1,1]){
    const pt=nozzle.set(x*side,y,z+.414*r).applyQuaternion(rot).add(pos)
    const pitch=1.04-.08*fleet[tier].size+.012*side+.16*i
    emit(4*(2*i+(side>0?1:0)),pt,rot,load,pitch,1/Math.sqrt(drives.length))
   }
  }
  for(const [id,v] of voices)if(v.seen!==frame)release(id,v)
 }
 // The cabin rumble is mostly transmitted through the airframe. Keep
 // the original mix inside, and let flybys recede with the replay camera.
 function cabin(name){
  if(!external())return 1
  return proximity*(name==='drive'?.24:name==='rattle'?.12:name==='bass'?.6:.83)
 }
 F.add('thrusters',{rival,traffic,shuttle,draw,cabin,silence})
})()
