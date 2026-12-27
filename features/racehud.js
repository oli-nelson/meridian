// Grand Prix instruments replace the normal destination brief. Keep the
// centre of the canopy clear for the gate and the ships on the racing line.
;(()=>{
 const panel='#041320e6',muted='#a3bfce',lapInk='#d9aeff'
 function order(c,r,clock,compact){
  const grid=r.grid,rows=grid.rivals.slice().sort((a,b)=>
   (a.finish??Infinity)-(b.finish??Infinity)||b.progress-a.progress)
  rows.splice(grid.place-1,0,{name:'You',color:amber})
  const width=166
  const bottom=compact?62:189
  poly(c,[[0,0],[width,0],[width,bottom-10],[width-10,bottom],[0,bottom]],panel,'#95e4fa60')
  rect(c,0,0,3,35,amber)
  text(c,'P'+grid.place,14,20,29,white)
  text(c,'/ '+rows.length,50,21,15,muted,'left',true)
  text(c,'POS',151,20,13,cyan,'right',true)
  text(c,clock(r.elapsed),14,47,19,white,'left',true)
  text(c,'RACE',151,47,12,muted,'right',true)
  if(compact)return
  for(const [i,p] of rows.entries()){
   const me=p.name==='You',y=79+i*23
   if(me)rect(c,4,y-10,width-9,21,'#ffb05223')
   text(c,pad(i+1),14,y,12,me?amber:muted,'left',true)
   rect(c,39,y-6,3,12,p.color)
   text(c,p.name.toUpperCase(),51,y+1,17,me?amber:white)
   if(p.finish!==null&&!me)text(c,'FIN',152,y,11,green,'right',true)
  }
 }
 function course(c,track,r,clock,lap){
  const i=r.splits.length,g=track.gates[i],finish=i===track.gates.length-1
  const warp=inJump(),exit=warp&&guidance.remaining<3.2
  const name=warp?(exit?(g.phase==='station'?'GRID IN ':'DIVE IN ')+Math.ceil(guidance.remaining):'SLIPSTREAM'):
   finish?'FINISH':lap.gate===lap.size?'LAP LINE':g.phase==='warp'?'WARP GATE':
   g.phase==='pass'?'MOUNTAIN PASS':g.phase==='entry'?'PLANET DIVE':'STATION RUN'
  const color=exit||finish?green:warp||g.phase==='warp'?cyan:lap.gate===lap.size?lapInk:amber
  // Older recordings have one point-to-point run without per-gate worlds.
  const planet=g.planet||(warp||i>track.warpIndex?track.destination:track.p)
  const inset=lap.total>1?30:0,h=95+inset
  poly(c,[[-214,0],[0,0],[0,h],[-204,h],[-214,h-10]],panel,'#95e4fa60')
  rect(c,-3,0,3,35,color)
  if(inset){
   text(c,'LAP '+lap.number+' / '+lap.total,-198,17,17,lap.number===lap.total?green:amber,'left',true)
   text(c,clock(lap.elapsed),-16,17,17,white,'right',true)
   line(c,-198,32,-16,32,'#415166')
   c.translate(0,inset)
  }
  text(c,planet.name.toUpperCase(),-198,17,13,cyan,'left',true)
  text(c,'GATE '+pad(lap.gate)+' / '+lap.size,-16,17,13,muted,'right',true)
  text(c,name,-198,42,23,white)
  const fill=(lap.gate-1+(warp?guidance.progress:0))/lap.size
  rect(c,-198,58,182,3,'#415166')
  rect(c,-198,58,182*fill,3,color)
  text(c,warp?'EXIT':g.phase==='warp'?'HOLD W':'NEXT',-198,77,12,color,'left',true)
  text(c,transitRange(pos.distanceTo(g.pos)),-16,77,15,white,'right',true)
 }
 function lights(c,r,x,y){
  const {lightStage,lights:span,lightStep}=F.modules.grandprix
  const left=lightStage(r.countdown,r.lightStep)
  c.save();c.translate(x,y)
  c.globalAlpha=left?1:sat((1.06-r.elapsed)*4)
  rect(c,-111,-29,222,59,panel)
  for(let i=0;i<3;i++){
   const lit=i<=3-left,ink=!left?green:lit?'#ff7b5e':'#425966'
   arc(c,45*(i-1),-10,8,ink,4)
   if(lit)arc(c,45*(i-1),-10,4,ink,7)
  }
  if(left===4){
   const fill=sat((span-r.countdown)/(span-3*lightStep))
   rect(c,-111,28,222*fill,2,amber)
   text(c,held('KeyW')?'THROTTLE READY':'GET READY  /  HOLD W',0,15,16,amber,'center',true)
  }else text(c,left?'HOLD W  /  '+left:'GO',0,15,17,left?white:green,'center',true)
  c.restore()
 }
 function stream(c,g,x,y){
  c.save();c.translate(x,y)
  const speed=Math.round(g.boost*45),ink=speed>=30?amber:cyan
  // The dot follows the player's actual lane, the blue ring the current.
  // Mapping the full width keeps both visible at maximum deflection.
  rect(c,-83,-64,166,146,panel)
  const dx=g.current.x*48,dy=-g.current.y*48
  arc(c,0,0,50,'#5992a388',1.5)
  line(c,-50,0,50,0,'#72b0ba42');line(c,0,-50,0,50,'#72b0ba42')
  arc(c,dx,dy,13,ink,2.5)
  arc(c,g.lane.x*48,-g.lane.y*48,3,white,5)
  text(c,'FLOW  +'+speed+'%',0,66,15,ink,'center',true)
  c.restore()
 }
 // The marker follows the drive clock, including coasting and replay cuts.
 // Draw a partial parabola so the tip reaches periapsis at peak boost.
 function slingshot(c,g,y){
  const planet=g.race?.flyby,dt=g.travel-g.flybyTime
  if(!planet||!Number.isFinite(dt)||dt< -6||dt>4)return
  const gain=sat(g.sling||0),pct=Math.round(gain*30)
  const ink=pct?amber:dt<0?cyan:green
  const eta=-dt/(Math.max(.2,g.factor)*(g.thrust||1))
  const status=dt<0?(g.factor<.2?'HOLD W':'T−'+eta.toFixed(1)+'s'):pct===30?'PEAK':'EXIT'
  c.save();c.translate(23,y)
  c.globalAlpha=sat((dt+6)*3)*sat((4-dt)*2)
  poly(c,[[0,0],[166,0],[166,90],[156,100],[0,100]],panel,'#95e4fa60')
  rect(c,0,0,3,28,ink)
  text(c,'SLINGSHOT',14,16,13,ink,'left',true)
  text(c,status,151,16,12,ink,'right',true)
  text(c,planet.name.toUpperCase(),151,42,16,white,'right',true)
  text(c,pct?'+'+pct+'%':dt>=0?'CLEAR':'INBOUND',151,68,pct?26:16,ink,'right',true)
  rect(c,83,85,68,3,'#415166')
  rect(c,83,85,68*gain,3,ink)
  c.translate(40,57);c.rotate(-.43)
  const globe=c.createRadialGradient(-6,-7,1,-2,-2,16)
  globe.addColorStop(0,white);globe.addColorStop(.33,planet.tint);globe.addColorStop(1,'#0c2940')
  c.beginPath();c.arc(0,0,13,0,TAU);c.fillStyle=globe;c.fill()
  arc(c,0,0,13,planet.tint,1)
  const k=Math.atan(dt*.58)/Math.atan((dt<0?6:4)*.58)
  const x=30*k,z=45*k*k-21
  c.beginPath();c.moveTo(-30,24);c.quadraticCurveTo(0,-66,30,24)
  c.strokeStyle='#52839a';c.lineWidth=1.5;c.stroke()
  c.beginPath();c.moveTo(-30,24);c.quadraticCurveTo(15*(k-1),-21-45*k,x,z)
  c.strokeStyle=ink;c.lineWidth=2+gain;c.stroke()
  c.translate(x,z);c.rotate(Math.atan(3*k))
  poly(c,[[7,0],[-5,5],[-3,0],[-5,-5]],white,'#082036')
  c.restore()
 }
 // The boresight points where the nose is aimed. During a slide, project
 // the real velocity onto the same windscreen as the approaching gate.
 function flightPath(c,inverse,f){
  if(orbit.active||lookingAside()||F.modules.capture?.isDolly())return
  const v=vel.clone().applyQuaternion(inverse)
  if(v.z>=-120)return
  const x=-v.x*f/v.z,y=v.y*f/v.z
  const offset=Math.hypot(x,y)/scale
  // Keep the marker visible on long orbital slides. Fade only when
  // it overlaps the sight or leaves the edge of the canopy.
  const edge=Math.min(W/2-Math.abs(x),H/2-Math.abs(y))/scale
  const opacity=sat((offset-23)/24)*sat((edge-10)/26)
  if(!opacity)return
  c.save();c.translate(W/2+x,H/2+y);c.scale(scale,scale)
  c.globalAlpha=opacity
  c.beginPath();c.arc(0,0,6,0,TAU)
  c.moveTo(-14,0);c.lineTo(-6,0);c.moveTo(6,0);c.lineTo(14,0)
  c.moveTo(0,-6);c.lineTo(0,-11)
  c.lineWidth=4;c.strokeStyle='#002a30ce';c.stroke()
  c.lineWidth=2;c.strokeStyle=green;c.stroke()
  c.restore()
 }
 function overlay(c,u,track,r,clock){
  const s=Math.min(u,W/700,H/490),w=W/s,h=H/s
  const i=r.splits.length,g=track.gates[i]
  if(!g)return
  const size=track.lapSize||track.gates.length,start=i-i%size
  const lap={size,total:track.laps||1,number:1+start/size,gate:i-start+1,
   elapsed:r.elapsed-(start?r.splits[start-1]:0)}
  c.save();c.scale(s,s)
  const y=70*u/s
  c.save();c.translate(23,y);order(c,r,clock,h<595);c.restore()
  c.save();c.translate(w-23,y);course(c,track,r,clock,lap);c.restore()
  if(r.countdown||r.elapsed<1.06)lights(c,r,w/2,y+38)
  else{
   let hint='',color=white
   if(r.miss||r.wide){hint=r.miss?'GATE MISSED':'OFF COURSE';color=blockedInk}
   else if(time-r.resetAt<1.4){hint='BACK ON COURSE';color=cyan}
   else if(inJump()){
    slingshot(c,guidance,y+(h<595?72:199))
    if(guidance.remaining<=2.8){
     hint=g.phase==='station'?'GRID  /  MANUAL CONTROL':'DIVE  /  MANUAL CONTROL';color=amber
    }
    else{
     stream(c,guidance,w-106,y+(lap.total>1?197:167))
     if(guidance.clock<6)hint='HOLD W  ·  STEER INTO THE RING'
    }
   }else if(g.phase==='warp'){
    const destination=track.gates[i+1]?.planet||track.destination
    hint='FLY THROUGH  ·  WARP TO '+destination.name.toUpperCase();color=cyan
   }else if(i===track.gates.length-1){hint='FINISH';color=green}
   else if(lap.gate===size){hint='CROSS THE LAP LINE';color=lapInk}
   else if(start&&lap.elapsed<2.6){
    const last=r.splits[start-1]-(start>size?r.splits[start-size-1]:0)
    hint=(lap.number===lap.total?'FINAL LAP':'LAP '+lap.number)+'  ·  LAST '+clock(last)
    color=green
   }else if(lap.gate===1)hint='ARROWS TO STEER  ·  SHIFT TO BOOST'
   else if(track.gates[i-2]?.phase==='warp')hint='MANUAL FLIGHT'
   if(hint){
    const wide=Math.min(314,w-500)
    rect(c,w/2-wide/2,y+10,wide,29,panel)
    text(c,hint,w/2,y+25,Math.min(14,(wide-12)/(hint.length*.61)),color,'center',true)
   }
  }
  c.restore()
  if(!inJump()){
   const inverse=camera.quaternion.clone().invert(),t=g.pos.clone().sub(eye).applyQuaternion(inverse)
   const f=H/(2*Math.tan(camera.fov*PI/360))
   flightPath(c,inverse,f)
   if(t.z>=0||Math.abs(t.x*f)>-t.z*W*.43||Math.abs(t.y*f)>-t.z*H*.38)edgeBeacon(c,t,false)
  }
 }
 F.add('racehud',{overlay})
})()
