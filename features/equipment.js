// The same instrument heads drive the finder display, G, and primary fire.
// Only the location of the survey stake persists between flights.
;(()=>{
 const M=F.modules
 const names=['','Field scanner','Direction finder','Survey beacon']
 const colors=['',cyan,amber,green]
 const outdoors=()=>mode==='field'||mode==='wild'
 const onFoot=()=>outdoors()||mode==='deck'||mode==='ship'
 const surface=()=>M.settlement.surface
 const rigs=[]
 let tool=0,raised=-10,fired=-10,ping=-10,scanTime=-10,scanData=null
 let pin=null,marker=null,confirmUntil=-1,previous=null
 const holding=()=>onFoot()&&dialog!=='cutscene'&&!M.mystery.listening()?tool:0
 const scanning=()=>pilot()&&!inJump()&&scanData&&time-scanTime<5.4
 const armed=()=>confirmUntil>time&&pin&&F.point().distanceToSquared(pin.pos)<5**2
 function place(){
  const {frame,ground}=surface()
  const p=nearWorld,here=F.point()
  if(!outdoors()){notify('Take the beacon outside to mark the terrain',3);return}
  const link=M.settlement.beacon()
  if(link.point){M.settlement.deploy();return}
  if(armed()&&!link.reason){
   if(M.settlement.deploy())clearPin()
   F.save()
   return
  }
  clearPin()
  // Set the stake at arm's reach ahead, so its flare never occupies the
  // player's eye when looking down to inspect a new location.
  const off=here.sub(p.pos),normal=off.clone().normalize()
  const facing=ahead.clone().applyQuaternion(camera.quaternion).projectOnPlane(normal)
  if(facing.lengthSq()<.001)facing.copy(right).applyQuaternion(camera.quaternion).projectOnPlane(normal)
  pin=frame(p,ground(p,off.addScaledVector(facing.normalize(),1.92)))
  if(!link.reason){
   confirmUntil=time+14
   notify('Marked  /  G again to found '+link.name+' · '+link.action+'  /  B to customise',6)
  }else notify('Marked  /  '+link.reason,5)
  F.save()
  bend(492,740,.35,.035)
 }
 function clearPin(){
  if(marker)marker=surface().releaseView(marker)
  pin=null;confirmUntil=-1;F.clearTarget('equipment')
 }
 function stake(f){
  const {tube,light,box,flare,finish,moving,flush}=surface().kit(f)
  tube(0,.63,0,.026,1.66,0x354858)
  tube(0,.29,0,.04,.48,0xdb7c35)
  for(const y of [.91,1.14,1.38])tube(0,y,0,.038,.08,0xffedb5)
  tube(0,1.52,0,.087,.15,0x203841)
  tube(0,1.57,0,.091,.058,0x62ffc4,0,0,1)
  flush()
  box(.19,0,0,.37,.14,.012,0x15836f)
  light(.19,.035,.01,.34,.026,.008,0xb5ffdb)
  const flag=moving(0,1.35,0),glow=flare(0,1.6,0,0x68ffc5,1.36)
  return finish(d=>{
   flag.rotation.y=.3*Math.sin(time*2.7)+.09*Math.sin(time*4.8)
   glow.material.opacity=.52+.43*Math.cos(time*4)
   glow.scale.setScalar(Math.max(1.36,d*.021))
  })
 }
 function direction(){
  const emergency=M.rescue.receiver(),choir=M.mystery.receiver()
  if(choir&&(F.tracking('mystery')||choir.point.distanceToSquared(eye)<120**2))return {...choir,route:M.mystery.tune}
  if(emergency)return {...emergency,route:M.rescue.scan}
  if(choir)return {...choir,route:M.mystery.tune}
  return {point:target.pos,label:target.name,action:'Answer SOS',route:M.rescue.scan}
 }
 function readout(id){
  if(id===1){
   if(!outdoors())return {label:dock?.name||current(),action:'Scan outside'}
   const next=M.expeditions?.readout()
   if(!next)return M.survey.readout()
   const rel=next.point.clone().sub(eye)
   const aligned=rel.length()<=4.5&&rel.normalize().dot(ahead.clone().applyQuaternion(camera.quaternion))>=.924
   return {...next,evidence:true,kind:aligned?'evidence':null}
  }
  if(id===2)return direction()
  const b=M.settlement.beacon()
  if(b.point)return {point:b.point,label:b.name,action:b.action}
  if(!b.reason&&armed())return {point:pin.pos,label:b.name,action:'Found colony'}
  return {label:pin?pin.planet.name+' stake':nearWorld.name,action:outdoors()?'Mark site':'Use outside',point:pin?.pos}
 }
 function pulse(record){
  ping=time
  if(pilot()){
   scanData={...record,planet:nearWorld,altitude:alt,cloud:scene.userData.weather.cloud,wind:scene.userData.weather.wind}
   scanTime=time
   bend(128,389,.77,.024)
   bend(610,825,.27,.024,.015,.74)
  }
 }
 function recallStake(){
  if(!pin){notify('No survey stake  /  Equip 3 outside and place one with G',3);return}
  if(onFoot()&&F.point().distanceToSquared(pin.pos)<5**2){
   clearPin();F.save();notify('Survey stake retrieved',2);return
  }
  F.travel('equipment',pin.planet,pin.pos,pin.planet.name+' stake')
 }
 function toggle(id){
  tool=tool===id?0:id
  raised=time;fired=-10;confirmUntil=-1
  if(tool===1&&outdoors())M.survey.reveal()
  if(tool===0)tone(282)
  else{
   bend(360,420+tool*110,.13,.025)
   bend(510,650+tool*120,.08,.019,.005,.12)
  }
 }
 function use(){
  const id=holding()
  if(!id)return false
  if(time-fired<.26)return true
  fired=time
  if(id===1)M.survey.scan()
  if(id===2){
   const signal=direction()
   signal.route()
   bend(440,760,.17,.025)
  }
  if(id===3)place()
  return true
 }
 function key(code){
  if(M.mystery.listening())return
  // Keep 3 available for cooling even if a held boost just cut out.
  if(code==='Digit3'&&(held('ShiftLeft')||held('ShiftRight'))&&
     (onFoot()||pilot()&&pin&&!guidance&&!boostRequested())){
   recallStake();return true
  }
  if(!onFoot())return
  if(code==='KeyG')return use()
  if(/^Digit[0-3]$/.test(code)){
   toggle(Number(code.at(-1)))
   return true
  }
 }
 function hint(){
  if(M.mystery.listening())return
  if(pilot()&&!guidance&&!dock&&alt>200&&!scanData)
   return {id:'ship-survey',text:'Press I to scan the world from orbit or sample the air above 200 m.'}
  if(!outdoors())return
  if(!tool)return {id:'instruments',text:'1 scanner, 2 direction finder, 3 survey beacon. Press the same key again or 0 to stow. G uses your tool.'}
  if(!locked()&&game.requestPointerLock)return {id:'tool-capture',text:'Click once to capture the mouse and look around. Click again to use your tool. Esc releases the mouse. You can also drag to look and press G to use.'}
  if(tool===1)return {id:'field-scanner',text:'Centre a sample within 14 m or a glider within 940 m. Press G to add a photograph to your journal.'}
  if(tool===2)return {id:'direction-finder',text:'Turn toward the amber pointer. G follows the active signal. N answers a distress call, K tunes the Choir.'}
  if(M.settlement.beacon().point)return {id:'beacon-freight',text:'G sends unsealed construction materials to the settlement. Approach the mast to trade.'}
  return {id:'plant-stake',text:'G places a marker. Shift+3 retrieves it within 5 m or plots a route from afar. At a dry wild landing, G twice starts a settlement.'}
 }

 // Instrument mouldings use millimetres. Round each corner analytically,
 // then bake the enamel, rubber and illuminated inserts into one mesh per
 // moving assembly. The suit lamp remains a readable key on the night side.
 function rig(id){
  const root=new T.Group()
  const paint=[0,0xee753c,0xf5b648,0x39bf9e][id],lit=[0,0x71edff,0xffcb6d,0x80ffc2][id]
  const ink=0x101f2a,seal=0x263645,alloy=0x607786,ivory=0xe6e1d3,glove=0x314251
  const body=new T.ShaderMaterial({
   uniforms:{sun:{value:V()},power:{value:0}},
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec3 pigment;
    attribute float lamp;
    varying vec3 N,V,C;
    varying float lightOn;
    void main(){
     vec4 mv=modelViewMatrix*vec4(position,1.);
     gl_Position=projectionMatrix*mv;
     C=pigment;lightOn=lamp;V=-mv.xyz;N=normalMatrix*normal;
     #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec3 N,V,C;
    varying float lightOn;
    uniform vec3 sun;
    uniform float power;
    void main(){
     #include <logdepthbuf_fragment>
     vec3 n=normalize(N),v=normalize(V),r=reflect(-v,n);
     vec3 key=normalize(vec3(-.84,1.1,.73));
     float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
     float lambert=max(dot(n,key),0.)+.21*max(dot(sun,n),0.);
     vec3 color=C*(.52+.45*lambert+.09*n.y);
     color+=vec3(.18,.31,.44)*edge;
     color+=vec3(.52,.56,.58)*pow(max(0.,dot(r,key)),33.);
     color+=vec3(.23,.27,.33)*smoothstep(.84,.97,r.y);
     if(lightOn>.5)color=C*(1.09+.33*power);
     gl_FragColor=vec4(pow(max(color,vec3(0.)),vec3(2.2)),1.);
     #include <colorspace_fragment>
    }`
  })
  const slab=new T.BoxGeometry(1,1,1,4,4,4),drum=new T.CylinderGeometry(1,1,1,24),bulb=new T.SphereGeometry(.5,16,12)
  const vec=V(),normal=V(),q=Q(),axes=new T.Euler()
  const make=()=>({xyz:[],normal:[],pigment:[],lamp:[],ix:[]})
  let a=make()
  function shape(geo,x,y,z,w,h,d,color,r=0,rx=0,ry=0,rz=0){
   const rgb=new T.Color(color).convertLinearToSRGB()
   q.setFromEuler(axes.set(rx,ry,rz))
   const start=a.xyz.length/3,scale=V(w,h,d)
   const {position,normal:ns}=geo.attributes
   const radius=Math.min(.48*Math.min(w,h,d),r)
   for(let j=0;j<position.count;j++){
    vec.fromBufferAttribute(position,j)
    if(radius){
     for(const k of ['x','y','z']){
      const s=vec[k],inner=scale[k]*.5-radius
      normal[k]=Math.sign(s)*Math.max(0,Math.abs(s)*4-1)
      vec[k]=Math.sign(s)*inner
     }
     normal.normalize()
     vec.addScaledVector(normal,radius)
    }else{
     vec.multiply(scale)
     normal.fromBufferAttribute(ns,j).divide(scale).normalize()
    }
    vec.applyQuaternion(q);normal.applyQuaternion(q)
    a.xyz.push(vec.x+x,vec.y+y,vec.z+z)
    a.normal.push(normal.x,normal.y,normal.z)
    a.pigment.push(rgb.r,rgb.g,rgb.b)
    a.lamp.push(color===lit?1:0)
   }
   for(const i of geo.index.array)a.ix.push(i+start)
  }
  const box=(...args)=>shape(slab,...args)
  const oval=(x,y,z,w,h,d,c,rz=0)=>shape(bulb,x,y,z,w,h,d,c,0,0,0,rz)
  const screw=(x,y,z,r,h,c)=>shape(drum,x,y,z,r,h,r,c,0,PI/2)
  function flush(x=0,y=0,z=0){
   const geometry=new T.BufferGeometry()
   for(const [key,data] of Object.entries({position:a.xyz,normal:a.normal,pigment:a.pigment,lamp:a.lamp})){
    geometry.setAttribute(key,new T.Float32BufferAttribute(data,key==='lamp'?1:3))
   }
   geometry.setIndex(a.ix);a=make()
   const part=new T.Mesh(geometry,body)
   part.position.set(x,y,z);root.add(part)
   return part
  }
  // Wrist seal, tapered cuff and folded fingers behind the grip.
  box(55,-154,3,111,135,105,ivory,25,-.28,0,.5)
  box(40,-126,14,115,23,111,ink,8,-.28,0,.5)
  box(34,-116,13,116,14,112,paint,6,-.28,0,.5)
  oval(26,-91,10,117,127,99,glove,.38)
  box(-1,-101,-5,55,112,57,ink,17)
  for(let j=0;j<3;j++){
   const y=-78-21*j
   box(-22,y,11,53-j*3,24,44,ink,11,0,0,-.12)
   box(-24,y+1,19,49-j*3,19,36,glove,9,0,0,-.12)
   box(-36,y+3,36,16,14,5,alloy,3,0,0,-.12)
  }
  // Recessed display, elastomer bumpers, ceramic sides and live pin lights.
  box(0,-2,-7,171,140,51,seal,16)
  box(0,0,4,169,134,41,ivory,12)
  box(0,0,18,161,123,24,ink,11)
  box(0,7,28,140,92,9,alloy,4)
  box(0,7,31,136,88,7,seal,3)
  for(const s of [-1,1]){
   box(79*s,-1,12,16,115,34,paint,6)
   for(const t of [-1,1]){
    box(75*s,55*t,5,28,31,52,seal,11)
    screw(75*s,55*t,31,4.2,2,ink)
    screw(75*s,55*t,32,3,1.7,alloy)
    box(75*s,55*t,32.96,4.6,.94,.52,ink,.18,0,0,-.48*s)
   }
   for(let k=0;k<5;k++)box(83*s,-23+k*11,26,8,5,7,seal,2)
  }
  box(-35,-49,29,53,11,7,seal,2)
  for(let j=0;j<6;j++)box(-55+j*8,-49,32,5,5,3,j===5?alloy:lit,1)
  for(let j=0;j<3;j++)box(2+j*9,-49,30,4,9,4,alloy,1,0,0,-.36)
  box(49,-49,31,36,15,7,paint,3)
  box(49,-49,35,22,3,2,lit,.8)
  box(0,58,8,84,17,38,seal,5)
  box(0,58,28,50,3,3,lit,1)
  if(id===1){
   for(const s of [-1,1]){
    box(s*47,67,-8,35,21,34,paint,6)
    box(s*47,70,7,17,5,8,lit,2)
   }
  }else if(id===2){
   box(0,67,-9,45,19,35,paint,6)
   screw(0,74,7,12,10,ink)
   screw(0,74,13,6,3,lit)
  }else{
   box(0,70,-8,60,8,29,ink,3)
   box(0,74,-8,57,4,24,lit,2)
  }
  flush()
  // The thumb depresses the large orange shutter on each reading.
  oval(67,-77,43,47,83,45,ink,.69)
  box(56,-63,47,40,59,43,glove,19,0,0,.7)
  box(48,-56,64,27,25,11,alloy,5,0,0,.7)
  for(let j=0;j<3;j++)box(55+j*5,-71-j*5,65,21,2.4,6,ink,1,0,0,.72)
  const thumb=flush()
  const head=[]
  if(id===1){
   box(0,0,0,57,35,46,ink,9)
   box(0,0,5,50,30,44,alloy,8)
   box(0,1,25,39,19,10,seal,4)
   for(const s of [-1,1]){
    screw(s*9,1,30,7,2,ink)
    screw(s*9,1,31,4.2,2,lit)
   }
   box(0,16,1,31,4,29,ivory,1)
   head.push(flush(0,72,-12))
  }else if(id===2){
   for(const s of [-1,1]){
    box(0,34,0,7,72,8,seal,3)
    box(0,64,0,9,28,10,alloy,3)
    box(0,78,0,10,5,11,lit,2)
    for(let i=0;i<3;i++)box(0,24+i*12,0,18+6*i,4,6,ivory,2)
    head.push(flush(s*20,67,-10))
   }
  }else{
   box(0,21,0,19,43,18,lit,5)
   for(const s of [-1,1]){
    box(s*19,19,0,12,38,29,alloy,4)
    box(s*19,29,0,13,9,30,paint,3)
   }
   box(0,43,0,44,9,25,ink,4)
   box(0,48,0,22,5,15,lit,2)
   head.push(flush(0,68,-7))
  }
  slab.dispose();drum.dispose();bulb.dispose()
  const screen=makeScreen(512,320)
  const face=new T.Mesh(new T.PlaneGeometry(128,80),new T.MeshBasicMaterial({map:screen,toneMapped:false}))
  face.position.set(0,7,35);root.add(face)
  root.visible=false;camera.add(root)
  return {root,head,thumb,screen,body,refresh:-1}
 }
 // A direction in camera space is shared by the glass needle and the
 // helmet reticle. A contact behind the pilot stays on the outer edge.
 function bearing(point){
  if(!point)return
  const p=point.clone().sub(eye).applyQuaternion(camera.quaternion.clone().invert())
  return {d:p.length(),angle:Math.atan2(p.x,-p.z),slope:Math.atan2(p.y,Math.hypot(p.x,p.z))}
 }
 function display(r,id,info,aim){
  const c=r.screen.image.getContext('2d'),tint=colors[id]
  function label(value,x,y,sz,color=tint,align='left',max=480){
   text(c,value,x,y,Math.min(sz,max/(value.length*.62)),color,align,true)
  }
  rect(c,0,0,512,320,'#05161f')
  for(let i=12;i<512;i+=27)line(c,i,58,i,238,'#103140',1.6)
  for(let i=68;i<245;i+=27)line(c,0,i,512,i,'#103140',1.6)
  rect(c,0,0,512,54,tint)
  label('0'+id+'  '+names[id].toUpperCase(),17,29,30,'#061924')
  for(let i=0;i<4;i++)rect(c,434+i*16,33-i*5,10,9+i*5,'#123844')
  const x=111,y=151,angle=aim?.angle||0
  const blocker=id!==1&&aim&&planetBlocker(eye,info.point)
  for(const radius of [37,73])arc(c,x,y,radius,'#326673',2)
  for(let i=0;i<24;i++){
   const a=i*PI/12
   line(c,x+Math.sin(a)*74,y+Math.cos(a)*74,x+Math.sin(a)*82,y+Math.cos(a)*82,i%6===0?tint:'#57a1af',3)
  }
  if(id===1){
   const sweep=motion?time*1.72:1.9
   for(let j=0;j<20;j++){
    const a=sweep-j*.037
    line(c,x,y,x+72*Math.cos(a),y+72*Math.sin(a),tint+Math.floor(230-j*11).toString(16).padStart(2,'0'),3)
   }
   for(const p of info.evidence?[info]:M.survey.pois()){
    const b=bearing(p.point),length=clamp(b.d*3.97,10,69)
    arc(c,x+Math.sin(b.angle)*length,y-Math.cos(b.angle)*length,4,tint,6)
   }
  }else if(blocker){
   blockedIcon(c,x,y,45)
  }else if(aim){
   c.save();c.translate(x,y);c.rotate(angle)
   poly(c,[[0,-70],[-22,25],[0,9],[22,25]],tint)
   poly(c,[[0,-55],[0,0],[13,13]],'#184352')
   c.restore()
  }else{
   const r=24+10*Math.sin(4*time)
   for(let k=0;k<4;k++)arc(c,x,y,r+17,tint,5,k*PI/2+.24,(k+1)*PI/2-.24)
   arc(c,x,y,6,tint,9)
  }
  label(info.label.toUpperCase(),218,99,37,white,'left',277)
  label(aim?range(aim.d):nearWorld.biome.toUpperCase(),218,153,41,tint,'left',276)
  const detail=id===1?(info.kind?'TARGET LOCK':'SEEKING'):aim?Math.round(Math.abs(angle)*180/PI)+'° '+(angle<0?'LEFT':'RIGHT'):'READY'
  if(blocker)label('BEHIND '+blocker.name.toUpperCase(),218,206,27,blockedInk,'left',277)
  else label(detail,218,206,27,aim&&Math.abs(angle)>.2?white:tint)
  rect(c,0,245,512,75,'#10303b')
  rect(c,17,257,50,50,tint)
  label('G',42,285,38,'#061924','center')
  label(info.action.toUpperCase(),87,285,38,tint,'left',404)
  r.screen.needsUpdate=true
 }
 function draw(){
  if(pin&&eye.distanceToSquared(pin.pos)<2800**2){
   if(!marker)marker=stake(pin)
   marker.draw(eye.distanceTo(pin.pos))
  }else if(marker)marker=surface().releaseView(marker)
  if(previous)previous.root.visible=false
  if(!onFoot()){tool=0;confirmUntil=-1}
  const id=holding()
  if(!id)return
  const r=rigs[id]||(rigs[id]=rig(id))
  previous=r
  r.root.visible=true
  const age=time-raised,up=motion?1-sat(age/.35):0
  const tap=motion?Math.sin(PI*sat((time-fired)/.38)):0
  const sway=motion?Math.sin(time*1.74)*.002+bob*.004:0
  const half=Math.tan(camera.fov*PI/360)*.445
  const x=half*Math.min(1.2,camera.aspect*.574)
  const size=Math.min(1,(camera.aspect*half)/.315)
  r.root.position.set(x+sway,-half*.49-.31*up*up+sway+.012*tap,-.445+.026*tap)
  r.root.scale.setScalar(size*.001)
  r.root.rotation.set(-.26+up*.9+.11*tap,-Math.atan2(x,.445)+.04,-.075-.31*up+sway*3,'YXZ')
  r.body.uniforms.sun.value.copy(sunDir).applyQuaternion(camera.quaternion.clone().invert())
  r.body.uniforms.power.value=tap
  r.thumb.position.set(-5*tap,4*tap,-3*tap)
  if(id===1)r.head[0].position.y=65+(1-up)*14+tap*8
  if(id===2)r.head.forEach((head,j)=>head.rotation.z=(j?-1:1)*(.46+up*1.04+tap*.22))
  if(id===3)r.head[0].position.y=29+(1-up)*42+tap*9
  if(time>r.refresh||age<.1||time-fired<.1){
   const info=readout(id)
   display(r,id,info,bearing(info.point))
   r.refresh=time+.06
  }
 }
 function hud(c,u){
  if(pin&&!inJump()&&eye.distanceToSquared(pin.pos)<1000**2&&(!pilot()||!F.tracking('equipment')))
   F.mark('stake',pin.pos,'Survey stake',green)
  if(scanning()&&!lookingAside())shipScope(c,u)
  const id=holding()
  if(!id)return
  const task=id===1&&M.expeditions?.readout()
  const lock=task&&task.point.distanceToSquared(eye)<=4.5**2
  const color=lock?(readout(1).kind?green:amber):colors[id],t=sat((time-Math.max(ping,fired))/1.08)
  const r=(26+8*Math.sin(PI*t))*u
  for(let j=0;j<4;j++)arc(c,W/2,H/2,r,color,1.8,j*PI/2+.42,(j+1)*PI/2-.42)
  if(t<1&&motion){
   c.save();c.globalAlpha=(1-t)*.65
   arc(c,W/2,H/2,r+t*H*.37,color,1.25)
   c.restore()
  }
  if(id!==2&&!lock)return
  const p=lock?task.point:direction().point,b=bearing(p)
  if(!b)return
  if(!lock&&planetBlocker(eye,p)){
   blockedIcon(c,W/2,H/2-51*u,11*u)
   return
  }
  if(lock){
   const projected=p.clone().sub(eye).project(camera)
   if(Math.abs(b.angle)<PI/2&&Math.abs(projected.x)<.95&&Math.abs(projected.y)<.94){
    const x=(1+projected.x)*W/2,y=(1-projected.y)*H/2
    for(let j=0;j<4;j++)arc(c,x,y,10*u,color,2,j*PI/2+.24,(j+1)*PI/2-.24)
   }
  }
  const roll=Math.atan2(-b.slope,b.angle)
  c.save();c.translate(W/2,H/2);c.rotate(roll)
  c.scale(u,u)
  if(Math.abs(b.angle)+Math.abs(b.slope)>.068)poly(c,[[58,0],[45,-8],[48,0],[45,8]],color)
  c.restore()
 }
 // Project a graticule around the ship's subpoint, with the local horizon
 // at the limb. The scan sweeps the physical sphere from pole to pole.
 function shipScope(c,u){
  const data=scanData,age=time-scanTime,planet=data.planet
  const top=F.modules.objectives.bounds.bottom+10
  const size=Math.min(W/1000,H/640,u,Math.max(.4,(H-top-52*u)/280))
  const normal=eye.clone().sub(planet.pos).normalize()
  const e=V(normal.z,0,-normal.x).normalize()
  if(e.lengthSq()<.5)e.set(1,0,0)
  const n=V().crossVectors(normal,e)
  const origin=Math.atan2(normal.x,normal.z)
  const radius=79,sweep=motion?sat(age/3.2):.5
  c.save()
  c.globalAlpha=sat(age*5)*sat((5.4-age)*1.8)
  c.translate(138*size,Math.max(H*.435,top+139*size));c.scale(size,size)
  rect(c,-114,-139,231,280,'#041522d9')
  rect(c,-114,-139,3,280,cyan)
  text(c,'I  /  SHIP SURVEY',0,-119,14,cyan,'center',true)
  const layer=data.kind==='orbit'?planet.stations+' IN ORBIT  ·  '+planet.outposts+' ON LAND':planet.name.toUpperCase()+'   ·   '+planet.biome.toUpperCase()
  text(c,layer,0,-98,Math.min(14,296/layer.length),white,'center')
  const p=V()
  const drawPath=(lat,lon,da,db,count,color,weight)=>{
   let prev=false
   c.beginPath()
   for(let j=0;j<=count;j++,lat+=da,lon+=db){
    p.set(Math.cos(lat)*Math.sin(lon),Math.sin(lat),Math.cos(lat)*Math.cos(lon))
    const x=radius*p.dot(e),y=-radius*p.dot(n)
    if(p.dot(normal)<-.005){prev=false;continue}
    if(prev)c.lineTo(x,y)
    else c.moveTo(x,y)
    prev=true
   }
   c.strokeStyle=color;c.lineWidth=weight;c.stroke()
  }
  for(let k=-5;k<=5;k++)drawPath(k*PI/12,0,0,TAU/64,64,'#29617a',1)
  for(let k=0;k<24;k++)drawPath(-PI/2,k*PI/12,PI/36,0,36,'#347287',1)
  drawPath(-PI/2,origin+(sweep-.5)*PI,PI/52,0,52,cyan,2.4)
  arc(c,0,0,radius,cyan,1.2)
  for(let k=0;k<4;k++)arc(c,0,0,radius+4,cyan,2,k*PI/2+.31,(k+1)*PI/2-.31)
  arc(c,0,0,5,green,2);arc(c,0,0,1.7,green,2)
  text(c,data.label.toUpperCase(),0,101,Math.min(17,307/data.label.length),green,'center')
  const detail=data.altitude>=atmosphereTop?'RADIUS  '+money(planet.radius/1000)+' KM':Math.round(data.wind)+' M/S   ·   CLOUD '+Math.round(data.cloud*100)+'%'
  text(c,detail,0,122,12,white,'center',true)
  c.restore()
 }
 F.add('equipment',{
  held:holding,armed,use,hint,key,draw,hud,pulse,scanning:()=>!!scanning(),
  init(s){if(s?.pin)pin=surface().decode(s.pin.planet,s.pin.xyz)},
  state(){return {pin:pin?{planet:pin.planet.id,xyz:pin.offset.toArray()}:null}},
  pois(){return pin?[{id:'survey-stake',point:pin.pos.clone().addScaledVector(pin.normal,1.4),kind:'equipment',label:'Survey stake'}]:[]},
  status(){
   const id=holding()
   if(!id)return
   const info=readout(id)
   return names[id]+' · G '+info.action.toLowerCase()+' · '+id+' stow'+(id===3&&pin?' · Shift+3 stake':'')
  }
 })
})()
