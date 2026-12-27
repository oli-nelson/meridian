// The Long Tide's two walks share the planet mesh and the player's wild
// berth, so a captain can approach either site from any direction.
;(()=>{
 const M=F.modules,chapters=[3,8],names=['The yellow raincoat','The drowned observatory']
 const silver=0x9ca9ad,iron=0x39464d,charcoal=0x19262c,oxide=0xbb5122,saffron=0xffbd20,ivory=0xe6dbbb
 const bronze=0xad733c,basalt=0x24414b,jade=0x358183,patina=0x629fa0,cyanLight=0x6df2ed,gold=0xffbf55
 const places=[],steps=[0,0]
 const surface=()=>M.settlement.surface
 const frame=i=>places[i]?.f
 const focus=i=>frame(i)&&world(frame(i),0,i?24:2,0)
 const close=i=>places[i]?.samples[2].point.clone()
 const done=i=>steps[i]===3
 function index(){
  const s=M.story?.state()
  return !s||s.complete||s.paused?-1:chapters.indexOf(s.chapter)
 }
 const current=()=>places[index()]
 const visible=i=>!!places[i]?.model
 const exists=s=>s.discovered||s.i===index()
 const near=(site,r)=>site&&site.f.pos.distanceToSquared(pos)<r*r
 const sample=site=>site?.samples[steps[site.i]]
 function choose(planet,i,previous){
  const {frame,shift,decode}=surface()
  const restored=decode(planet.id,previous)
  if(restored&&!cosmos.isWater(planet,restored.normal))return restored
  const rng=F.rng('tide-ground-'+i),pivot=frame(planet,planet.hub.pos.clone().sub(planet.pos))
  let best,score=Infinity
  const earlier=typeof savedFeatures==='undefined'?[]:savedFeatures?.settlement?.towns
  const anchors=(Array.isArray(earlier)?earlier:[]).filter(t=>t?.planet===planet.id&&Array.isArray(t.xyz)).map(t=>V().fromArray(t.xyz))
  // Check the approach, a full sized ship's footprint, and the walk from
  // the ramp. Prefer a level nave where the ship and its wings broke up.
  const tests=[[-6,0],[6,0],[0,-6],[0,6],[0,16],[-13,-11],[13,-11],[0,32],[0,47],[0,62],[-9,62],[9,62],[0,79]]
  for(let j=0;j<180;j++){
   const a=j*2.39996323,r=11000+rng()*10000
   const f=frame(planet,shift(pivot,Math.sin(a)*r,Math.cos(a)*r))
   if(cosmos.isWater(planet,f.normal)||anchors.some(t=>t.distanceToSquared(f.offset)<650**2))continue
   let rough=0
   for(const [x,z] of tests){
    const point=shift(f,x,z)
    if(cosmos.isWater(planet,point.clone().normalize())){rough=Infinity;break}
    const y=point.sub(f.offset).dot(f.normal)
    rough+=Math.abs(y)*(z<=16?1:.09)
    if(rough>=score)break
   }
   if(rough<score){score=rough;best=f}
   if(score<2.1)break
  }
  if(best)return best
  // On ocean seeds, look closer to a guaranteed patch of dry land.
  for(let j=0;j<720;j++){
   const a=j*2.39996323,r=920+j*3
   const f=frame(planet,shift(pivot,Math.sin(a)*r,Math.cos(a)*r))
   if([0,-6,9,16,32,62].every(z=>!cosmos.isWater(planet,shift(f,0,z).normalize())))return f
  }
  return frame(planet,shift(pivot,0,970))
 }
 function construct(i,f){
  const landing=surface().shift(f,0,62).add(f.planet.pos)
  const data=i?[
   [-4.6,1.34,15,'Tide gauge','The last salt line is twelve metres above us. There was a sea here when this tower was built.'],
   [5.4,1.42,5.6,'Listening shell','The shell is full of names. They used this place to call ships home through the fog.'],
   [0,1.52,-3,'Harbour lamp','Recovered a living lamp for the new settlement. It flashes twice when I lift it.']
  ]:[
   [3.7,1.04,15,'Flight recorder','Fragment recovered. The last image is a flash of yellow at a cabin window. The clock reads nine minutes past noon.'],
   [-3.8,1.42,5.5,'Yellow raincoat','A child’s coat, dry under the wreckage. Someone stitched a row of tiny ships inside the collar.'],
   [0,1.46,-4,'Cabin window','A child’s palmprint in the condensation. The recorder carried a second signal from a wreck in orbit.']
  ]
  const samples=data.map(([x,h,z,label,note])=>{
   const y=groundAt(f,x,z)+h
   return {x,y,z,point:world(f,x,y,z),label,note}
  })
  return {i,f,landing,samples,model:null,solids:[],pulse:-15}
 }
 function init(data){
  const old=typeof savedFeatures==='undefined'?null:savedFeatures?.story
  for(const [i,p] of [planets[0],planets[Math.min(2,planets.length-1)]].entries()){
   const value=data?.steps?.[i]
   if(Number.isInteger(value))steps[i]=clamp(value,0,3)
   else if(old?.chapter>chapters[i]||old?.complete)steps[i]=3
   const site=construct(i,choose(p,i,data?.sites?.[i]))
   site.discovered=steps[i]>0||data?.discovered?.[i]===true
   places.push(site)
  }
 }
 const state=()=>({steps:steps.slice(),sites:places.map(s=>s.f.offset.toArray()),discovered:places.map(s=>s.discovered)})
 function revisit(i){
  const site=places[i]
  if(!site?.discovered||guidance||mode==='eva')return false
  const plotted=F.travel('expeditions',site.f.planet,site.landing,names[i])
  if(plotted&&dock?.wild&&near(site,220))notify('Site nearby  /  Follow the amber marker on foot',4)
  return plotted
 }
 function plot(){
  const site=current()
  if(!sample(site))return false
  if(guidance||mode==='eva'){notify('Return to manual flight before plotting the expedition',4);return true}
  if(dock?.wild&&near(site,220)){
   if(dialog)closeDialog()
   notify(mode==='wild'?'Follow the amber marker to '+sample(site).label:'Leave the ship and follow the amber marker',4)
  }else F.travel('expeditions',site.f.planet,site.landing,names[site.i])
  return true
 }
 function goal(){
  const site=current(),target=sample(site)
  if(!target)return null
  return {label:names[site.i]+' · '+site.f.planet.name,detail:'Plot the landing site. Use L below 500 m. Walk to the amber marker, equip the scanner with 1 and centre '+target.label.toLowerCase()+' within 4.5 m. Click or press G. '+steps[site.i]+' of 3 readings.'}
 }
 function hint(){
  const site=current(),target=sample(site)
  if(!target||!near(site,1500)||guidance)return
  const text=mode==='wild'?'Follow the amber marker to the '+target.label.toLowerCase()+'. Equip 1, aim within 4.5 m and click or press G.':
   mode==='ship'?'Walk down the aft ramp. Look for an amber marker on the ground.':
   dock?'Leave the seat with E and walk out of the ship to investigate.':'Land on the open patch at the amber beacon. Use L below 500 m.'
  return {id:'walk-'+site.i+'-'+steps[site.i]+'-'+mode,text}
 }
 function readout(){
  const site=current(),target=sample(site)
  if(!target||mode!=='wild'||!near(site,130))return
  const d=eye.distanceTo(target.point)
  return {label:target.label,point:target.point,action:d>4.5?'Move closer':'Scan evidence'}
 }
 function scan(){
  const site=current(),item=sample(site)
  if(!item||mode!=='wild'||!near(site,130))return false
  if(M.equipment.held()!==1){notify('Equip the field scanner with 1',3);return true}
  const sight=item.point.clone().sub(eye),d=sight.length()
  if(d>4.5||sight.normalize().dot(ahead.clone().applyQuaternion(camera.quaternion))<.924){
   if(d>10)return false
   notify(item.label+'  /  '+(d>4.5?'Move within 4.5 m':'Centre the amber marker'),2.3)
   return true
  }
  if(!site.i&&steps[0]===2&&local(site.f,eye).z<item.z){
   notify('Read the glass from inside the cabin',3);return true
  }
  const i=site.i
  steps[i]++
  F.log(names[i]+' · '+item.label,item.note,'story')
  bend(390,750,.29,.035);bend(730,930,.26,.026,.008,.21)
  site.pulse=time
  F.clearTarget('expeditions')
  F.save()
  if(done(i)){
   F.dismiss()
   M.story.interlude(17+i)
  }else{
   notify('Reading '+steps[i]+' / 3  ·  Next · '+sample(site).label,4)
   F.say('Pip',item.note,'pip','curious')
  }
  return true
 }
 // The little print is painted into the fog on the actual window. Scratches,
 // heater filaments and a pair of wipe marks catch the scattered light.
 function pane(node,rng){
  const window=makeScreen(960,560),c=window.image.getContext('2d')
  const sky=c.createLinearGradient(0,0,180,560)
  sky.addColorStop(0,'#0e2937');sky.addColorStop(.4,'#446976');sky.addColorStop(.82,'#a78059');sky.addColorStop(1,'#243c46')
  c.fillStyle=sky;c.fillRect(0,0,960,560)
  for(let i=0;i<1100;i++){
   c.fillStyle=i%3?'#b2d8d929':'#1c2b323a'
   c.fillRect(rng()*960,rng()*560,1+rng()*3,1+rng()**8*77)
  }
  for(let j=0;j<10;j++){c.fillStyle='#ffde9e41';c.fillRect(0,j*54+45,960,2)}
  c.lineWidth=7;c.strokeStyle='#c2efee24'
  for(let j=0;j<12;j++){c.beginPath();c.arc(-104,34,400+j*10,.01,1.3);c.stroke()}
  c.save();c.translate(478,317);c.rotate(-.16)
  function imprint(x,y,a,b,r){
   c.fillStyle='#eedbbd';c.shadowColor='#ffbf5d';c.shadowBlur=14
   c.beginPath();c.ellipse(x,y,a,b,r,0,TAU);c.fill()
  }
  imprint(0,0,61,73,.14);imprint(-49,8,34,47,-.6)
  imprint(-87,-18,17,45,-.66)
  for(let j=0;j<4;j++)imprint(-48+j*34,-98-[4,22,12,-16][j],13,j===3?39:47,(j-1)*.15)
  c.shadowBlur=0
  for(let i=0;i<570;i++){
   c.fillStyle='#4d5b5e5c';c.fillRect(rng()*180-90,rng()*267-183,rng()*5,1+rng()*5)
  }
  c.restore()
  c.strokeStyle='#cbeaf3a1';c.lineWidth=2
  for(let i=0;i<14;i++){
   let x=810,y=115
   c.beginPath();c.moveTo(x,y)
   for(let j=0;j<8;j++){x+=Math.cos(i*2.4)*33+rng()*18-9;y+=Math.sin(i*2.4)*26+rng()*17-8;c.lineTo(x,y)}
   c.stroke()
  }
  const glass=new T.Mesh(new T.PlaneGeometry(1.86,1.08),new T.MeshBasicMaterial({map:window}))
  node.add(glass)
 }
 function wreck(site){
  const f=site.f,random=F.rng('coastguard')
  const {box,light,tube,oval,beam,flush,moving,panelSign,flare,finish}=surface().kit(f)
  const [rec,coat,glass]=site.samples
  const block=(x,z,w,d)=>site.solids.push([x,z,w/2+.24,d/2+.24])
  const h=groundAt(f,0,0)
  // The aft bulkhead has torn away. Enter between two split pressure
  // ribs. Both the scan route and the floor follow the real terrain.
  const ceiling=Math.max(...[-4,0,3].map(z=>groundAt(f,0,z)))+3.18
  for(const s of [-1,1]){
   const x=s*2.7
   box(x,h+.78,-1.02,.37,4.55,7.23,iron)
   block(x,-1,.44,7.4)
   box(x+s*.22,h+1.23,-1.04,.26,2.77,7.3,ivory)
   box(x+s*.36,h+1.24,-1.04,.13,.41,7.36,oxide)
   for(let j=0;j<5;j++){
    const z=2.64-1.6*j
    beam(x,h-.63,z,x,ceiling-.6,z,.24,silver)
    beam(x,ceiling-.6,z,x*.66,ceiling,z,.25,silver)
    tube(x,ceiling-.67,z,.18,.26,iron,PI/2)
    if(j===0)light(x*.94,h+1.71,z+.18,.08,1.26,.06,gold)
    if(j===2||j===3){
     box(s*2.05,h+.54,z,.8,1.6,.82,charcoal)
     box(s*1.95,h+.57,z+.42,.76,.14,.67,oxide)
     box(s*2.02,h+1.35,z,.51,.36,.33,iron)
     block(s*2,z+.15,.93,1.37)
     for(const side of [-1,1])beam(s*2+side*.22,h+1.16,z+.19,s*2-side*.22,h+.57,z+.54,.062,silver)
    }
   }
   for(let k=0;k<8;k++)box(x-s*.19,h+2.01,-3.76+k*.78,.13,.4,.61,k%2?charcoal:silver)
   light(x*.64,ceiling-.19,-.84,.14,.08,6.42,cyanLight)
   box(x*.68,ceiling,-.9,1.36,.32,7.65,ivory,0,0,-s*.076)
   beam(x,ceiling-.19,2.7,x+s*(s>0?1.46:1.04),ceiling+.24,3.54,.21,oxide)
  }
  box(0,ceiling,-2.14,2.75,.28,4.82,iron)
  for(let j=0;j<4;j++)beam(-1.85,ceiling,2.51-j*2,1.85,ceiling,2.51-j*2,.24,iron)
  // Surviving cockpit glass and heater rails.
  box(0,glass.y-.28,-4.62,5.75,4.23,.86,iron)
  block(0,-7.95,5.58,7.44)
  box(0,glass.y,-4.17,2.36,1.52,.23,silver)
  box(0,glass.y,-4.06,2.08,1.29,.1,charcoal)
  for(const s of [-1,1]){
   light(s*1.11,glass.y,-4.037,.044,1.18,.06,gold)
   for(let j=0;j<5;j++)tube(s*.99,glass.y+.48-j*.24,-4.01,.026,.05,silver,PI/2)
   box(s*1.77,glass.y-.1,-4,.71,1.38,.54,iron)
   for(let j=0;j<6;j++){
    box(s*1.77,glass.y+.39-.16*j,-3.72,.59,.109,.04,charcoal)
    light(s*1.57,glass.y+.39-.16*j,-3.685,.051,.041,.045,j<2?cyanLight:oxide)
   }
  }
  panelSign('09  ·  Coastguard',0,glass.y+.99,-3.98,2.16)
  flush()
  pane(moving(0,glass.y,-4),random)
  // The aft tip of the nose fits into the rear face of the bulkhead.
  // Its longest radius is 3.265 m, clear of the pane at z = -4.
  oval(0,h+1.49,-8.01,5.59,3.64,6.53,ivory,.18,.14,0)
  oval(0,h+1.43,-8.36,5.65,1.25,6.51,oxide,.18,.14,0)
  box(.81,h+3.22,-8,1.88,.41,1.91,charcoal,.18)
  beam(.81,h+3.25,-8,1.64,h+5.73,-7.91,.083,silver)
  tube(1.64,h+5.73,-7.91,.14,.24,gold,0,0,1)
  const distress=flare(1.64,h+5.9,-7.91,gold,7)
  // The port engine sheared halfway down the gouge. Its intake lies
  // open, exposing the remaining blades. Buckled panels trail aft.
  for(const s of [-1,1]){
   const x=s>0?7.7:-11,z=s>0?-1:7,y=groundAt(f,x,z)
   // The detached port wing ends clear of the locker and its approach.
   box(x*.72,y+.83,z-1.6,s>0?6.2:4.15,.52,3.8,ivory,-.1,s*.31,-s*.13)
   if(s<0)block(x*.72,z-1.6,4.54,4.31)
   box(x*.81,y+1.15,z-1.58,1.58,.15,3.56,oxide,-.1,s*.31,-s*.13)
   tube(x,y+.9,z,1.61,6.12,iron,PI/2)
   tube(x,y+.9,z,1.65,4.62,ivory,PI/2)
   block(x,z,3.51,6.44)
   for(let j=0;j<4;j++)tube(x,y+.9,z+1.7-j*1.1,1.69,j?.14:.51,j?iron:oxide,PI/2)
   tube(x,y+.9,z+3.09,1.4,.15,charcoal,PI/2)
   for(let j=0;j<14;j++){
    const a=TAU*j/16
    box(x+.88*Math.cos(a),y+.9+.88*Math.sin(a),z+3.18,.88,.17,.086,j%2?silver:iron,.13,.21,a+.36)
   }
   tube(x,y+.9,z+3.22,.39,.39,iron,PI/2)
   tube(x,y+.9,z+3.4,.21,.23,oxide,PI/2)
   for(let j=0;j<31;j++){
    const x=s*(2.5+random()*11),z=5+random()*19
    box(x,groundAt(f,x,z)+.045,z,.28+random()*.81,.18,.33+random()*1.08,[silver,iron,oxide,ivory][j%4],random()*.47,random(),random()*.38)
   }
  }
  // The detachable recorder is still blinking in its cradle.
  box(rec.x,rec.y-.75,rec.z,.76,1.33,.68,iron,.06,0,.13)
  box(rec.x,rec.y,rec.z,.84,.59,.63,oxide)
  for(const s of [-1,1])box(rec.x+s*.28,rec.y,rec.z,.08,.64,.68,ivory)
  box(rec.x,rec.y,rec.z+.32,.42,.28,.05,charcoal)
  for(let i=0;i<4;i++)light(rec.x-.12+i*.08,rec.y,rec.z+.354,.031,.087,.013,gold)
  block(rec.x,rec.z,.85,.67)
  const blink=flare(rec.x,rec.y,rec.z+.44,gold,1.21)
  // Yellow hood hanging on the edge of a torn locker.
  const {x,y,z}=coat
  box(x,y-.51,z-.48,1.35,3.07,.62,iron,.045,0,-.055)
  box(x,y+.04,z-.12,1,.26,.23,silver)
  beam(x,y+.51,z-.27,x,y+.51,z+.05,.04,charcoal)
  oval(x,y+.31,z,.46,.49,.37,saffron)
  oval(x,y+.32,z+.123,.32,.32,.17,charcoal)
  box(x,y-.12,z,.47,.69,.19,saffron)
  for(const s of [-1,1]){
   oval(x+s*.246,y-.04,z,.2,.56,.18,saffron,0,0,s*.26)
   box(x+s*.31,y-.24,z,.135,.066,.15,ivory,0,0,s*.26)
   box(x+s*.15,y-.31,z,.25,.42,.2,saffron,0,0,s*.13)
   box(x+s*.173,y-.39,z+.107,.205,.05,.024,ivory,0,0,s*.13)
  }
  box(x,y-.13,z+.114,.014,.61,.018,bronze)
  for(let j=0;j<4;j++)tube(x+.033,y+.09-j*.115,z+.123,.017,.024,iron,PI/2)
  block(x,z-.27,1.44,.95)
  panelSign('LIFE VESTS',x,y+.79,z-.063,1.19)
  return finish(d=>{
   distress.material.opacity=motion?.29+.58*(.5+.5*Math.cos(time*3))**5:.46
   distress.scale.setScalar(Math.max(6,d*.021))
   blink.material.opacity=steps[0]?.14:motion?.59+.39*Math.sin(time*5):.65
  })
 }
 function observatory(site){
  const f=site.f,rng=F.rng('salt-lines')
  const {box,light,tube,oval,beam,flush,moving,flare,finish}=surface().kit(f)
  const [gauge,horn,lamp]=site.samples
  const block=(x,z,r)=>site.solids.push([x,z,r+.27,r+.27])
  function arc(x,y,z,r,thick,c,lo=0,hi=TAU,on=false){
   const n=Math.max(9,Math.ceil(56*(hi-lo)/TAU))
   for(let j=0;j<n;j++){
    const a=lo+(j+.5)*(hi-lo)/n
    box(x+r*Math.sin(a),y+r*Math.cos(a),z,r*.998*(hi-lo)/n+thick*.19,thick,thick,c,0,0,-a,on?1:0)
   }
  }
  // An eroded arcade encloses a nave wide enough for a procession.
  // Missing columns have left foundations with matching inlaid marks.
  for(let j=1;j<16;j++){
   const a=TAU*j/16,x=Math.sin(a)*18,z=Math.cos(a)*18
   const y=groundAt(f,x,z),height=[7,12,17,4,2,8,11,3][j%8]+rng()
   block(x,z,1.05)
   tube(x,y+.21,z,1.23,1.16,basalt)
   for(let k=0;k<4;k++){
    const r=1-.079*k
    box(x,y+height*(.123+.25*k),z,r*1.52,height*.249,r*1.2,k%2?basalt:jade,0,a)
    if(j%3!==0)box(x-r*.61*Math.sin(a),y+height*(.123+.25*k),z-r*.61*Math.cos(a),.047,height*.2,.04,cyanLight,0,a,0,1)
   }
   for(const dy of [.56,.89,height-.28])tube(x,y+dy,z,1.028,.13,bronze)
   if(height>12){
    tube(x,y+11.7,z,.98,.25,ivory)
    for(let k=0;k<4;k++)box(x+(k-1.5)*.24,y+12.1,z,.15,.65,.16,silver)
   }
   for(let k=0;k<4;k++){
    const u=x+rng()*3-1.5,v=z+rng()*3-1.5
    box(u,groundAt(f,u,v),v,.3+rng(),.13+rng()*.49,.4+rng(),k?basalt:bronze,rng(),rng(),rng())
   }
  }
  // Four bent spars converge behind the great resonator. Each surviving
  // stone is held apart from its neighbour by a conductive bronze seam.
  for(const s of [-1,1])for(const tier of [0,1]){
   const z=tier?-12:-5,span=tier?7:10,height=tier?62:s===1?52:39
   const g=groundAt(f,s*span,z)
   block(span*s,z,2.4)
   for(let j=0;j<14;j++){
    const p=j/14,x=s*(span+Math.sin(PI*p)*4.66-p*3.4),y=g+(j+.5)*height/14,r=2.21-p*1.32
    box(x,y,z,r*1.41,height/14*.96,r*1.74,j%3?basalt:patina,0,.1*s,-s*(.22*Math.cos(p*PI)-.06))
    box(x,y,z+r*.88,.24,height/14*.91,.15,bronze)
    if(j%4!==2)box(x,y,z+r*.94,.085,height/14*.73,.16,cyanLight,0,0,0,1)
    if(j%3===0)box(x,y+height/28,z,r*1.53,.28,r*1.86,bronze)
   }
   tube(span*s,g+1,z,2.68,3.8,basalt)
   tube(span*s,g+2.61,z,2.71,.19,bronze)
   beam(s*span,g+4,z,s*4.4,15,-9,1.5,jade)
   beam(s*4.4,15,-9,0,17,-9,.86,bronze)
  }
  arc(0,32,-7,15.7,1.53,basalt,.61,6.12)
  arc(0,32,-6.22,15.55,.18,bronze,.64,6.1)
  arc(0,32,-6.11,15.55,.066,cyanLight,.67,6.064,true)
  for(let k=0;k<30;k++){
   const a=.69+k*.184
   box(15.7*Math.sin(a),32+15.7*Math.cos(a),-7,1,k%3?1.88:3.74,2.13,k%3?jade:bronze,0,0,-a)
  }
  // Three lenses of a celestial instrument turn around one amber source.
  flush()
  const lenses=[]
  for(let i=0;i<3;i++){
   const r=12.8-3.23*i
   arc(0,0,0,r,.63,i===1?patina:bronze)
   arc(0,0,.32,r,.14,i===2?gold:cyanLight,0,TAU,true)
   for(let j=0;j<12;j++){
    const a=TAU*j/12
    box(r*Math.sin(a),r*Math.cos(a),0,.41,1.43,.95,j%3?jade:ivory,0,0,-a)
   }
   oval(r,0,0,1.61,1.61,1.61,gold,0,0,0,1)
   lenses.push(moving(0,32,-7))
  }
  oval(0,32,-7,4.52,4.52,4.52,gold,0,0,0,1)
  const sun=flare(0,32,-7,0xffcb5d,24)
  for(const s of [-1,1]){
   const x=s*3.4,z=-4.15,y=groundAt(f,x,z)
   block(x,z,.67)
   tube(x,y+2.2,z,.49,6.51,jade)
   tube(x,y+1,z,.55,.28,bronze)
   beam(x,y+5.33,z,0,y+7.61,z,.62,basalt)
   beam(x,y+4.93,z,0,y+7.21,z,.074,bronze)
   // Lines of turquoise tile lead from the broken gauge into the vault.
   for(let j=0;j<22;j++){
    const u=s*(2.45+.063*j),v=16-j*.88
    box(u,groundAt(f,u,v)-.04,v,.46,.22,.71,j%2?jade:basalt,0,-s*.08)
    if(j%3===0)light(u,groundAt(f,u,v)+.08,v,.13,.021,.41,cyanLight)
   }
  }
  // An old tide staff with missing upper sections and a salt crust.
  const {x,y,z}=gauge
  block(x,z,.55)
  box(x,y+2.2,z,.84,8,.74,basalt)
  for(let j=0;j<15;j++){
   const h=y-.85+j*.41
   box(x-.11,h,z+.39,j%3?.23:.53,.054,.083,ivory)
   if(j===2||j===11)light(x+.26,h,z+.411,.132,.132,.083,cyanLight)
  }
  for(let j=0;j<13;j++)oval(x+rng()*.77-.39,y+.36+rng()*.22,z+.32,.16+rng()*.25,.12,.17,ivory)
  // The listening shell is an open spiral with a brass throat.
  block(horn.x,horn.z,.86)
  tube(horn.x,horn.y-.91,horn.z,.49,1.64,basalt)
  for(let j=0;j<44;j++){
   const r=.26+j*.027,a=j*.31
   box(horn.x+r*Math.sin(a),horn.y+r*Math.cos(a),horn.z-.014*j,.18+r*.24,.26,.61,j%4?jade:bronze,0,0,-a)
   box(horn.x+r*Math.sin(a),horn.y+r*Math.cos(a),horn.z-.014*j+.32,.16,.09,.04,cyanLight,0,0,-a,1)
  }
  tube(horn.x,horn.y,horn.z,.21,.56,bronze,PI/2)
  tube(horn.x,horn.y,horn.z+.28,.165,.035,cyanLight,PI/2,0,1)
  // The recovered object echoes the proportions of the great suspended sun.
  block(0,lamp.z,.86)
  tube(0,lamp.y-1.11,lamp.z,.66,1.19,basalt)
  for(const j of [0,1,2])tube(0,lamp.y-.66-j*.17,lamp.z,.73-j*.057,.063,bronze)
  arc(0,lamp.y,lamp.z,.77,.111,bronze)
  arc(0,lamp.y,lamp.z+.059,.77,.023,cyanLight,0,TAU,true)
  flush()
  oval(0,0,0,.47,.69,.47,0xffde86,0,0,0,1)
  for(const s of [-1,1]){
   tube(0,.29*s,0,.21,.07,bronze)
   tube(0,.37*s,0,.12,.13,basalt)
   beam(s*.17,-.28,0,s*.29,0,0,.038,bronze)
   beam(s*.29,0,0,s*.17,.28,0,.038,bronze)
  }
  const lampModel=moving(0,lamp.y,lamp.z),glimmer=flare(0,lamp.y,lamp.z+.19,gold,2.24)
  return finish(d=>{
   const t=motion?time:0,lift=sat((time-site.pulse)/1.57)
   for(const [i,lens] of lenses.entries())lens.rotation.set(.16+.51*i+.11*Math.cos(t*.17),.64*i+.19*Math.sin(t*.21),t*(i===1?-.064:.048)+i*.51)
   sun.scale.setScalar(Math.max(19,d*.022))
   sun.material.opacity=.56+.2*Math.cos(t*1.35)
   lampModel.rotation.y=.27*t
   lampModel.position.y=lamp.y+.064*Math.sin(t*2.7)+(done(1)&&motion?.18*lift:0)
   glimmer.position.y=lampModel.position.y
   glimmer.material.opacity=.72+.21*Math.sin(t*3.5)
  })
 }
 function draw(){
  for(const s of places){
   const d2=s.f.pos.distanceToSquared(eye)
   if(d2>(s.i?7200:3200)**2||!exists(s)){
    if(s.model){s.model.dispose();s.model=null;s.solids.length=0}
    continue
   }
   // Once the site has come into view it belongs to the world, even
   // while the story is paused. Only evidence interactions need a chapter.
   if(!s.discovered&&!inJump()){
    s.discovered=true
    if(!guidance)F.save()
   }
   if(!s.model)s.model=s.i?observatory(s):wreck(s)
   s.model.draw(Math.sqrt(d2))
  }
 }
 function hud(){
  if(inJump())return
  const site=current(),item=sample(site)
  if(!item||!near(site,1000)){
   if(mode==='wild'&&F.tracking('expeditions')){
    const visit=places.find(s=>s.discovered&&target.pos.distanceToSquared(s.landing)<1)
    if(visit&&near(visit,1000)&&eye.distanceToSquared(visit.f.pos)>12**2)
     F.mark('landmark',visit.f.pos,names[visit.i],amber)
   }
   return
  }
  if(mode==='wild'){
   if(eye.distanceToSquared(item.point)>4.5**2||M.equipment.held()!==1)
    F.mark('evidence',item.point,item.label,amber)
  }else if(pilot()&&!dock)F.mark('expeditions',site.landing,'Landing site',amber)
 }
 F.add('expeditions',{
  init,state,done,frame,focus,close,visible,plot,revisit,hint,goal,scan,readout,draw,hud,
  reserved(point,r){return places.some(s=>s.f.pos.distanceToSquared(point)<r*r)},
  clearSite(p,here){
   for(const site of places)if(site.f.planet===p&&site.f.pos.distanceToSquared(here)<4500**2&&exists(site))
    return {pos:site.f.pos,radius:85}
  },
  pois(){
   const site=current(),item=sample(site)
   if(item&&mode==='wild'&&near(site,140))return [{id:'tide-walk-'+site.i+'-'+steps[site.i],point:item.point,label:item.label,kind:site.i?'archive':'salvage'}]
  },
  allowLanding(field){
   const site=places.find(s=>s.f.planet===field.planet&&exists(s))
   if(site&&(field.pos.distanceToSquared(site.f.pos)<34**2||world(field,0,0,field.end).distanceToSquared(site.f.pos)<28**2)){
    notify('Obstruction  /  Land at least 34 m from the expedition site',4);return false
   }
  },
  canWalk(x,z){
   if(!dock?.wild)return
   const site=places.find(s=>s.model&&near(s,620))
   if(!site)return
   const a=local(site.f,F.point()),b=local(site.f,world(dock,x,walker.y,z))
   for(const [u,v,w,d] of site.solids){
    const dx=Math.abs(b.x-u)-w,dz=Math.abs(b.z-v)-d
    if(dx<0&&dz<0&&Math.max(dx,dz)<Math.max(Math.abs(a.x-u)-w,Math.abs(a.z-v)-d))return false
   }
  }
 })
})()

