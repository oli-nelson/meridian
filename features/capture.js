// Opt-in fixed-step director. A new page owns each take, including its
// initial state. The shot file is data, never executable code.
;(()=>{
 if(!captureMode)return
 const rate=48000,rad=PI/180
 let take,fps,count,index=0,events,tracks,rendered,path,rail,press,replay,studio
 let titles,expose
 function check(ok,why){if(!ok)throw Error('Capture: '+why)}
 const numbers=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite)
 function ref(items,id){
  const found=Number.isInteger(id)?items[id]:items.find(o=>o.name===id)
  check(found,'unknown world, ship or port '+id)
  return found
 }
 // Monotone cubic interpolation eases the endpoints and passes through
 // intermediate samples without a jump or overshoot.
 function curve(samples,linear=false){
  check(samples.length>0&&samples.every(([i,v],k)=>Number.isInteger(i)&&i>=0&&Number.isFinite(v)&&
   (!k||i>samples[k-1][0])),'expected increasing [frame, value] pairs')
  const slope=k=>(samples[k+1][1]-samples[k][1])/(samples[k+1][0]-samples[k][0])
  const m=samples.map((_,k)=>{
   if(!k||k===samples.length-1)return 0
   const a=slope(k-1),b=slope(k)
   return a*b>0?2*a*b/(a+b):0
  })
  let k=0
  return i=>{
   while(k+1<samples.length&&i>=samples[k+1][0])k++
   const [start,a]=samples[k]
   if(!samples[k+1]||i<=start)return a
   const [end,b]=samples[k+1],length=end-start,t=(i-start)/length
   if(linear)return a+(b-a)*t
   return a+(b-a)*t*t*(3-2*t)+length*t*(1-t)*((1-t)*m[k]-t*m[k+1])
  }
 }
 function direct(i){
  if(tracks.fov)baseFov=clamp(tracks.fov(i),20,110)
  if(tracks.yaw)yaw=tracks.yaw(i)*rad
  if(tracks.pitch)pitch=clamp(tracks.pitch(i)*rad,-1.47,1.47)
  if(tracks.azimuth)orbit.x=orbit.az=tracks.azimuth(i)*rad
  if(tracks.elevation)orbit.y=orbit.el=tracks.elevation(i)*rad
  if(tracks.range)orbit.d=orbit.range=clamp(tracks.range(i),.5,8)
 }
 function sequence(){
  events=new Map()
  function at(i,fn){
   check(Number.isInteger(i)&&i>=0&&i<=count,'input outside take at '+i)
   if(!events.has(i))events.set(i,[])
   events.get(i).push(fn)
  }
  for(const event of take.inputs||[]){
   const {frame:i,key,hold,point,routeTo,expect}=event
   if(key){
    check(typeof key==='string','use a KeyboardEvent.code')
    const duration=hold??1
    check(Number.isInteger(duration)&&duration>=1,'invalid hold duration')
    at(i,()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:key})))
    at(i+duration,()=>window.dispatchEvent(new KeyboardEvent('keyup',{code:key})))
   }else if(event.stick!=null){
    const v=event.stick
    check(numbers(v,2)&&Math.hypot(...v)<=1,'expected [right, down] inside the unit disc')
    at(i,()=>{
     check(pilot()&&!dock&&!dialog&&!guidance,'stick requires manual flight')
     ;[dragX,dragY]=v
    })
   }else if(point){
    check(numbers(point,2),'expected [mouseX, mouseY]')
    at(i,()=>look(...point,false))
   }else if(event.search!=null||event.commodity!=null){
    const search=event.search!=null
    check(take.hud&&(search?typeof event.search==='string':
      Number.isInteger(event.commodity)&&goods[event.commodity]),'invalid chart input or missing hud')
    at(i,()=>{
     check(dialog==='nav','open the star map before choosing a market or searching')
     const field=panel.querySelector(search?'.mapSearch input':'.mapRail select')
     check(field&&field.getClientRects().length&&!field.disabled,'no chart field at frame '+i)
     if(field!==document.activeElement){
      field.focus()
      const {x,y,width,height}=field.getBoundingClientRect()
      press={field:search?'search':'commodity',x,y,width,height}
     }
     if(search)field.value=event.search
     else field.selectedIndex=event.commodity
     field.dispatchEvent(new Event(search?'input':'change',{bubbles:true}))
    })
   }else if(event.button!=null){
    const cmd=event.button
    check(take.hud&&typeof cmd==='string'&&cmd.length>0,'button requires hud and a command')
    at(i,()=>{
     check(['trade','ops','nav','yard','engineering'].includes(dialog),'open a gameplay panel before '+cmd)
     // Use the live button and its ordinary click handler, including all
     // availability checks. There is no direct call to a feature action.
     const button=[...panel.querySelectorAll('button[data-do]')].find(b=>
       b.dataset.do===cmd&&!b.disabled&&b.getClientRects().length)
     check(button,'no enabled button "'+cmd+'" at frame '+i)
     button.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
     const {x,y,width,height}=button.getBoundingClientRect()
     press={button:cmd,x,y,width,height}
     button.click()
    })
   }else if(routeTo!=null)at(i,()=>route(ref(ports,routeTo)))
   else if(typeof event.chatter==='boolean')at(i,()=>F.modules.speech.setChatter(event.chatter))
   else if(expect)at(i,()=>check(mode===expect,'expected '+expect+' at frame '+i+', got '+mode))
   else check(false,'unrecognized input')
  }
  tracks={}
  for(const [name,samples] of Object.entries(take.camera||{})){
   check(['yaw','pitch','fov','level','azimuth','elevation','range','shake','vibration','lens','glanceYaw','glancePitch'].includes(name),'unknown camera channel '+name)
   if(name==='vibration')check(replay&&take.dolly&&take.dolly.anchor==null&&!take.dolly.elasticity&&!take.dolly.studio&&
    Array.isArray(samples)&&samples.every(k=>k[1]>=0&&k[1]<=2),
    'vibration requires a rigid replay mount and 0 to 2 degrees')
   if(name==='glanceYaw'||name==='glancePitch'){
    const [lo,hi]=name==='glanceYaw'?[-123,123]:[-68,72]
    check(replay&&!take.dolly&&!take.start?.orbit&&Array.isArray(samples)&&samples.every(k=>k[1]>=lo&&k[1]<=hi),
     name+' requires a replay cockpit and '+lo+' to '+hi+' degrees')
   }
   if(name==='lens')check(take.dolly&&!take.camera.fov&&Array.isArray(samples)&&samples.every(k=>k[1]>=.05&&k[1]<=110),
    'lens requires a dolly, 0.05 to 110 degrees and no fov channel')
   if(name==='shake')check(take.dolly&&Array.isArray(samples)&&samples.every(k=>k[1]>=0&&k[1]<=8),
    'shake requires a dolly and an amplitude of 0 to 8 degrees')
   tracks[name]=curve(samples,name==='lens'&&take.dolly?.linear)
  }
  // An independent dolly, expressed in the moving hull's frame. Compute the
  // eye and subject separately so the lens can track a crossing subject.
  if(take.dolly){
   const linear=take.dolly.linear??false
   check(typeof linear==='boolean','dolly.linear must be a boolean')
   if(take.dolly.ground!=null){
    const d=take.dolly
    check(typeof d.ground==='boolean'&&(!d.ground||replay&&d.anchor!=null&&!d.lockAim&&
     d.eye?.length===1&&numbers(d.eye[0]?.[1],3)&&d.eye[0][1][1]>0),
     'ground requires a replay anchor, a single eye with positive height and a tracking lens')
   }
   if(take.dolly.studio!=null){
    const d=take.dolly
    check(replay&&['pearl','black'].includes(d.studio)&&F.modules.grid.roster.some(p=>p.name===d.subject)
     &&d.anchor==null&&d.lookAtSubject==null&&!take.hud,'studio needs pearl or black, a replay rival and a clean, unanchored dolly')
   }
   const lag=take.dolly.elasticity??0
   check(Number.isFinite(lag)&&lag>=0&&lag<=2&&(!lag||replay&&take.dolly.anchor==null),
    'elasticity requires an unanchored replay dolly and 0 to 2 seconds')
   if(take.dolly.lockAim!=null)check(typeof take.dolly.lockAim==='boolean'&&
    (!take.dolly.lockAim||replay&&take.dolly.anchor!=null&&take.dolly.lookAtSubject==null),
    'lockAim requires a replay anchor and no lookAtSubject')
   if(!replay)check((take.dolly.subject==null||take.dolly.subject==='glider')&&
    take.dolly.anchor==null&&take.dolly.lookAtSubject==null,'unknown dolly subject or anchor')
   check(!take.scene&&!take.start?.orbit&&!cinematic,'dolly conflicts with a directed camera')
   const channels=key=>{
    const keys=take.dolly[key]
    check(Array.isArray(keys)&&keys.every(([i,v])=>numbers(v,3)),'expected '+key+' [frame, [x,y,z]] pairs')
    const axes=[0,1,2].map(j=>curve(keys.map(([i,v])=>[i,v[j]]),linear))
    return ()=>V(...axes.map(axis=>axis(index)))
   }
   rail={eye:channels('eye'),target:channels('lookAt'),bank:curve(take.dolly.bank||[[0,0]],linear),lag}
   const d=take.dolly
   if(d.tourSpline!=null)check(typeof d.tourSpline==='boolean','tourSpline must be a boolean')
   if(d.tourSpline){
    check(replay&&d.anchor!=null&&d.lockAim&&d.eye.length>=2&&d.eye.length===d.lookAt.length&&
     d.eye.every(([i],j)=>d.lookAt[j][0]===i),'tourSpline needs a locked replay anchor and matched eye and lookAt keys')
    const keys=[],looks=[]
    for(const [j,[i,v]] of d.eye.entries()){
     const t=i/fps,p=V(...v),dir=V(...d.lookAt[j][1]).sub(p)
     check(dir.lengthSq()>1e-8&&(!j||p.distanceToSquared(keys[j-1].p)>1e-8),
      'tourSpline needs nonzero directions and distinct consecutive positions')
     keys.push({t,p})
     looks.push({t,q:aim(dir).multiply(Q().setFromAxisAngle(V(0,0,1),rad*rail.bank(i)))})
    }
    rail.spline=makeTourSpline(keys,looks)
   }
  }
 }
 // Two cascaded first-order angular filters give a critically damped boom.
 // Follow translation exactly, even across a high-speed interplanetary leg.
 function boom(q){
  if(!rail.lag)return q
  if(rail.tick===index)return rail.q
  if(rail.tick==null||rail.resets!==replay.resets){
   rail.inner=q.clone();rail.q=q.clone()
  }else{
   const a=-Math.expm1(-2/(fps*rail.lag))
   rail.inner.slerp(q,a)
   rail.q.slerp(rail.inner,a)
  }
  rail.tick=index;rail.resets=replay.resets
  return rail.q
 }
 // Band-limited, repeatable camera vibration in output time. A slow
 // replay can still jolt the lens at the speed of the finished film.
 function shakeLens(){
  const amount=tracks.shake?.(index)
  if(!amount)return
  const t=2*PI*index/fps,limit=Math.min(1,fps/30)
  const wave=(a,b,p)=>.62*Math.sin(a*t*limit+p)+.38*Math.sin(b*t*limit-p)
  const k=amount*rad
  camera.quaternion.multiply(Q().setFromEuler(new T.Euler(
   k*wave(6.7,12.3,.8),k*.65*wave(5.3,11.1,2),k*.8*wave(4.1,9.7,1.3),'YXZ')))
 }
 // High-frequency flex at the mounting point, independent of flight rate.
 // Keep the eye on the airframe. The slower beat gives the buzz a varying envelope.
 function mountFlex(){
  const amount=tracks.vibration?.(index)
  if(!amount)return
  const t=2*PI*index/fps*Math.min(1,fps/60)
  const s=Math.sin,k=rad*amount*(.84+.16*s(2.07*t))
  const pitch=.56*s(14.7*t)+.26*s(20.3*t+.4)+.18*s(8.7*t)
  const yaw=.45*s(17.2*t+1.9)+.23*s(12.6*t+.6)
  const roll=.35*s(13.5*t+.3)+.19*s(22.8*t+2.2)
  camera.quaternion.multiply(Q().setFromEuler(new T.Euler(k*pitch,k*yaw,k*roll,'YXZ')))
 }
 // Resolve the tripod once in the horizontal frame below the recorded pilot.
 // Ray direction follows the moving hull while the local planet supplies up.
 function tripod(base){
  if(!rail.tripod){
   const world=nearest(base.pos,planets),n=base.pos.clone().sub(world.pos).normalize()
   const heading=ahead.clone().applyQuaternion(base.rot).projectOnPlane(n)
   check(heading.lengthSq()>1e-8,'ground anchor needs a horizontal heading')
   const {x,y,z}=rail.eye()
   const offset=V(x,0,z).applyQuaternion(aim(heading,n))
   n.multiplyScalar(world.radius).add(offset).normalize()
   const elevation=levelAt(world,n)
   rail.tripod={normal:n,point:n.clone().multiplyScalar(world.radius+elevation+y).add(world.pos),
    info:{planet:world.name,elevation,height:y,water:cosmos.isWater(world,n)}}
   // Standard materials normally use a horizontal fog distance. Integrate
   // the thinner air along the uphill sightline instead: using ground density
   // for the whole column would turn the hull solid grey on a long lens.
   // This scene belongs to the single capture page. Leave other passes alone.
   const before=scene.onBeforeRender,after=scene.onAfterRender
   let originalFar
   scene.onBeforeRender=function(...args){
    before.apply(this,args)
    if(args[2]!==camera||!scene.fog)return
    const height=pos.clone().sub(eye).dot(n)/2500
    originalFar=scene.fog.far
    if(height>.001)scene.fog.far*=height/-Math.expm1(-height)
   }
   scene.onAfterRender=function(...args){
    if(args[2]===camera&&originalFar!=null){scene.fog.far=originalFar;originalFar=null}
    after.apply(this,args)
   }
  }
  return rail.tripod
 }
 // For an uneven landing, spread the transition from cabin up to local
 // gravity across the whole ramp. Only orientation changes, never footsteps.
 F.add('capture',{external:()=>!!replay&&!!rail,isDolly:()=>!!rail&&!exploringShot,replayTime:()=>replay?.t,camera(){
  if(exploringShot)return
  if(replay)replay.restoreFx()
  // Key the pilot's gaze after the normal seat motion. Keep flight controls,
  // orientation and recorded engine events independent of the camera.
  if(replay&&(tracks.glanceYaw||tracks.glancePitch)){
   const y=tracks.glanceYaw?.(index)??0,p=tracks.glancePitch?.(index)??0
   camera.quaternion.multiply(Q().setFromEuler(new T.Euler(rad*p,rad*y,0,'YXZ')))
  }
  if(rail){
   // Set the final vertical angle after motion effects. Sub-degree lenses
   // cannot tolerate the normal cockpit FOV deadband or speed widening.
   if(tracks.lens){camera.fov=tracks.lens(index);camera.updateProjectionMatrix()}
   if(replay){
    const base=replay.eyeFrame(),focus=take.dolly.lockAim?base:replay.lookFrame()
    const basis=boom(base.rot)
    if(rail.spline){
     const t=index/fps
     rail.spline.position(t,eye).applyQuaternion(basis).add(base.pos)
     camera.quaternion.copy(basis).multiply(rail.spline.view(t))
     shakeLens()
     return
    }
    const site=take.dolly.ground?tripod(base):null
    if(site)eye.copy(site.point)
    else eye.copy(rail.eye()).applyQuaternion(basis).add(base.pos)
    const dir=rail.target().applyQuaternion(base===focus?basis:focus.rot).add(focus.pos).sub(eye)
    check(dir.lengthSq()>1e-8,'dolly cannot look at itself')
    camera.quaternion.copy(aim(dir,site?.normal||up.clone().applyQuaternion(basis)))
     .multiply(Q().setFromAxisAngle(V(0,0,1),rad*rail.bank(index)))
    mountFlex()
    shakeLens()
    return
   }
   const at=rail.eye(),dir=rail.target().sub(at)
   check(dir.lengthSq()>1e-8,'dolly cannot look at itself')
   const base=take.dolly.subject==='glider'?F.modules.survey.gliderFrame():{pos,rot}
   check(base,'glider needs a landing on a temperate world')
   eye.copy(at).applyQuaternion(base.rot).add(base.pos)
   camera.quaternion.copy(base.rot).multiply(aim(dir)).multiply(Q().setFromAxisAngle(V(0,0,1),rad*rail.bank(index)))
   shakeLens()
   return
  }
  if(!tracks?.level||!dock?.wild||!['ship','wild'].includes(mode))return
  const normal=eye.clone().sub(dock.planet.pos).normalize()
  const tilt=Q().setFromUnitVectors(dock.normal,normal)
  camera.quaternion.copy(rot).multiply(Q().setFromEuler(new T.Euler(pitch,yaw,motion?bob*.008:0,'YXZ')))
  camera.quaternion.premultiply(Q().slerp(tilt,sat(tracks.level(index))))
 }})
 function stage(s){
  if(s.target!=null)target=ref(ports,s.target)
  check([s.port,s.surface,s.flight,s.expedition,s.town,s.archive,s.rescue].filter(v=>v!=null).length<=1,'choose one placement')
  if(s.port!=null)touchdown(ref(ports,s.port))
  if(s.expedition!=null||s.town!=null||s.archive!=null||s.rescue!=null){
   const land=F.modules.settlement,field=s.expedition!=null
   if(field)check(Number.isInteger(s.expedition)&&[3,8][s.expedition]===devChapter&&take.skipIntro,'expedition needs chapter 3 or 8 with skipIntro')
   const archive=s.archive!=null
   const t=s.rescue?F.modules.rescue.state().active:land.state().towns[0]
   const f=field?F.modules.expeditions.frame(s.expedition):archive?F.modules.mystery.instrument(s.archive)?.f:t&&land.surface.decode(t.planet,t.xyz)
   check(f,'missing field site')
   touchdown(fieldSite(f.planet,land.surface.shift(f,0,archive?49:field||s.rescue?62:118),f.rot.clone(),airframeSize()))
  }
  if(s.surface){
   const {planet,offset,rotation,normal}=s.surface,p=ref(planets,planet)
   let berth
   if(normal){
    check(numbers(normal,3)&&V(...normal).lengthSq()>0,'invalid landing normal')
    berth=scanSurface(p,V(...normal).normalize())
   }else{
    check(numbers(offset,3)&&numbers(rotation,4)&&Math.abs(Q().fromArray(rotation).length()-1)<.01,'invalid landing pose')
    const v=V(...offset)
    check(Math.abs(v.length()-p.radius-levelAt(p,v.clone().normalize()))<8,'landing off terrain')
    berth=fieldSite(p,v,Q().fromArray(rotation).normalize(),airframeSize())
   }
   touchdown(berth)
  }
  if(s.flight){
   const {port,position,lookAt=[0,0,0],velocity=[0,0,0]}=s.flight,st=ref(ports,port)
   check([position,lookAt,velocity].every(a=>numbers(a,3)),'invalid port-relative flight')
   dock=null;gear=false;pos.copy(world(st,...position))
   rot.copy(aim(world(st,...lookAt).sub(pos),st.normal))
   vel.set(...velocity).applyQuaternion(st.rot)
   lastVelocity.copy(vel)
  }
  if(s.sun){
   check(numbers(s.sun,2),'sun requires [bearing, altitude] in degrees')
   const [a,e]=s.sun.map(x=>x*rad)
   const n=dock?.ground?(dock.offset?.clone().normalize()||dock.normal):up.clone().applyQuaternion(rot)
   const ray=V(Math.sin(a),0,Math.cos(a)).applyQuaternion(rot).projectOnPlane(n).normalize()
   sunDir.copy(ray).multiplyScalar(Math.cos(e)).addScaledVector(n,Math.sin(e))
  }
  if(s.walk){
   const {area='ship',x=0,z=1.35}=s.walk
   check(numbers([x,z],2),'invalid walker coordinates')
   check(area==='ship'||area==='wild'&&dock?.wild||area==='deck'&&dock&&!dock.wild,'incompatible walk area')
   mode=area
   if(mode==='ship')check(ship.walk(x,z),'start the walk inside the hull')
   ship.poseSeat(chairTravel,chairAngle,0)
   walker.set(x,1.65+(area==='ship'?ship.floor(x,z):area==='wild'?wildLevel(x,z):0),z)
   yaw=PI
  }
  if(s.orbit)orbit.active=true
  // Enter a settled state without a synthetic touchdown jolt in frame zero.
  shock=kick=flash=0;headRate.set(0,0,0);wasGear=gear
  telemetry();instruments()
 }
 function inspect(){
  return {frame:index,elapsed:index/fps,mode,time,world:worldCode(seed),planet:nearWorld.name,port:dock?.name,
   ...(take.hud?{dialog,page:dialog==='ops'?F.page:undefined,press,credits,cargo:cargo.slice(),capacity:hold(),
    ...(dialog==='nav'?{commodity:selected,focus:chart.focus.name}:{})}:{}),
   altitude:alt,speed,walker:walker.toArray(),eye:eye.toArray(),fov:camera.fov,
   ...(rail?.tripod?{ground:rail.tripod.info}:{}),
   ...(rail||tracks?.glanceYaw||tracks?.glancePitch?{viewRotation:camera.quaternion.toArray()}:{}),
   race:replay?.finish()||F.modules.races.captureProgress(),
   ...(replay?{replay:replay.inspect()}:{}),
   ...(path?{metres:path.distance(time),...(titles?{label:titles.label()}:{})}:{gates:F.modules.story.state().gates,drive:guidance?.type}),
   ...(take.start?.archive!=null?{chord:F.modules.mystery.instrument(take.start.archive).chord}:{}),
   weather:scene.userData.weather.label,target:target.name,chapter:F.modules.story.state().chapter,
   score:F.modules.score.now(),chatter:F.modules.speech.audible(),shot:F.modules.cinematics.current(),
   site:dock?.wild?{planet:dock.planet.id,offset:dock.offset.toArray(),rotation:dock.rot.toArray()}:null}
 }
 // Suspend the offline mixer at each video boundary so ordinary footfalls,
 // door sounds, wind and drive cues keep time regardless of render speed.
 async function soundFrame(){
  if(!audio)return
  if(music)await F.modules.score.ready()
  const stop=index<count?audio.suspend(index/fps):null
  if(!rendered)rendered=audio.startRendering()
  else await audio.resume()
  await (stop||rendered)
 }
 async function pcm(){
  check(rendered&&index===count,'finish the take before requesting audio')
  const b=await rendered,left=b.getChannelData(0),right=b.getChannelData(1)
  const out=new Float32Array(2*b.length)
  for(let i=0;i<b.length;i++){out[i*2]=left[i];out[i*2+1]=right[i]}
  const bytes=new Uint8Array(out.buffer)
  let encoded=''
  for(let i=0;i<bytes.length;i+=16384)encoded+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(encoded)
 }
 // At film rates a single instant can move a nearby leaf by several
 // widths from one image to the next. Integrate actual sub-frame views
 // over a half-frame shutter. Labels and audio advance once per frame.
 function shutter(samples){
  check(renderer.extensions.has('EXT_color_buffer_float'),'tourSamples requires floating-point colour buffers')
  const w=game.width,h=game.height
  const image=new T.FramebufferTexture(w,h)
  const buffers=[0,1].map(()=>new T.WebGLRenderTarget(w,h,{depthBuffer:false,type:T.HalfFloatType}))
  const stage=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const uniforms={image:{value:image},prior:{value:null},sampleIndex:{value:0}}
  const pass=new T.ShaderMaterial({
   depthTest:false,depthWrite:false,uniforms,
   vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`
    uniform sampler2D image,prior;
    uniform int sampleIndex;
    void main(){
     ivec2 at=ivec2(gl_FragCoord.xy);
     vec3 rgb=texelFetch(image,at,0).rgb;
     // Integrate light in linear space, keeping the graded black level.
     vec3 sum=mix(rgb/12.92,pow((rgb+.055)/1.055,vec3(2.4)),step(.04045,rgb));
     if(sampleIndex>0)sum+=texelFetch(prior,at,0).rgb;
     if(sampleIndex==${samples-1}){
      sum*=${1/samples};
      sum=mix(sum*12.92,1.055*pow(sum,vec3(1./2.4))-.055,step(.0031308,sum));
     }
     gl_FragColor=vec4(sum,1.);
    }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),pass)
  quad.frustumCulled=false;stage.add(quad)
  return (t,previous)=>{
   for(let j=0;j<samples;j++){
    // The final sample lands exactly on the score cue and log time.
    time=t-(samples-1-j)/(2*samples*fps)
    frame++
    tourCamera(path,time,time-previous,previous)
    previous=time
    renderer.copyFramebufferToTexture(image)
    uniforms.sampleIndex.value=j
    uniforms.prior.value=buffers[1-j%2].texture
    renderer.setRenderTarget(j===samples-1?null:buffers[j%2])
    renderer.render(stage,lens)
    // The following scene and its bloom pass both start on the
    // normal multisampled framebuffer, even when no water is visible.
    renderer.setRenderTarget(null)
   }
  }
 }
 async function setup(plan){
  check(!take,'reload before starting another take')
  await cosmos.surfacesReady
  take=plan;fps=take.fps??60;count=take.frames
  check(Number.isInteger(fps)&&fps>=10&&fps<=120&&Number.isInteger(count)&&count>0,'invalid frames or fps')
  check(take.chapter==null||take.chapter>0&&take.chapter===devChapter,'chapter must match the URL')
  check(take.world==null||readCode(take.world)===seed,'world must match the URL')
  check(take.scene==null||take.scene===devScene&&chapterForScene(take.scene)===devChapter,'scene must match the URL')
  check(take.shot==null||take.scene!=null,'shot requires a scene')
  if(take.replay!=null)replay=F.modules.replay.create(take,check)
  const s=replay?replay.start:take.start||{}
  sequence()
  check(!take.score||!take.music,'choose either the live score or a music track')
  check(take.chatter===undefined||typeof take.chatter==='boolean','chatter must be true or false')
  sound=!!take.effects;music=!!take.score;voice=false;motion=take.motion!==false
  F.modules.speech.setChatter(take.chatter!==false)
  renderPercent=take.scale??100
  check(Number.isInteger(renderPercent)&&renderPercent>=25&&renderPercent<=200,'scale must be 25–200')
  picture=readLook(take.grade)
  resizeScene()
  check(cinematic===(take.tour!=null),'tour requires cinematic capture URL')
  if(take.tourLabels!=null)check(cinematic&&typeof take.tourLabels==='boolean','tourLabels requires a tour and a boolean')
  if(take.tourSamples!=null)check(cinematic&&Number.isInteger(take.tourSamples)&&take.tourSamples>=1&&take.tourSamples<=32,'tourSamples requires a tour and 1–32 samples')
  if(cinematic){
   const offset=take.tour
   check(Number.isFinite(offset)&&offset>=0&&offset+count/fps<=180,'tour outside 0–180 seconds')
   check(!take.start&&!take.chapter&&!take.scene&&!take.inputs&&!take.score&&!take.hud,'tour supplies placement, camera and timeline')
   path=tourPath()
   await cosmos.prepareRoute(path)
   if(take.tourLabels){
    titles=tourTitles(path)
    titles.layer.classList.add('labels-only')
    titles.draw(offset)
    await document.fonts.ready
   }
   if(take.tourSamples>1)expose=shutter(take.tourSamples)
   time=offset
   path.sample(time);path.sky(time);telemetry();eye.copy(pos)
   lastVelocity.copy(vel)
   if(sound)await buildAudio(new OfflineAudioContext(2,Math.round(count*rate/fps),rate))
   return inspect()
  }
  time=s.time??0
  check(Number.isFinite(time)&&time>=0,'invalid time')
  advanceOrbitals(time)
  if(s.ship!=null){
   tier=fleet.indexOf(ref(fleet,s.ship))
   loadShip()
  }
  if(s.credits!=null){
   check(Number.isSafeInteger(s.credits)&&s.credits>=0,'invalid credits')
   credits=s.credits
  }
  if(s.cargo){
   check(Array.isArray(s.cargo)&&s.cargo.every(k=>Number.isInteger(k)&&goods[k])&&s.cargo.length<=fleet[tier].capacity,'invalid cargo')
   cargo=s.cargo.slice()
  }
  check(!devChapter||!s.features,'chapter supplies its own feature data')
  savedFeatures=s.features
  if(s.town!=null||s.rescue!=null){
   check(!devChapter,'town and rescue use free flight')
   const data=F.modules.developer.settlement()
   check(data,'no staging site on this world')
   const site=data.towns[0]
   if(s.rescue!=null){
    check(s.rescue===true,'use rescue: true')
    savedFeatures={...s.features,rescue:{active:{planet:site.planet,xyz:site.xyz,locked:true}}}
   }else{
    check(Number.isInteger(s.town)&&s.town>=0&&s.town<=3,'town stage must be 0–3')
    site.stage=s.town;site.pop=[0,4,12,36][s.town]
    savedFeatures={...s.features,settlement:data}
   }
  }
  F.boot()
  if(dock&&!dock.wild)portModel(dock)
  stage(s)
  direct(0)
  if(replay)replay.prime()
  if(take.dolly?.studio)studio=F.modules.portrait.create(take.dolly)
  if(sound||music)await buildAudio(new OfflineAudioContext(2,Math.round(count*rate/fps),rate))
  if(replay&&music)F.modules.score.update()
  if(take.scene!=null){
   drawWorld(0)
   check(F.modules.cinematics.play(take.scene,null,take.shot??0),'invalid scene or shot')
  }else if(devChapter){
   startFlight()
   if(take.skipIntro&&dialog==='cutscene')command('Escape')
  }
  if(music)await F.modules.score.ready()
  return inspect()
 }
 async function step(format='jpeg'){
  check(take&&index<count,'no remaining frames')
  press=undefined
  for(const action of events.get(index)||[])action()
  direct(index)
  if(replay)replay.render(index,fps)
  else if(path){
   check(!titles||format==='screen'||format==='skip','use screen output to capture tour labels')
   // Derive both endpoints from the same clock. Subtracting a frame
   // from a rounded timestamp can fire a cue on two consecutive steps.
   const t=take.tour+index/fps,previous=take.tour+(index-1)/fps
   if(expose&&index)expose(t,previous)
   else{
    time=t;frame++
    tourCamera(path,time,1/fps,previous)
   }
   if(expose||titles){
    const gl=renderer.getContext()
    check(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,'WebGL error on tour frame '+index)
   }
   titles?.draw(t)
   mixTourSound()
  }else advanceFrame(1/fps)
  if(studio)studio(replay.eyeFrame(),index/Math.max(1,count-1))
  check(!dialog||dialog==='cutscene'||format==='screen'||format==='skip'&&take.hud,'use screen output to capture a menu')
  // Read within the frame, before WebGL releases the back buffer.
  const data=format==='screen'||format==='skip'?null:game.toDataURL('image/'+format,.985).split(',')[1]
  index++
  await soundFrame()
  return {data,state:inspect()}
 }
 window.MeridianCapture=Object.freeze({setup,step,inspect,pcm,get elapsed(){return index/fps},
  scenes:()=>Array.from({length:18},(_,i)=>({scene:i+1,name:F.modules.story.sceneTitle(i+1),chapter:chapterForScene(i+1),shots:F.modules.cinematics.shots(i+1)})),
  atlas:()=>planets.map(p=>({id:p.id,name:p.name,biome:p.biome,ports:ports.filter(s=>s.planet===p).map(s=>[s.id,s.name])}))})
})()

