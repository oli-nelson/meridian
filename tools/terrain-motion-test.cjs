// Exercise the live WebGL shaders and camera path, independent of the picture grade.
// Run with node tools/terrain-motion-test.cjs on a WebGL 2 browser.
const assert=require('node:assert/strict')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium,executablePath}=require('./browser.cjs')

async function inspect(browser,shot,probe){
 const url=pathToFileURL(join(__dirname,'..','meridian.html'))
 url.searchParams.set('capture','1')
 const width=768,height=432
 const plan=shot&&{...require('./shots/'+shot+'.json'),width,height,frames:240,scale:100,effects:false}
 if(shot==='ground'){
  plan.motion=true
  plan.inputs.push({key:'KeyW',frame:78,hold:150},{key:'ShiftLeft',frame:168,hold:60})
 }
 if(shot)url.searchParams.set('world',plan.world)
 else url.searchParams.set('cinematic','capture')
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 try{
  await page.goto(url.href)
  if(shot)await page.evaluate(async plan=>{
   await MeridianCapture.setup(plan)
   for(let i=0;i<78;i++)await MeridianCapture.step('skip')
  },plan)
  const result=await page.evaluate(probe)
  assert.equal(await page.evaluate(()=>!renderer.getContext().isContextLost()&&renderer.getContext().getError()===0),true)
  assert.deepEqual(errors,[])
  console.log(shot||'cinematic',JSON.stringify(result))
  return result
 }finally{await page.close()}
}

// At a far-side port, the transit axis can point back towards space.
// The centre ray must keep intersecting Rhea throughout the braking turn.
function tour(){
 const path=tourPath(),last=path.jumps.at(-1),world=last.port.planet
 let margin=Infinity,clearance=Infinity,closing=Infinity,rate=0
 let nearest=Infinity,nearestFrame,shore=Infinity,shoreFrame,pan=0,metres=-1
 const jumps=path.jumps.map(({begin,end})=>[Math.round(begin*60),Math.round(end*60)])
 const descent=[],lowFrames=[0,0,0,0]
 let coastMin=Infinity,coastMax=0
 const prev=Q()
 for(let i=0;i<180*60;i++){
  const t=i/60
  path.sample(t)
  const travelled=path.distance(t)
  if(travelled<metres)throw Error('Odometer reversed at '+t)
  metres=travelled
  if(i>=70*60&&i<=80*60){
   const distance=pos.distanceTo(ports[54].pos)
   if(distance<nearest){nearest=distance;nearestFrame=i}
  }
  if(i===96*25){
   const at=local(ports[15],pos)
   if(Math.abs(at.x)>.1||Math.abs(at.z-38)>.1)throw Error('Missed the outer door on beat 96')
  }
  if(t>100&&t<=175){
   pan=Math.max(pan,prev.angleTo(rot)*60)
   const q=pos.clone().sub(world.pos),alt=q.length()-world.radius
   if(alt<shore){shore=alt;shoreFrame=i}
   if(alt<1800){
    const land=cosmos.height(world,q.normalize())
    if(q.dot(last.port.normal)<.996)throw Error('Outside the Oriel valley')
    const height=alt-land,water=cosmos.isWater(world,q)
    if([264,304,344,384].includes(i/25))descent.push({land,clearance:height,water})
    // Count sustained passes at the actual surface. A high flyover
    // that happens to cross the right elevation bands is insufficient.
    if(land>800&&height<17)lowFrames[0]++
    if(land>200&&land<400&&height<6)lowFrames[1]++
    if(land>20&&land<115&&height<7)lowFrames[2]++
    if(water&&height<3)lowFrames[3]++
   }
   if(t>=125&&t<=129||t>=141&&t<=145){
    coastMin=Math.min(coastMin,vel.length())
    coastMax=Math.max(coastMax,vel.length())
   }
  }
  for(const p of planets){
   const n=pos.clone().sub(p.pos),alt=n.length()-p.radius
   if(alt<6100)clearance=Math.min(clearance,alt-levelAt(p,n.normalize()))
  }
  if(t>last.end-1.42&&t<last.end+4.57){
   const to=world.pos.clone().sub(pos)
   margin=Math.min(margin,Math.asin(world.radius/to.length())-ahead.clone().applyQuaternion(rot).angleTo(to))
   closing=Math.min(closing,vel.dot(to.normalize()))
   rate=Math.max(rate,prev.angleTo(rot)*60)
  }
  prev.copy(rot)
 }
 return {port:last.port.name,clearance,closing,marginDegrees:margin*180/Math.PI,peakDegreesPerSecond:rate*180/Math.PI,
  jumps,nearestFrame,shore,shoreFrame,descent,lowFrames,coastMin,coastMax,pan:pan*180/Math.PI}
}

// Observe the actual target writes. A partially populated chart must
// stay inaccessible, even if a teleport cuts the approach short.
function descend(){
 const site=ports.find(st=>st.name==='Birch Clinic'),p=site.planet
 const draw=renderer.render.bind(renderer),strips=[]
 renderer.render=(sc,cam)=>{
  const dst=renderer.getRenderTarget()
  if(dst?.width===2048&&sc.children[0]?.material?.uniforms?.gridKey)
   strips.push(dst.scissor.toArray())
  return draw(sc,cam)
 }
 function approach(n,altitude){
  eye.copy(n).multiplyScalar(p.radius+altitude).add(p.pos)
  camera.quaternion.copy(aim(n.clone().negate(),up))
  time+=1/60
  cosmos.update(eye,camera,time,false)
  cosmos.bakeLight(renderer,time)
  const grove=cosmos.environment()[3].children.find(o=>o.userData.regional)
  return !!grove.material.uniforms.groundTiles.value
 }
 const published=[]
 for(let i=0;i<16;i++)published.push(approach(site.normal,3700-90*i))
 const other=site.normal.clone().negate()
 const early=approach(other,3300),landed=approach(other,1600)
 return {strips,published,early,landed}
}

// Preserve wind, soil and plant position. Read stem heights from the game's
// actual blade vertex shader as the eye moves through both visibility bands.
async function walk(){
 const cover=cosmos.environment()[3],u=cosmos.mapUniforms
 const lens=new T.OrthographicCamera(-1,1,1,-1,0,1),layers=[]
 const up=u.localUp.value,forward=camera.getWorldDirection(V()).projectOnPlane(up).normalize()
 lens.up.copy(up);lens.lookAt(forward)
 for(const mesh of cover.children[0].children.filter(o=>o.material.defines.BLADE)){
  const {defines,uniforms:original,vertexShader}=mesh.material
  const a=mesh.geometry.attributes,points=new T.BufferGeometry(),tips=[]
  for(let i=0;i<a.position.count;i++){
   if(!a.spray.getZ(i)&&a.position.getY(i)>0&&a.bladeRoot.getZ(i)===0&&a.bladeRoot.getW(i)===0)tips.push(i)
  }
  for(const [name,attr] of Object.entries(a)){
   if(name==='positionSize'||name==='traits')continue
   const values=tips.flatMap(i=>Array.from(attr.array.slice(i*attr.itemSize,(i+1)*attr.itemSize)))
   points.setAttribute(name,new T.Float32BufferAttribute(values,attr.itemSize))
  }
  const height=Math.ceil(tips.length/128),pixels=new Uint8Array(128*height*4)
  const target=new T.WebGLRenderTarget(128,height,{depthBuffer:false}),scene=new T.Scene()
  const plant=new T.Vector4().fromArray(a.positionSize.array)
  const uniforms={...original,positionSize:{value:plant},traits:{value:new T.Vector4().fromArray(a.traits.array)},
   bedOffset:{value:V()},eyePhase:{value:V()}}
  const end=vertexShader.lastIndexOf('gl_Position=projectionMatrix*viewMatrix*vec4(worldPos,1.);')
  if(end<0||!tips.length)throw Error('Missing blade positions')
  const shader=vertexShader.slice(0,end).replace('attribute vec4 positionSize,traits;','uniform vec4 positionSize,traits;')+`
    float tip=round((dot(worldPos-root,localUp)+2.)*10000.);
    feature=vec3(floor(tip/256.),mod(tip,256.),255.)/255.;
    gl_Position=vec4(2.*(vec2(gl_VertexID%128,gl_VertexID/128)+.5)/vec2(128.,${height}.)-1.,0.,1.);
    gl_PointSize=1.;
   }`
  const probe=new T.Points(points,new T.ShaderMaterial({uniforms,defines,vertexShader:shader,
   fragmentShader:'varying vec3 feature;void main(){gl_FragColor=vec4(feature,1.);}',depthTest:false,depthWrite:false}))
  probe.frustumCulled=false;scene.add(probe)
  const reach=Number(defines.REACH),root=forward.clone().multiplyScalar(5).addScaledVector(up,-1.62)
  let fixed,seen=Infinity,motion=0
  for(const fraction of [0,.28,.53,.73,.85,.96,.985]){
   const at=forward.clone().multiplyScalar(fraction*Math.sqrt(reach*reach-1.62*1.62)).addScaledVector(up,-1.62)
   const offset=root.clone().sub(at)
   plant.set(at.x,at.y,at.z,plant.w)
   uniforms.eyePhase.value.copy(u.eyePhase.value).add(offset)
   uniforms.bedOffset.value.copy(u.bedOffset.value).add(offset)
   renderer.setRenderTarget(target);renderer.render(scene,lens)
   renderer.readRenderTargetPixels(target,0,0,128,height,pixels);renderer.setRenderTarget(null)
   const heights=tips.map((_,i)=>pixels[4*i+2]===255?pixels[4*i]*256+pixels[4*i+1]:null)
   fixed??=heights
   let count=0
   for(let j=0;j<heights.length;j++)if(heights[j]!=null&&fixed[j]!=null){
    motion=Math.max(motion,Math.abs(heights[j]-fixed[j]))
    count++
   }
   seen=Math.min(seen,count)
  }
  layers.push({reach,seen,maxTipMovementMM:motion/10})
  points.dispose();target.dispose();probe.material.dispose()
 }
 // The old matrix must still map the same world point to its old texel
 // when the sun cascade switches halves. Walk across several refreshes.
 const place=eye.clone(),old=V()
 let handoffs=0,slot=u.sunSlot.value.x,maxError=0
 let walking,turn
 for(let i=0;i<150;i++){
  if(i===90){walking=place.distanceTo(eye);turn=eye.clone()}
  old.subVectors(place,eye).applyMatrix4(u.grassSun.value)
  await MeridianCapture.step('skip')
  if(u.sunSlot.value.x===slot)continue
  if(u.sunHistory.value.x<.9)throw Error('Abrupt grass shadow change')
  const prior=place.clone().sub(eye).applyMatrix4(u.oldGrassSun.value)
  maxError=Math.max(maxError,prior.distanceTo(old))
  slot=u.sunSlot.value.x
  handoffs++
 }
 return {layers,handoffs,maxError,metres:walking,sprintMetres:turn.distanceTo(eye)}
}

// Hold an orthographic reference camera over a 4.6 km square. Move the
// observer that selects the quadtree, then publish new lighting while the
// eye is still. The depth at a fixed point must survive every swap.
function fly(){
 const p=dock.planet,u=cosmos.mapUniforms,R=p.radius
 const n=eye.clone().sub(p.pos).normalize()
 const forward=camera.getWorldDirection(V()).projectOnPlane(n).normalize()
 const origin=eye.clone().addScaledVector(n,5300)
 const lens=new T.OrthographicCamera(-2304,2304,2304,-2304,.1,12000)
 lens.position.copy(origin).sub(eye);lens.up.copy(forward);lens.lookAt(lens.position.clone().sub(n))
 const target=new T.WebGLRenderTarget(512,512),buf=new Uint8Array(512*512*4)
 const land=cosmos.environment()[1],local=new T.Scene()
 local.add(land)
 for(const m of land.children){
  const mat=m.material
  // Linear depth for this orthographic view only. Keep the actual mesh,
  // morph, tile cache, stitching and material variants.
  const project='gl_Position.z=(projectDepth(gl_Position.w)*2.-1.)*gl_Position.w;'
  if(!mat.vertexShader.includes(project))throw Error('Missing terrain depth projection')
  mat.vertexShader=mat.vertexShader.replace(project,'')
  mat.fragmentShader=`varying vec3 worldPos;
   void main(){
    float h=round(((viewMatrix*vec4(worldPos,1.)).z+7000.)*100.);
    gl_FragColor=vec4(floor(h/65536.),mod(floor(h/256.),256.),mod(h,256.),255.)/255.;
   }`
  mat.needsUpdate=true
 }
 function read(){
  renderer.setRenderTarget(target);renderer.render(local,lens)
  renderer.readRenderTargetPixels(target,0,0,512,512,buf);renderer.setRenderTarget(null)
  const values=new Int32Array(512*512)
  for(let i=0;i<values.length;i++){
   const j=4*i
   values[i]=buf[j]*65536+buf[j+1]*256+buf[j+2]
   if(!values[i])throw Error('Hole in terrain mesh at sample '+i)
  }
  return values
 }
 let prior,clock=time,handovers=0,maxChange=0,maxStepP99=0
 let shadowSwaps=0,minHistory=1,maxShadowError=0
 const anchor=u.reliefUp.value.clone()
 function move(step){
  const dir=n.clone().multiplyScalar(R).addScaledVector(forward,step).normalize()
  eye.copy(dir).multiplyScalar(R+1600).add(p.pos);lens.position.copy(origin).sub(eye)
  cosmos.update(eye,lens,clock,false);cosmos.bakeLight(renderer,clock)
 }
 for(const step of [0,12,24,36,48,60,72,84,96,108,120,240,480,920,1520,1910,2590,3520,5140,6720,8200]){
  move(step)
  const start=read()
  if(prior&&step<=120){
   const diff=start.map((v,i)=>Math.abs(v-prior[i])).sort()
   maxStepP99=Math.max(maxStepP99,diff[Math.floor(diff.length*.99)]/100)
  }
  prior=start
  if(step>=1520){
   for(let i=0;i<65;i++)cosmos.bakeLight(renderer,clock+=1/60)
   const end=read()
   if(anchor.distanceTo(u.reliefUp.value)*R>1){
    handovers++;anchor.copy(u.reliefUp.value)
   }
   for(let i=0;i<end.length;i++)maxChange=Math.max(maxChange,Math.abs(start[i]-end[i]))
  }
  clock+=1/60
 }
 target.dispose()
 // Move continuously to trigger distance-based swaps. Verify that
 // publishing the staged depth buffer keeps the last complete projection.
 move(0)
 const point=eye.clone().addScaledVector(n,-600)
 for(let i=1;i<=70;i++){
  const slot=u.sunSlot.value.z
  const before=point.clone().sub(eye).applyMatrix4(u.farSun.value)
  clock+=1/60
  move(12*i)
  if(slot===u.sunSlot.value.z)continue
  shadowSwaps++
  minHistory=Math.min(minHistory,u.sunHistory.value.z)
  const after=point.clone().sub(eye).applyMatrix4(u.oldFarSun.value)
  maxShadowError=Math.max(maxShadowError,before.distanceTo(after))
 }
 return {handovers,maxChangeCM:maxChange,maxStepP99,shadowSwaps,minHistory,maxShadowError}
}

// Read the terrain normal before the material adds bump detail. In the
// amphitheatre the smoothed slope can point across a ridge. Using that
// slope to orient a triangle used to turn entire faces black.
function ridgeNormals(){
 const land=cosmos.environment()[1],local=new T.Scene()
 local.add(land)
 for(const {material} of land.children){
  const marker='float detail=1.,steep=1.-clamp(dot(n,face),0.,1.);'
  if(!material.fragmentShader.includes(marker))throw Error('Missing ground normal calculation')
  material.fragmentShader=material.fragmentShader.replace(marker,`
    float radial=dot(n,face);
    floorMix=1.;
    return vec3(radial<-.01?1.:0.,radial<.75?1.:0.,1.);
    ${marker}`).replace('if(floorMix>=1.){emitGround(col);return;}','if(floorMix>=1.){gl_FragColor=vec4(col,1.);return;}')
  material.needsUpdate=true
 }
 const w=game.width,h=game.height,buf=new Uint8Array(w*h*4)
 const target=new T.WebGLRenderTarget(w,h)
 renderer.setRenderTarget(target);renderer.render(local,camera)
 renderer.readRenderTargetPixels(target,0,0,w,h,buf)
 renderer.setRenderTarget(null);target.dispose()
 let inward=0,steep=0
 for(let i=0;i<buf.length;i+=4){
  if(buf[i+2]!==255)continue
  if(buf[i])inward++
  if(buf[i+1])steep++
 }
 return {inward,steep}
}

async function main(){
 const browser=await chromium.launch({executablePath,args:process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:[]})
 try{
  const path=await inspect(browser,null,tour)
  assert.equal(path.port,'Oriel Depot')
  assert.ok(path.clearance>1&&path.closing>0&&path.marginDegrees>0&&path.peakDegreesPerSecond<32,'Invalid last warp approach or obstructed route')
  // Emerald Canopy Skyward, 144 bpm at 60 fps. Check the actual rail,
  // including both bends into the valley and the glide over the lagoon.
  assert.deepEqual(path.jumps,[[32,56],[128,152],[208,228]].map(pair=>pair.map(beat=>25*beat)))
  // The lens tracks the terraces from beat 183. Closest approach is
  // one beat later, as the camera passes the centre of the works.
  assert.ok(Math.abs(path.nearestFrame-184*25)<5,'Missed the Orchid Forge pass')
  const [snow,forest,jungle,swamp]=path.descent
  assert.ok(snow.land>900&&snow.clearance<10)
  assert.ok(forest.land>220&&forest.land<400&&forest.clearance<4)
  assert.ok(jungle.land>20&&jungle.land<120&&jungle.clearance<7)
  assert.ok(swamp.water&&path.shore>1.3&&path.shore<2&&Math.abs(path.shoreFrame/60-161)<.5)
  assert.ok(path.lowFrames.every((n,i)=>n>=[3,7,7,8][i]*60),'Too little time inside a biome')
  assert.ok(path.coastMin>10&&path.coastMax/path.coastMin<1.06,'Uneven speed under the canopy')
  assert.ok(path.pan<38,'Abrupt turn on the last descent')
  const chart=await inspect(browser,null,descend)
  assert.deepEqual(chart.published,Array.from({length:16},(_,i)=>i===15))
  assert.deepEqual(chart.strips.slice(0,16),Array.from({length:16},(_,i)=>[0,i*128,2048,128]))
  assert.ok(!chart.early&&chart.landed)
  assert.deepEqual(chart.strips.slice(16),[[0,0,2048,128],[0,128,2048,1920]])
  const grass=await inspect(browser,'ground',walk)
  assert.ok(grass.layers.length===2&&grass.layers.every(s=>s.seen>200&&s.maxTipMovementMM<3),'Blade tips moved with the camera')
  assert.ok(grass.metres>4&&grass.sprintMetres>6&&grass.handoffs>=3&&grass.maxError<.00001,'Unstable grass shadow reprojection')
  const terrain=await inspect(browser,'vista',fly)
  assert.ok(terrain.handovers>=2&&terrain.maxChangeCM===0,'Updating the lighting moved the ground')
  assert.ok(terrain.maxStepP99<.5,'Excessive shape changes while flying')
  assert.ok(terrain.shadowSwaps>=2&&terrain.minHistory>.85&&terrain.maxShadowError<.00001,'Abrupt far shadow refresh')
  const cliff=await inspect(browser,'amphitheatre',ridgeNormals)
  assert.ok(cliff.steep>1000,'Missing exposed cliff faces')
  assert.equal(cliff.inward,0,'Terrain normals flipped into the planet')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

