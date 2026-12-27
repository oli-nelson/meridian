// Three independent transmissions. A migrated captain can meet the Loom
// without replaying either of the chapters before it.
;(()=>{
 const M=F.modules
 const chapters=[4,7,10],titles=['The Sleeper','The Mouth','The Loom']
 const places=[],done=[false,false,false],limit=3600
 let choice='',paid=0,escaped=false,session=null,arrival=-1
 const city=()=>planets.at(-1).hub
 function state(){
  return {step:done.lastIndexOf(true)+1,choice,done:done.slice(),paid,escaped}
 }
 function index(){
  const s=M.story.state()
  return s.paused||s.complete||!M.story.relayReady(s.chapter)?-1:chapters.indexOf(s.chapter)
 }
 function current(){
  const i=index()
  return done[i]?null:places[i]
 }
 function init(data){
  const worlds=[planets[1],planets.at(-1),planets[0]]
  for(const [i,p] of worlds.entries()){
   const st=ports.find(s=>!s.ground&&!s.orbit&&s.planet===p)
   const f={i,planet:p,st,pos:V(),rot:Q(),rig:null}
   places.push(f);update(f)
   done[i]=data?.done?!!data.done[i]:Number.isInteger(data?.step)&&data.step>i
  }
  if(['city','ship'].includes(data?.choice))choice=data.choice
  if(choice==='city'&&Number.isInteger(data?.paid))paid=clamp(data.paid,0,620)
  escaped=!!data?.escaped
 }
 function update(f){
  // Libration around a fixed point above the exchange, safely off the
  // inbound lane. Face its transit gate, including at the legacy berths.
  const a=orbitalClock*.004+f.i*2.08
  const side=f.i===1?1:-1
  f.pos.copy(world(f.st,side*(1180+107*Math.cos(a)),118+161*Math.sin(a),853+136*Math.sin(a*.78)))
  f.rot.copy(aim(f.pos.clone().sub(world(f.st,0,250,-1120)),f.st.normal))
 }
 const near=f=>f&&pos.distanceToSquared(f.pos)<=limit**2
 const manual=()=>pilot()&&!dock&&!guidance&&!seatAction
 function goal(){
  const f=current()
  if(!f)return null
  const details=[
   'Wake the buried eye. Trace each singing light with your sight, or press I again to steady the receiver.',
   'A dark pulse threatens '+city().name+'. Choose which grid to shield and thrust clear of its shadow.',
   'Three loose strands. Send a pulse when the travelling needle crosses each bright window.'
  ]
  return {label:titles[f.i]+' · '+f.planet.name,detail:'Plot '+f.st.name+'. In manual flight within 3.6 km of the relic, press I. '+details[f.i]}
 }
 function plot(){
  const f=current()
  if(!f)return false
  if(mode==='eva'||guidance){notify('Return to manual control to plot the exchange',3);return true}
  route(f.st,[],'relays')
  if(near(f))notify(titles[f.i]+'  /  '+(dock?'Launch with F, then scan with I':'Brake with X, then scan with I'),4)
  else notify(f.st.name+'  /  '+f.planet.name+'  ·  Scan the relic on arrival',4)
  F.save()
  return true
 }
 function hint(){
  const f=current()
  if(!f||!near(f)||!manual())return
  const detail=[
   'Track the light with your sight. Press I again if you lose the signal.',
   choice?'Hold W or S to get clear of the pulse.':'1 shields the city at your expense. 2 protects your ship and leaves the grid dark.',
   'When the moving needle enters the lit section, press I. Three pulses will bind the strands.'
  ]
  return {id:'relic-'+f.i+(session?'-active':''),text:session?detail[f.i]:'Press X to brake and I to listen to '+titles[f.i]+'.'}
 }

 // Scanner controls and bridge instruments. A session is transient until
 // a decision or a completion. There is no cost for leaving and returning.
 const resonators=[[-456,-157,136],[0,404,138],[456,-157,136]]
 const notePoint=(f,i)=>world(f,...resonators[i])
 function contact(f){
  if(session?.i===0&&session.count<3)return notePoint(f,session.count)
  return f.pos
 }
 function sight(f){
  const ray=contact(f).clone().sub(eye).normalize()
  return ray.dot(ahead.clone().applyQuaternion(camera.quaternion))
 }
 function beat(){
  const s=session
  const x=.5-.5*Math.cos(s.clock*2.39)
  const target=[.7,.32,.58][s.count]||.5
  const half=Math.min(.52,.165+s.misses*.085)
  return {x,target,low:Math.max(0,target-half),high:Math.min(1,target+half),ok:Math.abs(x-target)<=half}
 }
 function ring(k){
  const f=[292,392,587][k]
  bend(f,f*1.004,.86,.04)
  bend(f*2,f*1.996,.62,.018,.009,.08)
 }
 function launchPulse(){
  session.start=pos.clone();session.clock=0
  bend(177,38,3.8,.047)
  F.say('Pip','Shadow front! Thrust clear, Captain. Three hundred and eighty metres.','pip','urgent')
 }
 function shield(plan){
  if(choice||!session||session.i!==1||!manual())return
  choice=plan
  if(choice==='city'){
   paid=Math.min(620,Math.max(0,credits));credits-=paid
   heat=Math.max(heat,92);charge=0
   F.log('Emergency shield',city().name+' kept its lights. '+money(paid)+' CR spent replacing the burnt coils.','story')
  }else F.log('Emergency shield','The ship held. The lights of '+city().name+' went out.','story')
  launchPulse()
  // Commit the grid with the decision. Docking or closing during the
  // sprint can restart the chase, never the choice or the coil charge.
  if(M.markets?.outage)M.markets.outage(choice)
  else F.save()
 }
 function resolve(){
  const i=session.i
  if(done[i])return
  done[i]=true
  const record=[
   'Under the outer shell a living eye followed our ship.',
   (choice==='city'?city().name+' lit up beneath us.':'Only the ship answered.')+(escaped?' We outran the dark pulse.':' The wave flooded the core.'),
   'The last loose thread led back to our own exchange.'
  ]
  F.log(titles[i],places[i].planet.name+' · '+record[i],'story')
  session=null
  F.save();F.dismiss()
  M.story.interlude(14+i)
 }
 function scan(){
  const f=current()
  if(!near(f)||!manual())return false
  if(session&&session.i!==f.i)session=null
  if(!session){
   session={i:f.i,count:0,clock:0,finish:0,lock:0,pulse:-10,misses:0,signal:0}
   bend(73,245,1.3,.035)
   F.dismiss()
   if(f.i===1&&choice){launchPulse();return true}
   F.say('Pip',[
    'It’s looking at us. Follow the three lights with your sight. Pulse again if you lose one.',
    'One shield. We can cover the city or our own hull. I’ll fly with you either way.',
    'That bright thread is our way home. Send a pulse each time the needle falls inside the light.'
   ][f.i],'pip',f.i===1?'worried':'curious')
   return true
  }
  const s=session
  if(s.finish||s.clock-s.pulse<.23)return true
  s.pulse=s.clock
  if(f.i===0){
   s.lock=1.27
   bend(330,490,.27,.03)
  }else if(f.i===1){
   if(!choice)notify('1 to shield '+city().name+'  /  2 to shield your ship',3)
  }else if(beat().ok){
   ring(s.count)
   s.count++;s.misses=0
   if(s.count===3)s.finish=1.64
  }else{
   s.misses++;bend(260,157,.32,.027)
  }
  return true
 }
 function tick(dt){
  const f=current()
  for(const p of places)if(p.planet===nearWorld)update(p)
  if(!f||!manual()||session&&session.i!==f.i){
   session=null;return
  }
  if(!near(f)&&!(session?.i===1&&session.start||session?.finish)){
   if(session)notify('Signal lost  /  Return within 3.6 km and press I to retry',4)
   session=null;return
  }
  if(!session){
   if(arrival!==f.i&&until<time){
    arrival=f.i
    notify(titles[f.i]+'  /  Brake with X and scan with I',5)
   }
   return
  }
  const s=session
  s.clock+=dt
  if(s.finish){
   s.finish-=dt
   if(s.finish<=0)resolve()
   return
  }
  if(s.i===0){
   s.lock=Math.max(0,s.lock-dt)
   if(sight(f)>.976||s.lock>0)s.signal+=dt
   else s.signal=Math.max(0,s.signal-dt*.17)
   if(s.signal>=1.48){
    ring(s.count)
    s.signal=0;s.count++
    if(s.count===3)s.finish=1.86
   }
  }else if(s.i===1&&s.start){
   const distance=pos.distanceTo(s.start)
   if(distance>=380||s.clock>=11){
    escaped=distance>=380
    if(!escaped){heat=99;charge=0}
    notify(escaped?'Clear of the shadow  /  X to brake':'Pulse absorbed  /  Core hot  ·  3 to cool',3)
    bend(68,escaped?421:35,.86,.058)
    s.finish=1.58
   }
  }else if(s.i===2){
   const open=beat().ok
   if(open&&!s.lit)bend(812,862,.106,.022)
   s.lit=open
  }
 }
 function key(code){
  if(choice||session?.i!==1||!manual()||!current())return
  if(code==='Digit1'||code==='Digit2'){
   shield(code==='Digit1'?'city':'ship');return true
  }
 }
 // A plasma disc sits inside each machine. The iris contracts into a
 // slit, the singularity inverts the light and the spindle draws magnetic
 // lines towards the moving thread. Log depth keeps traffic in front.
 function aperture(i){
  const material=new T.ShaderMaterial({
   side:T.DoubleSide,transparent:true,depthWrite:false,
   uniforms:{clock:{value:0},power:{value:0},tint:{value:0},machine:{value:i}},
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec2 plane;
    void main(){
     plane=uv*2.-1.;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec2 plane;
    uniform float clock,power,tint,machine;
    float rim(float d,float w){return exp(-abs(d)*w);}
    void main(){
     #include <logdepthbuf_fragment>
     vec2 p=plane;
     float r=length(p);
     if(r>.995)discard;
     float a=atan(p.y,p.x+.00001);
     float t=clock;
     float shell=1.-smoothstep(.72,.99,r);
     vec3 color=vec3(0.);
     float alpha=1.;
     if(machine<.5){
      float g=sin(59.*a+sin(a*23.+t)+r*7.)*.2+.6;
      float c=sin(267.*a+r*11.+sin(a*97.+t)*2.)*.19+.52;
      float lid=length(vec2(p.x*1.24,p.y*(3.25-1.42*power)));
      float iris=length(p*vec2(1.47,1.3));
      float pupil=length(vec2(p.x*(6.6-2.1*power),p.y*2.7));
      float openEye=1.-smoothstep(.86,1.,lid);
      float irisLight=smoothstep(.83,.88,pupil)*(1.-smoothstep(.81,1.,iris));
      color=vec3(.02,.44,.63)*openEye*(.32+c*g*2.3)*irisLight;
      color+=vec3(.1,1.3,1.7)*rim(pupil-.94,21.)*openEye;
      color+=vec3(.75,1.33,1.7)*rim(lid-.93,49.);
      color+=vec3(.6,.32,.09)*rim(lid-1.19,64.)*(.52+c);
      color+=vec3(.16,.76,.98)*rim(r-.66,7.)*.26;
      alpha=clamp(openEye+rim(lid-1.,7.)+.6*rim(r-.68,9.),0.,1.);
     }else if(machine<1.5){
      float swirl=a+log(max(.05,r))*2.2-t*.46;
      float wave=sin(swirl*9.+sin(13.*a+7.*r+t)*.36);
      float path=r+.032*wave+.021*sin(a*7.-t*1.4);
      float dust=.62+.25*sin(56.*swirl+sin(swirl*27.)*3.)+.19*sin(203.*swirl);
      float heat=rim(path-.51,8.)*(.9+.38*wave+.52*dust);
      vec3 hot=mix(vec3(1.72,.21,.05),vec3(.12,.86,1.56),tint);
      color=hot*(heat+rim(path-.515,57.)*.8);
      color+=vec3(1.,.51,.22)*rim(path-.575,152.);
      color*=smoothstep(.392,.483,r);
      color+=vec3(.98,.75,.49)*rim(r-.45,88.);
      alpha=clamp(1.36*shell+.42*heat,0.,1.);
     }else{
      float w=sin(p.y*8.-t*.62);
      float bias=.23+.08*w;
      float g=sin(16.*p.y+t)+p.x*12.;
      color=vec3(1.62,.8,.39)*rim(abs(p.x)-bias,26.);
      color+=vec3(.19,.79,.97)*rim(g,1.6);
      color+=vec3(.89,.29,1.07)*rim(1.8*abs(p.x)-p.y*p.y-.03,8.);
      color+=vec3(.76,.67,.48)*rim(p.x,7.)*power;
      alpha=clamp(dot(color,vec3(.52))+.28*rim(p.x,3.),0.,1.);
     }
     gl_FragColor=vec4(color*(.8+power*.5),alpha*shell);
     #include <colorspace_fragment>
    }`
  })
  const width=[1020,1390,880][i]
  return new T.Mesh(new T.PlaneGeometry(width,width),material)
 }
 function machine(f){
  const i=f.i,root=new T.Group(),rand=F.rng('orbital relic '+i)
  const obsidian=0x30415b,bronze=0xb6854d,stone=0x668694,ice=0x7ceeff,sun=0xffd17c,red=0xff694c
  const meshMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const flareMap=makeScreen(96,96),c=flareMap.image.getContext('2d')
  const glow=c.createRadialGradient(48,48,0,48,48,48)
  for(const [x,a] of [[0,1],[.05,1],[.14,.55],[.33,.16],[1,0]])glow.addColorStop(x,'rgba(255,255,255,'+a+')')
  rect(c,0,0,96,96,glow)
  const disc=aperture(i),flashes=[],layers=[],threads=[]
  disc.position.z=12;root.add(disc)
  const polar=(r,a,z)=>V(r*Math.cos(a),r*Math.sin(a),z)
  let positions=[],colors=[]
  function flash(at,color,size){
   const obj=new T.Sprite(new T.SpriteMaterial({map:flareMap,color,blending:T.AdditiveBlending,depthWrite:false}))
   obj.position.copy(at);obj.scale.setScalar(size)
   root.add(obj);return obj
  }
  function triangle(a,b,c,color,shade){
   positions.push(...a.toArray(),...b.toArray(),...c.toArray())
   const rgb=new T.Color(color).multiplyScalar(shade)
   for(let j=0;j<3;j++)colors.push(rgb.r,rgb.g,rgb.b)
  }
  function crystal(a,b,r,color,sides=5,shine=.36){
   const axis=b.clone().sub(a).normalize(),q=Q().setFromUnitVectors(V(0,0,1),axis)
   const start=a.clone().lerp(b,.29),end=a.clone().lerp(b,.81)
   for(let j=0;j<sides;j++){
    const u=polar(r,j*TAU/sides,0).applyQuaternion(q)
    const v=polar(r,(j+1)*TAU/sides,0).applyQuaternion(q)
    const x=start.clone().add(u),y=start.clone().add(v)
    const m=end.clone().addScaledVector(u,.68),n=end.clone().addScaledVector(v,.68)
    const k=shine*(.68+.54*(u.y+v.y)/r+.52*rand())
    triangle(a,x,y,color,Math.max(.09,k*.54))
    triangle(x,m,y,color,Math.max(.14,k))
    triangle(y,m,n,color,Math.max(.11,k*.83))
    triangle(b,m,n,color,Math.max(.17,k*1.39))
   }
  }
  function band(radius,width,z,color,segments=160,start=0,end=TAU,shade=1){
   for(let j=0;j<segments;j++){
    const a=start+(end-start)*j/segments,b=start+(end-start)*(j+1)/segments
    const l=polar(radius,a,z),r=polar(radius,b,z),u=polar(radius+width,a,z),v=polar(radius+width,b,z)
    triangle(l,r,u,color,shade);triangle(u,r,v,color,shade)
   }
  }
  function flush(){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   const obj=new T.Mesh(geo,meshMat)
   root.add(obj);positions=[];colors=[]
   return obj
  }
  let wave
  if(i===0){
   // A mechanical eyelid beneath an astrolabe of counter-rotating teeth.
   for(const side of [-1,1]){
    for(let j=0;j<31;j++){
     const a=(j+.5)*PI/31
     const y=Math.sin(a)*side,x=Math.cos(a)
     const reach=430+39*Math.cos(a*7)+rand()*36
     crystal(V(385*x,145*y,61),V(x*reach,reach*y,-132),26+14*rand(),j%5===0?bronze:stone,5,.66)
     crystal(V(391*x,184*y,75),V(x*reach*.95,reach*y*.82,23),4,j%3?bronze:ice,3,1.19)
    }
   }
   flush()
   for(let m=0;m<3;m++){
    const r=453+m*54
    band(r,m===0?9:4,0,m?sun:ice)
    for(let j=0;j<72;j++){
     const a=TAU*j/72
     if(j%8===0)band(r+9,13,0,bronze,8,a,a+.43)
     crystal(polar(r-5,a,0),polar(r+(j%6?15:55),a,0),j%6?3:12,j%6?stone:sun)
    }
    layers.push(flush())
   }
   for(const coord of resonators){
    const p=V(...coord)
    crystal(p.clone().add(V(0,-95,0)),p.clone().add(V(0,96,0)),35,ice,6,1.3)
    flashes.push(flash(p,ice,150))
   }
   flush()
  }else if(i===1){
   // The broken lip is an accelerating spiral of shards. Its two outcomes
   // leave a blue halo over the exchange or a torn crimson shadow.
   for(let k=0;k<3;k++){
    const r=438+84*k
    for(let j=0;j<35;j++){
     const a=j*TAU/35
     const z=110*Math.sin(a*3+2*k)
     const reach=r+rand()*152
     crystal(polar(r-86,a,36),polar(reach,a+.18,z-90),20+rand()*23,j%3?obsidian:bronze,5,.56)
     crystal(polar(r-77,a,56),polar(reach-6,a+.183,z-16),4,j%3?red:sun,4,1.89)
    }
    layers.push(flush())
   }
   for(let j=0;j<9;j++)flashes.push(flash(polar(338,TAU*j/9,62),red,195))
   band(386,11,0,ice,168,0,TAU,1.36)
   band(411,4,0,sun)
   threads.push(flush())
   wave=new T.Mesh(new T.SphereGeometry(1,64,32),new T.MeshBasicMaterial({
    transparent:true,opacity:.18,color:0x912151,side:T.DoubleSide,depthWrite:false,wireframe:true
   }))
   root.add(wave)
  }else{
   // Paired needles and a triple helix. The needle closes one gold,
   // violet or cyan filament at a time in response to the pilot's pulse.
   for(const side of [-1,1]){
    for(let k=0;k<21;k++){
     const a=k*TAU/21,edge=470+rand()*210
     crystal(V(75*Math.cos(a),side*111,75*Math.sin(a)),V(Math.cos(a)*248,side*edge,Math.sin(a)*248),26,stone,5,.87)
     crystal(V(111*Math.cos(a),side*226,111*Math.sin(a)),V(Math.cos(a)*268,side*edge,Math.sin(a)*268),6,k%2?ice:sun,4,1.6)
    }
    for(let k=0;k<7;k++){
     const n=k*39
     crystal(V(side*(317+n),-340+n,0),V(side*(317+n),340-n,0),k%2?11:24,k%2?ice:bronze,5,.87)
    }
   }
   flush()
   for(let j=0;j<3;j++){
    const color=[sun,0xfc8aff,ice][j]
    for(let k=0;k<208;k++){
     const p=k/208,a=2*TAU*p+TAU*j/3,y=946*(p-.5)
     const knot=(t,dy)=>V(Math.sin(t)*262,y+dy,Math.cos(t)*262)
     const l=knot(a,0),r=knot(a+.061,4.55)
     const m=knot(a,15),n=knot(a+.061,19.55)
     triangle(l,r,m,color,1.48);triangle(m,r,n,color,1.48)
     if(k%8===0)crystal(l,l.clone().add(V(0,55,0)),11,color,5,1.51)
    }
    threads.push(flush())
    band(379+j*93,5,0,color,192,0,TAU,1.14)
    layers.push(flush())
    flashes.push(flash(V(0,-306+j*306,45),color,280))
   }
  }
  scene.add(root)
  return {
   draw(){
    const t=orbitalClock,s=session?.i===i?session:null,stage=s?.count||0
    const power=done[i]?1:s?sat(s.clock*.63):.14+.09*Math.sin(t)
    root.position.subVectors(f.pos,eye)
    root.quaternion.copy(f.rot)
    const uniforms=disc.material.uniforms
    uniforms.clock.value=t;uniforms.power.value=power
    uniforms.tint.value=i===1&&choice==='city'?1:0
    if(i===0){
     for(const [j,obj] of layers.entries())obj.rotation.set(.49*Math.cos(t*.17+j),.68*Math.sin(t*.23+j),t*(j%2?-.12:.14))
     for(const [j,g] of flashes.entries()){
      g.material.opacity=j===stage&&s?1:.53
      g.scale.setScalar(j===stage&&s?258+49*Math.sin(t*5):110)
      g.material.color.set(done[i]||j<stage?0x8effb4:ice)
     }
    }else if(i===1){
     for(const [j,obj] of layers.entries()){
      const pace=(j%2?-1:1)*(.13+.064*j)
      obj.rotation.set(.26*Math.sin(t*.19+j),.22*Math.cos(t*.22+j),t*pace+(s?.start?s.clock*.43:0))
     }
     for(const [j,g] of flashes.entries()){
      g.material.color.set(choice==='city'?ice:red)
      g.material.opacity=.65+.26*Math.cos(t*2+j)
     }
     threads[0].visible=choice==='city'
     wave.visible=!!s?.start
     if(wave.visible){
      const size=540+(s.start.distanceTo(f.pos)+150)*sat(s.clock/11)
      wave.scale.setScalar(size)
      wave.material.opacity=.16*(s.finish?s.finish/1.58:1)
      wave.rotation.y=t*.27
     }
    }else{
     for(let j=0;j<3;j++){
      const n=layers[j],complete=done[i]||stage>j
      n.rotation.set(1.2+.22*Math.sin(t*.27+j),.42*Math.cos(t*.34+j),.42*j)
      threads[j].rotation.y=t*.64
      threads[j].scale.setScalar(complete?1:.39)
      flashes[j].material.opacity=complete?.95:stage===j?.51+.36*Math.sin(t*4):.25
      flashes[j].position.x=s&&stage===j?(beat().x-.5)*613:0
     }
    }
   },
   dispose(){
    root.traverse(o=>{
     if(o.isMesh)o.geometry.dispose()
     if(o.material&&o.material!==meshMat)o.material.dispose()
    })
    meshMat.dispose();flareMap.dispose();scene.remove(root)
   }
  }
 }
 function draw(){
  const active=current()
  for(const f of places){
   const visible=(active===f||done[f.i])&&eye.distanceToSquared(f.pos)<56000**2
   if(visible){
    f.rig??=machine(f)
    f.rig.draw()
   }else if(f.rig){f.rig.dispose();f.rig=null}
  }
 }
 function hud(c,u){
  const f=current(),s=session
  if(!f||!manual()||lookingAside()||pos.distanceToSquared(f.pos)>24000**2)return
  const color=[cyan,amber,'#efb1ff'][f.i]
  if(!s||s.i===0&&!s.finish)F.mark('relay',contact(f),s?'Voice '+(s.count+1):titles[f.i],color)
  if(!s||s.i!==f.i)return
  c.save()
  const scale=Math.min(u,W/595,H/590)
  c.translate(W/2,H*.229);c.scale(scale,scale)
  const box=(label,line1,line2)=>{
   const h=line2?89:73
   rect(c,-243,-h/2,486,h,'#051220ec')
   rect(c,-243,-h/2,3,h,color)
   text(c,label,0,-h/2+17,15,color,'center',true)
   const size=Math.min(17,802/line1.length)
   text(c,line1,0,line2?1:4,size,white,'center')
   if(line2)text(c,line2,0,26,Math.min(17,802/line2.length),white,'center')
  }
  const bar=(amount,tint=color)=>{
   rect(c,-192,20,384,5,'#2d4d62')
   rect(c,-192,20,384*sat(amount),5,tint)
  }
  if(s.finish){
   box(titles[f.i].toUpperCase(),'Transmission acquired')
   bar(1,green)
  }else if(s.i===0){
   const lock=sight(f)>.976||s.lock>0
   box('SLEEPER   /   '+s.count+' OF 3',lock?'Tracing the voice · Hold steady':'Centre the marked light or tap I to assist')
   bar((s.count+sat(s.signal/1.48))/3,lock?green:cyan)
   for(let j=1;j<=2;j++)rect(c,-193+128*j,18,3,9,'#061322')
  }else if(s.i===1){
   if(!s.start){
    const fee=money(Math.min(620,Math.max(0,credits)))
    box('ONE SHIELD   /   '+city().name.toUpperCase(),
     '1    Save the city · Lose boost and '+fee+' CR for coils',
     '2    Save your ship · The city grid goes dark')
   }else{
    const distance=pos.distanceTo(s.start)
    box('SHADOW FRONT   /   '+Math.max(0,11-s.clock).toFixed(1)+' S',
     'Hold W or S to clear the pulse · '+Math.round(distance)+' / 380 m')
    bar(distance/380)
   }
  }else{
   const b=beat()
   box('LOOM   /   '+s.count+' OF 3',b.ok?'I    Stitch the light now':s.misses?'Wider opening · Press I inside the light':'Press I as the needle crosses the light')
   bar(0)
   rect(c,-192+b.low*384,18,(b.high-b.low)*384,9,b.ok?green:color)
   rect(c,-194+b.x*384,14,4,17,white)
  }
  c.restore()
 }
 function prompt(){
  const f=current()
  if(!f||!near(f)||!manual())return
  if(!session)return ['I','SCAN '+titles[f.i].toUpperCase(),'KeyI',cyan]
  if(session.finish||f.i===1)return [null,'']
  return ['I',f.i===0?'STEADY SIGNAL':'SEND PULSE','KeyI',f.i===0?cyan:green]
 }
 F.add('relays',{
  init,state,goal,hint,plot,scan,tick,key,draw,hud,prompt,
  done:i=>!!done[i],focus:i=>places[i]?.pos.clone(),destination:()=>current()?.st,
  hidePort(){const f=current();return !!(near(f)&&manual()&&target===f.st)}
 })
})()
