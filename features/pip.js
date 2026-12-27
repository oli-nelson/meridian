// Pip's pose lives in the hull frame, which moves with orbital berths.
// Only the final transform uses the eye, even on a world at 100 million km.
;(()=>{
 const mount=V(.761,2.284,-1.053),bearing=Q().setFromAxisAngle(up,-.576)
 const placement=V(),drift=V(),destination=V(),axis=V(),lastWalk=V(),trail=V(),velocity=V()
 const pearl=0xe6e1d3,ink=0x304151,seal=0x101e29,honey=0xf6a039,steel=0x83979f,mint=0x62ffdb
 const names=['Signal amber','Sea glass','Cobalt','Oxide']
 const paints=[0xffaa24,0x55dfbf,0x668fed,0xee5824]
 let bot,ready=false,perched=true,shy=false,sleepy=false,tint=0,comforted=false,bond=0,conversations=0
 let mood='calm',moodUntil=0,accentUntil=0,cooldown=0,callUntil=0,gesture=0
 let lastMode='',favorite='',lastNote='',lastRead=0,prior={}
 const firsts=new Set(),mementos=[]
 const story=()=>F.modules.story?.state?.()
 const pageBtn=(cmd,label,on=false)=>F.btn('pip',cmd,label,on)
 function init(data){
  if(data){
   shy=data.shy===true;sleepy=data.sleepy===true;comforted=data.comforted===true
   if(Number.isInteger(data.tint)&&paints[data.tint])tint=data.tint
   if(Number.isInteger(data.bond))bond=clamp(data.bond,0,100)
   if(Number.isSafeInteger(data.conversations))conversations=Math.max(0,data.conversations)
   if(Array.isArray(data.firsts))for(const id of data.firsts.slice(0,160))if(typeof id==='string')firsts.add(id)
   if(Array.isArray(data.memories))for(const m of data.memories.slice(0,8))if(typeof m==='string')mementos.push(m.slice(0,180))
   if(typeof data.favorite==='string')favorite=data.favorite.slice(0,38)
   if(typeof data.lastNote==='string')lastNote=data.lastNote.slice(0,220)
  }
  bot=makePip();bot.ray=laser()
  scene.add(bot.shell,bot.base)
  placement.copy(mount);perched=pilot()
  lastMode=mode
  cooldown=4.5
 }
 function state(){
  return {shy,sleepy,comforted,bond,conversations,tint,favorite,lastNote,firsts:[...firsts],memories:mementos}
 }
 function makePip(){
  const shell=new T.Group(),base=new T.Group(),head=new T.Group(),arms=[],ears=[]
  shell.add(head)
  const paint={value:new T.Color(paints[tint]).convertLinearToSRGB()}
  const pulse={value:0},glow={value:new T.Color(mint).convertLinearToSRGB()}
  // The enamel picks up a broad cabin softbox and a sharper glint
  // from outside. This keeps the silhouette readable on the night side.
  const enamel=new T.ShaderMaterial({
   uniforms:{paint,pulse,glow,sunView:{value:V()}},
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec3 pigment;attribute float trim;
    varying vec3 normalView,observer,bodyColor;varying float band;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mv;
      normalView=normalMatrix*normal;observer=-mv.xyz;bodyColor=pigment;band=trim;
      #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec3 normalView,observer,bodyColor;
    varying float band;
    uniform vec3 paint,glow,sunView;
    uniform float pulse;
    void main(){
      #include <logdepthbuf_fragment>
      vec3 n=normalize(normalView),v=normalize(observer),r=reflect(-v,n);
      vec3 key=normalize(vec3(-.72,1.3,1.2));
      float fres=pow(max(0.,1.-abs(dot(n,v))),3.);
      vec3 rim=vec3(.18,.37,.45)*fres;
      float sun=max(0.,dot(n,sunView));
      float diffuse=.51+.4*max(0.,dot(n,key))+.07*n.y+.09*sun;
      vec3 c=(band>.5?paint:bodyColor)*diffuse;
      c+=rim+vec3(.30,.39,.42)*pow(max(0.,dot(r,key)),26.);
      c+=vec3(.24,.18,.11)*pow(max(0.,dot(r,sunView)),42.);
      c+=vec3(.15,.16,.17)*smoothstep(.85,.96,r.y);
      if(band>1.5)c=glow*(1.09+pulse*.26);
      gl_FragColor=vec4(pow(max(vec3(.0),c),vec3(2.2)),1.);
      #include <colorspace_fragment>
    }`})
  const make=()=>({xyz:[],n:[],pigment:[],trim:[],ix:[]})
  let a=make()
  function flush(parent){
   const geo=new T.BufferGeometry()
   for(const [name,source,n] of [['position',a.xyz,3],['normal',a.n,3],['pigment',a.pigment,3],['trim',a.trim,1]])
    geo.setAttribute(name,new T.Float32BufferAttribute(source,n))
   geo.setIndex(a.ix);parent.add(new T.Mesh(geo,enamel));a=make()
  }
  const signed=(n,k)=>Math.sign(n)*Math.abs(n)**k
  // Rounded mouldings range from almost flat panels to spherical joints.
  // Compute the analytic normal of the same superellipsoid at each vertex.
  function pod(x,y,z,rx,ry,rz,color,curve=1,tilt=0,res=8){
   const c=new T.Color(color).convertLinearToSRGB(),q=Q().setFromAxisAngle(V(0,0,1),tilt)
   const start=a.xyz.length/3,cols=2*res+1
   const tag=color===honey?1:color===mint?2:0
   for(let j=0;j<=res;j++){
    const lat=(j/res-.5)*PI
    for(let i=0;i<cols;i++){
     const lon=i/(cols-1)*TAU
     const A=Math.cos(lat)*Math.cos(lon),B=Math.sin(lat),C=Math.cos(lat)*Math.sin(lon)
     const p=V(rx*signed(A,curve),ry*signed(B,curve),rz*signed(C,curve)).applyQuaternion(q)
     const n=V(signed(A,2-curve)/rx,signed(B,2-curve)/ry,signed(C,2-curve)/rz).applyQuaternion(q).normalize()
     a.xyz.push(p.x+x,p.y+y,p.z+z);a.n.push(n.x,n.y,n.z)
     a.pigment.push(c.r,c.g,c.b);a.trim.push(tag)
     if(j&&i){
      const k=start+j*cols+i
      a.ix.push(k-cols-1,k-1,k,k-cols-1,k,k-cols)
     }
    }
   }
  }
  // A lathed profile builds the knurled lens barrel, dark optical baffles
  // and the polished edges of each vector nozzle. Depth runs along +Z.
  function drum(x,y,z,r,h,color,segments=32,vertical=false){
   const c=new T.Color(color).convertLinearToSRGB()
   const bevel=Math.min(h*.31,r*.12),profile=[[0,0],[r-bevel,0],[r,bevel],[r,h-bevel],[r-bevel,h],[0,h]]
   const tag=color===honey?1:color===mint?2:0
   for(let j=1;j<profile.length;j++){
    const [ra,za]=profile[j-1],[rb,zb]=profile[j]
    const len=Math.hypot(rb-ra,zb-za),fr=(zb-za)/len,nz=(ra-rb)/len
    for(let i=0;i<=segments;i++){
     const u=Math.cos(TAU*i/segments),v=Math.sin(TAU*i/segments)
     const k=a.xyz.length/3
     for(const [d,depth] of [profile[j-1],profile[j]]){
      if(vertical){
       a.xyz.push(x+d*u,y+depth,z-d*v);a.n.push(fr*u,nz,-fr*v)
      }else{
       a.xyz.push(x+d*u,y+d*v,z+depth);a.n.push(fr*u,fr*v,nz)
      }
      a.pigment.push(c.r,c.g,c.b);a.trim.push(tag)
     }
     if(i)a.ix.push(k-2,k,k+1,k-2,k+1,k-1)
    }
   }
  }
  // Three-point induction mount with a bayonet collar and a live bus.
  pod(0,.002,0,.098,.012,.08,seal,.32)
  pod(0,.013,0,.092,.008,.072,steel,.31)
  drum(0,.018,0,.07,.009,ink,40,true)
  drum(0,.025,0,.06,.003,mint,40,true)
  drum(0,.027,0,.055,.005,seal,40,true)
  for(const s of [-1,1]){
   pod(s*.075,.022,0,.017,.018,.039,ink,.31,-s*.19)
   pod(s*.075,.027,0,.0165,.007,.034,honey,.31,-s*.19)
   for(const z of [-1,1])drum(s*.065,.02,z*.05,.004,.004,seal,6,true)
  }
  flush(base)

  // Suspended core. A ladder of heat vanes on the back is visible when
  // the drone turns to look at the terrain.
  drum(0,.031,0,.045,.02,seal,32,true)
  drum(0,.036,0,.046,.006,mint,32,true)
  pod(0,.072,-.009,.095,.028,.068,ink,.36,0,10)
  pod(0,.071,-.011,.088,.022,.07,honey,.33,0,10)
  pod(0,.086,.009,.088,.018,.059,seal,.38)
  pod(0,.082,.062,.047,.016,.009,steel,.3)
  pod(0,.082,.071,.043,.013,.003,seal,.28)
  for(let i=-3;i<=3;i++)pod(.011*i,.082,.074,.0035,.006,.001,i<2?mint:ink,.31,0,4)
  pod(0,.13,-.057,.069,.056,.031,ink,.31)
  for(let i=0;i<5;i++)pod(0,.093+.016*i,-.087,.049,.004,.004,steel,.32,0,4)
  pod(0,.184,-.071,.036,.003,.018,mint,.32)
  for(const s of [-1,1]){
   pod(s*.096,.107,-.01,.012,.043,.056,steel,.39)
   pod(s*.1,.106,-.01,.012,.036,.049,ink,.39)
   pod(s*.092,.075,.05,.011,.021,.015,pearl,.31)
   drum(s*.08,.079,.053,.008,.011,seal,12)
   drum(s*.08,.079,.064,.005,.002,steel,6)
  }
  flush(shell)

  // A gimballed survey camera with a single coated objective, flanked
  // by a rangefinder, a recessed work lamp and a small service grille.
  head.position.y=.149
  pod(0,.001,-.004,.095,.061,.063,seal,.33,0,12)
  pod(0,.001,.004,.093,.058,.065,pearl,.33,0,13)
  pod(0,.005,.039,.084,.051,.035,ink,.43,0,12)
  pod(0,.003,.049,.081,.05,.029,seal,.42,0,10)
  pod(0,.051,-.002,.087,.013,.059,honey,.31,0,10)
  for(const s of [-1,1]){
   pod(s*.069,.053,.052,.009,.009,.012,honey,.3)
   pod(s*.067,-.042,.045,.018,.008,.023,steel,.3)
   pod(s*.047,.064,-.012,.02,.002,.025,ink,.39)
   for(let j=-1;j<2;j++)pod(s*.047,.066,-.012+j*.013,.016,.002,.003,steel,.3,0,4)
   for(const y of [-.028,.028])drum(s*.071,y,.064,.005,.011,steel,6)
  }
  // Machined collars and alternating depth give the objective parallax
  // at an oblique angle. Six fasteners interrupt a painted witness line.
  drum(0,0,.041,.061,.035,seal,48)
  drum(0,0,.065,.059,.014,steel,48)
  drum(0,0,.075,.056,.014,seal,48)
  drum(0,0,.085,.054,.006,honey,48)
  drum(0,0,.089,.052,.009,ink,48)
  drum(0,0,.095,.048,.005,steel,48)
  drum(0,0,.097,.046,.005,seal,48)
  for(let i=0;i<24;i++){
   const k=i*TAU/24
   pod(.055*Math.sin(k),.055*Math.cos(k),.081,.002,.002,.004,ink,.4,-k,4)
   if(i%4===0)drum(.05*Math.sin(k),.05*Math.cos(k),.096,.002,.003,steel,6)
  }
  drum(-.068,.011,.069,.012,.016,steel,16)
  drum(-.068,.011,.081,.01,.006,seal,16)
  drum(-.068,.011,.086,.006,.003,mint,16)
  for(let k=0;k<3;k++)pod(.069,.012-.009*k,.077,.009,.002,.003,steel,.28,0,4)
  // Scuffed identification bars in the same position on every livery.
  for(let k=0;k<3;k++)pod(-.071+.005*k,-.016,.077,.0016,.006,.002,pearl,.3,-.24,4)
  flush(head)

  // Each outboard nacelle vectors on its own axle. Folding lower tools
  // carry an emitter and a stereo receiver for the range sweep.
  for(const s of [-1,1]){
   const arm=new T.Group(),ear=new T.Group()
   arm.position.set(.103*s,.119,-.011);shell.add(arm);arms.push(arm)
   pod(.009*s,0,0,.022,.018,.028,seal,.4)
   const x=.023*s
   drum(x,-.058,0,.024,.036,seal,20,true)
   drum(x,-.055,0,.025,.005,mint,20,true)
   drum(x,-.043,0,.027,.01,steel,20,true)
   pod(x,-.003,0,.031,.034,.044,honey,.43,0,10)
   pod(x,.024,0,.029,.015,.04,pearl,.4)
   drum(x,.032,0,.022,.008,ink,20,true)
   drum(x,.038,0,.018,.003,seal,20,true)
   for(let j=-2;j<3;j++)pod(x+.006*j,.041,0,.001,.001,.015-Math.abs(j)*.002,steel,.3,0,4)
   drum(x,.001,.035,.013,.012,ink,16)
   drum(x,.001,.046,.009,.003,pearl,6)
   pod(x,-.019,.039,.015,.003,.004,seal,.27)
   pod(x,-.019,.043,.009,.002,.002,mint,.28)
   for(let j=0;j<3;j++)pod(x+.029*s,.012-j*.009,-.002,.002,.002,.02,ink,.3,0,4)
   flush(arm)
   ear.position.set(.058*s,.079,.039);shell.add(ear);ears.push(ear)
   pod(0,0,0,.013,.013,.015,seal,.55)
   pod(0,-.013,.019,.009,.009,.027,steel,.35)
   pod(0,-.013,.03,.011,.011,.021,ink,.34)
   drum(0,-.013,.045,.01,.011,honey,16)
   drum(0,-.013,.055,.008,.004,seal,16)
   drum(0,-.013,.059,.005,.003,mint,16)
   flush(ear)
  }
  // A single offset telemetry whip, with a folded aerial and a ceramic
  // insulator at the root, gives the compact silhouette a direction.
  pod(-.062,.056,-.024,.012,.016,.011,ink,.42)
  pod(-.066,.084,-.024,.004,.027,.004,steel,.35,.17)
  pod(-.07,.106,-.024,.005,.008,.005,seal,.32,.17)
  pod(-.071,.112,-.024,.004,.004,.004,mint,.4)
  flush(head)

  const screen=makeScreen(256,256),c=screen.image.getContext('2d')
  const data=[],uv=[],ix=[],geo=new T.BufferGeometry()
  for(let y=0;y<=10;y++)for(let x=0;x<=48;x++){
   const k=y*49+x,r=y/10,a=TAU*x/48,u=Math.cos(a)*r,v=Math.sin(a)*r
   data.push(.044*u,.044*v,.11-.008*r*r)
   uv.push(.5+.5*u,.5+.5*v)
   if(x&&y)ix.push(k-50,k-1,k,k-50,k,k-49)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix)
  head.add(new T.Mesh(geo,new T.MeshBasicMaterial({map:screen,toneMapped:false})))
  const rig={shell,base,head,arms,ears,enamel,paint,pulse,glow,screen,c}
  rig.face=(...args)=>drawOptic(rig,...args)
  rig.face(0,'calm',false,false)
  return rig
 }
 function drawOptic(rig,t,expression,speaking,accent){
  const c=rig.c,jump=expression==='happy',alert=expression==='worried'||expression==='urgent'
  const low=rig===bot&&sleepy&&!speaking,active=rig===bot&&surveying
  const hue=low?'#53869c':alert?'#ffab3a':jump||accent?'#5affbc':active?'#b8f5ff':'#55eaff'
  const beat=speaking&&motion?Math.round(4.5*Math.sin(t*23)):0
  const focus=motion?Math.round(2*Math.sin(t*.92)+3*Math.sin(t*1.6)-32*Math.max(0,1-Math.abs(t%6.9-4.1)*7)):0
  const radius=low?9:Math.max(14,(alert?36:jump?56:expression==='curious'?58:45)+beat+focus)
  const angle=active?Math.floor(t*13)%24:speaking?Math.floor(t*17)%24:0
  const key=hue+radius+'/'+angle
  if(rig.moodKey===key)return
  rig.moodKey=key
  c.save();c.translate(128,128)
  const arc=(r,width,color,lo=0,hi=TAU)=>{
   c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,lo,hi);c.stroke()
  }
  c.fillStyle='#06131f';c.fillRect(-128,-128,256,256)
  arc(111,13,'#153146');arc(97,3,'#628396')
  for(let i=0;i<24;i++){
   const a=TAU*i/24
   arc(111,i%3?5:10,i===angle||i%6===0?hue:'#6d98aa',a+.04,a+.19)
  }
  for(let i=0;i<9;i++){
   c.rotate(TAU/9)
   c.fillStyle=i%2?'#1f3b4e':'#254358'
   c.beginPath();c.moveTo(radius-4,-17);c.lineTo(93,-9);c.arc(0,0,93,-.097,.57)
   c.lineTo((radius-4)*.69,(radius-4)*.75);c.closePath();c.fill()
   c.strokeStyle='#071823';c.lineWidth=2;c.stroke()
  }
  c.shadowBlur=22;c.shadowColor=hue
  arc(radius+9,13,hue);arc(radius+9,4,'#e1ffff')
  c.shadowBlur=0;arc(radius+21,2,hue)
  const lens=c.createRadialGradient(0,-radius*.8,1,1,0,radius)
  lens.addColorStop(0,'#1b496a');lens.addColorStop(.8,'#030e1d');lens.addColorStop(1,'#0b395a')
  c.fillStyle=lens;c.beginPath();c.arc(0,0,radius,0,TAU);c.fill()
  c.fillStyle='#e2ffff';c.beginPath();c.arc(-radius*.4,-radius*.42,Math.min(11,radius*.21),0,TAU);c.fill()
  c.lineCap='round';arc(82,8,'#ddffff98',3.87,4.59);arc(77,4,'#61bfff99',.4,1.3)
  const coat=c.createLinearGradient(0,-128,-25,92)
  coat.addColorStop(0,'#d9fbff56');coat.addColorStop(.39,'#97eeff07');coat.addColorStop(1,'#238ae421')
  c.fillStyle=coat;c.fillRect(-128,-128,256,256)
  c.restore();rig.screen.needsUpdate=true
 }
 let surveying=false,inspection=null,nextLook=0,nextProbe=0,lastSight='',stuck=0,carrying=false
 const visited=new Map(),lateral=V(1,0,0),path=[],sample=V(),summon=V(),originTool=V(),endTool=V()
 const walking=()=>['ship','deck','field','wild'].includes(mode)
 const tool=()=>!!F.modules.equipment?.held?.()
 const narrow=()=>mode==='ship'||mode==='deck'&&walker.z>35&&walker.z<45
 function laser(){
  // Real depth-tested fan and a bright return stripe at the far edge.
  const geometry=new T.BufferGeometry(),points=new T.Float32BufferAttribute(new Float32Array(15),3)
  geometry.setAttribute('position',points)
  geometry.setAttribute('color',new T.Float32BufferAttribute([
   .021,.18,.21, .003,.034,.05, .003,.034,.05, .09,.88,.99, .09,.88,.99
  ],3))
  geometry.setIndex([0,1,2,1,2,3,3,2,4])
  const ray=new T.Mesh(geometry,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,
    vertexColors:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
  ray.frustumCulled=false;ray.visible=false;scene.add(ray)
  return ray
 }
 function lightSheet(bot,ray,fromShip){
  const age=time-inspection.arrived
  const head=bot.ears[1]
  originTool.set(0,-.013,.064).applyQuaternion(head.quaternion).add(head.position)
  originTool.applyQuaternion(bot.shell.quaternion).add(bot.shell.position)
  endTool.copy(inspection.point).sub(fromShip).applyQuaternion(rot)
  const span=clamp(.17*endTool.distanceTo(originTool),.083,.38)
  const offset=motion?span*.78*Math.sin(age*3.48):0
  const side=axis.subVectors(endTool,originTool).cross(sample.copy(up).applyQuaternion(rot)).normalize().multiplyScalar(span)
  const update=ray.geometry.attributes.position
  update.setXYZ(0,originTool.x,originTool.y,originTool.z)
  endTool.addScaledVector(sample,offset)
  for(let i=0;i<4;i++){
   const p=originTool.copy(endTool).addScaledVector(side,i%2?1:-1)
   if(i>=2)p.addScaledVector(sample,.011)
   update.setXYZ(i+1,p.x,p.y,p.z)
  }
  update.needsUpdate=true
  ray.material.opacity=sat(age*4)*sat((2.8-age)*4);ray.visible=true
 }
 function recall(){
  // Sample the pilot's bearing once. Looking around after a call should
  // never drag the drone across the scene.
  const d=narrow()?.53:1.04,s=narrow()?.51:.84
  summon.set(tool()?-s:s,-.34,-d).applyAxisAngle(up,yaw).add(walker)
  if(mode==='ship'&&summon.z<1.38)summon.z=walker.z+d
  callUntil=time+5.8;inspection=null
 }
 function resetTrail(){
  path.length=0;lastWalk.copy(walker);trail.copy(walker)
  velocity.set(0,0,0);stuck=0
  carrying=tool()
  lateral.set(carrying?-1:1,0,0).applyAxisAngle(up,yaw)
  inspection=null;callUntil=0;nextLook=time+1.6
 }
 function track(dt){
  if(carrying!==tool()){
   carrying=!carrying
   if(carrying){
    lateral.set(-1,0,0).applyAxisAngle(up,yaw)
    if(callUntil>time)recall()
   }
  }
  const step=axis.subVectors(walker,lastWalk)
  step.y=0
  if(step.lengthSq()>1e-8){
   velocity.lerp(step.clone().multiplyScalar(1/Math.max(.001,dt)),1-Math.exp(-dt*12))
   if(!path.length||path[0].distanceToSquared(lastWalk)>.105**2){
    path.unshift(lastWalk.clone());path.length=Math.min(24,path.length)
   }
   const side=step.normalize().cross(up)
   // Keep to the same side of a passage even when the pilot reverses.
   if(side.dot(lateral)<0)side.negate()
   lateral.lerp(side,1-Math.exp(-dt*4)).normalize()
   lastWalk.copy(walker)
  }else velocity.multiplyScalar(Math.exp(-dt*7))
  trail.copy(walker)
  let distance=narrow()?.56:1.06
  for(const p of path){
   const d=trail.distanceTo(p)
   if(d>distance){trail.lerp(p,distance/d);break}
   trail.copy(p);distance-=d
  }
  trail.y-=narrow()?.45:.37
 }
 function stopInspection(delay=5){
  if(inspection)visited.set(inspection.id,time+68)
  if(visited.size>40)visited.delete(visited.keys().next().value)
  inspection=null;nextLook=time+delay
 }
 function inspect(){
  if(callUntil>time||mode==='deck'&&(seller()||F.getLine()?.kind==='crew'||narrow())){
   if(inspection)stopInspection(2)
   return
  }
  if(!inspection&&(time<nextLook||velocity.lengthSq()>5))return
  if(inspection&&(walker.distanceToSquared(inspection.point)>9**2||time-inspection.start>6||velocity.lengthSq()>20)){
   stopInspection(3);return
  }
  if(time<nextProbe)return
  nextProbe=time+(inspection?.24:.58)
  const sites=F.pois()
  if(inspection){
   const site=sites.find(p=>p.id===inspection.id)
   if(!site){stopInspection(2);return}
   inspection.point.copy(site.point).sub(pos).applyQuaternion(rot.clone().invert())
   return
  }
  const absolute=F.point()
  for(const p of sites){
   if(time<(visited.get(p.id)||0)||!p.point)continue
   const people=['crew','market','yard'].includes(p.kind)
   const range=absolute.distanceTo(p.point)
   if(range>(mode==='ship'?4.4:people?5.5:7.8)||range<(people?1.9:.62))continue
   if(mode==='ship'&&p.kind!=='equipment'||mode==='deck'&&!people||mode!=='deck'&&people)continue
   const point=p.point.clone().sub(pos).applyQuaternion(rot.clone().invert())
   if(Math.abs(point.y-walker.y)>3.5)continue
   const toward=point.clone().sub(walker);toward.y=0
   if(toward.length()<.28)continue
   const side=toward.normalize().cross(up)
   inspection={id:p.id,kind:p.kind,label:p.label||'',point,people,start:time,arrived:0,side:side.dot(lateral)<0?-1:1}
   break
  }
 }
 function investigate(){
  const item=inspection
  const toward=axis.subVectors(walker,item.point);toward.y=0;toward.normalize()
  const across=sample.copy(toward).cross(up).multiplyScalar(-item.side)
  const rig=item.kind==='equipment'&&mode==='ship'
  const stand=rig?.63:item.people?1.87:item.kind==='archive'?2.4:1.28
  const scan=item.arrived?time-item.arrived:0
  destination.copy(item.point).addScaledVector(toward,stand).addScaledVector(across,rig?.37:.89)
  if(rig)destination.x=clamp(destination.x,-.42,.42)
  destination.y=clamp(item.point.y+(item.people?.06:.22),walker.y-.72,walker.y+.16)
  if(motion)destination.addScaledVector(across,Math.sin(scan*1.72)*.12)
  if(!item.arrived&&placement.distanceToSquared(destination)<.49**2){
   item.arrived=time
   if(!item.people&&!shy&&sound) bend(680,1060,.14,.012)
  }
  if(scan>2.86){
   lastSight=item.label
   if(item.label&&!item.people){
    if(['terrain','wildlife'].includes(item.kind))react(item.kind==='terrain'?'I measured the surface here. Bring it into your scanner for a closer look.':'Movement here. I’ll hold back while you get a reading.','curious')
    else if(item.kind==='archive')react('The echo is strongest at this instrument.','curious')
    else if(item.kind==='signal'||item.kind==='salvage')react('I’ve got a return here. Come take a look.','worried')
    else if(item.kind==='equipment')react(rig?'Rack one secure. No movement in the restraints.':'Your survey stake is transmitting.')
    else if(item.kind==='settlement')react('The beacon at '+item.label+' is transmitting.')
   }
   stopInspection(6.5)
  }
 }
 function room(p){
  const end=ship.exit.z,x=p.x,z=p.z
  if(mode==='ship')return ship.walk(x,z)
  if(mode==='deck'){
   if(!dock.model.walk(x,z)||ship.obstructs(x,z)||z<end&&z>end-4.5&&Math.abs(x)<1.07)return false
   if(z>53.25||z>47.9&&z<53.1&&(Math.abs(x)>2.43&&Math.abs(x)<5.57||Math.abs(x)>9.39))return false
   for(const t of dock.model.residents){
    const c=t.actor.position
    if((x-c.x)**2+(z-c.z)**2<.58**2)return false
   }
   return true
  }
  if(mode==='wild'){
   if(ship.obstructs(x,z)||z<end&&z>end-4.5&&Math.abs(x)<1.06||F.veto('canWalk',x,z))return false
   const ground=V(),height=groundAt(dock,x,z,ground)
   p.y=Math.max(p.y,height+.78)
   return cosmos.openWild(dock.planet,ground,walker.clone().applyQuaternion(rot).add(dock.offset))
  }
  if(mode==='field'){
   if(z> -35.84&&Math.abs(x)>2.32||z> -34.42)return false
   p.y=Math.max(p.y,trailLevel(x,z)+.78)
   return cosmos.openGround(x,z,walker.x,walker.z)
  }
  return true
 }
 function constrain(p){
  if(mode==='ship'){
   p.x=clamp(p.x,-.51,.51)
   p.z=clamp(p.z,1.32,ship.exit.z-(dock?.12:4.7))
   p.y=clamp(p.y,ship.floor(p.x,p.z)+.79,ship.floor(p.x,p.z)+1.55)
  }else if(mode==='deck'){
   if(p.z>36.9&&p.z<44.4)p.x=clamp(p.x,-.93,.93)
   p.y=clamp(p.y,.92,1.94)
  }
  return room(p)
 }
 function fly(dt){
  track(dt)
  if(callUntil>time&&walker.distanceToSquared(summon)>2.6**2)callUntil=0
  inspect()
  if(inspection)investigate()
  else if(callUntil>time)destination.copy(summon)
  else destination.copy(trail).addScaledVector(lateral,narrow()?.51:.94)
  if(!constrain(destination)){
   if(inspection)stopInspection(2.5)
   destination.copy(trail)
   if(!constrain(destination))destination.copy(walker).addScaledVector(up,-.68)
  }
  // Critically damped steering in the moving reference frame of the
  // station or ship. Bias away from the pilot instead of crossing them.
  const response=inspection?3.9:narrow()?10:6.7,decay=Math.exp(-response*dt)
  axis.subVectors(placement,destination)
  drift.addScaledVector(axis,response)
  axis.addScaledVector(drift,dt)
  drift.addScaledVector(axis,-response).multiplyScalar(decay)
  const next=sample.copy(destination).addScaledVector(axis,decay)
  const gap=axis.copy(next).sub(walker);gap.y+=.14
  if(gap.lengthSq()<.55**2){
   next.addScaledVector(lateral,(gap.dot(lateral)<0?-1:1)*(.55-gap.length()))
  }
  let ok=constrain(next)
  if(!ok){
   // Try sliding along walls without crossing a stall or an airlock.
   const cx=next.x;next.x=placement.x
   if(constrain(next)){ok=true;drift.x=0}
   else{next.x=cx;next.z=placement.z;if(constrain(next)){ok=true;drift.z=0}}
   if(inspection)stopInspection(2.8)
  }
  if(ok){placement.copy(next);stuck=0}
  else{stuck+=dt;drift.set(0,0,0)}
  if(stuck>.48||placement.distanceToSquared(walker)>7.5**2){
   placement.copy(trail)
   if(!constrain(placement))placement.copy(walker).addScaledVector(up,-.77)
   stuck=0;drift.set(0,0,0)
  }
 }
 const boarding=V()
 const home=()=>dock?.wild?dock.planet.name:(dock?.name||nearWorld.name)
 const stage=()=>bond>=80?'Veteran crew':bond>=45?'Flight partners':bond>=18?'Trusted crew':'New crewmates'
 function react(words,emotion='calm',direct=false){
  mood=emotion;moodUntil=time+4
  if(emotion==='happy')gesture=time+.74
  if(!direct&&(shy||sleepy||time<cooldown||F.getLine()))return
  if(!F.say('Pip',words,'pip',emotion))return
  lastNote=words;cooldown=time+(direct?44:86)
 }
 function remember(id,event,emotion='happy'){
  if(firsts.has(id))return
  firsts.add(id)
  mementos.unshift(event);mementos.length=Math.min(mementos.length,8)
  bond=Math.min(100,bond+3)
  react(event,emotion)
 }
 function touchdown(st){
  if(st.wild){
   if(st.water)remember('water','We’re afloat. I can pick up the hull noise through the water.','curious')
   else remember('walk'+st.planet.id,'First landing on '+st.planet.name+'. I’ve logged the coordinates.')
  }else if(st.name===favorite)react('Back at '+favorite+'. I know that beacon by ear.','happy')
  else remember('port'+st.id,'First visit to '+st.name+'. '+(st.yard?'They have a shipyard here.':'I’ll check the flight deck.'))
 }
 function airReport(){
  return {
   rescue:F.modules.rescue?.state?.()?.rescued||0,
   colony:F.modules.settlement?.state?.()?.towns?.length||0,
   discovery:F.modules.survey?.state?.()?.records?.length||0,
   skies:F.modules.skies?.state?.()?.count||0,
   chapter:story()?.chapter||0
  }
 }
 function watch(){
  if(lastRead>time)return
  lastRead=time+.85
  const now=airReport()
  const lines={
   rescue:'I used to mark distress calls and wait for someone else to answer. I prefer this job.',
   colony:'Our beacon is on the air. Someone out there can use it to find a way home.',
   discovery:'New record filed. I’ll compare it with the next sample.',
   skies:'That one was worth taking the long way around.'
  }
  for(const id of Object.keys(lines))if(now[id]>prior[id])remember(id+now[id],lines[id])
  if(now.chapter>=9&&now.chapter<=11&&prior.chapter<9&&!comforted)
   react('I can guide them through. Will you stay on the channel?','worried')
  Object.assign(prior,now)
 }
 function tick(){
  if(!ready){prior=airReport();ready=true}
  if(!firsts.has('hello')){
   if(story()?.chapter)firsts.add('hello')
   else if(time>5&&!F.getLine()&&!shy&&!sleepy&&!guidance){
    firsts.add('hello')
    react('Pip here. Survey array online. Press = if you need me.','calm')
   }
  }
  if(mode!==lastMode){
   if(mode==='seat')boarding.copy(placement)
   if(lastMode==='seat'&&pilot())gesture=time+.74
   resetTrail()
   if(mode==='ship'&&lastMode==='eva')placement.copy(walker).add(V(.46,-.49,-.69))
   if(mode==='eva')remember('walkspace','Tether signal acquired. I’ll keep watch from the ship.','calm')
   if(mode==='field'||mode==='wild'){
    const p=nearWorld
    const lines=[
     'The canopy breaks up my returns. I’ll survey below it.',
     'There’s grit on the intake already. I’ll keep the vents covered.',
     'Listen for a sharp crack. The ice shifts with the light.',
     'I’ve switched to short range. We’ll get a cleaner reading near the surface.'
    ]
    remember('biome'+p.id,lines[p.type]||lines[3],'curious')
   }
   lastMode=mode
  }
  if(heat>=90&&!prior.hot)react('Core temperature rising. Switch power to cooling.','worried')
  if(inJump()&&!prior.warp)remember('warp','I have the current. Stay on the blue line for a boost.','calm')
  if(swimming&&!prior.wet&&mode==='wild')react('I’ll stay above the surface and keep the ship in sight.')
  const rain=alt<2000&&scene.userData.weather.rain>.52
  if(rain&&!prior.rain)react(nearWorld.type===2?'Ice on the rangefinder. Starting a defrost cycle.':'Rain on the lens. Compensating for scatter.','curious')
  watch()
  prior.hot=heat>=90;prior.warp=inJump();prior.wet=swimming;prior.rain=rain
 }
 function checkIn(){
  const stage=story()
  if(stage?.complete)return ['All those years on watch. I’d never seen a rescue like that.','happy']
  if(stage?.chapter>=9&&!comforted)return ['I’ve run the route a thousand times. If I lose the signal, how will I find you?','worried']
  if(heat>=82)return ['Core temperature is high. Divert power to cooling.','worried']
  if(mode==='eva')return ['Your tether is secure. Press F to reel in.','calm']
  if(inJump())return ['Current stable on my end. Watch the blue line.','calm']
  if(swimming)return ['I have a good fix on the ship. F will turn you toward the ramp.','calm']
  if(scene.userData.weather.storm>.7&&alt<8000)return ['I have the return bearing. Stay close until this clears.','calm']
  if(mode==='deck')return [dock.yard?'Two counters in the hall. The dealer is beside the cargo broker.':'Follow the deck arrows to the cargo exchange.','calm']
  if(favorite&&conversations%3===0)return ['When the drive goes quiet I think about '+favorite+'. I liked it there.','calm']
  if(lastSight&&walking())return ['Last contact was '+lastSight+'. I’ll stay with you for a moment.','curious']
  const lines=[
   ['I’ve saved a bearing for '+home()+'. You always pick interesting routes.','happy'],
   ['Being a search buoy taught me patience. Flying with you is teaching me the rest.','calm'],
   ['I recognise your footsteps through the deck. That’s usually when I start the preflight checks.','happy'],
   ['I used to chart one patch of sky. I can still draw it from memory.','curious'],
   ['The hull ticks as it cools. I thought it was a signal on my first flight.','calm'],
   ['Optics clean, engines steady. Take your time.','calm']
  ]
  return lines[conversations%lines.length]
 }
 function draw(dt){
  const {shell,base,head,arms,ears,enamel,paint,pulse,glow,ray}=bot
  ray.visible=false
  const sceneActive=F.modules.cinematics?.current?.()
  shell.visible=!sceneActive&&(!pilot()||!orbit.active)
  base.visible=shell.visible&&(pilot()||mode==='seat'||mode==='ship'&&walker.z<6)
  if(!shell.visible)return
  const inverse=rot.clone().invert(),fromShip=eye.clone().sub(pos).applyQuaternion(inverse)
  const talk=F.getLine(),speaking=F.speaking('pip'),accent=time<accentUntil
  const t=motion?time:0
  const cruising=pilot()||sleepy||mode==='eva'
  const perch=cruising?1:seatAction?1-seatEase(seatAction.t,.18,.9):0
  const docked=perch>.999
  if(perched!==docked&&docked&&motion&&!sleepy&&mode!=='eva'){bend(410,250,.16,.026);bend(510,760,.17,.024,.016,.09)}
  perched=docked
  if(cruising){
   placement.copy(mount);drift.set(0,0,0);inspection=null
  }else if(seatAction){
   // Take the starboard side around the seat back and through the frame.
   const f=1-perch
   placement.set(.76-.25*f,2.284+.33*f+.39*Math.sin(PI*f),-1.053+3.26*f)
   if(!seatAction.out&&f>.74)placement.lerp(boarding,seatEase(f,.74,1))
   drift.set(0,0,0)
  }else if(dt>0)fly(dt)
  base.position.copy(mount).sub(fromShip).applyQuaternion(rot)
  base.quaternion.copy(rot).multiply(bearing)
  if(cruising&&!pilot()&&!base.visible){shell.visible=false;return}
  const upAxis=up.clone().applyQuaternion(rot)
  shell.position.copy(placement).sub(fromShip).applyQuaternion(rot)
  const height=docked||!motion?0:.027*Math.sin(t*3.13)+.01*Math.sin(t*5.2)
  shell.position.addScaledVector(upAxis,height)
  if(shell.position.clone().addScaledVector(upAxis,.14).lengthSq()<.32**2){shell.visible=false;return}

  // The head acquires a target before the rest of the vehicle catches up.
  // Local +Z is the lens axis. Body roll counters the thrust of the pods.
  const look=axis.subVectors(inspection?.point||walker,placement)
  look.y-=.149+height
  const focus=clamp(-Math.atan2(look.y,Math.hypot(look.x,look.z)),-.5,.57)
  const azimuth=Math.atan2(look.x,look.z)
  const goal=docked?bearing:Q().setFromAxisAngle(up,azimuth)
  const orientation=rot.clone().multiply(goal)
  if(docked||!ready)shell.quaternion.copy(orientation)
  else shell.quaternion.slerp(orientation,1-Math.exp(-dt*5.7))
  const localBody=inverse.multiply(shell.quaternion)
  const line=look.applyQuaternion(localBody.invert())
  const residual=clamp(Math.atan2(line.x,line.z),-.36,.36)
  const scan=inspection?.arrived?time-inspection.arrived:0
  surveying=!!(inspection?.arrived&&!inspection.people&&inspection.kind!=='wildlife'&&scan<2.8)
  const emotion=talk?.kind==='pip'?talk.emotion:inspection?'curious':time<moodUntil?mood:heat>85?'worried':inJump()?'curious':'calm'
  const alert=emotion==='urgent'||emotion==='worried'
  const tickle=motion&&speaking?Math.sin(t*21)*.023:0
  const nod=motion&&time<gesture?Math.sin((gesture-time)*TAU/.74)*.105:0
  const lean=motion&&!docked?clamp(drift.dot(lateral)*.035,-.14,.14):0
  const scanAngle=motion&&surveying?Math.sin(scan*3.48)*.14:0
  const sweep=motion&&!speaking&&!inspection?Math.sin(t*.8)*.076+Math.sin(t*1.6)*.035:0
  head.rotation.x=sleepy?.28:(docked?-.135:focus)+tickle+nod-scanAngle*.55
  head.rotation.y=(docked?-.082:residual)+sweep+(inJump()&&!speaking?.35:0)
  head.rotation.z=lean+(emotion==='curious'?.118:alert?-.145:emotion==='happy'?-.063:0)
  for(const [i,s] of [-1,1].entries()){
   arms[i].rotation.z=s*((docked?.055:.19)+Math.sin(t*3.2)*.034)+lean
   arms[i].rotation.x=motion&&walking()?clamp(-drift.length()*.039,-.32,0):0
   ears[i].rotation.z=-s*(surveying?.04:.15)
   ears[i].rotation.x=surveying?focus-scanAngle:-.16
  }
  paint.value.set(paints[tint]).convertLinearToSRGB()
  glow.value.set(sleepy?0x305672:accent?0x8effb4:alert?0xffad48:surveying?0x84edff:mint).convertLinearToSRGB()
  pulse.value=(speaking?.56:.19)*(1+Math.sin(t*(speaking?22:3)))
  enamel.uniforms.sunView.value.copy(sunDir).applyQuaternion(camera.quaternion.clone().invert())
  bot.face(t,emotion,speaking,accent)
  if(surveying)lightSheet(bot,ray,fromShip)
 }
 function chat(action){
  F.dismiss()
  if(sleepy&&walking())placement.copy(walker).add(V(.45,-.66,.35))
  sleepy=false
  if(walking())recall()
  let words,emotion='happy'
  if(action==='pet'){
   accentUntil=time+5
   words=conversations%2?'That cleared the dust from the lens. Thank you.':'Much better. I can make out the lettering on the hull again.'
  }else if(action==='comfort'){
   if(!comforted){
    comforted=true
    words=story()?.chapter>=9?'You’ll stay on the line? Even if all I can say is “I’m still here”? Thank you, Captain.':
     'If my signal drops, you’ll come looking. I’ll do the same for you.'
    mementos.unshift('We promised to come back for each other.');mementos.length=Math.min(8,mementos.length)
    F.log('A promise to Pip','If either of us gets lost, the other will come looking.','pip')
   }else words='I know. If I go quiet, you’ll come looking for me.'
   accentUntil=time+5
  }else if(action==='keep'){
   favorite=home();words='I’ll remember '+favorite+'. Keeping that bearing on file.'
   F.log('Pip’s favourite place',favorite+' is our place now.','pip')
  }else if(action==='recall'&&mementos.length){
   words=mementos[conversations%mementos.length]
  }else [words,emotion]=checkIn()
  conversations++;bond=Math.min(100,bond+2)
  if(dialog)closeDialog()
  react(words,emotion,true);F.save()
 }
 function action(cmd){
  if(['pet','comfort','keep','recall','talk'].includes(cmd)){chat(cmd);return}
  if(cmd==='quiet')shy=!shy
  if(cmd==='sleep'){
   sleepy=!sleepy
   if(!sleepy&&walking()){
    resetTrail()
    placement.copy(walker).add(V(.45,-.66,.35))
   }
  }
  const color=Number(cmd.split(' ')[1])
  if(cmd.startsWith('paint ')&&Number.isInteger(color)&&paints[color])tint=color
  F.save();F.open('pip')
 }
 function html(){
  const anxious=story()?.chapter>=9&&!comforted
  return '<div class="fx-grid"><section class="fx-card"><small class="mint">'+stage()+' / '+conversations+' conversations</small><h2>Pip · Survey drone</h2><p>'+
   (anxious?'“If the signal cuts out, how will I find you?”':lastNote?'“'+F.esc(lastNote)+'”':'“Pip here. Standing by.”')+
   '</p><div class="toolbar" style="flex-wrap:wrap">'+pageBtn('talk','Check in')+pageBtn('pet','Clean lens')+pageBtn('comfort','Reassure Pip',anxious)+'</div></section>'+
   '<section class="fx-card"><small>Memory bank</small><h2>'+F.esc(favorite||'Find a favourite place')+'</h2><p>'+(mementos.length?F.esc(mementos[0]):'Pip keeps a few favourite memories of your travels.')+
   '</p><div class="toolbar" style="flex-wrap:wrap">'+pageBtn('keep','Remember this place')+(mementos.length?pageBtn('recall','Reminisce'):'')+'</div></section></div>'+
   '<section class="fx-card"><h2>Enamel</h2><div class="toolbar" style="flex-wrap:wrap">'+names.map((name,i)=>pageBtn('paint '+i,name,tint===i)).join('')+'</div>'+
   '<div class="row"><div class="grow"><p>Press <kbd>=</kbd> to call Pip. On foot, pause near equipment or a surface sample to let Pip investigate. Quiet mode silences field reports. Standby keeps Pip on the cradle.</p></div>'+
   pageBtn('quiet',shy?'Resume reports':'Quiet mode',shy)+pageBtn('sleep',sleepy?'Wake Pip':'Standby',sleepy)+'</div></section>'
 }
 F.add('pip',{title:'Pip',subtitle:'Survey drone  /  Press = to call Pip.',
  summary:()=>sleepy?'On standby':stage()+'  ·  = to talk',
  init,state,tick,draw,touchdown,html,action,makeRig:makePip,
  key(code){if(code==='Equal'||code==='NumpadAdd'){chat('talk');return true}}
 })
})()

