// The expedition journal keeps one verified specimen of each type per world.
// The last six live frames are retained separately with a strict storage limit.
;(()=>{
 const surface=()=>F.modules.settlement.surface
 const fieldKinds=['rock','flora','ocean']
 const kindNames={orbit:'Orbital survey',air:'Atmosphere',squall:'Severe weather',rock:'Geology',flora:'Plant life',ocean:'Marine life',wing:'Sky fauna'}
 const samples={
   Forest:['Root amber','Copper fern','Hollow kite','Each spring a new frond unfurls under the old one. The copper scales keep frost away from its tip.'],
   Jungle:['Emerald schist','Rope orchid','Crown glider','A single thread of root can reach the ground from the tallest tree. New leaves fan out along its length.'],
   Snowfields:['Frost agate','Snow lantern','White racer','Light passes through the snow to a bulb beneath it. The first sign of a flower is a ring of meltwater.'],
   Swamp:['Bog iron','Raft lily','Delta skimmer','Air pockets hold the leaves above water. Their fine roots slow the current enough to build islands of silt.'],
   'Temperate':['Honey quartz','Lantern cane','Orchard kite','Clouds of sweet spores collect behind each cup. The kites feed on them just before rain.'],
   'Red desert':['Wind glass','Rust sundial','Dune sail','Copper scales face the cold sky at night. Water condenses on their edges and collects at the root.'],
   'Glacial':['Mirror shale','Bluefire spindle','Frost ribbon','Dark needles melt pockets of snow. When the water freezes again the roots crack the ice a little deeper.'],
   'Volcanic':['Cinder obsidian','Torch coral','Cinder ray','The crown opens in a pulse of heat. Its seeds catch the next column of rising air.'],
   'Archipelago':['Pearl basalt','Foam reed','Tide glider','A salt membrane channels moisture down the hollow stem. Each new blade grows toward the shore.'],
   'Salt flats':['Violet halite','Brine fan','White pennant','The upper leaf crystals shed in strong wind, carrying spores across the salt pan.'],
   'Ice shelf':['Frazil crystal','Ribbon anemone','Aurora sail','Trapped bubbles scatter light deep into the ice. The ribbon survives for years between thaws.'],
   'Basalt peaks':['Columnite','Basalt bell','Ridge leviathan','The bell rings when the pressure drops. A whole slope will sound before a storm arrives.'],
   'Grasslands':['Pollen amber','Sun cup','Prairie manta','Invertebrates burrow under the cup. Their tunnels leave ripples visible in the blades of grass.'],
   'Cloud forest':['Fog opal','Vapour orchid','Mist giant','The crown combs the wet air. A hundred orchids can feed a single running stream.'],
   'Ochre canyons':['Layered jasper','Flint bloom','Copper ray','Strata in the petals echo the bands in the rock. Pollen blown out of the gorge glitters like dust.'],
   'Slate mesas':['Night mica','Slate lyre','Tabletop kite','Each tine carries a different note. A breeze moving along the mesa plays the same scale for miles.']
 }
 const palettes=[
   [0x204e46,0x68b56b,0xffce73,0x98ffce],[0x743c41,0xe6884c,0xffdf8b,0xff8653],
   [0x235268,0x59adaf,0xddfaff,0x81edff],[0x523856,0xbe5f49,0xf5c087,0xff6857]
 ]
 const sampleInfo=p=>samples[p.biome]||samples['Temperate']
 const fieldMode=()=>mode==='field'||mode==='wild'
 const records=[],photos=[],plots=[],models=new Map()
 let school=null,shutter=null,showUntil=-1,sheet=0,lastPosition=null,sampleWorld=null
 const ease=t=>t*t*(3-2*t)
 const has=(p,kind)=>records.some(r=>r.planet===p.id&&r.kind===kind)
 const validKinds=p=>Object.keys(kindNames).filter(k=>k!=='ocean'||p.type===0)
 function kindName(p,kind){
   const [rock,flora,wing]=sampleInfo(p)
   return ({rock,flora,wing,orbit:p.name+' · '+p.biome,air:'Thermal profile',squall:'Storm cell',ocean:'Glass medusa'})[kind]
 }
 function coordinates(offset){
   const n=offset.clone().normalize(),lat=Math.asin(clamp(n.y,-1,1))*180/PI,lon=Math.atan2(n.x,n.z)*180/PI
   return Math.abs(lat).toFixed(4)+'° '+(lat<0?'S':'N')+' · '+Math.abs(lon).toFixed(4)+'° '+(lon<0?'W':'E')
 }
 function entryText(p,r){
   const [rock,flora,wing,note]=sampleInfo(p)
   return {
     orbit:p.biome+' terrain. Radius '+money(p.radius/1000)+' km. '+p.outposts+' ground outposts and '+p.stations+' orbital berths.',
     air:'Wind '+r.wind+' m/s. Cloud density '+r.cloud+'%. The survey buoy recorded a profile at '+range(r.altitude)+' above the surface.',
     squall:'Wind '+r.wind+' m/s. The instrument logged '+r.cloud+'% cloud density inside the front.',
     rock:rock+' forms in '+p.biome.toLowerCase()+' terrain. The outer rind preserves a mineral record of the prevailing winds.',
     flora:note,
     ocean:'Ribbon tentacles filter organic matter from the waves. A ring of light signals other medusae just below the surface.',
     wing:'Adult '+wing.toLowerCase()+' with a 74 m wingspan. Ribs flex in sequence to hold the animal in a rising column of air.'
   }[r.kind]
 }
 function fieldModel(f,kind){
   const {part,oval,tube,light,beam,finish,flush,moving,flare}=surface().kit(f)
   const p=f.planet,[base,leaf,edge,lumen]=palettes[p.type],rng=F.rng('sample'+p.id+kind)
   let joint
   if(kind==='rock'){
     const dark=[0x4a4649,0x78493c,0x3e576a,0x403745][p.type]
     const mineral=[0x558376,0xc57844,0x73aeb9,0x984f44][p.type]
     const prism=new T.CylinderGeometry(.76,1,1,6),tip=new T.CylinderGeometry(0,.76,1,6)
     oval(0,-.17,0,2.4,1.1,2.25,dark)
     for(let j=0;j<14;j++){
       const a=j*2.39996,r=.94*Math.sqrt(j/14),h=1.84-r*1.52+rng()*.54,x=r*Math.cos(a),z=r*Math.sin(a)
       // Grow the tapered shaft and point along the same tilted axis.
       const axis=V(.48*x,1,.48*z).normalize(),rot=Q().setFromUnitVectors(up,axis)
       const width=.153+.077*rng(),cap=width*(.83+rng()*.72),stem=h-cap
       const base=V(x*.72,-.16,z*.72),centre=base.clone().addScaledVector(axis,stem*.5)
       part(prism,centre.x,centre.y,centre.z,width,stem,width,j%3?dark:mineral,rot)
       centre.copy(base).addScaledVector(axis,stem+cap*.5)
       part(tip,centre.x,centre.y,centre.z,width,cap,width,j%3?mineral:edge,rot)
     }
     prism.dispose();tip.dispose()
   }else if(kind==='ocean'){
     // The crown and tendrils move together relative to the water surface.
     oval(0,.15,0,2.21,.94,2.21,0x31968e)
     oval(0,.36,0,1.73,.79,1.73,0x96c292)
     for(let j=0;j<16;j++){
       const a=j*PI/8,x=Math.sin(a),z=Math.cos(a)
       oval(x*.8,.24,z*.8,.21,.56,.446,0x45b2bb,.95,a)
       light(x*1.04,.159,z*1.04,.123,.07,.131,j%3?0xffce80:0x84f8ff)
       beam(x,-.1,z,x*1.31,-.92,z*1.31,.065,0x89bdc1)
     }
     joint=moving(0,0,0)
   }else{
     const height=1.43+p.id*.106
     for(let j=0;j<9;j++){
       const a=j*2.39996
       oval(Math.sin(a)*.35,.17,Math.cos(a)*.35,.16,.28,1.01,base,-.32,a)
     }
     for(const k of [-1,0,1]){
       const h=height-.42*Math.abs(k),x=k*.31
       beam(0,-.21,0,x,h,0,.077,leaf)
       tube(x,h,0,.104,.15,edge)
       for(let j=0;j<5;j++){
         const a=j*2.39996,dy=h*(.24+j*.118)
         oval(x*(dy/h)+Math.sin(a)*.186,dy,Math.cos(a)*.186,.113,.124,.57,leaf,-.43,a)
       }
     }
     flush()
     const petals=[7,12,5,9][p.type]
     for(const k of [-1,0,1]){
       const h=height-.42*Math.abs(k),x=k*.31
       for(let j=0;j<petals;j++){
         const a=j*TAU/petals
         oval(x+Math.sin(a)*.18,h+.154,Math.cos(a)*.18,.124,.074,.494,j%2?edge:leaf,-.74,a)
       }
       tube(x,h+.174,0,.082,.113,lumen,0,0,1)
     }
     joint=moving(0,0,0)
     flare(0,height+.23,0,lumen,.54)
   }
   // Only the transforms vary between neighbours. Keep one set of geometry
   // and weather-aware materials per species on the current planet.
   const model=finish(()=>{}),jointIndex=model.root.children.indexOf(joint)
   scene.remove(model.root)
   model.fresh=true
   model.place=(site,angle)=>{
     const root=model.root.clone(),part=root.children[jointIndex]
     root.quaternion.copy(site.rot)
     root.rotateY(angle)
     scene.add(root)
     return {root,animate(){
       if(!part)return
       if(kind==='ocean'){
         part.position.y=Math.sin(time*1.97+angle)*.079
         part.rotation.y=Math.sin(time*.91+angle)*.2
       }else part.rotation.z=.031*Math.sin(time*2.12+angle)
     }}
   }
   return model
 }
 // A swept, double-sided wing with a flexible leading edge. The vertices
 // follow a travelling wave from shoulder to tip. The keel and tail lag it.
 function glide(f,out){
   const t=orbitalClock*.066+f.planet.id
   out.set(168*Math.cos(t),147+31*Math.sin(t*2.11),-168*Math.sin(t))
   return t
 }
 function leviathan(f){
   const {oval,light,moving,finish}=surface().kit(f),[dark,mid,tip,glow]=palettes[f.planet.type]
   oval(0,0,0,13,6.2,32,dark)
   oval(0,-1.27,-1,12.41,4.84,29,tip)
   oval(0,.84,-3,10.36,5.32,26,mid)
   for(const s of [-1,1]){
     oval(s*4.68,.22,-9.6,1.98,1.08,3.98,0x12162e)
     light(s*5.42,.24,-10.51,.49,.375,.63,glow)
     for(let j=0;j<9;j++)oval(5.2*s,1.06,j*1.72-6,.89,2.53,.39,mid,-.49,0,s*.46)
   }
   for(let j=0;j<9;j++)oval(0,3.25-j*.13,-8+j*2.3,.46,3.2-.22*j,2.7,dark,-.88)
   const torso=moving(0,0,0),wings=[]
   for(const side of [-1,1]){
     const v=[],colors=[],idx=[],rows=28,cols=12
     for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
       const t=i/rows,r=j/cols,w=4+33*t
       const chord=25*(1-t**1.56)+.24,z=-10+19*t*t+chord*r+2.6*Math.sin(t*PI)*Math.sin(PI*r)
       v.push(side*w,0,z)
       const color=new T.Color(j===cols||i===rows?tip:j===0||Math.sin(i*.68-j*.43)>.74?mid:dark)
       colors.push(color.r,color.g,color.b)
       if(i<rows&&j<cols){
         const q=i*(cols+1)+j
         idx.push(q,q+1,q+cols+1,q+1,q+cols+2,q+cols+1)
       }
     }
     const g=new T.BufferGeometry(),a=new T.Float32BufferAttribute(v,3)
     g.setAttribute('position',a);g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx)
     const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.55}))
     mesh.frustumCulled=false;torso.add(mesh)
     wings.push(phase=>{
       for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
         const t=i/rows,r=j/cols
         a.array[3*(i*(cols+1)+j)+1]=t*(3.74+7.86*Math.sin(phase-2.27*t-1.6*r))+(1-t)*(1.43*Math.sin(PI*r)-.56)
       }
       a.needsUpdate=true
       g.computeVertexNormals()
     })
   }
   const trail=[]
   for(let i=0;i<13;i++){
     const w=4.94-.34*i
     oval(0,0,0,w,w*.82,5.03,dark)
     if(i%2===0)light(0,-w*.413,0,w*.45,.09,.157,glow)
     const segment=moving(0,0,0)
     torso.add(segment)
     trail.push(segment)
   }
   const point=V()
   let born=time
   const model=finish(()=>{
     const t=glide(f,torso.position),a=1.19*orbitalClock
     torso.rotation.set(.19*Math.cos(t*2.11),t,-.08+.11*Math.sin(a),'YXZ')
     point.copy(torso.position).applyQuaternion(f.rot).add(f.pos)
     torso.scale.setScalar(ease(sat((time-born)/1.6))*ease(sat((3000-eye.distanceTo(f.pos))/920)))
     for(const wing of wings)wing(a)
     for(const [j,tail] of trail.entries()){
       tail.position.set(.416*j*Math.sin(a-.21*j),-.161*j*Math.sin(a-.25*j),11+2.46*j)
       tail.rotation.y=.07*j*Math.cos(a-.21*j)
     }
   })
   model.point=point
   // The next school on this planet uses the same wing buffers,
   // palette and weather programs. Move them only after fading out.
   model.relocate=site=>{
     Object.assign(f,site)
     model.root.quaternion.copy(f.rot)
     born=time
   }
   return model
 }
 function forgetSchool(){
   school?.model.dispose()
   school=null
 }
 function nearbyWing(){
   return school&&time-school.born>1&&eye.distanceToSquared(school.model.point)<940**2?school.model.point:null
 }
 function makeSchool(point){
   const {frame,ground}=surface(),p=nearWorld
   const f=frame(p,ground(p,point.clone().sub(p.pos)))
   f.pos.addScaledVector(f.normal,clamp(point.distanceTo(p.pos)-f.offset.length()-84,50,6800))
   if(school?.f.planet===p){
     school.model.relocate(f)
     school.born=time
   }else{
     forgetSchool()
     school={f,model:leviathan(f),born:time}
   }
 }
 // The latitude bands keep roughly square cells on the whole sphere. Cell
 // keys and jitter depend on the world, never the landing site or the camera.
 // Prefetch a margin wider than a refresh step past the end of the fade.
 const spacing=38,reach=158,visible=136
 function refreshSamples(p){
   const {frame,ground,decode}=surface()
   const previous=new Map(plots.map(o=>[o.key,o]))
   plots.length=0
   lastPosition=eye.clone()
   function place(key,kind,f,rng){
     let o=previous.get(key)
     if(!o){
       if(!models.has(kind))models.set(kind,fieldModel(f,kind))
       const view=models.get(kind).place(f,rng()*TAU)
       o={key,kind,f,...view,size:.86+.31*rng(),cover:null}
     }
     previous.delete(key)
     plots.push(o)
   }
   const here=eye.clone().sub(p.pos).normalize()
   const lat=Math.asin(clamp(here.y,-1,1)),lon=Math.atan2(here.x,here.z)
   const rows=Math.ceil(PI*p.radius/spacing),step=PI/rows,centre=Math.floor((lat+PI/2)/step)
   here.multiplyScalar(p.radius)
   for(let j=Math.max(0,centre-5);j<=Math.min(rows-1,centre+5);j++){
     const y=(j+.5)*step-PI/2,cols=Math.max(1,Math.round(TAU*Math.cos(y)/step))
     const start=Math.floor(lon*cols/TAU)-6
     for(let i=0;i<(cols<40?cols:13);i++){
       const x=((start+i)%cols+cols)%cols,key=j+'/'+x
       const rng=F.rng('sample/'+p.id+'/'+key)
       const a=y+(rng()-.5)*step*.56,b=TAU*(x+.22+.56*rng())/cols
       const n=V(Math.sin(b)*Math.cos(a),Math.sin(a),Math.cos(b)*Math.cos(a))
       if(n.multiplyScalar(p.radius).distanceToSquared(here)>reach**2)continue
       const old=previous.get(key)
       if(old){place(key,old.kind,old.f,rng);continue}
       const f=frame(p,ground(p,n)),st=nearest(f.pos)
       if(st.ground&&st.pos.distanceToSquared(f.pos)<240**2){
         const at=local(st,f.pos)
         if(Math.abs(at.x)<90&&at.z>-42&&at.z<86)continue
       }
       const kind=cosmos.isWater(p,f.normal)?'ocean':fieldKinds[(j+x)%2]
       place(key,kind,f,rng)
     }
   }
   // Retain the exact coordinates from journals written before the grid.
   for(const r of records){
     if(r.planet!==p.id||!fieldKinds.includes(r.kind))continue
     const f=decode(p.id,r.xyz)
     if(!f||eye.distanceToSquared(f.pos)>reach**2||plots.some(o=>o.kind===r.kind&&o.f.pos.distanceToSquared(f.pos)<.5))continue
     place(r.key,r.kind,f,F.rng(r.key))
   }
   for(const o of previous.values())scene.remove(o.root)
 }
 function updateSamples(p,dt){
   if(sampleWorld&&sampleWorld!==p){
     for(const o of plots)scene.remove(o.root)
     for(const m of models.values())m.dispose()
     models.clear()
     plots.length=0
     lastPosition=null
   }
   sampleWorld=p
   if(!p)return
   if(!lastPosition||eye.distanceToSquared(lastPosition)>18**2)refreshSamples(p)
   const site=surfaceSite(),patch=F.modules.settlement.clearSite(p,eye)
   for(const o of plots){
     const {root,f}=o
     const d=root.position.subVectors(f.pos,eye).length()
     let clear=patch&&patch.pos.distanceToSquared(f.pos)<patch.radius**2
     if(!clear&&site&&site.planet===p&&site.pos.distanceToSquared(f.pos)<42**2){
       const at=local(site,f.pos)
       clear=Math.abs(at.x)<8&&at.z>-8&&at.z<site.end+2
     }
     // Ease plants under the hull away while descending, before touchdown.
     const gain=clear?0:1
     o.cover=o.cover===null?gain:o.cover+clamp(gain-o.cover,-dt*2,dt*2)
     o.distance=d
     root.visible=d<visible&&o.cover>0
     if(!root.visible)continue
     root.scale.setScalar(o.size*ease(o.cover)*ease(sat((visible-d)/72)))
     o.animate()
   }
 }
 function updateField(dt=0){
   const p=nearWorld
   updateSamples(!inJump()&&alt<290?p:null,dt)
   if(school&&p!==school.f.planet)forgetSchool()
   if((!school||eye.distanceToSquared(school.f.pos)>3000**2)&&!inJump()&&p&&alt<4100){
     if(nearPort.ground&&nearPort.planet===p&&eye.distanceToSquared(nearPort.pos)<2400**2)
       makeSchool(nearPort.pos)
     else if(alt<800&&(p.type===0||showUntil>time))
       makeSchool(eye.clone().addScaledVector(groundNormal,-Math.max(0,alt)))
   }
   if(school&&eye.distanceToSquared(school.f.pos)>3000**2)forgetSchool()
   school?.model.draw()
 }
 function aimed(point){
   return point.clone().sub(eye).normalize().dot(ahead.clone().applyQuaternion(camera.quaternion))
 }
 function samplesInRange(range){
   return plots.filter(o=>o.cover>.8&&o.f.planet===nearWorld&&eye.distanceToSquared(o.f.pos)<range*range)
 }
 function scanSubject(){
   const p=nearWorld,wing=nearbyWing()
   if(wing&&aimed(wing)>.94)return {kind:'wing',point:wing}
   if(fieldMode()){
     let best=.82,seen
     for(const o of samplesInRange(14)){
       const facing=aimed(o.f.pos.clone().addScaledVector(o.f.normal,.92))
       if(facing>best){best=facing;seen=o}
     }
     if(seen)return {kind:seen.kind,point:seen.f.pos}
   }
   if((pilot()&&!dock||fieldMode())&&alt<atmosphereTop){
     const w=scene.userData.weather
     if(w.storm>.4||w.rain>.44||w.dust>.4)return {kind:'squall',point:eye}
     if(pilot()&&alt>=200)return {kind:'air',point:eye}
   }
   if(pilot()&&alt>=atmosphereTop)return {kind:'orbit',point:eye}
   return null
 }
 function pois(){
   const list=(fieldMode()?samplesInRange(58):[]).map(o=>{
     const {f,kind}=o
     return {id:'sample-'+f.planet.id+'-'+kind+'-'+o.key,point:f.pos.clone().addScaledVector(f.normal,.92),
       label:has(f.planet,kind)?kindName(f.planet,kind):kindNames[kind],kind:kind==='ocean'?'wildlife':'terrain'}
   })
   const wing=nearbyWing()
   if(wing)list.push({id:'fauna-'+nearWorld.id,point:wing.clone(),label:has(nearWorld,'wing')?kindName(nearWorld,'wing'):'Glider',kind:'wildlife'})
   return list
 }
 function readout(subject=scanSubject()){
   if(!subject){
     const options=pois().sort((a,b)=>aimed(b.point)-aimed(a.point))
     return {label:options[0]?.label||nearWorld.biome,action:options.length?'Centre sample':'Sweep terrain',point:options[0]?.point}
   }
   const {point,kind}=subject,seen=has(nearWorld,kind)
   return {point:point===eye?null:point,kind,label:seen?kindName(nearWorld,kind):kindNames[kind],seen,action:seen?'Photograph':'Record sample'}
 }
 function award({kind,point}){
   const p=nearWorld,w=scene.userData.weather
   let r=records.find(r=>r.planet===p.id&&r.kind===kind)
   const award=kind==='wing'?580:kind==='squall'||kind==='ocean'?390:kind==='orbit'?80:175
   if(!r){
     const offset=surface().ground(p,point.clone().sub(p.pos))
     r={key:p.id+'-'+kind,planet:p.id,kind,xyz:offset.toArray(),at:Math.floor(orbitalClock),
       wind:Math.round(w.wind),cloud:Math.round(w.cloud*100),altitude:Math.round(Math.max(0,alt))}
     records.unshift(r)
     credits+=award
     F.log(kindName(p,kind),p.name+' · '+coordinates(offset)+'. '+entryText(p,r)+' +'+award+' CR','survey')
     notify('First record  /  '+kindName(p,kind)+'  /  +'+award+' CR',4)
     F.save()
   }else notify('New photograph  /  '+kindName(p,kind),3)
   shutter=r.key
   bend(593,790,.19,.038)
   bend(890,1186,.19,.026,.008,.14)
 }
 function scan(){
   if(F.modules.equipment?.held()===1&&F.modules.expeditions?.scan())return
   sheet=nearWorld.id
   if(inJump()||mode==='eva'){notify('Scanner unavailable in transit or EVA',3);return}
   if(!fieldMode()&&!pilot()){
     notify('Use I in the pilot seat or outside on a planet',4)
     return
   }
   if(dock&&pilot()&&dock.ground){notify('Disembark and walk outside the port or ship',4);return}
   showUntil=time+26
   if(!school&&alt<6800)makeSchool(eye)
   const target=scanSubject()
   if(target)award(target)
   else notify(pilot()?'Fly above 200 m or centre a glider within 940 m':'Centre a sample within 14 m or a glider within 940 m',4)
   F.modules.equipment?.pulse(readout(target))
 }
 function photo(){
   if(!shutter)return
   const key=shutter;shutter=null
   try{
     const card=document.createElement('canvas'),w=card.width=264,h=card.height=148
     const crop=F.modules.equipment?.held()===1?1.52:1
     const s=Math.max(w/game.width,h/game.height)*crop,a=game.width*s,b=game.height*s
     card.getContext('2d').drawImage(game,(w-a)/2,(h-b)/2,a,b)
     const data=card.toDataURL('image/jpeg',.65)
     if(data.length>12500||!data.startsWith('data:image/jpeg;base64,'))return
     const before=photos.findIndex(r=>r.key===key)
     if(before>=0)photos.splice(before,1)
     photos.unshift({key,data})
     photos.length=Math.min(photos.length,6)
     F.save()
   }catch{
     // The record is already saved if image export is unavailable.
   }
 }
 const btn=(...a)=>F.btn('survey',...a)
 function journalHTML(){
   const p=planets[sheet]||nearWorld,list=records.filter(r=>r.planet===p.id)
   const tabs=planets.map(q=>btn('planet '+q.id,q.name+' '+records.filter(r=>r.planet===q.id).length+'/'+validKinds(q).length,q===p)).join('')
   const how='<p class="fx-note"><kbd>I</kbd> scans the sky or terrain. In orbit chart a world. In flight sample the atmosphere above 200 m or cross a storm. Outside, equip the scanner with <kbd>1</kbd> and press <kbd>G</kbd> or click to capture a sample within 14 m. Track gliders within 940 m. Your latest six photographs appear below.</p>'
   const rows=list.map(r=>{
     const image=photos.find(o=>o.key===r.key)
     const title=kindName(p,r.kind),stamp=pad(Math.floor(r.at/3600))+':'+pad(Math.floor(r.at/60)%60)+':'+pad(r.at%60)
     const site=V().fromArray(r.xyz)
     return '<section class="fx-card">'+(image?'<img alt="'+title+'" width="264" height="148" style="width:100%;height:auto;margin-bottom:8px" src="'+image.data+'">':'')+
       '<small class="mint">'+kindNames[r.kind]+' · T+'+stamp+'</small><h2>'+title+'</h2><p>'+entryText(p,r)+'</p>'+
       '<div class="toolbar"><small class="grow">'+coordinates(site)+'</small>'+btn('goto '+r.key,'Plot surface',false,!!guidance||mode==='eva')+'</div></section>'
   }).join('')
   const missing=validKinds(p).filter(k=>!has(p,k)).map(k=>kindNames[k])
   return '<div class="toolbar">'+tabs+'</div>'+how+'<small>'+p.biome+' · '+(missing.length?'Open records / '+missing.join(' · '):'Catalogue complete')+'</small><div class="fx-grid">'+rows+'</div>'
 }
 F.add('survey',{
   // Follow the live animal horizontally without inheriting wing motion.
   gliderFrame(){
     if(!captureMode||!dock?.ground||dock.planet.type!==0)return
     if(!school)makeSchool(dock.pos)
     const {f}=school,point=V(),heading=glide(f,point)
     return {pos:point.applyQuaternion(f.rot).add(f.pos),
             rot:f.rot.clone().multiply(Q().setFromAxisAngle(up,heading))}
   },
   title:'Field journal',subtitle:'Scan with I to catalogue life, rock and weather',
   init(s){
     sheet=nearWorld.id
     if(!Array.isArray(s?.records))return
     const number=(n,max)=>Number.isFinite(n)?clamp(Math.round(n),0,max):0
     for(const a of s.records.slice(0,49)){
       if(!a)continue
       const f=surface().decode(a.planet,a.xyz)
       if(!f||!validKinds(f.planet).includes(a.kind)||has(f.planet,a.kind))continue
       records.push({key:a.planet+'-'+a.kind,planet:a.planet,kind:a.kind,xyz:f.offset.toArray(),at:number(a.at,1e9),
         altitude:number(a.altitude,1e12),wind:number(a.wind,10000),cloud:number(a.cloud,100)})
     }
     if(Array.isArray(s.photos))for(const photo of s.photos.slice(0,6)){
       if(!photo||typeof photo.data!=='string'||photo.data.length>12500||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo.data))continue
       if(records.some(r=>r.key===photo.key))photos.push({key:photo.key,data:photo.data})
     }
   },
   state(){return {records,photos}},
   scan,readout,pois,
   reveal(){if(fieldMode())showUntil=time+26},
   summary(){return records.length?records.length+' records · '+photos.length+' photographs':'I · Scan from orbit or on foot'},
   html:journalHTML,
   action(cmd){
     const [op,arg]=cmd.split(' ')
     if(op==='planet'&&Number.isInteger(+arg)&&planets[+arg]){sheet=+arg;F.open('survey')}
     if(op==='goto'&&!guidance&&mode!=='eva'){
       const r=records.find(o=>o.key===arg)
       if(!r)return
       const p=planets[r.planet]
       F.travel('survey',p,V().fromArray(r.xyz).add(p.pos),kindName(p,r.kind))
     }
   },
   key(code){if(code==='KeyI'){scan();return true}},
   draw:updateField,
   light(){
     // Compile each shared specimen once with the actual light count
     // after arriving. Turning into a new plot should cost only a draw.
     for(const model of models.values())if(model.fresh){
       renderer.compile(model.root,camera,scene)
       model.fresh=false
     }
   },
   hud(c,u){
     photo()
     if(inJump())return
     const wing=nearbyWing()
     if(!fieldMode()){
       if(pilot()&&!dock&&wing&&F.modules.equipment?.scanning())F.mark('survey',wing,'Glider',cyan)
       return
     }
     const equipped=F.modules.equipment?.held()===1
     if(!equipped&&(showUntil<time||F.modules.equipment?.held()))return
     if(equipped&&F.modules.expeditions?.readout())return
     const nearby=samplesInRange(58).sort((a,b)=>a.distance-b.distance)
     for(const kind of fieldKinds){
       const o=nearby.find(o=>o.kind===kind)
       if(o)F.mark('survey',o.f.pos,has(o.f.planet,kind)?kindName(o.f.planet,kind):kindNames[kind],green)
     }
     if(wing)F.mark('survey',wing,'Glider',cyan)
     if(equipped||F.modules.equipment?.scanning())return
     const r=35*u
     for(let i=0;i<4;i++)arc(c,W/2,H/2,r,green,1.5,i*PI/2+.39,i*PI/2+1.16)
   },
   status(){
     if(fieldMode()&&showUntil>time&&!inJump()&&!F.modules.equipment?.held()){
       const look=scanSubject()
       return look?'I · '+kindNames[look.kind]+' / '+(has(nearWorld,look.kind)?'New photo':'Record'):'I · Centre a nearby sample'
     }
   }
 })

// A three-world acoustic archive. The visible chord, played tones and puzzle
// verifier all read the same world-seeded notes. Sound is entirely optional.
;(()=>{
 const vaults=[],tones=[292,392,587],glyph=['◒ Tide','△ Fire','◇ Star']
 const colors=[0x86edf6,0xffbc68,0xa9ffb5]
 const lore=[
   ['The listening gate','A pulse is repeating on an unused landing frequency. Each burst returns a little older than the last.',
    'Repeat the incoming notes from left to right.',
    'We emptied our harbour in the dark. I taught the children to count every departure by the sound of its engines. The last ship carried the bells.'],
   ['The empty choir','The archive has given up a second bearing. This chamber turns every broadcast around, like a reel played backwards.',
    'Echo the whole phrase backwards.',
    'We took the bells apart for metal. Their voices are here. If the sky goes white again, wake the third instrument. We left a way to guide them home.'],
   ['The tidal clock','The third signal alternates between two voices. One sings the old departure calls. The other answers from beneath the rock.',
    'Exchange Tide and Star. Leave Fire unchanged. Keep the order.',
    'The last bell was a map. Its overtones held the names of all the ships we lost. You have carried our voices farther than we could. Please let them sing.']
 ]
 const btn=(...a)=>F.btn('mystery',...a)
 let step=0,awakened=false,selection=0,answer=[],hint='',spoke=-1,intro=false,bloomAt=-12
 let listening=false,played=-10,struck=-10,lastNote=0
 function choose(p,index){
   const {frame,shift}=F.modules.settlement.surface
   const rng=F.rng('vault'+index),base=frame(p,p.hub.pos.clone().sub(p.pos))
   let best,score=Infinity
   for(let j=0;j<68;j++){
     const a=j*2.39996323,r=3350+rng()*6420
     const site=frame(p,shift(base,Math.sin(a)*r,Math.cos(a)*r))
     if(cosmos.isWater(p,site.normal))continue
     let rough=0
     for(const [x,z] of [[-12,0],[12,0],[0,12],[0,-12],[4,32],[-4,32]])rough+=Math.abs(groundAt(site,x,z))+(cosmos.isWater(p,shift(site,x,z).normalize())?55:0)
     if(rough<score){best=site;score=rough}
     if(score<2)break
   }
   if(best)return best
   // The hub itself is always dry. Search the shore side of its local basin.
   for(let j=0;j<800;j++){
     const a=j*2.39996323,r=660+8*j
     const site=frame(p,shift(base,Math.sin(a)*r,Math.cos(a)*r))
     if(!cosmos.isWater(p,site.normal))return site
   }
   return frame(p,shift(base,0,1800))
 }
 function construct(p,i){
   const f=choose(p,i),rng=F.rng('echo'+i)
   const chord=[0,1,2],at=j=>Math.floor(rng()*j)
   for(let j=2;j>0;j--){
     const n=at(j+1),swap=chord[j];chord[j]=chord[n];chord[n]=swap
   }
   for(let j=0;j<i;j++)chord.push((chord.at(-1)+1+at(2))%3)
   const outlines=[]
   if(i===0)for(const k of [-1,1])outlines.push({x:k*9,z:0,h:27,r:1.75})
   if(i===1)for(let k=-3;k<=3;k++)outlines.push({x:4.7*k,z:-11+1.6*Math.abs(k),h:35-4*Math.abs(k),r:1.55})
   if(i===2)for(let k=0;k<8;k++){
     const a=k*PI/4+PI/8
     outlines.push({x:Math.sin(a)*16,z:Math.cos(a)*16,h:k%2?25:38,r:1.87})
   }
   return {i,f,chord,outlines,site:f.pos,gate:F.modules.settlement.surface.shift(f,0,49).add(p.pos)}
 }
 function archive(v){
   const {i,f,outlines}=v,bright=colors[i],base=0x20343e,bands=0x728a8f
   const {box,beam,light,oval,tube,flare,finish,flush,moving}=F.modules.settlement.surface.kit(f)
   const on=i<step
   for(const {x,z,r,h} of outlines){
     const y=groundAt(f,x,z)
     box(x,y+h/2-2,z,1.66*r,h+4,1.66*r,base,0,PI*.25)
     box(x,y+h-.76,z,1.5*r,1.5,1.5*r,bands,0,PI*.25)
     for(const side of [-1,1]){
       light(x,y+h*.54,z+side*1.185*r,.136,h*.81,.095,on?bright:0x4695a2)
       for(let j=0;j<5;j++)light(x,y+h-3-j*.626,z+side*1.188*r,j%2?.63:1.19,.093,.125,bright)
     }
     for(const t of [.17,.69,.78])box(x,y+h*t,z,1.73*r,.3,1.73*r,bands,0,PI*.25)
     tube(x,y+h+.09,z,.64,.18,bright,0,0,1)
     flare(x,y+h+.46,z,bright,5.1)
   }
   if(!i){
     box(0,27,0,22,2.1,3.8,base)
     for(const k of [-1,1])light(0,26.81,k*1.934,19,.14,.127,bright)
   }
   tube(0,0,0,1.34,.83,base)
   tube(0,.63,0,.79,.64,bands)
   tube(0,.965,0,.81,.031,bright,0,0,1)
   const keys=[]
   for(let k=0;k<3;k++){
     box((k-1)*.52,1.17,0,.22,.33,.23,base)
     light((k-1)*.52,1.37,0,.19,.076,.19,colors[k])
     keys.push(flare((k-1)*.52,1.43,0,colors[k],.45))
   }
   const key=flare(0,2.84,0,bright,1.94)
   flush()
   const rings=[]
   for(let j=0;j<=i;j++){
     const r=6.9-j*1.91
     for(let k=0;k<48;k++){
       const a=k*PI/24,x=r*Math.sin(a),y=r*Math.cos(a)
       box(x,y,0,r*.119,.38,.53,k%3?base:bands,0,0,-a)
       if(k%2===0)box(x,y,0,.082,.448,.576,bright,0,0,-a,1)
     }
     rings.push(moving(0,13,0))
   }
   oval(0,0,0,1.94,1.94,1.94,on?bright:bands)
   for(let j=0;j<8;j++){
     const a=j*PI/4
     box(0,0,0,1.94,.119,.155,bright,0,0,a,1)
   }
   const ember=moving(0,13,0),core=flare(0,13,0,bright,on?16:6)
   let map
   if(on){
     const star=F.rng('diaspora'+i)
     for(let j=0;j<97;j++){
       const a=star()*TAU,r=2+star()**.36*15
       const width=.047+star()**4*.22
       light(r*Math.sin(a),1.32*Math.sin(r*.54)+star(),r*Math.cos(a),width,width,width,colors[j%3])
     }
     map=moving(0,6,0)
   }
   return finish(d=>{
     const wake=sat((time-bloomAt)/4)
     for(const [k,g] of rings.entries()){
       g.rotation.set((on?.76:.18)*Math.sin(.44*time+k),time*(.13+k*.061),time*.074+k*1.04)
       g.position.y=13+.24*Math.cos(time*.43+k)
     }
     key.material.opacity=.61+.37*Math.sin(time*2.34)
     const tone=listening&&i===step?playing():-1
     for(const [k,lamp] of keys.entries()){
       const lit=k===tone
       lamp.scale.setScalar(lit?2.54:.66)
       lamp.material.opacity=lit?1:.4
     }
     ember.rotation.set(time*.35,time*.49,0)
     core.scale.setScalar(Math.max(d*.017,(on?13:5)+Math.cos(time*2)+(on?32*Math.sin(wake*PI):0)))
     if(map){map.rotation.y=time*.074;map.scale.setScalar(.05+.95*wake)}
   })
 }
 function current(){return vaults[step]}
 function present(v=current()){return v&&fieldMode()&&F.point().distanceToSquared(v.site)<12**2}
 function ringPhrase(phrase){
   phrase.forEach((g,j)=>{
     bend(tones[g],tones[g]*1.004,.51,.041,.018,.34*j)
     bend(tones[g]*2.01,tones[g]*2.04,.39,.009,.012,.34*j)
   })
 }
 function translation(v){
   if(v.i===1)return v.chord.slice().reverse()
   return v.i===2?v.chord.map(x=>2-x):v.chord
 }
 function play(){
   if(!present())return
   answer=[];selection=step;hint='';listening=true;played=time;struck=-10
   ringPhrase(current().chord)
 }
 function playing(){
   if(struck>played)return time-struck<.26?lastNote:-1
   return current()?.chord[Math.floor((time-played)/.34)]??-1
 }
 function tune(){
   if(present()){play();return}
   selection=Math.min(2,step)
   if(awakened){F.open('mystery');return}
   if(guidance||mode==='eva'){notify('Return to manual control to plot the next archive',3);return}
   const v=current()
   intro=true
   if(fieldMode()&&eye.distanceToSquared(v.site)<280**2){
     notify('Approach the centre of '+lore[step][0]+'  /  K within 12 m',4)
     return
   }
   F.travel('mystery',v.f.planet,v.gate,lore[step][0])
 }
 function receiver(){
   const v=current()
   if(!v)return
   return {point:v.site,label:lore[step][0],action:present()?'Play tones':'Plot archive'}
 }
 function note(n){
   const v=current()
   if(!present()||!Number.isInteger(n)||!glyph[n])return
   struck=time;lastNote=n
   ringPhrase([n])
   answer.push(n)
   if(answer.length===v.chord.length){
     if(!translation(v).every((x,k)=>x===answer[k])){
       hint='The chord goes silent. '+lore[v.i][2]
       answer=[]
       if(dialog==='ops')F.open('mystery')
       else bend(250,117,.38,.034)
       return
     }
     step++;intro=true;answer=[];hint='';awakened=step===3;listening=false
     credits+=awakened?3700:820
     v.model?.dispose();v.model=null
     bloomAt=time
     F.clearTarget('mystery')
     F.modules.score.play('archive')
     F.log(lore[v.i][0]+' · Archive '+step,lore[v.i][3],'mystery')
     F.save()
     if(dialog==='ops')closeDialog()
     F.say('The archivist',lore[v.i][3],'radio',awakened?'happy':'calm')
     notify(awakened?'Choir restored · +3,700 CR  /  K to revisit the archives':'Archive opened · +820 CR  /  K for the next bearing',6)
     selection=Math.min(2,step)
     return
   }
   hint=''
   if(dialog==='ops')F.open('mystery')
 }
 function fieldPuzzle(c,u){
   const v=current(),n=v.chord.length
   const scale=Math.min(u,W/521,H/510)
   c.save();c.translate(W/2,Math.max(164*scale,H*.32));c.scale(scale,scale)
   rect(c,-238,-70,476,140,'#03151ff0')
   rect(c,-238,-70,4,140,hint?amber:cyan)
   text(c,lore[step][0].toUpperCase(),-214,-49,17,white)
   text(c,'K  REPLAY    0  EXIT',214,-49,12,cyan,'right',true)
   text(c,(hint?'Retry · ':'')+lore[step][2],0,-26,15,hint?amber:green,'center')
   const active=playing(),palette=[cyan,amber,green]
   for(let j=0;j<n;j++){
     const x=75*(j-(n-1)*.5),tone=v.chord[j],key=answer[j]
     rect(c,x-33,-10,66,23,Math.floor((time-played)/.34)===j&&struck<played?'#336385':'#122835')
     text(c,glyph[tone],x,2,16,palette[tone],'center')
     if(key!==undefined)text(c,glyph[key],x,29,16,palette[key],'center')
     else rect(c,x-27,33,54,j===answer.length?3:1,j===answer.length?white:blue)
   }
   for(let i=0;i<3;i++){
     const x=(i-1)*123
     if(i===active)rect(c,x-54,43,108,22,'#446078')
     text(c,(i+1)+'   '+glyph[i].toUpperCase(),x,55,14,palette[i],'center',true)
   }
   c.restore()
 }
 function phraseHTML(chord){
   return chord.map(n=>'<strong class="'+['cyan','amber','mint'][n]+'">'+glyph[n]+'</strong>').join(' &nbsp; / &nbsp; ')
 }
 function puzzleHTML(){
   const v=vaults[selection]||vaults[0],solved=step>v.i,here=present(v)
   const title=lore[v.i][0]
   const tabs=vaults.filter(a=>a.i<=step).map(a=>btn('select '+a.i,lore[a.i][0],a===v)).join('')
   let body='<div class="toolbar">'+tabs+'</div><div class="row"><div class="grow"><small>Archive '+(v.i+1)+' / 3 · '+v.f.planet.name+' · '+coordinates(v.f.offset)+'</small><h2>'+title+'</h2></div>'+
     btn('plot '+v.i,'Plot signal',!here,!!guidance||mode==='eva'||here)+'</div>'
   if(solved)return body+'<div class="fx-card"><small class="mint">Recovered transmission</small><p>“'+lore[v.i][3]+'”</p>'+btn('replay '+v.i,'Replay message')+'</div>'+
     (awakened?'<p class="fx-note">All three gates are singing again. The lost fleet is charted in lights above each instrument.</p>':'')
   body+='<p class="fx-note">'+lore[v.i][1]+'</p>'
   if(!here)return body+'<p>Follow the signal to the clearing. Use <kbd>L</kbd> below 500 m. Walk to the centre of the structure and press <kbd>K</kbd> within 12 m of the console. The archive can be read with sound off.</p>'
   return body+'<div class="fx-grid"><section class="fx-card"><small>Incoming</small><p>'+phraseHTML(v.chord)+'</p><p>'+lore[v.i][2]+'</p>'+btn('listen','Replay tones')+'</section>'+
     '<section class="fx-card"><small>Reply · '+answer.length+' / '+v.chord.length+'</small><p>'+(phraseHTML(answer)||'Choose the first note')+'</p>'+
     '<div class="toolbar">'+glyph.map((s,k)=>btn('note '+k,s)).join('')+btn('erase','Clear')+'</div></section></div>'+(hint?'<p class="amber">'+hint+'</p>':'')
 }
 F.add('mystery',{
   title:'The lost choir',subtitle:'Investigate three ancient signals with K',
   init(s){
     const home=planets[0],others=planets.slice(1)
     const second=others.find(p=>p.type!==home.type)||others[0]
     const third=others.find(p=>p!==second&&p.type!==home.type&&p.type!==second.type)||others.find(p=>p!==second)
     for(const [i,p] of [home,second,third].entries())vaults.push(construct(p,i))
     step=Number.isInteger(s?.step)?clamp(s.step,0,3):0
     awakened=step===3;selection=Math.min(2,step);intro=!!s?.intro||step>0
   },
   state(){return {step,awakened,intro}},
   assignment(){
     const v=current()
     if(!v)return
     // Pip's initial tip alone doesn't commit the pilot to the archives.
     const matches=F.tracking('mystery')&&target.pos.distanceToSquared(v.gate)<1
     if(!step&&!listening&&!matches)return
     let goal
     if(listening)goal='Press 1–3 to play notes. '+lore[step][2]
     else if(present())goal='Press K to listen at the console'
     else if(dock?.wild&&dock.pos.distanceToSquared(v.site)<280**2)goal='Walk within 12 m of the centre, then press K'
     else goal=matches?'Below 500 m, press L to land and walk to the centre':'Press K to plot '+lore[step][0]+' on '+v.f.planet.name
     return {title:'The lost choir · '+(step+1)+'/3',goal,step:step+(listening?'-reply':'-signal'),matches}
   },
   receiver,tune,listening:()=>listening,
   ...(captureMode?{instrument:i=>vaults[i]}:{}),
   pois(){
     return vaults.filter(v=>v.i<=step&&eye.distanceToSquared(v.site)<3000**2).map(v=>({
       id:'choir-'+v.i,point:v.site.clone().addScaledVector(v.f.normal,1.4),kind:'archive',label:lore[v.i][0]
     }))
   },
   summary(){return awakened?'Three archives restored':step+' / 3 · '+lore[step][0]},
   reserved(pt,r){return vaults.some(v=>pt.distanceToSquared(v.site)<r*r)},
   clearSite(p,here){
     const v=vaults.find(a=>a.f.planet===p&&here.distanceToSquared(a.site)<4000**2)
     if(v)return {pos:v.site,radius:36}
   },
   html:puzzleHTML,
   action(cmd){
     const [action,arg]=cmd.split(' '),i=Number(arg),v=vaults[i]
     if(action==='note'){note(i);return}
     if(action==='listen'&&present()){ringPhrase(current().chord);return}
     if(action==='erase'){answer=[];hint='';F.open('mystery');return}
     if(!v||i>step)return
     if(action==='plot'&&!guidance&&mode!=='eva'){
       intro=true;F.travel('mystery',v.f.planet,v.gate,lore[i][0])
     }
     if(action==='select'){selection=i;F.open('mystery')}
     if(action==='replay'&&i<step)F.say('The archivist',lore[i][3],'radio')
   },
   key(code){
     if(listening&&/^Digit[0-3]$/.test(code)){
       if(code==='Digit0'){listening=false;answer=[];hint=''}
       else note(Number(code.at(-1))-1)
       return true
     }
     if(code!=='KeyK')return
     tune()
     return true
   },
   prompt(){if(present())return ['K',listening?'REPLAY PHRASE':'ANSWER THE CHOIR','KeyK',cyan]},
   tick(){
     if(listening&&!present()){listening=false;answer=[];hint=''}
     if(!intro&&records.length&&time>10&&until<time&&!guidance){
       intro=true
       F.say('Pip','That echo came back before I sent the pulse. I saved the bearing under The Lost Choir.','pip','curious')
       notify('Unknown echo · K to inspect',4)
     }
     const v=current()
     if(v&&spoke!==step&&eye.distanceToSquared(v.site)<132**2){
       spoke=step
       ringPhrase(v.chord)
       notify('Harmonics received  /  Approach on foot and press K',4)
     }
   },
   draw(){
     for(const v of vaults){
       const d=eye.distanceTo(v.site)
       if(d>4700){if(v.model){v.model.dispose();v.model=null}continue}
       if(!v.model)v.model=archive(v)
       v.model.draw(d)
     }
   },
   hud(c,u){
     const v=current()
     if(listening&&present())fieldPuzzle(c,u)
     else if(v&&eye.distanceToSquared(v.site)<920**2)F.mark('archive',v.site,lore[step][0],cyan)
   },
   canWalk(x,z){
     if(!dock?.wild)return
     for(const v of vaults){
       if(pos.distanceToSquared(v.site)>600**2)continue
       const a=local(v.f,F.point()),b=local(v.f,world(dock,x,walker.y,z))
       const blocked=(x,z,r)=>{
         const d=(b.x-x)**2+(b.z-z)**2
         return d<r*r&&d<(a.x-x)**2+(a.z-z)**2
       }
       if(blocked(0,0,1.4)||v.outlines.some(o=>blocked(o.x,o.z,o.r+.32)))return false
     }
   },
   allowLanding(site){
     for(const v of vaults)if(site.pos.distanceToSquared(v.site)<33**2||world(site,0,0,site.end).distanceToSquared(v.site)<27**2){
       notify('Structure below  /  Use L on open ground 60 m from the signal',4)
       return false
     }
   }
 })
})()
})()
