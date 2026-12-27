// The race rig sits on the existing head spring or chase boom. Measure
// loads from the hull pose so a replay needs no extra physics or inputs.
;(()=>{
 const last=Q(),delta=Q(),shift=V(),tilt=new T.Euler(0,0,0,'YXZ')
 let engine,previousSpeed,wasWarp,lastReset
 let lens,rumble,bank,lift,surge,fade
 const ease=n=>{const x=sat(n);return x*x*(3-2*x)}

 // moveHead includes this offset in its single projection update.
 function widen(dt){
  const race=F.modules.races,drive=race.engine()
  if(!drive||!motion||!pilot()||dock||race.countdown()||F.modules.capture?.isDolly()){
   engine=null
   return 0
  }
  const warp=inJump(),reset=race.resetAt()
  const cut=engine!==drive||lastReset!==reset
  const continuous=!cut&&warp===wasWarp&&dt>0
  const rush=warp?guidance.stress:sat((speed-35)/850)
  // The dive can be fast enough to feel the air well above cloud level.
  const dive=warp?0:sat((speed-850)/2950)*sat((66000-alt)/29500)
  const boost=warp?guidance.boost:Number(impulseBoosting())
  const pull=warp?guidance.surge:continuous?clamp((speed-previousSpeed)/(Math.max(900,speed)*dt),-1,1):0
  let turnX=0,turnY=0
  if(continuous&&!warp){
   delta.copy(last).invert().multiply(rot)
   const rate=(delta.w<0?-2:2)/dt
   turnX=clamp(delta.x*rate,-1,1)
   turnY=clamp((delta.y+.32*delta.z)*rate,-1,1)
  }
  last.copy(rot);previousSpeed=speed;wasWarp=warp;lastReset=reset;engine=drive
  if(cut)lens=rumble=bank=lift=surge=0
  // Direct cuts into a recorded race start with the correct lens. A
  // marshal reset, by contrast, gives the pilot a moment to reorient.
  const settle=cut?1:1-Math.exp(-dt*11)
  bank+=(rush*turnY-bank)*settle
  lift+=(rush*turnX-lift)*settle
  surge+=(pull-surge)*settle
  const load=(warp?.42:.76)*rush+.27*dive+.18*boost*rush+.18*Math.abs(pull)+.19*Math.hypot(bank,lift)
  rumble+=(load-rumble)*settle
  fade=reset==null?1:ease((time-reset)/.55)
  const finish=race.finishGate()
  if(!warp&&finish){
   // Ease out over the final half second without altering free flight.
   const distance=shift.subVectors(pos,finish.pos).length()
   fade*=ease((distance-210)/470)
  }
  const fov=(warp?.85:2.85)*rush+.96*dive+.63*boost*rush+(warp?3.5*(guidance.sling||0):0)
  lens+=(fov-lens)*(cut?1:1-Math.exp(-dt*4.8))
  return fade*lens
 }

 // After the camera settles, before projecting the tunnel, hull and HUD.
 // Use simulation time for the vibration and roll off harmonics above
 // the sampled frame rate, including during sped-up replay footage.
 function apply(dt){
  if(!engine||!fade)return
  const t=time,s=Math.sin,slow=ease((.49-5.8*dt)*6),mid=ease((.49-9*dt)*6),fast=ease((.49-14*dt)*6)
  const wave=s(t*2.7),vibration=rumble*(.83+.17*s(7.4*t+wave))
  const x=vibration*(slow*.51*s(27*t+1+wave)+mid*.29*s(47*t+2)+fast*.2*s(79*t+.7))
  const y=vibration*(slow*.48*s(36*t+.7*wave)+mid*.31*s(56*t)+fast*.21*s(87*t+1))
  const z=vibration*(slow*.61*s(33*t+2)+fast*.39*s(71*t+wave))
  const chase=orbit.active,weight=fade*(chase?.65:lookingAside()?.46:1)
  // Let the instrument panel shake against a steadier horizon. In chase
  // view the longer camera arm needs more travel and less angular noise.
  shift.set(.010*x+.012*bank,.014*y-.010*lift,.014*z+.022*surge)
  eye.add(shift.multiplyScalar(weight*(chase?9:1)).applyQuaternion(camera.quaternion))
  tilt.set(weight*(.005*y-.003*surge),weight*.004*z,weight*(.007*x+.011*bank))
  camera.quaternion.multiply(delta.setFromEuler(tilt))
 }
 F.add('racefeel',{widen,apply})
})()
