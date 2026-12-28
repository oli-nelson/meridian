// Surface operations share the planet's terrain, not a local height approximation.
// Positions in checkpoints are offsets from the planet centre, in metres.
;(()=>{
 const coal=0x132331, steel=0x627b88, pearl=0xdde8e8, safety=0xef6335, teal=0x219895
 const ice=0x81efff, warm=0xffcf80, scarlet=0xff4231, mint=0x70ffae
 function frame(p,offset){
   const normal=offset.clone().normalize(),rot=aim((Math.abs(normal.y)>.97?right:up).clone().projectOnPlane(normal).normalize(),normal)
   return {planet:p,offset,normal,pos:p.pos.clone().add(offset),rot,inv:rot.clone().invert()}
 }
 function ground(p,vector){
   const n=vector.clone().normalize()
   return n.multiplyScalar(p.radius+levelAt(p,n))
 }
 function shift(f,x,z){
   return ground(f.planet,V(x,0,z).applyQuaternion(f.rot).add(f.offset))
 }
 function decode(pid,xyz){
   if(!Number.isInteger(pid)||!planets[pid]||!Array.isArray(xyz)||xyz.length!==3||!xyz.every(Number.isFinite))return
   const p=planets[pid],v=V().fromArray(xyz)
   if(Math.abs(v.length()-p.radius)>16000)return
   return frame(p,ground(p,v))
 }
 // Bake all the fixed parts into two indexed meshes, even at a mature settlement.
 // Small moving assemblies share the same two finishes.
 function kit(f){
   const root=new T.Group(),body=new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.65}),
     lamps=new T.MeshBasicMaterial({vertexColors:true}),cube=new T.BoxGeometry(1,1,1),
     drum=new T.CylinderGeometry(1,1,1,16),bulb=new T.SphereGeometry(.5,14,9)
   const transform=new T.Matrix4(),v=V(),s=V(),color=new T.Color(),q=Q(),euler=new T.Euler()
   let batches=[]
   function part(shape,x,y,z,w,h,d,c,rx=0,ry=0,rz=0,on=0){
     const g=batches[on]||(batches[on]={p:[],n:[],c:[],i:[]}),base=g.p.length/3
     if(rx?.isQuaternion)q.copy(rx)
     else q.setFromEuler(euler.set(rx,ry,rz))
     transform.compose(v.set(x,y,z),q,s.set(w,h,d))
     color.set(c)
     const {position,normal}=shape.attributes
     for(let i=0;i<position.count;i++){
       v.fromBufferAttribute(position,i).applyMatrix4(transform)
       g.p.push(v.x,v.y,v.z)
       v.fromBufferAttribute(normal,i).divide(s).normalize().applyQuaternion(q)
       g.n.push(v.x,v.y,v.z)
       const shade=on?1:.86+.14*v.y
       g.c.push(color.r*shade,color.g*shade,color.b*shade)
     }
     for(const i of shape.index.array)g.i.push(base+i)
   }
   function flush(parent=root){
     batches.forEach((g,k)=>{
       const geo=new T.BufferGeometry()
       for(const [key,arr] of [['position',g.p],['normal',g.n],['color',g.c]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,3))
       geo.setIndex(g.i)
       const m=new T.Mesh(geo,k?lamps:body)
       m.receiveShadow=m.castShadow=!k
       parent.add(m)
     })
     batches=[]
   }
   function moving(x,y,z){
     const node=new T.Group()
     node.position.set(x,y,z)
     root.add(node)
     flush(node)
     return node
   }
   const box=(...a)=>part(cube,...a),light=(...a)=>part(cube,...a,0,0,0,1),oval=(...a)=>part(bulb,...a)
   function tube(x,y,z,r,h,c,rx=0,rz=0,on=0){part(drum,x,y,z,r,h,r,c,rx,0,rz,on)}
   function beam(x,y,z,X,Y,Z,r,c){
     const a=V(X-x,Y-y,Z-z),len=a.length()
     if(len>.001)box((X+x)/2,(Y+y)/2,(Z+z)/2,r,len,r,c,Q().setFromUnitVectors(up,a.normalize()))
   }
   function panelSign(label,x,y,z,w,back=false){
     const map=makeScreen(512,80),c=map.image.getContext('2d')
     c.fillStyle='#061320';c.fillRect(0,0,512,80)
     c.fillStyle='#ffae56';c.fillRect(0,0,8,80)
     c.fillStyle='#d3ffff';c.font='700 54px Raj, sans-serif';c.textAlign='center'
     c.fillText(label.toUpperCase(),256,58,450)
     const sign=new T.Mesh(new T.PlaneGeometry(w,w/6.4),new T.MeshBasicMaterial({map}))
     sign.position.set(x,y,z);if(back)sign.rotation.y=PI
     root.add(sign)
   }
   let halo
   function flare(x,y,z,c,size){
     if(!halo){
       halo=makeScreen(96,96)
       const ctx=halo.image.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48)
       for(const [t,a] of [[0,1],[.05,.92],[.17,.42],[.4,.15],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')')
       ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
     }
     const spot=new T.Sprite(new T.SpriteMaterial({map:halo,color:c,depthWrite:false,blending:T.AdditiveBlending}))
     spot.position.set(x,y,z);spot.scale.set(size,size,1);root.add(spot)
     return spot
   }
   function finish(animate){
     flush()
     cube.dispose();drum.dispose();bulb.dispose()
     cosmos.weatherOutpost(root)
     root.quaternion.copy(f.rot);scene.add(root)
     return {
       root,
       draw(d){
         root.position.subVectors(f.pos,eye)
         animate(d)
       },
       dispose(){
         scene.remove(root)
         const resources=new Set()
         root.traverse(obj=>{
           if(obj.isMesh)resources.add(obj.geometry)
           if(obj.material){
             resources.add(obj.material)
             if(obj.material.map)resources.add(obj.material.map)
           }
         })
         for(const r of resources)r.dispose()
       }
     }
   }
   // A sealed suit with a radio pack, chest lamp and articulated right arm.
   function suit(x,y,z,paint){
     for(const k of [-1,1]){
       oval(x+k*.12,y+.29,z,.19,.52,.2,coal)
       oval(x+k*.12,y+.72,z,.205,.52,.22,paint)
       box(x+k*.12,y+.56,z+.084,.144,.158,.085,steel)
       box(x+k*.12,y+.079,z+.06,.199,.15,.29,coal)
       box(x+k*.12,y+.27,z,.19,.045,.197,pearl)
     }
     oval(x,y+1.18,z,.49,.69,.36,paint)
     box(x,y+1.2,z-.18,.35,.48,.225,steel)
     box(x,y+1.21,z+.143,.244,.208,.065,coal)
     light(x,y+1.27,z+.179,.19,.023,.009,ice)
     tube(x,y+1.493,z,.17,.078,steel)
     oval(x,y+1.68,z,.391,.404,.41,pearl)
     oval(x,y+1.682,z+.088,.354,.287,.324,coal)
     light(x-.066,y+1.726,z+.241,.081,.017,.024,warm)
     beam(x-.21,y+1.37,z,x-.303,y+1.04,z+.035,.148,pearl)
     beam(x-.303,y+1.04,z+.035,x-.245,y+.857,z+.165,.126,paint)
     oval(x-.245,y+.827,z+.165,.144,.17,.135,coal)
     flush()
     oval(.12,.07,0,.37,.17,.18,pearl,0,0,.51)
     beam(.232,.12,0,.304,.375,0,.136,paint)
     oval(.31,.43,0,.149,.21,.128,coal)
     return moving(x+.196,y+1.325,z)
   }
   return {part,box,tube,light,oval,beam,flush,moving,panelSign,flare,finish,suit}
 }
 function wreck(f,call){
   const {box,light,tube,oval,beam,flush,flare,suit,finish,panelSign}=kit(f)
   const {name,aboard,logged}=call
   const rng=F.rng('loss'+call.serial)
   // Buckled runner, broken keel and an offset engine nacelle.
   box(0,.61,-1,2.38,1.52,10.6,coal,-.12,0,.28)
   box(-.32,1.09,-1.35,2.19,1.39,9.6,pearl,-.12,0,.28)
   for(let j=0;j<7;j++){
     const z=-1.85+j*.82
     box(-.26,1.37+.12*z,z,2.53,1.68,.74,j===2||j===5?safety:steel,-.12,0,.28)
     box(.15,2.18+.12*z,z,.86,.48,.744,coal,-.12,0,.28)
   }
   oval(-.26,1.52,-3.93,2.48,1.39,4.4,coal,-.16,0,.3)
   oval(-.41,1.663,-4.06,2.21,1.225,3.54,0x236779,-.16,0,.28)
   box(.05,1.894,-4.78,.108,.27,2.87,pearl,-.135,0,.29)
   for(const k of [-1,1]){
     box(2.17*k,1.29+k*.46,1.05,3.36,.41,2.66,pearl,-.08,-.43*k,.246)
     box(3.8*k,1.42+k*.88,1.89,.776,.54,3.18,safety,-.12,-.07*k,.31)
   }
   tube(3.8,2.32,2.17,.77,3.7,steel,PI/2-.16)
   tube(3.8,2.624,4.05,.647,.32,coal,PI/2-.16)
   for(const z of [.63,2.96,3.64])tube(3.8,2.32+.16*(z-2),z,.797,.16,z<1?pearl:safety,PI/2-.16)
   tube(-5.65,groundAt(f,-5.65,3)+.21,3,.77,3.45,coal,1.66,1.03)
   for(let j=0;j<8;j++){
     const x=rng()*1.97-1
     beam(x,1.35+1.3*rng(),3.4,x+.85*rng(),.65+2.6*rng(),3.76+2*rng(),.086,steel)
   }
   for(let j=0;j<22;j++){
     const x=(rng()-.5)*18,z=3+16*rng()
     box(x,groundAt(f,x,z)+.047,z,.23+rng(),.14,.36+rng(),[steel,coal,safety][j%3],.3*rng(),rng()*PI,rng()-.5)
   }
   panelSign(name,0,1.83,3.96,1.89)
   const y=groundAt(f,0,7)
   tube(-1.15,y+.61,7,.055,2.3,steel)
   tube(-1.15,y+1.82,7,.11,.21,scarlet,0,0,1)
   const sos=flare(-1.15,y+1.82,7,scarlet,5),rocket=flare(-1.15,y+1.82,7,warm,6)
   // The recorder sits in a separate section of the tail, off the skid trail.
   const tail=groundAt(f,-14,19)
   box(-14.67,tail+.32,18.43,3.71,.56,1.14,pearl,.18,.61,-.3)
   box(-15.64,tail+.71,19,1.74,2.29,.35,safety,0,.57,.53)
   if(!logged){
     box(-14,tail+.46,19,.743,.54,.48,coal)
     box(-14,tail+.46,19,.53,.58,.53,safety)
     light(-14,tail+.765,19,.371,.038,.16,ice)
     flare(-14,tail+.86,19,ice,1.4)
   }
   const wave=!aboard&&suit(0,y,7,safety)
   return finish(d=>{
     if(wave)wave.rotation.z=.2+.55*Math.sin(time*3.1)
     const t=time%2
     sos.material.opacity=aboard?0:t<.13||t>.28&&t<.42?1:.18
     const cycle=(time%6)/6
     rocket.material.opacity=aboard?0:.93*(1-cycle*cycle)
     rocket.position.y=y+2+99*cycle-72*cycle*cycle
     rocket.position.x=-1.15+cycle*4
     rocket.scale.setScalar(Math.max(3,Math.min(31,d*.026)))
   })
 }
 const maydays=[
   ['Dovetail','Ari Leto','I put her down hard. I can see the tip of a wing through the canopy. We’re losing power.',
    'A child counts down to launch in the background. The last seconds are silent.'],
   ['Blue Finch','Sola Merin','I’m out of the cockpit. Flares going up now. If anyone can hear this, please answer.',
    'The pilot made three attempts to clear a ridge before the port turbine stalled.'],
   ['Wayward','Teo Kahn','Hydraulics gone. We took the belly off on impact. The forward cabin is intact.',
    'A maintenance log shows six overdue inspections on a leased cargo runner.'],
   ['Moth','Kit Hale','This is Moth on the guard channel. I saw the emergency beacon turn green. Hoping you can hear it.',
    'The fault begins in an auxiliary bus. A tiny fracture in the casing took the whole ship down.'],
   ['Sunbird','Min Soto','I got the nose up just in time. I’ve got a broken leg and a working radio.',
    'The final command was an evasive roll. A meteor passed through the vapour trail.'],
   ['Silver Pike','Jan Vale','Last battery. I’m going to let the locator pulse until it runs out. Please hurry.',
    'The recorder holds a final message addressed to a sister at the exchange.']
 ]
 let serial=0,rescued=0,lastPilot='',call=null,crash=null,lossView=null
 let audible=0,reminded=false,approach=false
 const rbtn=(...args)=>F.btn('rescue',...args)
 function incident(){
   const [name,pilotName,story,record]=maydays[(seed+serial)%maydays.length]
   return {name,pilotName,story,record,serial,pay:1420+120*(serial%4)}
 }
 // Keep the search close to the distress receiver if the pilot is already in
 // atmosphere. Otherwise use a surveyed port as the sector reference.
 function findSite(p){
   const rng=F.rng('rescue'+serial),base=alt<15000?pos:p.hub.pos
   let best,score=Infinity
   for(const ref of [base,...ports.filter(s=>s.ground&&s.planet===p).map(s=>s.pos)]){
     const f=frame(p,ref.clone().sub(p.pos))
     const phase=rng()*TAU
     for(let j=0;j<34;j++){
       const a=phase+j*2.39996323,r=1430+rng()*2470
       const at=frame(p,shift(f,Math.cos(a)*r,Math.sin(a)*r))
       if(cosmos.isWater(p,at.normal)||!openSite(at.pos,560))continue
       let slope=0
       for(const [x,z] of [[-13,0],[13,0],[0,-13],[0,13],[-14,19],[0,7]]){
         slope=Math.max(slope,Math.abs(groundAt(at,x,z)))
         if(cosmos.isWater(p,shift(at,x,z).normalize()))slope+=17
       }
       if(slope<score){best=at;score=slope}
       if(score<.8)break
     }
     if(best&&score<4)break
   }
   return best
 }
 function prepareCall(f){
   crash=f
   const angle=F.rng('vector'+serial)()*TAU
   const ref=shift(f,Math.cos(angle)*720,Math.sin(angle)*720)
   const site=(x,z)=>shift(f,x,z).add(f.planet.pos)
   const clinic=ports.filter(s=>s.planet===f.planet&&s.industry===4)
     .sort((a,b)=>a.pos.distanceToSquared(f.pos)-b.pos.distanceToSquared(f.pos))[0]||f.planet.hub
   // Keep the landing marker separate from the patient and the tail. Score
   // the surface around the hull and the walk from the ramp to the pilot.
   let landing,lowest=Infinity
   for(let j=0;j<20;j++){
     const a=j*2.39996323,x=51*Math.sin(a),z=51*Math.cos(a)
     if(x<0&&z>12)continue
     const n=shift(f,x,z),height=groundAt(f,x,z)
     let loss=Math.abs(height)+Math.abs(height-2*groundAt(f,x*.5,z*.5))
     for(const [dx,dz] of [[-9,0],[9,0],[0,-9],[0,9]])loss+=2*Math.abs(height-groundAt(f,x+dx,z+dz))
     if(cosmos.isWater(f.planet,n.clone().normalize()))loss+=300
     if(loss<lowest){landing=n.add(f.planet.pos);lowest=loss}
   }
   return {...incident(),planet:f.planet.id,xyz:f.offset.toArray(),clinic:clinic.id,area:ref.add(f.planet.pos),
     survivor:site(0,7),recorder:site(-14,19),landing,fix:null,locked:false,logged:false,aboard:false}
 }
 function releaseView(v){v?.dispose();return null}
 function endCall(){
   lossView=releaseView(lossView)
   call=crash=null;serial++;approach=false
   F.clearTarget('rescue')
 }
 function returnPort(){return ports[call.clinic]}
 function payout(){return call.pay+(call.logged?640:0)}
 function soundBeacon(amount){
   if(!voice)return
   const f=523+amount*410
   oneShot(noise,.055,.23,2200)
   bend(f,f,.115,.052)
   bend(f,f,.147,.044,.014,.194)
 }
 function getFix(){
   const v=local(crash,F.point())
   v.y=0
   return v
 }
 // The second sample must subtend an angle at the emitter. Merely flying
 // towards or away from it cannot resolve the range. Compute the intersection
 // of the two measured rays in the crash site's local tangent plane.
 function triangulate(){
   const a=V().fromArray(call.fix),b=getFix()
   const u=a.clone().normalize().multiplyScalar(-1),v=b.clone().normalize().multiplyScalar(-1)
   const cross=(p,q)=>p.x*q.z-p.z*q.x
   const delta=b.clone().sub(a),div=cross(u,v),spread=cross(u,delta)
   const side=spread<0?-1:1
   const goal=a.clone().addScaledVector(u,a.length()*.52).addScaledVector(V(-u.z,0,u.x),side*Math.max(300,.34*a.length()))
   return {spread:Math.abs(spread),angle:Math.abs(div),goal:shift(crash,goal.x,goal.z).add(crash.planet.pos),
     reach:Math.abs(div)>.12?cross(delta,v)/div:0}
 }
 function localSignal(){
   return call&&!call.aboard&&pos.distanceToSquared(crash.pos)<3000**2&&nearWorld===crash.planet&&!inJump()
 }
 function nearZone(){
   return localSignal()&&(call.locked||call.fix||F.point().distanceTo(call.area)<1850)
 }
 function scan(){
   if(guidance||mode==='eva'){notify('Return to manual control to tune the locator',3);return}
   if(!call){acceptCall();return}
   if(call.aboard){
     if(target!==returnPort()){plotRescue();F.save()}
     else notify('Patient aboard  /  Dock at '+returnPort().name,4)
     return
   }
   if(!nearZone()){
     if(!F.tracking('rescue'))plotRescue()
     else notify('Fly within 1.85 km of search area  /  N to take a bearing',4)
     return
   }
   if(call.locked){notify('Signal locked  /  Land near the flare, exit on foot',4);return}
   const at=getFix()
   soundBeacon(sat(1-at.length()/2400))
   if(at.length()>120){
     if(!call.fix){
       call.fix=at.toArray()
       F.clearTarget('rescue')
       notify('Bearing one  /  Fly across to the second receiver mark',4)
       F.save()
       return
     }
     const tri=triangulate()
     if(tri.spread<160||tri.angle<.12||tri.reach<=0){
       notify('Bearings too close  /  Move sideways toward the second mark',4)
       return
     }
   }
   call.locked=true
   F.clearTarget('rescue')
   notify(call.name+' located  /  Brake with X and land near the red flare with L',5)
   F.log('Signal locked',call.name+' on '+crash.planet.name+'. '+(call.fix?'Bearing intersection confirmed.':'Direct visual contact.'),'rescue')
   F.save()
 }
 function rescuePoint(){
   if(call.locked)return mode==='wild'?[call.survivor,call.pilotName]:[call.landing,'Rescue LZ']
   if(call.fix)return [triangulate().goal,'Second bearing']
   return [call.area,'Search area']
 }
 function plotRescue(){
   if(call.aboard){route(returnPort(),[],'rescue');return}
   const [point,label]=rescuePoint()
   F.travel('rescue',crash.planet,point,label)
 }
 function acceptCall(){
   const site=findSite(nearWorld)
   if(!site){closeDialog();notify('No dry signal near this sector  /  Try another world',5);return}
   call=prepareCall(site)
   F.modules.score.play('distress')
   F.say(call.pilotName,call.story,'radio','worried')
   F.log('Mayday · '+call.name,call.pilotName+' on '+nearWorld.name+'. “'+call.story+'”','rescue')
   plotRescue()
 }
 function receiver(){
   if(!call)return
   if(call.aboard)return {point:returnPort().pos,label:returnPort().name,action:'Plot clinic'}
   const [point,label]=rescuePoint()
   const action=!nearZone()?'Plot rescue':call.locked?'Follow flare':call.fix?'Triangulate':'Take bearing'
   return {point,label,action}
 }
 function onScene(){
   if(!call||!call.locked||mode!=='wild')return
   const here=F.point()
   if(!call.aboard&&here.distanceTo(call.survivor)<6)return 'survivor'
   if(!call.logged&&here.distanceTo(call.recorder)<5)return 'recorder'
 }
 function recover(item){
   if(item==='survivor'){
     call.aboard=true
     F.say(call.pilotName,'You found me. I thought that last flare was all I had. Thank you.','crew','happy')
     notify(call.pilotName+' secured  /  Return to your ship for evacuation',5)
     F.log('Rescue sling deployed',call.pilotName+' is aboard under medical supervision. Deliver to '+returnPort().name+'.','rescue')
     F.clearTarget('rescue')
   }else{
     call.logged=true
     notify('Recorder secured  /  +640 CR on delivery',4)
     F.log(call.name+' recorder',call.record,'rescue')
   }
   lossView=releaseView(lossView)
   bend(660,970,.32,.05)
   F.save()
 }
 F.add('rescue',{
   title:'Search & rescue',subtitle:'Trace an emergency transmission and bring a pilot home',
   scan,receiver,
   pois(){
     if(!call||!localSignal())return []
     const [point,label]=rescuePoint()
     const list=[{id:'rescue-'+serial,point:point.clone().add(crash.normal),label,kind:'signal'}]
     if(call.locked&&!call.logged)list.push({id:'recorder-'+serial,point:call.recorder.clone().add(crash.normal),label:call.name+' recorder',kind:'salvage'})
     return list
   },
   init(s){
     if(!s)return
     if(Number.isSafeInteger(s.serial)&&s.serial>=0)serial=s.serial
     if(Number.isSafeInteger(s.rescued)&&s.rescued>=0)rescued=s.rescued
     lastPilot=maydays.find(a=>a[1]===s.lastPilot)?.[1]||''
     const c=s.active
     if(!c)return
     const f=decode(c.planet,c.xyz)
     if(!f)return
     call=prepareCall(f)
     if(Number.isInteger(c.clinic)&&ports[c.clinic]?.planet===f.planet)call.clinic=c.clinic
     if(Array.isArray(c.fix)&&c.fix.length===3&&c.fix.every(Number.isFinite)&&V().fromArray(c.fix).length()<3200)call.fix=c.fix
     call.aboard=!!c.aboard;call.logged=!!c.logged;call.locked=!!(c.locked||call.aboard||call.logged)
   },
   state(){
     let active=null
     if(call){
       const {planet,xyz,clinic,fix,locked,logged,aboard}=call
       active={planet,xyz,clinic,fix,locked,logged,aboard}
     }
     return {serial,rescued,lastPilot,active}
   },
   assignment(){
     if(!call)return
     const matches=call.aboard?target===returnPort():F.tracking('rescue')&&target.planet===crash.planet
     const stage=call.aboard?'transfer':call.locked?'extract':call.fix?'cross':'locate'
     let goal
     if(call.aboard&&dock?.wild)goal=pilot()?'Press F to launch for the clinic':
       mode==='wild'?'Hold T for 1 s to return to the ship':'At the pilot seat, press E to sit'
     else if(call.aboard)goal=(matches?'Press F to dock at ':'Press N to plot the clinic at ')+returnPort().name
     else if(!nearZone())goal=matches?'Fly within 1.85 km, then press N for a bearing':'Press N to plot the search area on '+crash.planet.name
     else if(!call.locked)goal=call.fix?'At the second mark, press N to triangulate':'Press N to take the first bearing'
     else if(mode==='wild')goal='Walk to '+call.pilotName+' and press E to evacuate'+(call.logged?'':' · Recorder in tail')
     else goal=dock?.wild?'Exit via the ramp · Follow the red flare':'Hold X to brake near the flare. Below 500 m, press L to land'
     return {title:'Mayday · '+call.name,goal,step:serial+'-'+stage+(call.logged?'-log':''),ready:call.aboard,matches}
   },
   summary(){
     return call?call.aboard?'Evacuate to '+returnPort().name:call.name+' · '+crash.planet.name:'Mayday · '+incident().name+' / '+rescued+' saved'
   },
   html(){
     const c=call||incident(),p=crash?.planet||nearWorld
     const relay=call?.aboard?'Medical transfer':call?.locked?'Beacon acquired':call?.fix?'Bearing one held':'Open channel'
     const signal=call?sat(1-pos.distanceTo(crash.pos)/3000):0
     let body='<div class="fx-card"><small class="amber">Guard 121.5 MHz · '+p.name+' / '+relay+'</small><h2>'+c.name+' &nbsp; / &nbsp; '+c.pilotName+'</h2><p>“'+c.story+'”</p></div>'
     body+='<div class="fx-grid"><section class="fx-card"><small>Search protocol</small><p>Follow the search marker. Within 1.85 km, press <kbd>N</kbd> for a bearing. Cross to the second mark and press <kbd>N</kbd> again.</p><p>Flying straight at the source gives no separation. Within 120 m horizontally, one scan is enough.</p></section>'
     body+='<section class="fx-card"><small>Extraction</small><p>Look for a red flare. Brake with <kbd>X</kbd>, then use <kbd>L</kbd> below 500 m. Walk to the pilot and press <kbd>E</kbd>. Check the broken tail for the recorder.</p><p>Launch to plot the clinic automatically. Dock for payment.</p></section></div>'
     if(call)body+='<div class="row"><div class="grow"><small>Locator · '+Math.round(signal*100)+'% strength</small><strong>'+(!c.aboard?'Patient at scene':c.pilotName+' aboard')+' · '+(c.logged?'Recorder aboard':'Recorder in tail')+'</strong><p>Receiving station · '+returnPort().name+'</p></div></div>'
     body+='<div class="row"><div class="grow"><small>'+rescued+' rescued'+(lastPilot?' · Last survivor '+lastPilot:'')+'</small><strong class="mint">'+money(c.pay)+' CR + 640 CR for recorder</strong></div>'
     if(call&&!call.aboard)body+=rbtn('relay','Hand over',false,!!guidance)
     return body+rbtn(call?'plot':'accept',!call?'Answer & plot':call.aboard?'Plot clinic':'Plot search',true,!!guidance||mode==='eva')+'</div>'
   },
   action(cmd){
     if(guidance||mode==='eva')return
     if(cmd==='accept'&&!call)acceptCall()
     else if(cmd==='plot'&&call)plotRescue()
     else if(cmd==='relay'&&call&&!call.aboard){
       F.log('Rescue transferred',call.name+' handed to another rescue crew.','rescue')
       endCall();F.save();F.open('rescue')
     }
   },
   tick(dt){
     if(!call){
       if(!reminded&&time>37&&pilot()&&!guidance&&until<time&&!F.getLine()){
         const story=F.modules.story?.state()
         if(story?.chapter===1&&!story.paused)return
         const {name,pilotName,serial:id}=incident()
         const reply={key:'N',available:()=>!call&&serial===id&&!guidance&&mode!=='eva'}
         if(!F.say(pilotName,'Mayday, mayday. This is '+name+'. Does anybody hear me?','radio','worried',reply))return
         reminded=true
         soundBeacon(.16)
         notify('Mayday from '+name+'  /  Guard 121.5 MHz',5)
       }
       return
     }
     if(call.aboard||!nearZone()){approach=false;return}
     if(!approach&&!call.locked){
       approach=true
       F.say(call.pilotName,'I can hear engines! I’m sending up another flare.','radio','urgent')
       notify('Locator in range  /  N to take a bearing',3)
     }
     if(!call.locked&&(audible-=dt)<=0){
       const strength=sat(1-pos.distanceTo(crash.pos)/3000)
       soundBeacon(strength)
       audible=3.8-strength*2.44
     }
   },
   draw(){
     if(!crash)return
     const d=eye.distanceTo(crash.pos)
     if(d>4400){lossView=releaseView(lossView);return}
     if(!lossView)lossView=wreck(crash,call)
     lossView.draw(d)
   },
   hidePort(){return localSignal()&&(call.fix||call.locked)&&target===nearPort},
   hud(){
     if(!call||inJump()||mode==='eva')return
     if(!call.logged&&call.locked&&mode==='wild'&&eye.distanceTo(call.recorder)<100)F.mark('recorder',call.recorder,'Recorder',cyan)
     if(!call.aboard&&localSignal()){
       const [p,label]=rescuePoint()
       if(!F.tracking('rescue')||!pilot()||p.distanceTo(pos)<1000)F.mark('rescue',p,label,amber)
     }
   },
   status(){
     if(!call)return
     if(call.aboard)return 'Patient aboard · Dock at '+returnPort().name
     if(!localSignal())return call.name+' · '+crash.planet.name+' / N to plot'
     if(!nearZone())return 'Approach search area · N within 1.85 km'
     if(!call.locked){
       const strength=Math.round(sat(1-pos.distanceTo(crash.pos)/3000)*100)
       if(!call.fix)return 'Signal '+strength+'% · N to take a bearing'
       const t=triangulate()
       return t.angle>.12&&t.spread>=160||getFix().length()<=120?'Signal '+strength+'% · N to triangulate':'Signal '+strength+'% · Cross to second mark'
     }
     if(dock)return mode==='wild'?call.logged?'E near survivor':'E near survivor · Recorder in tail':mode==='ship'?'Exit via ramp · Walk to flare':'E to disembark · Walk to flare'
     return 'X brake · L at Rescue LZ below 500 m'
   },
   prompt(){
     const item=onScene()
     if(item)return ['E',item==='survivor'?'EVACUATE '+call.pilotName.toUpperCase():'RECOVER RECORDER','KeyE',amber]
   },
   key(code){
     if(code==='KeyN'&&mode!=='eva'&&!seatAction){scan();return true}
     if(code==='KeyE'){
       const item=onScene()
       if(item){recover(item);return true}
     }
   },
   launch(st){
     if(call?.aboard&&st.wild&&st.pos.distanceTo(crash.pos)<3000){
       target=returnPort();itinerary=[]
     }
   },
   touchdown(st){
     if(!call?.aboard||st!==returnPort())return
     const reward=payout()
     credits+=reward;rescued++;lastPilot=call.pilotName
     F.modules.score.play('safe')
     F.log('Pilot safe · '+lastPilot,st.name+' accepted the patient. '+money(reward)+' CR paid'+(call.logged?' including the recovered recorder.':'.'),'rescue')
     F.modules.pilots?.recovered(lastPilot,call.name,st)
     F.say(lastPilot,'They tell me I can fly again soon. Next time you hear my voice, it’ll be from the pilot seat.','crew','happy')
     endCall()
     notify(lastPilot+' admitted  /  +'+money(reward)+' CR',6)
     bend(528,1056,.46,.046)
   }
 })
 // Settlement foundations follow eight separate terrain samples. The centre
 // remains a clear landing zone for all hull classes and approach headings.
 const townSteps=['Beacon','Habitat','Trading post','Spaceport']
 const builds=[[[1,2],[3,1]],[[0,2],[2,1],[4,1]],[[1,3],[3,2],[5,1]]]
 const towns=[]
 let selectedTown=0,receipt='',skyGlow
 const districts=[
   {name:'Orchard',sell:0,buy:3,cost:54,bid:359,terrain:'Water',match:p=>p.type===0},
   {name:'Ice works',sell:2,buy:1,cost:125,bid:195,terrain:'Ice',match:p=>p.type===2},
   {name:'Deep mine',sell:5,buy:2,cost:345,bid:304,terrain:'Rock',match:p=>p.type===1||p.type===3}
 ]
 const sbtn=(...args)=>F.btn('settlement',...args)
 function openSite(point,exclusion){
   const rr=exclusion*exclusion
   return !ports.some(s=>s.ground&&point.distanceToSquared(s.pos)<rr)
     &&!towns.some(t=>point.distanceToSquared(t.f.pos)<rr)
     &&(!crash||point.distanceToSquared(crash.pos)>=rr)
     &&!F.modules.mystery?.reserved(point,exclusion)
     &&!F.modules.expeditions?.reserved(point,exclusion)
 }
 function planTown(f){
   const parts=[]
   for(let j=0;j<8;j++){
     let best,score=Infinity
     for(const delta of [0,.16,-.16]){
       for(const r of [39,51]){
         const angle=j*PI/4+delta,x=r*Math.sin(angle),z=r*Math.cos(angle)
         const y=groundAt(f,x,z)
         const footing=[]
         for(const dx of [-4,4])for(const dz of [-4,4])footing.push(groundAt(f,x+dx,z+dz))
         const high=Math.max(y,...footing),low=Math.min(y,...footing)
         const wet=cosmos.isWater(f.planet,shift(f,x,z).normalize())
         const grade=high-low+(wet?5:0)+r*.013
         if(grade<score){score=grade;best={x,y:high+.36,z,footing,wet}}
       }
     }
     parts.push(best)
   }
   return parts
 }
 function outpost(t){
   const {f,plots,stage,name}=t
   const {box,tube,light,beam,oval,flush,moving,panelSign,flare,finish,suit}=kit(f)
   const paint=[teal,0x3784a8,safety][t.industry]
   function pad(j){
     const {x,y,z,footing}=plots[j]
     let k=0
     for(const dx of [-4,4])for(const dz of [-4,4]){
       const bottom=footing[k++]-.71
       tube(x+dx,(y+bottom)/2,z+dz,.26,y-bottom,steel)
       tube(x+dx,y-.28,z+dz,.41,.42,paint)
     }
     box(x,y,z,9.3,.46,9.3,coal)
     box(x,y+.24,z,9.08,.12,9.08,steel)
     for(const side of [-1,1])light(x,y,z+side*4.68,6,.094,.1,warm)
     return {x,y:y+.3,z}
   }
   // The mast is the colony's first landmark and its local trading terminal.
   const m=plots[0],x=m.x,y=groundAt(f,x,m.z),z=m.z
   tube(x,y+1,z,.66,3,steel)
   for(const k of [-1,1])for(const l of [-1,1]){
     const a=x+k*1.62,b=z+l*1.62
     beam(a,groundAt(f,a,b)-.32,b,x,y+7,z,.14,pearl)
     box(a,groundAt(f,a,b),b,.53,.42,.53,coal)
   }
   tube(x,y+7,z,.176,13,pearl)
   for(let j=2;j<13;j+=2)tube(x,y+j,z,.19,.81,paint)
   for(const k of [-1,1]){
     box(x+k*1.2,y+9.3,z,2.4,.17,.22,steel)
     tube(x+k*2.15,y+9.7,z,.135,2.2,pearl)
     tube(x+k*2.15,y+10.87,z,.138,.17,warm,0,0,1)
   }
   tube(x,y+13.75,z,.34,.7,mint,0,0,1)
   const pulse=flare(x,y+14,z,mint,9)
   box(x,y+3.9,z,5.1,.86,.34,coal)
   panelSign(name,x,y+3.9,z+.184,4.96)
   panelSign(name,x,y+3.9,z-.184,4.96,true)
   box(x,y+1.4,z-.67,.954,1.56,.52,coal)
   light(x,y+1.72,z-.95,.72,.44,.03,ice)
   for(let i=0;i<16;i++){
     const a=i*PI/8,X=25*Math.sin(a),Z=25*Math.cos(a),Y=groundAt(f,X,Z)
     tube(X,Y+.125,Z,.24,.46,steel)
     tube(X,Y+.414,Z,.229,.14,i%4?ice:warm,0,0,1)
   }
   function lodge(j,levels){
     const {x,y,z}=pad(j)
     for(let k=0;k<levels;k++){
       const h=y+1.71+k*3.54
       box(x,h,z,8.35,3.37,7.53,pearl)
       box(x,h+1.57,z,8.76,.39,8.11,k===levels-1?paint:steel)
       for(const side of [-1,1]){
         box(x,h-.41,z+side*3.82,8.27,.20,.16,paint)
         for(let l=-3;l<=3;l++){
           box(x+l,h+.37,z+side*3.827,.964,.82,.22,coal)
           light(x+l,h+.37,z+side*3.955,.765,.543,.059,(l+k+j+9)%4?warm:ice)
         }
         box(x+side*4.233,h+.217,z,.16,.88,6.51,coal)
         for(let l=-2;l<=2;l++)light(x+side*4.34,h+.21,z+l,.067,.655,.923,l===1?ice:warm)
         for(const dx of [-3.76,3.76])box(x+dx,h,z+side*3.93,.155,3.33,.463,steel)
       }
     }
     tube(x-1.6,y+levels*3.54+.71,z,.18,2,steel)
     tube(x-1.6,y+levels*3.54+1.8,z,.18,.28,scarlet,0,0,1)
     box(x+1.9,y+levels*3.54+.45,z,2,.87,3.4,coal)
     for(let i=0;i<9;i++)box(x+1.9,y+levels*3.54+.92,z-1.47+.36*i,1.75,.126,.21,steel)
     const side=z<0?1:-1
     box(x,y+1.42,z+side*4.03,1.87,2.84,.71,coal)
     light(x,y+2.55,z+side*4.41,1.66,.08,.08,mint)
     box(x,y+1.23,z+side*4.407,1.28,2.35,.04,steel)
   }
   function array(j){
     const {x,y,z}=pad(j)
     for(const k of [-1,1]){
       tube(x+k*2.15,y+1.3,z,.32,2.6,steel)
       box(x+k*2.15,y+2.7,z,3.97,.2,7.61,coal,.33)
       for(let i=0;i<12;i++){
         const l=-3.3+i*.60
         box(x+k*2.15,y+2.82-l*Math.sin(.33),z+l*Math.cos(.33),3.7,.073,.561,0x365687,.33)
       }
     }
   }
   function grow(j){
     const {x,y,z}=pad(j)
     tube(x,y+.87,z,4.13,1.73,pearl)
     oval(x,y+1.56,z,8.08,7.37,8.08,0x529e94)
     tube(x,y+1.61,z,4.139,.125,mint,0,0,1)
     for(let i=0;i<12;i++){
       const a=i*PI/6
       for(let k=0;k<5;k++){
         const b=k*PI/10,c=b+PI/10
         beam(x+4.08*Math.sin(a)*Math.cos(b),y+1.56+3.75*Math.sin(b),z+4.08*Math.cos(a)*Math.cos(b),
           x+4.08*Math.sin(a)*Math.cos(c),y+1.56+3.75*Math.sin(c),z+4.08*Math.cos(a)*Math.cos(c),.13,steel)
       }
     }
   }
   let wave,shuttle,lantern,answer
   if(stage>=1){
     lodge(4,stage===3?3:1)
     array(2)
     wave=suit(x+2.65,groundAt(f,x+2.65,z-2.17),z-2.17,paint)
     // The lamp recovered from the drowned observatory hangs outside
     // the first habitat. It still answers with two flashes.
     const room=plots[4],bronze=0xad733c
     const u=room.x+1.6,v=room.y+2.36,w=room.z+4.42
     beam(0,.66,0,0,.66,-.81,.062,bronze)
     for(const side of [-1,1]){
       beam(0,.66,0,side*.4,0,0,.055,bronze)
       beam(side*.4,0,0,0,-.55,0,.055,bronze)
       tube(0,side*.29,0,.174,.061,bronze)
     }
     oval(0,0,0,.424,.559,.424,0xffdb79,0,0,0,1)
     lantern=moving(u,v,w)
     answer=flare(u,v,w+.23,0xffc867,3.8)
   }
   if(stage>=2){
     grow(6);lodge(7,1)
     const tank=pad(5)
     for(const k of [-1,1])for(const l of [-1,1]){
       const X=tank.x+k*2,Z=tank.z+l*2,Y=tank.y
       tube(X,Y+2.6,Z,1.47,5.2,steel)
       oval(X,Y+5.23,Z,2.93,2.15,2.93,pearl)
       tube(X,Y+4.85,Z,1.496,.29,paint)
       tube(X,Y+4.49,Z,1.499,.082,ice,0,0,1)
     }
   }
   if(stage>=3){
     lodge(3,2)
     if(t.industry===0)grow(1)
     else{
       const a=pad(1)
       for(let k=-1;k<=1;k++){
         const x=a.x+k*2.36,h=10.6-2*k*k
         tube(x,a.y+h/2,a.z,.974,h,steel)
         for(let i=1;i<h;i+=2)tube(x,a.y+i,a.z,1.03,.72,pearl)
         tube(x,a.y+h,a.z,1.08,.61,paint)
         tube(x,a.y+h+.33,a.z,1,.12,warm,0,0,1)
       }
     }
     flush()
     // A short-hop lighter circles the beacon, then heads for the horizon.
     box(0,0,0,2.67,1.87,6.32,pearl)
     oval(0,.27,-2.91,2.65,1.64,3.74,coal)
     for(const side of [-1,1]){
       box(side*2.29,0,.1,3.51,.3,2.18,paint,0,-.23*side)
       tube(side*3.57,.1,.77,.49,4.11,steel,PI/2)
       tube(side*3.57,.1,2.84,.39,.13,ice,PI/2,0,1)
       light(side*3.57,.2,-1.31,.15,.15,.15,side>0?mint:scarlet)
     }
     shuttle=moving(0,0,0)
   }
   return finish(d=>{
     pulse.scale.setScalar(Math.max(8,d*.013))
     pulse.material.opacity=.62+.38*Math.cos(time*3)
     if(wave)wave.rotation.z=.33+.52*Math.sin(time*2.61)
     if(lantern){
       const lit=F.modules.expeditions?.done(1)&&F.modules.story.state().home===towns.indexOf(t)
       lantern.visible=answer.visible=!!lit
       if(lit){
         const beat=orbitalClock%4
         answer.material.opacity=motion?.28+.67*Math.exp(-32*Math.min((beat-1)**2,(beat-1.6)**2)):.68
       }
     }
     if(shuttle){
       const a=orbitalClock*.26
       shuttle.position.set(82*Math.cos(a),69+32*Math.sin(a),-82*Math.sin(a))
       shuttle.rotation.set(-.37*Math.cos(a),a,-.27,'YXZ')
       F.modules.thrusters.shuttle(towns.indexOf(t),f,shuttle)
     }
   })
 }
 function rename(raw){
   return String(raw||'').trim().replace(/[^\p{L}\p{N} .'-]/gu,'').replace(/\s+/gu,' ').slice(0,20).trim()
 }
 function nearTown(point,radius){
   let at,limit=radius*radius
   for(const t of towns){
     const d=point.distanceToSquared(t.f.pos)
     if(d<limit){at=t;limit=d}
   }
   return at
 }
 function localTown(){return dock?.wild?nearTown(dock.pos,250):null}
 function issue(){
   if(towns.length>=6)return 'Six charters issued in this system.'
   if(!dock?.wild)return 'Touch down away from a port. Use L below 500 m to land.'
   if(dock.water)return 'The landing circle needs dry ground. Try the nearest shoreline.'
   if(!openSite(dock.pos,560))return 'Move at least 560 m from existing ports, settlements and crash sites.'
   if(mode==='wild'&&walker.length()>26)return 'Return within 26 m of your ship to deploy the landing circle.'
 }
 function suggestedName(p){
   const base=p.name+' '+['Reach','Dawn','Harbour','Watch','Haven','Rise'][towns.length]
   let name=rename(base),serial=2
   while(towns.some(t=>t.name.toLowerCase()===name.toLowerCase()))name=rename(base.slice(0,16)+' '+serial++)
   return name
 }
 function siteSurvey(){
   const reason=issue()
   if(reason)return '<p class="fx-note">'+reason+'</p>'
   const p=dock.planet,n=dock.offset.clone().normalize(),bank=cosmos.lakeDistance(p,n)
   const suit=districts.findIndex(d=>d.match(p))
   const options=districts.map((d,i)=>'<option value="'+i+'"'+(suit===i?' selected':'')+'>'+d.name+' · '+goods[d.sell]+(suit===i?' (rich)':'')+'</option>').join('')
   const suggested=suggestedName(p)
   return '<section class="fx-card"><small class="mint">Survey · '+p.name+' / '+p.biome+'</small><h2>'+Math.round(levelAt(p,n))+' m elevation · '+(bank<100?'Shoreline':n.dot(sunDir)>0?'Sunward':'Night side')+'</h2>'+
     '<p>Place a beacon at this landing site. The '+districts[suit].name.toLowerCase()+' can produce one extra unit per cycle here.</p>'+
     '<div class="toolbar"><input id="colony-name" aria-label="Settlement name" maxlength="20" value="'+F.esc(suggested)+'"><select id="colony-industry" aria-label="Industry">'+options+'</select>'+
     sbtn('found','Plant beacon',true)+'</div></section>'
 }
 function newTown(f,name,industry){
   return {f,name,industry,stage:0,plots:planTown(f),parts:[0,0,0,0,0,0],pop:0,stock:0,inputs:0,
     next:orbitalClock+45,model:null,announced:false}
 }
 function found(name=rename(panel.querySelector('#colony-name')?.value),industry=Number(panel.querySelector('#colony-industry')?.value)){
   if(issue())return
   if(!name||towns.some(t=>t.name.toLowerCase()===name.toLowerCase())){
     receipt='Choose a unique settlement name using letters or numbers.'
     return
   }
   if(!Number.isInteger(industry)||!districts[industry])return
   const f=frame(dock.planet,ground(dock.planet,dock.offset))
   towns.push(newTown(f,name,industry))
   selectedTown=towns.length-1
   receipt=name+' is on the air. Your landing zone is the centre of the blue lamps.'
   F.modules.score.play('settlement')
   F.log('Charter · '+name,receipt+' '+f.planet.name+' / '+districts[industry].name+'.','settlement')
   bend(310,820,.51,.054)
   return true
 }
 function capacityOf(t){return (t.stage===3?24:12)+(t.welcome==='bridge'?8:0)}
 function yieldOf(t){return districts[t.industry].match(t.f.planet)?3:2}
 function take(k,n){
   if(count(k)<n)return false
   for(let j=0;j<n;j++)cargo.splice(cargo.indexOf(k),1)
   return true
 }
 function supply(t){
   const manifest=builds[t.stage]
   if(!manifest)return
   let moved=0
   for(const [k,total] of manifest){
     const n=Math.min(total-t.parts[k],count(k))
     if(n>0&&take(k,n)){t.parts[k]+=n;moved+=n}
   }
   if(!moved)return
   F.cargo()
   if(manifest.every(([k,n])=>n===t.parts[k])){
     t.stage++;t.parts.fill(0)
     t.pop+=[0,4,8,24][t.stage]
     if(t.stage>=2){
       t.stock+=t.stage===2?3:6
       t.inputs+=3
       t.next=orbitalClock+45
     }
     t.model=releaseView(t.model)
     receipt=townSteps[t.stage]+' online. '+t.pop+' residents at '+t.name+'.'
     F.say(t.name+' control',['','We have warm air and four bunks. Our first night here.','First trade shipment ready. Drop in and see us.','Clear skies over the new spaceport. We saved you a landing circle.'][t.stage],'radio','happy')
     F.log('Construction · '+t.name,receipt+(t.stage===3?' Independent shuttles now serve the settlement.':''),'settlement')
     bend(540,730,.24,.046);bend(730,1080,.37,.036,.018,.23)
   }else receipt='Delivered '+moved+' SCU to the construction crew at '+t.name+'.'
 }
 function tradeTown(t,buy){
   if(t.stage<2)return
   const d=districts[t.industry],cap=capacityOf(t)
   if(buy){
     if(t.stock<=0||credits<d.cost||cargo.length>=hold())return
     credits-=d.cost;t.stock--;cargo.push(d.sell)
     receipt='Loaded 1 SCU of '+goods[d.sell]+' · −'+d.cost+' CR'
   }else{
     if(t.inputs>=cap||!take(d.buy,1))return
     credits+=d.bid;t.inputs++
     receipt='Sold 1 SCU of '+goods[d.buy]+' · +'+d.bid+' CR'
   }
   F.cargo();tone(buy?610:910)
 }
 function source(k,n){
   return F.modules.markets?.source(k,n)
 }
 function buildCard(t,local){
   const manifest=builds[t.stage]
   if(!manifest)return '<section class="fx-card"><small class="mint">All phases complete</small><h2>Independent spaceport</h2><p>Shuttles hold a traffic pattern around your beacon. The expanded exchange can store '+capacityOf(t)+' SCU per commodity.</p></section>'
   let body='<section class="fx-card"><small>Build phase '+(t.stage+1)+' / 3</small><h2>'+townSteps[t.stage+1]+'</h2>'
   let ready=false
   for(const [k,total] of manifest){
     const need=total-t.parts[k],have=count(k)
     ready=ready||have>0&&need>0
     const st=need>have?source(k,need-have):null
     body+='<div class="row"><div class="grow"><small>'+have+' held</small><strong>'+goods[k]+' · '+t.parts[k]+' / '+total+'</strong></div>'+
       (st?sbtn('source '+k,'Plot '+st.name,false,!!guidance||mode==='eva'||st===dock):'<small class="mint">'+(!need?'Delivered':have>=need?'Aboard':'Await stock')+'</small>')+'</div>'
   }
   return body+'<div class="toolbar">'+sbtn('supply','Deliver materials',ready&&local,!local||!ready)+'</div><p>Partial deliveries count. Sealed freight stays aboard.</p></section>'
 }
 function marketCard(t,local){
   const d=districts[t.industry],cap=capacityOf(t)
   const output=goods[d.sell],input=goods[d.buy]
   if(t.stage<2)return '<section class="fx-card"><small>Industry · '+d.name+'</small><h2>'+input+' → '+output+'</h2><p>Complete the trading post to exchange '+input.toLowerCase()+' for credits and buy '+output.toLowerCase()+'. Each unit of input produces '+yieldOf(t)+' units of output here.</p></section>'
   const idle=t.inputs===0?'Awaiting '+input:t.stock+yieldOf(t)>cap?'Warehouse full':'Cycle in '+Math.ceil(t.next-orbitalClock)+' s'
   return '<section class="fx-card"><small>'+d.name+' · '+idle+'</small><h2>Colony exchange</h2>'+
     '<p>Consume 1 SCU of '+input.toLowerCase()+' every 45 seconds to make '+yieldOf(t)+' SCU of '+output.toLowerCase()+' and attract new residents.</p>'+
     '<div class="row"><div class="grow"><small>Stock '+t.stock+' / '+cap+'</small><strong>'+output+' · '+d.cost+' CR</strong></div>'+
     sbtn('buy','Buy 1',false,!local||!t.stock||credits<d.cost||cargo.length>=hold())+'</div>'+
     '<div class="row"><div class="grow"><small>Inputs '+t.inputs+' / '+cap+'</small><strong>'+input+' · '+d.bid+' CR</strong></div>'+
     sbtn('sell','Sell 1',false,!local||t.inputs>=cap||!count(d.buy))+'</div>'+
     sbtn('source '+d.buy,'Find '+input,false,!!guidance||mode==='eva'||!source(d.buy,1))+'</section>'
 }
 function settlementPage(){
   let html=receipt?'<p class="fx-note">'+F.esc(receipt)+'</p>':''
   if(!towns.length){
     return html+siteSurvey()+'<div class="fx-grid"><section class="fx-card"><small>01 / Survey</small><h2>Choose your frontier</h2><p>Park on dry ground, at least 560 m from a port or wreck. Return here to name your colony and choose its industry. Your first beacon is free.</p></section>'+
       '<section class="fx-card"><small>02 / Build</small><h2>Bring your first settlers</h2><p>Carry 2 SCU of alloy and 1 SCU of microchips. Unload them at the beacon for a habitat and solar power. Grow your colony into a trading post and a working spaceport.</p></section></div>'
   }
   const t=towns[selectedTown]||towns[0],local=t===localTown()
   html+='<div class="toolbar">'+towns.map((u,k)=>sbtn('select '+k,u.name,u===t)).join('')+'</div>'
   html+='<div class="row"><div class="grow"><small>'+t.f.planet.name+' / '+townSteps[t.stage]+' · '+t.pop+' residents</small><h2>'+F.esc(t.name)+'</h2><p>'+
     (local?'Freight link active. Trade or supply materials from this terminal.':range(pos.distanceTo(t.f.pos))+' away. Land with L within 250 m to connect cargo.')+'</p></div>'+
     sbtn('plot','Plot beacon',!local,!!guidance||local||mode==='eva')+'</div>'
   html+='<div class="fx-grid">'+buildCard(t,local)+marketCard(t,local)+'</div>'
   if(t.welcome)html+='<p class="fx-note">'+(t.welcome==='bridge'?'The Long Tide · Convoy crews have expanded the warehouses by 8 SCU.':'The Long Tide · The families of the lost fleet made their homes here. A new constellation burns over the settlement.')+'</p>'
   if(!localTown())html+=siteSurvey()
   return html
 }
 // Check the entire hull segment, since the landing reference lies near
 // the nose. A walker already overlapping a solid may always back out.
 function blocked(f,a,b,landing){
   const p=local(f,a),q=local(f,b)
   const dx=q.x-p.x,dz=q.z-p.z,rr=dx*dx+dz*dz
   const hit=(x,z,r)=>{
     const x0=p.x-x,z0=p.z-z
     if(!landing){
       const end=(q.x-x)**2+(q.z-z)**2
       return end<(r+.24)**2&&end<x0*x0+z0*z0
     }
     const t=rr?clamp(-(x0*dx+z0*dz)/rr,0,1):0
     return (x0+t*dx)**2+(z0+t*dz)**2<(r+6+airframeSize())**2
   }
   if(f===crash)return hit(0,-2,2.1)||hit(0,1.63,2.25)||hit(3.8,1.85,1.38)||hit(-5.65,3,1.15)||hit(-14.65,19,1.29)||(landing&&hit(0,7,1.8))
   const t=towns.find(t=>t.f===f)
   return t.plots.some(({x,z},j)=>[0,3,1,3,1,2,2,2][j]<=t.stage&&hit(x,z,j===0?1.64:6.23))
 }
 function checkObjects(a,b,landing){
   if(crash&&a.distanceToSquared(crash.pos)<95**2&&blocked(crash,a,b,landing))return true
   const t=nearTown(a,104)
   return t&&blocked(t.f,a,b,landing)
 }
 function atMast(){
   const t=localTown()
   if(mode!=='wild'||!t)return
   const p=local(t.f,F.point()),m=t.plots[0]
   if(Math.hypot(p.x-m.x,p.z-m.z)<5.2)return t
 }
 function mast(t){
   const {x,z}=t.plots[0]
   return world(t.f,x,groundAt(t.f,x,z)+2,z)
 }
 // The handheld links to the same freight manifest as the mast. It will
 // always announce a charter name before committing a landing site.
 function beacon(){
   const t=localTown()
   if(t){
     const manifest=builds[t.stage]||[]
     const parts=manifest.filter(([k,n])=>n>t.parts[k])
     const ready=parts.some(([k])=>count(k)>0)
     const need=parts.map(([k,n])=>(n-t.parts[k])+' '+goods[k]).join(' · ')
     return {point:mast(t),name:t.name,need,ready,action:ready?'Send cargo':need?'Materials':'Link online'}
   }
   const reason=issue()
   if(reason)return {reason}
   const industry=districts.findIndex(d=>d.match(dock.planet))
   return {name:suggestedName(dock.planet),industry,action:districts[industry].name}
 }
 function deploy(){
   const t=localTown(),info=beacon()
   receipt=''
   if(t){
     selectedTown=towns.indexOf(t)
     if(!info.ready){
       notify(info.need?t.name+' needs '+info.need+'  /  Unsealed cargo only':t.name+'  /  Visit the mast to trade',5)
       return false
     }
     supply(t)
   }else if(info.reason||!found(info.name,info.industry)){
     notify(info.reason||receipt,4);return false
   }else F.say(info.name+' control','Receiving your beacon. Two units of alloy and a microchip will get the habitat running.','radio','happy')
   notify(receipt,5)
   F.save()
   return true
 }
 function drawGlint(t,d){
   if(!t.glint){
     if(!skyGlow){
       skyGlow=makeScreen(64,64)
       const c=skyGlow.image.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32)
       for(const [k,a] of [[0,1],[.21,.66],[1,0]])g.addColorStop(k,'rgba(255,255,255,'+a+')')
       c.fillStyle=g;c.fillRect(0,0,64,64)
     }
     t.glint=new T.Sprite(new T.SpriteMaterial({map:skyGlow,color:mint,depthWrite:false,blending:T.AdditiveBlending}))
     scene.add(t.glint)
   }
   const v=t.glint
   v.visible=true
   v.position.subVectors(t.f.pos,eye).addScaledVector(t.f.normal,20)
   v.scale.setScalar(d*.008)
   v.material.opacity=(.74+.26*Math.cos(time*3))*sat((d-3200)/1200)*sat((2e6-d)/8e5)
 }
 F.add('settlement',{
   title:'Frontier settlements',subtitle:'Survey a site, plant a beacon and build a trading port',
   surface:{frame,ground,shift,decode,kit,releaseView},
   beacon,deploy,
   pois(){
     return towns.filter(t=>eye.distanceToSquared(t.f.pos)<3000**2).map(t=>({
       id:'town-'+towns.indexOf(t),point:mast(t),label:t.name,kind:'settlement'
     }))
   },
   homecoming(index,choice){
     const t=towns[index]
     if(!t||t.welcome||t.stage<1)return false
     t.welcome=choice
     t.pop+=choice==='bridge'?8:24
     if(t.stage===1){
       t.stage=2;t.parts.fill(0);t.inputs=3;t.stock=3
       t.model=releaseView(t.model)
     }
     return true
   },
   init(s){
     if(!Array.isArray(s?.towns))return
     for(const a of s.towns.slice(0,6)){
       if(!a||!Number.isInteger(a.industry)||!districts[a.industry])continue
       const f=decode(a.planet,a.xyz),name=rename(a.name)
       if(!f||!name||!openSite(f.pos,500))continue
       const t=newTown(f,name,a.industry),value=(n,max)=>Number.isInteger(n)?clamp(n,0,max):0
       if(a.welcome==='bridge'||a.welcome==='harbour')t.welcome=a.welcome
       t.stage=value(a.stage,3)
       for(const [k,n] of builds[t.stage]||[])t.parts[k]=value(a.parts?.[k],n)
       t.pop=value(a.pop,120);t.stock=value(a.stock,capacityOf(t));t.inputs=value(a.inputs,capacityOf(t))
       if(Number.isFinite(a.next))t.next=clamp(a.next,orbitalClock,orbitalClock+45)
       towns.push(t)
     }
     if(Number.isInteger(s.selected)&&towns[s.selected])selectedTown=s.selected
   },
   state(){return {selected:selectedTown,towns:towns.map(({f,name,industry,stage,parts,pop,stock,inputs,next,welcome})=>
     ({name,industry,stage,parts,pop,stock,inputs,next,welcome,planet:f.planet.id,xyz:f.offset.toArray()}))}},
   assignment(){
     // Planting a beacon starts the habitat. Later phases become active
     // only when the pilot commits materials to construction.
     const plotted=F.tracking('settlement')&&nearTown(target.pos,50)
     const t=plotted||towns[selectedTown]
     if(!t||!builds[t.stage]||t.stage&&!t.parts.some(Boolean))return
     const missing=builds[t.stage].filter(([k,n])=>n>t.parts[k])
     const ready=missing.some(([k])=>count(k)>0)
     const need=missing.map(([k,n])=>(n-t.parts[k])+' '+goods[k]).join(' · ')
     const local=t===localTown()
     const goal=ready&&local?(F.modules.equipment.held()===3?'Outside, press G to supply '+t.name:'Outside, press 3 to equip the beacon'):
       (ready?'Press L to land within 250 m and deliver ':'Press B to find ')+need
     return {title:t.name+' · '+townSteps[t.stage+1],goal,ready,matches:!!plotted,
       step:towns.indexOf(t)+'-'+t.stage+'-'+t.parts.join('')}
   },
   summary(){
     return towns.length?towns.length+' charter'+(towns.length===1?'':'s')+' · '+towns.reduce((a,t)=>a+t.pop,0)+' residents':dock?.wild?'Survey this landing site':'Found a settlement off the map'
   },
   html:settlementPage,
   action(cmd){
     const [action,arg]=cmd.split(' '),i=Number(arg),t=towns[selectedTown]
     receipt=''
     if(action==='found')found()
     else if(action==='select'&&Number.isInteger(i)&&towns[i])selectedTown=i
     else if(!t)return
     else if(action==='plot'&&!guidance&&mode!=='eva'){F.travel('settlement',t.f.planet,t.f.pos,t.name);return}
     else if(action==='source'&&!guidance&&mode!=='eva'&&goods[i]){
       const need=builds[t.stage]?.find(([k])=>k===i)?.[1]||1
       const st=source(i,Math.max(1,need-t.parts[i]-count(i)))
       if(st){selected=i;route(st,[],'settlement');return}
       receipt='No available stock. Check the market wire after the next cycle.'
     }else if(t===localTown()){
       if(action==='supply')supply(t)
       else if(action==='buy'||action==='sell')tradeTown(t,action==='buy')
     }
     F.save();F.open('settlement')
   },
   tick(){
     for(const t of towns){
       if(t.stage>=2&&orbitalClock>=t.next){
         t.next=orbitalClock+45
         if(t.inputs&&t.stock+yieldOf(t)<=capacityOf(t)){
           t.inputs--;t.stock+=yieldOf(t)
           const cap=(t.stage===3?96:32)+(t.welcome==='bridge'?8:t.welcome==='harbour'?24:0)
           t.pop=Math.min(cap,t.pop+1)
         }
       }
       if(t.stage===3&&!t.announced&&!guidance&&pilot()&&!dock&&until<time&&pos.distanceToSquared(t.f.pos)<1800**2){
         t.announced=true
         soundBeacon(.48)
         F.say('Lark Six',t.name+' traffic, this is Lark Six. Requesting clearance to land.','radio')
         notify(t.name+' traffic, this is Lark Six. Requesting clearance to land.',6)
       }
     }
   },
   launch(st){
     receipt=''
     const t=nearTown(st.pos,250)
     if(t)t.announced=false
   },
   touchdown(st){
     receipt=''
     const t=localTown()
     if(!t)return
     selectedTown=towns.indexOf(t)
     if(F.tracking('settlement')&&target.pos.distanceToSquared(t.f.pos)<50**2)F.clearTarget('settlement')
     notify(t.name+'  /  Freight link active  /  3 then G outside to supply',5)
   },
   draw(){
     for(const t of towns){
       const d=eye.distanceTo(t.f.pos)
       if(t.glint)t.glint.visible=false
       if(d>3200&&d<2e6&&t.stage===3&&t.f.normal.dot(eye.clone().sub(t.f.pos))>0)drawGlint(t,d)
       if(d>5200){t.model=releaseView(t.model);continue}
       if(!t.model)t.model=outpost(t)
       t.model.draw(d)
     }
   },
   hud(){
     const t=nearTown(eye,900)
     if(!t)return
     if(mode==='wild'&&t===localTown()){
       F.mark('settlement',mast(t),t.name+' · Link',green)
     }else if(pilot()&&!dock)F.mark('settlement',t.f.pos,t.name,green)
   },
   prompt(){
     if(atMast())return ['E','COLONY EXCHANGE','KeyE',green]
   },
   key(code){
     if(code!=='KeyE')return
     const t=atMast()
     if(t){selectedTown=towns.indexOf(t);receipt='';F.open('settlement');return true}
   },
   allowLanding(site){
     if(checkObjects(site.pos,world(site,0,0,site.end),true)){
       notify('Obstacle below  /  Move 60 m to open ground and land with L',4)
       return false
     }
   },
   canWalk(x,z){
     if(!dock?.wild||(!crash&&!towns.length))return
     if(checkObjects(F.point(),world(dock,x,walker.y,z),false))return false
   },
   clearSite(planet,eye){
     const t=nearTown(eye,5000),d=crash?.pos.distanceToSquared(eye)??Infinity
     let patch=F.modules.mystery?.clearSite(planet,eye)
     const ruin=F.modules.expeditions?.clearSite(planet,eye)
     if(ruin&&(!patch||ruin.pos.distanceToSquared(eye)<patch.pos.distanceToSquared(eye)))patch=ruin
     if(t&&t.f.planet===planet&&(!patch||t.f.pos.distanceToSquared(eye)<patch.pos.distanceToSquared(eye)))patch={pos:t.f.pos,radius:64}
     if(crash&&crash.planet===planet&&d<5000**2&&(!patch||d<patch.pos.distanceToSquared(eye)))return {pos:crash.pos,radius:28}
     return patch
   }
 })
})()
