// Pilots run scheduled circuits in orbital time. A route has a local approach
// and departure at each stop and a transfer leg beyond visual range. Only
// vessels near the observer need geometry. Trades continue on every world.
;(()=>{
 const first='Iris Bao Kai Aya Lio Nazir Dima Aster Amal Fia Bo Rafi Sid Pern Nia Jory Oona Sol Ines Vale Enid Zara Asa Quin'.split(' ')
 const last='Vir Park Gray Roy Mori Xu Pallas Roe Silva Cairn Tahir Dusk Vega Pike Ford Jin Laurent Darzi Locke Bell Hale'.split(' ')
 const flags='Aster Blue Ember Cedar Copper Fox Echo Silver Opal Jet Dune Crimson Piper Gull River Pearl Kite Solace Juniper Delta Coral Orion Cobalt Star'.split(' ')
 const roles=[
  ['Merchant','Mind the spread. I lost a week’s pay chasing the top bid.','The manifest is secure. Tell the loaders I owe them one.'],
  ['Scout','I mark the ridges before I trust the cloud deck.','Any crew on survey duty? I have a clear pass on the south side.'],
  ['Free runner','Keep this on a narrow beam. I like my privacy.','Flying a little wide of the checkpoint. Just sightseeing.'],
  ['Explorer','There are valleys down there nobody has put a boot in yet.','Still looking for an island I flew over as a kid.'],
  ['Courier','I can take a parcel along if you catch me at the dock.','Signed, sealed and stowed. Clearing the outbound lane.']
 ]
 const btn=(...a)=>F.btn('pilots',...a)
 const markets=()=>F.modules.markets
 const loop=(i,n)=>((i%n)+n)%n
 const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
 const crews=[],survivors=[],locals=[]
 let selectedId=-1,tracked=-1,lastMark=0,reply='',challenge=null,dispatch=null,notes=0
 let lastCall=-1,radio=true,nextRadio=8
 const neighbour=(p,k)=>p.route[loop(p.start+k,p.route.length)]
 const moment=p=>(orbitalClock-p.epoch)/p.period+p.phase
 const relation=p=>p.rep>=2?'Ally':p.rep>0?'Friendly':p.rep<0?'Rival':p.met?'Acquaintance':'Unknown'
 const nearestPilot=()=>locals[0]
 function visit(p){
  const leg=Math.round(moment(p)),t=moment(p)-leg
  const at=neighbour(p,leg),to=neighbour(p,leg+1),from=neighbour(p,leg-1)
  return {leg,t,at,from,to,eta:Math.ceil((1-t)*p.period)}
 }
 function bestLoad(from,to){
  const m=markets()
  let k=-1,margin=-Infinity
  for(let i=0;i<goods.length;i++){
   if(!m.limit(from,i,true)||!m.limit(to,i,false))continue
   const net=m.bid(to,i)-from.prices[i]
   if(margin<net){k=i;margin=net}
  }
  return {k,margin}
 }
 function newPilot(route,start,period,phase,lane,epoch=0){
  const id=crews.length,rng=F.rng('ferry/'+id)
  const n=loop(seed%503+id*173,first.length*last.length)
  const p={id,route,start,period,phase,lane,epoch,
   name:first[n%first.length]+' '+last[Math.floor(n/first.length)],
   call:flags[loop(seed+id*13,flags.length)]+' '+(1+Math.floor(id/flags.length)),
   role:Math.floor(rng()*roles.length),type:Math.floor(rng()*3),side:lane===1?-1:1,
   met:0,rep:0,helped:null,contact:null,origin:null,kind:0,size:1,recovered:false}
  p.step=Math.floor(moment(p))
  const tip=bestLoad(neighbour(p,p.step),neighbour(p,p.step+1))
  // Starting manifests are already airborne when a new world is first opened.
  p.kind=Math.max(tip.k,0)
  crews.push(p)
  return p
 }
 function recoverShip(data){
  const {name,call,port,at}=data
  const st=ports[port]
  if(typeof name!=='string'||typeof call!=='string'||!st||!Number.isFinite(at)||at<0||at>orbitalClock)return
  const next=shuffle(ports.filter(s=>s!==st&&!s.ground),F.rng('evac'+name))
  const p=newPilot([st,...next],0,123,0,2,at)
  p.name=name.slice(0,40);p.call=call.slice(0,30)
  p.recovered=true;p.rep=2;p.met=1;p.origin=port
  survivors.push({name:p.name,call:p.call,port,at})
  return p
 }
 function recovered(name,call,st){
  const p=crews.find(p=>p.recovered&&p.name===name)||recoverShip({name,call,port:st.id,at:orbitalClock})
  if(!p)return
  p.rep=3
  F.log('Back on frequency',p.name+' has registered a new ship as '+p.call+'. You can now call an ally from the pilots directory.','pilots')
 }
 function stats(){
  return {met:crews.filter(p=>p.met).length,allies:crews.filter(p=>p.rep>=2).length,
   rivals:crews.filter(p=>p.rep<0).length,rescued:survivors.length,favours:notes}
 }
 function init(saved){
  // One line per planet, a second between orbital exchanges. Offsets stagger
  // traffic so opening a remote system never creates a burst of transactions.
  const rng=F.rng('traffic')
  for(const p of planets){
   const route=shuffle(ports.filter(s=>s.planet===p),rng)
   for(let j=0;j<route.length;j++){
    const phase=route[j]===ports[0]?-.08:(rng()-.5)*.49
    newPilot(route,j,108,phase,0)
   }
  }
  const across=shuffle(ports.filter(s=>!s.ground),rng)
  for(let j=0;j<across.length;j++)newPilot(across,j,141,across[j]===ports[0]?.115:(rng()-.5)*.54,1)
  if(!saved)return
  if(Array.isArray(saved.survivors))for(const data of saved.survivors.slice(0,12))if(data&&valid(data.port,ports.length-1))recoverShip(data)
  for(const p of crews){
   const row=saved.roster?.[p.id]
   if(!Array.isArray(row))continue
   const [met,rep,helped,contact,origin,kind,size,step]=row
   if(valid(met,1e8))p.met=met
   if(Number.isInteger(rep))p.rep=clamp(rep,-3,3)
   if(Number.isSafeInteger(helped))p.helped=helped
   if(Number.isSafeInteger(contact))p.contact=contact
   if(valid(origin,ports.length-1))p.origin=origin
   if(valid(kind,goods.length-1)&&valid(size,8)){p.kind=kind;p.size=size}
   if(step===p.step-1)p.step=step
  }
  if(valid(saved.tracked,crews.length-1))tracked=saved.tracked
  if(valid(saved.notes,1e8))notes=saved.notes
  radio=saved.radio!==false
  const d=saved.dispatch,c=saved.challenge
  if(d&&valid(d.id,crews.length-1)&&valid(d.k,goods.length-1)&&Number.isSafeInteger(d.turn)&&
    d.turn===crews[d.id].step+1&&valid(d.to,ports.length-1))dispatch={id:d.id,k:d.k,turn:d.turn,to:d.to}
  if(c&&valid(c.id,crews.length-1)&&valid(c.to,ports.length-1)&&Number.isFinite(c.end)&&c.end>orbitalClock&&c.end<=orbitalClock+300)
   challenge={id:c.id,to:c.to,end:c.end}
 }
 function state(){
  return {survivors,roster:crews.map(p=>[p.met,p.rep,p.helped,p.contact,p.origin,p.kind,p.size,p.step]),
   tracked,notes,radio,dispatch,challenge}
 }
 function transfer(p){
  const m=markets(),at=neighbour(p,p.step),out=neighbour(p,p.step+1)
  if(dispatch?.id===p.id&&dispatch.turn===p.step){
   const i=dispatch.k,amount=m.bid(at,i)
   credits+=amount;m.trade(at,i,false,1)
   F.log('Freight settled',p.call+' sold your '+goods[i].toLowerCase()+' at '+at.name+' for '+money(amount)+' CR.','pilots')
   dispatch=null
   if(until<=time)notify(p.call+' delivered your freight  /  +'+money(amount)+' CR',4)
  }
  if(p.size)m.trade(at,p.kind,false,p.size)
  const deal=bestLoad(at,out)
  p.kind=deal.k<0?0:deal.k
  p.size=deal.k<0?0:Math.min(p.role===0?4:p.role===2?2:1,m.limit(at,p.kind,true))
  if(p.size)m.trade(at,p.kind,true,p.size)
 }
 function cityReport(p,at,to){
  const city=planets.at(-1).hub
  if(at!==city&&to!==city)return ''
  const m=markets()
  switch(m.grid()){
   case 'dark':return city.name+' is on reserve power. Its broker needs '+m.relief()+' SCU of microchips. Can you bring them in yourself?'
   case 'saved':return p.role===0?'They added a third line at '+city.name+'. Local exports are twelve percent cheaper now.':
    'We followed the lights of '+city.name+' all the way down. They told me what you gave up to keep them on.'
   case 'restored':return p.role===0?'The plant at '+city.name+' is taking orders again. Six percent off local exports.':
    'I remember flying over '+city.name+' in the dark. Look at that place now. Your delivery made a difference.'
   default:return ''
  }
 }
 function band(p){
  const {at,to,t,from}=visit(p)
  const city=cityReport(p,at,to)
  if(city&&loop(Math.floor(orbitalClock/29)+p.id,3)===0)return city
  if(p.recovered&&p.met<=1)return 'I owe you a quiet night and a second chance.'
  if(p.rep<0)return 'Leave the '+to.name+' run to me today.'
  const lines=[
   t<0?'In from '+from.name+'. Requesting clearance.':'Outbound to '+to.name+'. Clear of the apron.',
   p.size?'Carrying '+goods[p.kind].toLowerCase()+' into '+(t<0?at.name:to.name)+'.':'Running empty back to '+to.name+'.',
   roles[p.role][2],at.name+' control, good to hear you again.'
  ]
  return lines[loop(p.id+Math.floor(orbitalClock/29),lines.length)]
 }
 function incoming(p){
  F.say(p.call,band(p),'radio',p.recovered?'happy':'calm')
  lastCall=p.id;nextRadio=time+27+(p.id%9)
 }
 function tick(){
  for(const p of crews){
   if(moment(p)>=p.step+1){p.step++;transfer(p)}
  }
  if(challenge&&challenge.end<=orbitalClock){
   const p=crews[challenge.id]
   p.rep=Math.max(-3,p.rep-1)
   F.log('Second place',p.call+' checked in at '+ports[challenge.to].name+' ahead of you. Entry fee forfeited.','pilots')
   challenge=null
   F.save()
  }
  if(tracked!==-1&&!crews[tracked])tracked=-1
  if(!radio||time<nextRadio||until>time||guidance||!pilot()||F.getLine())return
  const story=F.modules.story?.state()
  if(story?.chapter===1&&!story.paused)return
  const p=locals.find(p=>p.id!==lastCall)||nearestPilot()
  if(p)incoming(p)
 }
 function touchdown(st){
  if(!challenge||st!==ports[challenge.to]||orbitalClock>challenge.end)return
  const p=crews[challenge.id]
  credits+=570
  F.log('First on deck','You beat '+p.call+' to '+st.name+' and collected 570 CR.','pilots')
  notify('First on deck  /  '+p.call+' pays 570 CR',4)
  challenge=null
 }
 // Three hull silhouettes share indexed geometry. The two mesh draws carry
 // opaque skin and luminous apertures. Wing lights are visible at a distance.
 const designs=[],pool=[]
 let halo
 function design(type){
  if(designs[type])return designs[type]
  const cube=new T.BoxGeometry(1,1,1),barrel=new T.CylinderGeometry(1,1,1,10).rotateX(PI/2)
  const nose=new T.CylinderGeometry(.3,1,1,8).rotateX(-PI/2)
  const mats=[new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.5,emissive:0x101923}),
   new T.MeshBasicMaterial({vertexColors:true})]
  const white=0xcedad9,black=0x233440,steel=0x648292,paint=[0xea823c,0x33b8ae,0x597ebb][type]
  const bank=mats.map(()=>({points:[],normals:[],paint:[],index:[]}))
  const point=V(),scale=V(),col=new T.Color(),q=Q()
  function part(geo,x,y,z,w,h,d,c,rot=0,tilt=0,light=0){
   const b=bank[light],base=b.points.length/3,attr=geo.attributes
   scale.set(w,h,d);col.set(c);q.setFromEuler(new T.Euler(0,rot,tilt))
   for(let i=0;i<attr.position.count;i++){
    point.fromBufferAttribute(attr.position,i).multiply(scale).applyQuaternion(q)
    b.points.push(point.x+x,point.y+y,point.z+z)
    point.fromBufferAttribute(attr.normal,i).divide(scale).normalize().applyQuaternion(q)
    b.normals.push(point.x,point.y,point.z)
    b.paint.push(col.r,col.g,col.b)
   }
   for(const i of geo.index.array)b.index.push(i+base)
  }
  const box=(...a)=>part(cube,...a),drum=(...a)=>part(barrel,...a)
  const span=[9.4,11.8,8.4][type],engine=[6.5,4.7,5.3][type],wide=type===0
  drum(0,0,0,2.4,1.8,13.8,white)
  part(nose,0,0,-8.7,2.41,1.81,3.8,steel)
  box(0,1.53,-5.7,3.2,1.38,4,black)
  box(0,2.26,-5.7,3.2,.26,3.8,paint)
  box(0,1.9,-7.72,2.6,.33,.13,0x7be6ff,0,0,1)
  for(const s of [-1,1]){
   box(s*(span/2),-.21,1.3,span*1.04,.55,wide?4.7:3.0,white,-s*.44)
   box(s*(span/2),.12,1.8,span,.19,1,paint,-s*.44)
   box(s*span*.946,.1,3.6,.45,1.36,3.1,steel,0,-s*.33)
   box(s*span*.946,.66,2.1,.42,.46,.39,s<0?0xff2914:0x84ffbe,0,0,1)
   drum(s*engine,0,2.32,1.32,1.45,8.8,black)
   drum(s*engine,0,1.07,1.39,1.49,5.5,paint)
   for(let j=0;j<4;j++)drum(s*engine,0,3.95+j*.81,1.39,1.49,.18,steel)
   drum(s*engine,0,6.75,1,1,.28,0x93f1ff,0,0,1)
   box(s*1.66,2.24,5.17,.43,3.22,2.9,paint,0,-s*.49)
   for(let j=0;j<6;j++){
    box(2.36*s,.12,-4.29+j*1.61,.12,.43,.98,0xffcb70,0,0,1)
    if(wide)box(3.65*s,.05,-2.16+j*1.59,2.42,3.4,1.49,[steel,paint,black][j%3])
   }
  }
  const meshes=bank.map((b,i)=>{
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(b.points,3))
   geometry.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3))
   geometry.setAttribute('color',new T.Float32BufferAttribute(b.paint,3))
   geometry.setIndex(b.index)
   return new T.Mesh(geometry,mats[i])
  })
  for(const geo of [cube,nose,barrel])geo.dispose()
  if(!halo){
   halo=makeScreen(64,64)
   const c=halo.image.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32)
   for(const [x,a] of [[0,1],[.08,.97],[.25,.27],[.64,.045],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')')
   c.fillStyle=g;c.fillRect(0,0,64,64);halo.needsUpdate=true
  }
  return designs[type]={meshes,span,engine}
 }
 function craft(type,ground){
  const {meshes,span,engine}=design(type)
  const group=new T.Group(),lights=[]
  const key=type+(ground?3:0)
  if(!designs[type][key]){
   const hull=new T.Group()
   for(const m of meshes)hull.add(new T.Mesh(m.geometry,m.material.clone()))
   if(ground)cosmos.weatherOutpost(hull)
   designs[type][key]=hull
  }
  group.add(designs[type][key].clone())
  function lamp(x,y,z,color){
   const material=new T.SpriteMaterial({map:halo,color,blending:T.AdditiveBlending,depthWrite:false})
   const light=new T.Sprite(material)
   light.position.set(x,y,z);lights.push(light);group.add(light)
  }
  lamp(-.946*span,.72,2.1,0xff3411);lamp(.946*span,.72,2.1,0x50ffc6)
  lamp(0,2.42,-5.2,0xf5fbff)
  for(const side of [-1,1])lamp(side*engine,0,7,0x69deff)
  scene.add(group)
  return {group,lights,key}
 }
 // Survey a harbour-relative corridor outside the automated berth and
 // orbital wheel. A smoothed clearance envelope keeps the path above hills.
 const lanes=new Map()
 function makePath(st,lane){
  const side=lane===1?-1:1
  const path=[]
  for(let i=0;i<=80;i++){
   const t=i/40-1,r=t*t
   const v=V(side*(139+86*lane+246*t+1140*r),73+lane*46+2200*r,-146-148*t-5440*r)
   if(st.ground){
    const n=v.clone().applyQuaternion(st.rot).addScaledVector(st.normal,st.planet.radius).normalize()
    v.y=Math.max(v.y,levelAt(st.planet,n)-st.elevation+86+lane*46)
   }
   path.push(v)
  }
  if(st.ground)for(let pass=0;pass<5;pass++)for(let i=1;i<80;i++){
   path[i].y=Math.max(path[i].y,.5*(path[i-1].y+path[i+1].y)-10)
  }
  return path
 }
 function place(p,st,t){
  const key=st.id*3+p.lane
  if(!lanes.has(key))lanes.set(key,makePath(st,p.lane))
  const path=lanes.get(key),phase=40+40*t,idx=clamp(Math.floor(phase),0,79)
  const frac=phase-idx,point=path[idx].clone().lerp(path[idx+1],frac)
  const tangent=path[idx+1].clone().sub(path[Math.max(0,idx-1)])
  tangent.lerp(path[Math.min(80,idx+2)].clone().sub(path[idx]),frac).normalize()
  p.pos=point.applyQuaternion(st.rot).add(st.pos)
  p.distance=p.pos.distanceTo(pos)
  const bank=p.side*(st.ground?.47:.19)*Math.exp(-t*t*62)
  p.rot=aim(tangent,up).premultiply(st.rot).multiply(Q().setFromAxisAngle(ahead,bank))
 }
 function draw(){
  locals.length=0
  for(const item of pool)item.group.visible=false
  if(inJump())return
  for(const p of crews){
   const {at,t}=visit(p)
   if(Math.abs(t)>.42||at.pos.distanceToSquared(eye)>1.96e8)continue
   const phase=t/.42
   place(p,at,phase)
   if(p.distance>10500)continue
   locals.push(p)
   const key=p.type+(at.ground?3:0)
   let item=pool.find(o=>o.key===key&&!o.group.visible)
   if(!item){item=craft(p.type,at.ground);pool.push(item)}
   const {group,lights}=item
   group.position.subVectors(p.pos,eye);group.quaternion.copy(p.rot)
   const fade=sat((1-Math.abs(phase))*14)*sat((10500-p.distance)/2000)
   group.scale.setScalar([1.25,.91,.86][p.type]*fade)
   group.visible=fade>0
   const blink=motion?(.5+.5*Math.cos(time*4.2+p.id))**37:.33
   const power=.9+Math.abs(phase)*.7+(motion?.06*Math.sin(time*28):0)
   F.modules.thrusters.traffic(p,power,fade)
   for(let i=0;i<lights.length;i++){
    const strength=i===2?blink:i>2?power:.95
    const size=Math.max(i===2?5:i>2?7:4,Math.min(38,p.distance*.016))
    lights[i].scale.setScalar(size*strength)
    lights[i].material.opacity=fade*sat(strength)
   }
  }
  locals.sort((a,b)=>a.distance-b.distance)
 }
 function answer(p,text,mood='calm'){
  F.dismiss()
  F.say(p.call,text,'radio',mood)
  nextRadio=time+32
  reply=text
 }
 function hail(p){
  if(!p||(!locals.includes(p)&&!p.met))return
  const {leg,at,to}=visit(p)
  const prior=ports[p.origin]
  const repeat=p.contact===leg
  selectedId=p.id
  if(!repeat){
   p.met++;p.contact=leg;p.origin=at.id
   if(p.met===1)F.log('Contact · '+p.call,p.name+' / '+roles[p.role][0]+' on the '+at.name+' line.','pilots')
  }
  const local=!repeat&&cityReport(p,at,to)
  const welcome=local|| (p.recovered?'You got me out alive. I still keep that flare in the cockpit.':
   p.rep<0?'Come to try your luck again? I’m bound for '+to.name+'.':
   p.rep>=2?'Always good to hear you. I can make room for a rack.':
   prior&&prior!==at?'I remember you from '+prior.name+'. Next stop, '+to.name+'.':
   repeat?band(p):'This is '+p.name+', aboard '+p.call+'. '+roles[p.role][1])
  answer(p,welcome,local&&markets().grid()==='dark'?'worried':p.rep>0?'happy':'curious')
  lastMark=time+15
  F.save()
 }
 function share(p){
  const {leg}=visit(p)
  if(!locals.includes(p)||credits<140||p.helped===leg)return
  p.helped=leg;notes++;p.rep=Math.min(3,p.rep+2);credits-=140
  answer(p,p.rep>=2?'My docking fees are clear. I’ll carry a crate for you next time we share a port.':'That settles some old accounts. We’re getting there.','happy')
  F.log('Favour · '+p.call,'You covered docking fees for '+p.name+'. Standing now '+relation(p).toLowerCase()+'.','pilots')
  F.save()
 }
 function canSend(p){
  const {at,t}=visit(p)
  return !dispatch&&dock===at&&p.rep>=2&&t>=0&&locals.includes(p)
 }
 function consign(p,i){
  if(!canSend(p)||!valid(i,goods.length-1)||!count(i))return
  const {to}=visit(p)
  dispatch={id:p.id,k:i,turn:p.step+1,to:to.id}
  cargo.splice(cargo.indexOf(i),1)
  answer(p,'One rack of '+goods[i].toLowerCase()+' on my manifest. I’ll send the sale price when I reach '+to.name+'.','happy')
  F.cargo();F.save()
 }
 function race(p){
  const {to,eta}=visit(p)
  if(!locals.includes(p)||challenge||credits<180||guidance||dock===to)return
  credits-=180;p.rep=-1
  challenge={id:p.id,to:to.id,end:orbitalClock+eta}
  answer(p,'First to '+to.name+'. Let’s see if you can keep up.','happy')
  F.log('Race · '+p.call,'Dock at '+to.name+' in '+eta+' seconds for 570 CR. You staked 180 CR.','pilots')
  selectedId=-1
  route(to,[],'pilots');F.save()
 }
 function tip(p){
  const {at,to}=visit(p),{k,margin}=bestLoad(at,to)
  const text=margin>0?'I’d buy '+goods[k].toLowerCase()+' at '+at.name+'. '+to.name+' is paying '+margin+' credits more on the first rack.':
   'Nothing on this leg covers the spread. Check the market wire before you spend.'
  answer(p,text,margin>0?'happy':'worried')
 }
 function intro(){
  const a=stats()
  const state=challenge?'Beat '+F.esc(crews[challenge.id].call)+' to '+F.esc(ports[challenge.to].name)+' · '+Math.ceil(challenge.end-orbitalClock)+'s':''
  const parcel=dispatch?'1 SCU of '+goods[dispatch.k]+' with '+F.esc(crews[dispatch.id].call)+' → '+F.esc(ports[dispatch.to].name):''
  return `<div class="toolbar"><small class="grow">${a.met} met · ${a.allies} allies · ${a.rivals} rivals</small>
   ${btn('radio','Chatter '+(radio?'on':'off'),radio)}</div>
   ${state?'<p class="fx-note">'+state+'</p>':''}${parcel?'<p class="fx-note">'+parcel+'</p>':''}`
 }
 function detail(p){
  const {t,at,from,to,leg,eta}=visit(p)
  const near=locals.includes(p),bond=p.rep>=2
  const reserved=p.helped===leg
  const state=near?range(p.distance)+' · '+(t<0?'Incoming':'Departing'):'Relay'
  const freight=goods.map((g,i)=>count(i)?btn('send '+i,g+' · ~'+markets().bid(to,i)+' CR'):'').join('')
  return `<div class="row"><div class="grow"><small class="cyan">${roles[p.role][0]} · ${relation(p)} · ${state}</small>
    <h2>${F.esc(p.call)} / ${F.esc(p.name)}</h2></div>${btn('list','All pilots')}</div>
   <p class="fx-note">“${F.esc(reply||band(p))}”</p>
   <div class="fx-grid">
    <section class="fx-card">
     <small class="cyan">${p.met} encounters · ${p.recovered?'Rescued pilot':p.size?p.size+' SCU '+goods[p.kind]:'Empty hold'}</small>
     <h2>${F.esc(at.name)} · ${F.esc(at.planet.name)}</h2>
     <p>From ${F.esc(from.name)}. Due at <strong>${F.esc(to.name)}</strong> in ${eta}s.</p>
     <div class="toolbar">${btn('tip','Ask about prices')}${btn('plot','Plot '+to.name,false,!!guidance||to===dock)}
       ${btn('track',tracked===p.id?'Stop tracking':'Track ship',tracked===p.id)}</div>
     <p>Tracking labels this ship when it comes within sensor range.</p>
    </section>
    <section class="fx-card">
     <small class="amber">Short-range exchange</small>
     <h2>${bond?'Trusted partner':'Build a connection'}</h2>
     <p>${near?'Cover a docking fee to earn trust, or wager on a race and start a rivalry.':'Fly near '+F.esc(at.name)+' for local favours and races.'}</p>
     <div class="toolbar">${btn('share',reserved?'Fee covered':'Cover fee · 140 CR',false,!near||reserved||credits<140||p.rep>=3)}
       ${btn('race','Race · 180 CR',false,!near||challenge||credits<180||!!guidance||dock===to)}</div>
     <p>Racing replaces your flight plan. Dock at ${F.esc(to.name)} before the pilot to collect 570 CR.</p>
    </section>
   </div>
   ${bond&&!dispatch?`<section class="fx-card"><small class="mint">Partner freight</small>
    <p>${canSend(p)?freight?'Hand over one unsealed crate. You receive the live sale price on arrival.':'No unsealed goods in your hold.':
      'Dock at '+F.esc(at.name)+' during departure to hand over one crate.'+(t<0?' Departure in '+Math.ceil(-t*p.period)+'s.':'')}</p>
    ${canSend(p)?'<div class="toolbar">'+freight+'</div>':''}</section>`:''}`
 }
 function directory(){
  function row(p){
   const {at,to}=visit(p)
   return `<div class="row"><div class="grow"><small class="${p.rep>=2?'mint':'cyan'}">${F.esc(p.call)} · ${roles[p.role][0]} · ${relation(p)}</small>
    <strong>${F.esc(p.name)}</strong><p>${F.esc(at.name)} → ${F.esc(to.name)}</p></div>
    <div><small>${locals.includes(p)?range(p.distance):'Relay'}</small>${btn('hail '+p.id,'Hail',p.id===tracked)}</div></div>`
  }
  const known=crews.filter(p=>p.met&&!locals.includes(p)).sort((a,b)=>b.met-a.met)
  return `<div class="fx-grid"><section class="fx-card"><h2>Nearby</h2>
    ${locals.map(row).join('')||'<p>Fly closer to a port to contact traffic. U hails the nearest ship.</p>'}</section>
    <section class="fx-card"><h2>Known frequencies</h2>
     ${known.map(row).join('')||'<p>After a first hail, you can reach a pilot from anywhere. Allies carry your freight. Rivals race you for a purse.</p>'}</section></div>`
 }
 function pilotHistory(){
  const calls=new Set(crews.map(p=>p.call))
  const lines=F.modules.comms?.state().filter(m=>m.kind==='radio'&&calls.has(m.name)).slice(0,5)||[]
  if(!lines.length)return ''
  return '<h2>Channel history</h2>'+lines.map(m=>'<div class="row"><small class="cyan">'+F.esc(m.name)+'</small><p class="grow">'+F.esc(m.text)+'</p></div>').join('')
 }
 F.add('pilots',{
  title:'Pilot channel',subtitle:'U hails the nearest ship. Known pilots remain on the relay.',
  stats,recovered,init,state,tick,draw,touchdown,
  summary(){
   const p=nearestPilot()
   return p?'U · Hail '+p.call+' · '+range(p.distance):stats().met+' known pilots'
  },
  html(){
   return intro()+(crews[selectedId]?detail(crews[selectedId]):directory())+pilotHistory()
  },
  key(code){
   if(code!=='KeyU')return
   const i=locals.findIndex(p=>p.id===selectedId)
   const p=i>=0&&time<lastMark?locals[(i+1)%locals.length]:nearestPilot()
   if(p)hail(p)
   else notify('No ship in range  /  Try near a busy port',3)
   return true
  },
  status(){
   if(challenge)return 'Beat '+crews[challenge.id].call+' · '+ports[challenge.to].name+' · '+Math.ceil(challenge.end-orbitalClock)+'s'
  },
  assignment(){
   if(!challenge)return
   const st=ports[challenge.to],left=Math.max(0,Math.ceil(challenge.end-orbitalClock))
   return {title:'Race against '+crews[challenge.id].call,goal:'Press F to dock at '+st.name+' first · '+left+'s',
    step:challenge.id+'-'+st.id,matches:target===st}
  },
  hud(){
   const p=crews[time<lastMark?selectedId:tracked]
   if(p&&locals.includes(p))F.mark('pilots',p.pos,p.call,p.rep<0?amber:cyan)
  },
  action(cmd){
   const [op,n]=cmd.split(' '),p=crews[selectedId]
   if(op==='list'){selectedId=-1;reply=''}
   if(op==='radio'){radio=!radio;F.save()}
   if(op==='hail')hail(crews[Number(n)])
   if(p){
    if(op==='plot'&&!guidance){route(visit(p).to,[],'pilots');return}
    if(op==='track'){tracked=tracked===p.id?-1:p.id;lastMark=0;F.save()}
    if(op==='share')share(p)
    if(op==='send')consign(p,Number(n))
    if(op==='race'){race(p);return}
    if(op==='tip')tip(p)
   }
   F.open('pilots');panel.scrollTop=0
  }
 })
})()
