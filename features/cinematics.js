// The Long Tide is photographed at the pilot’s location. Only the camera and
// cast move. The flight computer, orbital clock and route stay paused.
;(()=>{
 const title=id=>F.modules.story.sceneTitle(id)
 // The same dialogue feeds the film and the radio log. Each shot starts
 // with its speaker in frame or shows the thing they’re talking about.
 const beats={
  3:['arrival','visage','reel','nia','nia','face','pip','nia','touch','pledge'],
  5:['reel','chart','face','pip','over','listen','nia'],
  6:['duo','portrait','nia','portrait','face','pip','over'],
  7:['horizon','witness','beyond','nia','face','pip','duo'],
  8:['lamps','over','village','nia','face','pip','hand'],
  9:['lamp','nia','bells','lantern','face','pip'],
  10:['over','beyond','constellation','iris','pip','face','bells','hand'],
  11:['arrival','pip','hand','face','touch','nia','pledge'],
  12:['horizon','witness','duo','beyond','nia'],
  14:['witness','iris','ocean','bells','face','beyond','iris','pip','hand','touch'],
  15:['horizon','beyond','village','nia','duo'],
  16:['witness','beyond','chart','pip','iris','face'],
  18:['site','clue','ocean','hand','duo']
 }
 const spectacle=new Set([3,4,7,10,12,14,15,16])
 const ease=x=>sat(x)**2*(3-2*sat(x))
 const mix=(a,b,f)=>a+(b-a)*f
 let film=null
 function sequence(id){
  const lines=F.modules.story.script(id===1?0:id)
  // The reunion is the sole time Nia speaks in the room with Ivo.
  const line=(i,view)=>[id!==13&&lines[i][0]==='Nia Venn'?'nia':view,...lines[i]]
  if(id===1)return [['arrival',null,'',null,3.8],line(0,'face'),line(1,'pip'),
    line(2,'nia'),line(3,'face'),line(4,'nia'),line(5,'listen'),line(6,'nia'),
    line(7,'relay'),line(8,'nia'),line(9,'pledge')]
  if(id===2){
   // Only show a distress trace when the pilot is still out there.
   const pickup=F.modules.story.state().rescueAtCall
   const view=pickup==='safe'||pickup==='aboard'?
    ['nia','nia','face','listen','duo']:['nia','face','nia','relay','nia','duo']
   return [['over',null,'',null,2.4],...lines.map((_,i)=>line(i,view[i]))]
  }
  if(id===4)return [line(0,'reel'),line(1,'wave'),line(2,'nia'),line(3,'face'),
    line(4,'bells'),line(5,'witness'),line(6,'beyond')]
  if(id===17)return [['site',null,'',null,3.6],line(0,'clue'),
    ['memory',null,'',null,3.3],line(1,'nia'),line(2,'pip'),line(3,'bells'),line(4,'duo'),line(5,'hand')]
  if(id===13)return [
    ['return',null,'',null,2.7],line(0,'family'),line(1,'embrace'),
    ['embrace',null,'',null,1.8],line(2,'duo'),line(3,'pip'),line(4,'hand'),
    ['end',null,'',null,3.8]]
  const [establish,...views]=beats[id]
  const hold=spectacle.has(id)||id>16?3.6:2.4
  return [[establish,null,'',null,hold],...lines.map((l,i)=>line(i,views[i]||'duo'))]
 }

 // All rigid parts attached to one joint share a vertex-colour draw.
 function workshop(){
  // Baked suit colours pick up the actual sunlight and a helmet lamp.
  // Local fill lets night shots leave terrain and cabin lighting intact.
  const solar={value:V()},flux={value:0},tide={value:0}
  const bank=new Map(),stone=new T.ShaderMaterial({
   vertexColors:true,
   uniforms:{solar,flux,tide},
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec3 pigment,norm,ray;
    void main(){
     vec4 mv=modelViewMatrix*vec4(position,1.);
     norm=normalMatrix*normal;ray=-mv.xyz;pigment=color;
     gl_Position=projectionMatrix*mv;
     #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec3 pigment,norm,ray;
    uniform vec3 solar;
    uniform float flux,tide;
    void main(){
     #include <logdepthbuf_fragment>
     vec3 n=normalize(norm),v=normalize(ray),r=reflect(-v,n);
     vec3 soft=normalize(vec3(-.84,1.,.72));
     float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
     vec3 light=vec3(.21,.25,.32)+vec3(.72,.67,.59)*max(0.,dot(n,soft));
     light+=vec3(.59,.51,.39)*flux*max(0.,dot(n,solar));
     light+=vec3(.09,.37,.45)*max(0.,-n.y)*tide;
     vec3 c=pigment*light+vec3(.09,.25,.39)*rim;
     c+=vec3(.33,.51,.59)*pow(max(0.,dot(n,normalize(vec3(.4,.6,-.83)))),5.);
     c+=vec3(.32,.54,.67)*pow(max(0.,dot(r,soft)),24.);
     c+=vec3(.81,.68,.44)*flux*pow(max(0.,dot(r,solar)),44.);
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
    }`
  })
  const light=new T.MeshBasicMaterial({vertexColors:true})
  const cube=new T.BoxGeometry(1,1,1),orb=new T.SphereGeometry(.5,24,16),tube=new T.CylinderGeometry(.5,.5,1,24)
  const v=V(),scale=V(),q=Q(),col=new T.Color()
  function group(parent,x=0,y=0,z=0){
   const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
  }
  function part(geometry,parent,x,y,z,w,h,d,color,rx=0,ry=0,rz=0,on=false){
   if(!bank.has(parent))bank.set(parent,[])
   const batches=bank.get(parent),k=on?1:0
   const b=batches[k]||(batches[k]={p:[],n:[],c:[],i:[]})
   const base=b.p.length/3,attr=geometry.attributes
   scale.set(w,h,d);col.set(color);q.setFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
   for(let j=0;j<attr.position.count;j++){
    v.fromBufferAttribute(attr.position,j).multiply(scale).applyQuaternion(q)
    b.p.push(v.x+x,v.y+y,v.z+z)
    v.fromBufferAttribute(attr.normal,j).divide(scale).normalize().applyQuaternion(q)
    b.n.push(v.x,v.y,v.z)
    b.c.push(col.r,col.g,col.b)
   }
   for(const i of geometry.index.array)b.i.push(i+base)
  }
  function flush(){
   for(const [g,parts] of bank)parts.forEach((b,k)=>{
    const geo=new T.BufferGeometry()
    for(const [name,data] of [['position',b.p],['normal',b.n],['color',b.c]])geo.setAttribute(name,new T.Float32BufferAttribute(data,3))
    geo.setIndex(b.i)
    g.add(new T.Mesh(geo,k?light:stone))
   })
   cube.dispose();orb.dispose();tube.dispose()
   bank.clear()
  }
  function panel(parent,x,y,z,w,h,width,height){
   const map=makeScreen(width,height),c=map.image.getContext('2d')
   const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
   mesh.position.set(x,y,z);parent.add(mesh)
   return {map,c,mesh}
  }
  let halo
  function sprite(parent,x,y,z,size,color,opacity=.55,shadow=false){
   if(!halo){
    halo=makeScreen(96,96)
    const c=halo.image.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48)
    for(const [r,a] of [[0,1],[.12,.72],[.31,.26],[.53,.1],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,96,96)
   }
   const m=shadow?new T.Mesh(new T.PlaneGeometry(size,size*.64),new T.MeshBasicMaterial({map:halo,color,transparent:true,opacity,depthWrite:false})):
    new T.Sprite(new T.SpriteMaterial({map:halo,color,opacity,depthWrite:false,blending:T.AdditiveBlending}))
   if(shadow)m.rotation.x=-PI/2
   else m.scale.setScalar(size)
   m.position.set(x,y,z);parent.add(m);return m
  }
  return {solar,flux,tide,group,flush,panel,sprite,box:(...a)=>part(cube,...a),bulb:(...a)=>part(orb,...a),drum:(...a)=>part(tube,...a)}
 }
 const coal=0x172636,black=0x08121d,steel=0x596f81,shell=0xe3e5dc,gold=0xfca946,ice=0x8ce8ff
 function visor(head,bot){
  // Pip's real faceplate is reflected in the pilot's curved visor.
  const m=new T.ShaderMaterial({
   uniforms:{face:{value:bot.screen},light:{value:0}},
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec3 normalView,sight;
    void main(){
     vec4 mv=modelViewMatrix*vec4(position,1.);
     normalView=normalMatrix*normal;sight=-mv.xyz;
     gl_Position=projectionMatrix*mv;
     #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    uniform sampler2D face;
    uniform float light;
    varying vec3 normalView,sight;
    void main(){
     #include <logdepthbuf_fragment>
     vec3 n=normalize(normalView),v=normalize(sight),r=reflect(-v,n);
     float rim=pow(1.-clamp(dot(n,v),0.,1.),2.);
     vec3 c=vec3(.014,.047,.077)+vec3(.061,.154,.211)*smoothstep(.0,.93,r.y);
     c+=vec3(.13,.41,.58)*rim;
     c+=vec3(.57,.81,.94)*exp(-1850.*pow(abs(r.y-.49+.17*r.x),2.))*smoothstep(-.8,.55,-r.x);
     c+=vec3(.84,.59,.19)*exp(-150.*pow(abs(r.x-.81),2.))*smoothstep(-.7,.7,r.y);
     c+=vec3(.39,.73,.96)*exp(-1700.*pow(abs(r.y+.57-.15*r.x),2.));
     vec2 uv=vec2(.5)+vec2((.36-r.x)*1.13,(r.y+.28)*1.71);
     vec2 edge=min(uv,1.-uv);
     vec3 bot=texture2D(face,clamp(uv,0.,1.)).rgb;
     c+=bot*light*smoothstep(0.,.11,min(edge.x,edge.y))*.53;
     gl_FragColor=vec4(c,1.);
    }`
  })
  // Cut a clean elliptical edge at the seal. Intersecting two different
  // coarsely tessellated spheres here left scallops across the reflection.
  const glass=new T.Mesh(new T.SphereGeometry(1,72,30,0,TAU,0,PI/2).rotateX(PI/2),m)
  glass.scale.set(.156,.125,.121);glass.position.set(0,.006,.116)
  head.add(glass)
  return m.uniforms.light
 }
 function astronaut(w,stage,bot,label,color,seated=false){
  const {group,box,bulb,drum,panel,sprite}=w
  const actor=group(stage),body=group(actor,0,.98,0),head=group(body,0,.67,.011)
  const arms=[],legs=[]
  const shadow=sprite(actor,0,.018,0,1.39,0x010512,.96,true)
  bulb(body,0,.21,0,.426,.62,.31,color)
  bulb(body,0,.352,0,.524,.329,.32,color)
  bulb(body,0,-.045,0,.407,.299,.289,coal)
  drum(body,0,.034,0,.413,.085,.32,black)
  box(body,0,.024,.164,.094,.069,.023,steel)
  box(body,0,.03,.179,.062,.032,.01,gold)
  if(!seated){
   box(body,0,.28,-.183,.371,.48,.156,coal)
   box(body,0,.33,-.261,.326,.255,.045,shell)
   box(body,0,.306,-.285,.291,.033,.019,gold)
  }
  box(body,0,.271,.158,.012,.357,.014,coal)
  for(let i=0;i<5;i++)box(body,-.066,.146+i*.014,.151,.078,.008,.021,coal)
  const plate=panel(body,-.071,.348,.171,.12,.038,384,100)
  plate.c.fillStyle='#061826';plate.c.fillRect(0,0,384,100)
  plate.c.fillStyle='#b9e8ff';plate.c.font='700 63px Raj';plate.c.textAlign='center'
  plate.c.fillText(label.toUpperCase(),192,74,345);plate.map.needsUpdate=true
  for(const s of [-1,1]){
   box(body,s*.149,.256,.115,.04,.382,.029,black,0,0,-s*.102)
   box(body,s*.156,.332,.14,.046,.054,.022,steel)
   box(body,s*.151,.212,.133,.05,.024,.027,shell)
   box(body,s*.125,.039,.127,.1,.132,.068,coal)
   box(body,s*.129,.075,.165,.09,.024,.012,steel)
   if(s===1)for(let j=0;j<3;j++)box(body,.08,.28+j*.019,.158,.041,.009,.014,j===2?gold:ice,0,0,0,true)
   const arm=group(body,s*.235,.4,0),fore=group(arm,0,-.301,0),hand=group(fore,0,-.265,0)
   bulb(arm,0,-.14,0,.159,.36,.176,color)
   bulb(arm,0,-.035,0,.189,.181,.199,shell)
   drum(arm,0,-.089,0,.171,.033,.181,steel)
   drum(arm,0,-.134,0,.16,.017,.181,gold)
   for(let j=0;j<4;j++)drum(arm,0,-.22-j*.021,0,.125,.014,.134,coal)
   bulb(fore,0,0,0,.136,.14,.149,black)
   bulb(fore,0,-.13,0,.14,.297,.153,shell)
   drum(fore,0,-.107,0,.149,.063,.154,color)
   drum(fore,0,-.217,0,.132,.031,.135,steel)
   drum(fore,0,-.239,0,.126,.019,.13,ice,0,0,0,true)
   bulb(hand,0,-.043,.004,.113,.148,.085,black)
   bulb(hand,0,-.037,-.02,.105,.093,.069,color)
   for(let j=0;j<4;j++)bulb(hand,(j-1.5)*.024,-.103,.024,.028,.086-j*.004,.037,coal,-.38)
   bulb(hand,-s*.051,-.045,.04,.038,.083,.05,steel,.31,.1,-s*.42)
   const leg=group(actor,.104*s,.9,0),shin=group(leg,0,-.421,0)
   bulb(leg,0,-.194,0,.202,.493,.218,coal)
   box(leg,.086*s,-.17,0,.054,.139,.154,color)
   bulb(shin,0,0,.036,.184,.198,.197,black)
   bulb(shin,0,-.217,0,.175,.458,.186,steel)
   drum(shin,0,-.148,0,.187,.134,.198,color)
   drum(shin,0,-.24,0,.174,.031,.188,shell)
   bulb(shin,0,-.404,.034,.18,.154,.301,black)
   box(shin,0,-.456,.031,.154,.035,.272,coal)
   arms.push({s,arm,fore,hand});legs.push({s,leg,shin})
  }
  for(let i=0;i<4;i++)drum(body,0,.479+i*.017,0,.352-i*.004,.02,.341,[black,shell,steel,coal][i])
  bulb(head,0,.012,0,.355,.387,.346,shell)
  bulb(head,0,.009,.05,.35,.321,.245,steel)
  drum(head,0,.006,.091,.336,.051,.279,black,PI/2)
  drum(head,0,.006,.104,.34,.007,.28,steel,PI/2)
  const reflection=visor(head,bot)
  for(const s of [-1,1]){
   for(let j=0;j<4;j++)drum(head,s*(.168+.012*j),0,0,.147-.023*j,.021,.147-.023*j,[black,steel,color,shell][j],0,0,PI/2)
   box(head,s*.13,-.073,.142,.037,.052,.107,steel,.22,s*.13)
   box(head,s*.127,-.069,.197,.028,.008,.009,ice,0,0,0,true)
   box(head,s*.074,-.134,.129,.072,.062,.074,coal,.19,s*.32)
   for(let i=0;i<3;i++)box(head,s*.08,-.153+.012*i,.17,.047,.004,.007,steel,0,s*.32)
  }
  bulb(head,0,-.104,.099,.302,.138,.187,shell)
  box(head,0,-.118,.191,.107,.049,.043,color,.21)
  box(head,0,-.119,.214,.066,.019,.012,black,.21)
  box(head,0,-.119,.223,.043,.005,.009,ice,0,0,0,true)
  const down=V(0,-1,0)
  function pose(t,speech,look,lean,reach,walk=0,hug=0){
   body.position.y=.98+Math.sin(t*2.35)*.005+walk*.018*Math.abs(Math.sin(t*6))
   body.rotation.x=lean*.128
   head.rotation.set(lean*.24+.034*Math.sin(t*2)+speech*.038*Math.sin(t*17),look,.058*Math.sin(t*1.63),'YXZ')
   for(const {leg,shin,s} of legs){
    leg.rotation.x=seated?-1.49:s*walk*.29*Math.cos(t*6)
    shin.rotation.x=seated?1.39:walk*.38*Math.max(0,-s*Math.sin(t*6))
   }
   for(const {arm,fore,hand,s} of arms){
    const goal=seated?V(.178*s,-.213,.344+.006*Math.cos(t*2)):V(.038*s,-.526,.116+s*(.042+walk*.19)*Math.cos(t*6))
    if(s===-1)goal.lerp(V(.057,-.083+.033*Math.sin(t*3),.528),reach)
    else goal.lerp(V(-.143,-.236,.298),reach*.73)
    if(hug)goal.lerp(V(s===1?-.243:-.14,label==='NIA VENN'?-.056:-.199,s===1?.438:.4),hug)
    // Two-link inverse kinematics keeps the wrist anchored as the hand
    // comes up to meet Pip. Elbows bend slightly outward and down.
    const distance=goal.length(),axis=goal.clone().normalize(),bend=V((seated?.84:.54)*s,seated?-.38:-.88,-.43).projectOnPlane(axis).normalize()
    const along=(distance*distance+.301**2-.265**2)/(2*distance)
    const elbow=axis.multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,.301**2-along**2)))
    arm.quaternion.setFromUnitVectors(down,elbow.normalize())
    const local=goal.sub(elbow.multiplyScalar(.301)).normalize().applyQuaternion(arm.quaternion.clone().invert())
    fore.quaternion.setFromUnitVectors(down,local)
    hand.rotation.x=-.19-.26*reach+.61*hug
   }
  }
  return {actor,head,pose,reflection,shadow}
 }
 // Nia answers on a portable video terminal. The pilot sees the same
 // warm picture, headset and amber signal meter wherever the call arrives.
 function receiver(f){
  const {group,box,panel}=f.w,unit=group(f.stage)
  box(unit,0,0,-.013,.494,.304,.024,coal)
  for(const s of [-1,1]){
   box(unit,.244*s,0,0,.011,.197,.018,steel)
   box(unit,.244*s,.036,.01,.004,.094,.002,gold,0,0,0,true)
   box(unit,0,.146*s,0,.394,.004,.003,steel)
   for(const side of [-1,1])box(unit,side*.212,.146*s,0,.026,.004,.002,gold,0,0,0,true)
  }
  const {c,map}=panel(unit,0,0,.002,.47,.278,864,512)
  const slate='#102335',coalInk='#141c29',lamp='#ffbd71'
  // Paint the station once. Only the face, signal bars and scan lines
  // are sent to the texture again at the receiver’s video cadence.
  const background=document.createElement('canvas')
  background.width=864;background.height=512
  const b=background.getContext('2d')
  const g=b.createLinearGradient(0,0,840,50)
  g.addColorStop(0,'#142433');g.addColorStop(.58,'#494353');g.addColorStop(1,'#163846')
  b.fillStyle=g;b.fillRect(0,0,864,512)
  for(let i=0;i<8;i++){
   b.fillStyle='#061322';b.fillRect(i*126-54,59,114,264)
   b.fillStyle='#445766';b.fillRect(i*126-38,76,82,123)
   b.fillStyle='#153040';b.fillRect(i*126-36,78,78,119)
   for(let j=0;j<13;j++){
    b.fillStyle=j%4===0?'#84cacc':'#487988'
    b.fillRect(i*126-29,92+j*7,48+17*Math.cos(j*2.7),2)
   }
   for(let j=0;j<4;j++){
    b.fillStyle=j===1?'#e79c61':'#697c83';b.fillRect(i*126-31+j*19,217,11,8)
    b.fillStyle='#283645';b.fillRect(i*126-34+j*19,252,11,52)
   }
  }
  const beam=b.createLinearGradient(0,0,0,394)
  beam.addColorStop(0,'#63cfdd');beam.addColorStop(.56,'#236781');beam.addColorStop(1,'#061523')
  b.fillStyle=beam;b.fillRect(538,0,226,392)
  b.fillStyle='#fee5a6';b.beginPath();b.arc(640,111,34,0,TAU);b.fill()
  b.fillStyle='#ffcb86';b.fillRect(538,111,226,2)
  for(const j of [8,54,190]){
   b.fillStyle=slate;b.fillRect(538+j,0,10,394)
   b.fillStyle='#33607a';b.fillRect(538+j,0,3,394)
  }
  b.fillStyle='#05152191';b.fillRect(0,0,864,512)
  b.fillStyle='#03202f';b.fillRect(0,342,864,170)
  b.fillStyle='#092939';b.fillRect(0,370,864,142)
  b.fillStyle='#f9b06f';b.fillRect(13,50,264,4)
  const path=(p,fill,edge,width=1)=>{
   const shape=new Path2D(p)
   if(fill){c.fillStyle=fill;c.fill(shape)}
   if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(shape)}
  }
  const dot=(x,y,w,h,fill)=>{
   c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fill()
  }
  const skin=c.createLinearGradient(-115,120,110,220)
  skin.addColorStop(0,'#ffb379');skin.addColorStop(.28,'#d58458')
  skin.addColorStop(.73,'#b96547');skin.addColorStop(1,'#733747')
  const hair=c.createLinearGradient(-126,142,88,44)
  hair.addColorStop(0,'#98a7af');hair.addColorStop(.28,'#4c5072');hair.addColorStop(.86,'#292941');hair.addColorStop(1,'#161f37')
  c.lineCap='round'
  let prior=-1
  function picture(t,talking,mood){
   const frame=motion?Math.floor(t*22):0
   if(prior===frame)return
   prior=frame
   const words=motion&&talking,joy=mood==='happy',anxious=mood==='worried'||mood==='urgent'
   const rise=words?2*Math.sin(t*7):0
   const blink=motion?1-Math.max(0,1-Math.abs(t%3.61-2.13)*9):1
   const mouth=words?Math.abs(Math.sin(t*13.4))*(.48+.52*Math.cos(4.5*t)**2):0
   c.drawImage(background,0,0)
   c.save();c.translate(433,18)
   // Work jacket, high collar and reflective strips.
   path('M-282 520Q-261 413-204 397L-79 344L87 344L213 394Q268 417 289 520Z','#16606b',slate,6)
   path('M-274 514Q-253 419-202 401L-123 369L-163 462L-202 474L-213 520Z','#3c999c')
   path('M119 366L194 393L232 462L231 515L76 504Z','#0a3549')
   path('M-112 356L0 506L123 354L0 296Z','#0b1c2a')
   path('M-189 405L-168 394L-197 474L-217 479Z M192 390L215 402L237 481L217 470Z','#ffc183')
   path('M-70 258L71 256L78 364L8 419L-71 368Z','#9f523d')
   path('M-67 258L60 266L69 346L-13 377L-66 328Z','#65303b')
   path('M-5 476L-110 417L-145 313L-72 328L-7 423L69 338L143 321L114 417L1 480Z','#0c4253',slate,6)
   path('M-123 335L-76 352L-37 412L-100 374Z M120 340L76 363L25 418L108 375Z','#3a9298')
   path('M-9 438H7V501H-9Z',slate)
   c.save();c.translate(0,230+rise);c.rotate((anxious?-.043:.024)+.014*Math.sin(t*1.41));c.translate(0,-230)
   // Silver-streaked hair swept behind a station headset.
   dot(86,92,69,67,slate);dot(83,87,64,61,'#42435b')
   path('M38 43Q128-3 149 90Q115 26 38 43','#7a7a90')
   path('M-117 204C-187 39-77-7 7 11Q166 15 114 229L66 309L-86 276Z',hair,slate,5)
   for(const side of [-1,1]){
    dot(side*115,199,26,44,coalInk)
    dot(side*117,202,18,35,'#b36a4a')
    dot(side*115,245,8,11,lamp)
   }
   path('M-112 146Q-107 50-13 53Q77 50 103 142L99 211Q91 271 47 303Q24 325-14 324Q-39 322-68 290Q-103 254-108 213Z',skin,'#472838',4)
   path('M-110 142Q-108 60-7 55L-55 114L-89 135L-98 222L-106 192Z','#ffba7d')
   path('M45 95Q54 132 85 155L81 208L55 219L51 264L23 310Q89 284 99 208L103 142Z','#844042')
   path('M-118 174Q-169 38-41 27L22 24Q142 37 108 176Q75 150 54 74Q5 145-99 139L-108 182Z',hair)
   path('M-122 151Q-133 51-38 36Q-89 60-98 91Q-38 81 20 38Q-44 111-100 113Z','#8891a2')
   path('M-113 150Q-64 122-23 119Q-73 141-107 181Z','#8d8c99')
   path('M89 66Q123 104 104 158L89 126Z','#a2b3bb')
   path('M-109 109Q-21 77 30 33M-72 127Q13 105 53 60M68 74Q74 113 99 142',null,'#b7b2b5',2.4)
   path('M-143 184Q-150 38-50 13M118 91Q149 130 143 185',null,coalInk,15)
   path('M-146 180Q-153 38-53 12M122 91Q152 137 145 185',null,'#809aab',5)
   // A narrow nose shadow, a warm cheek highlight and a slightly
   // asymmetric gaze keep the face legible across receiver sizes.
   path('M-12 180Q-8 203-26 227L-9 238L10 233L-2 226Z','#974837')
   path('M-15 196L-28 226L-17 230Z','#ffc68c')
   path('M-22 235L-10 239L7 235M-75 221L-42 223M29 222L60 220',null,'#713937',2.6)
   for(const s of [-1,1]){
    c.save();c.translate(s<0?-54:40,188);c.scale(s,1)
    const concerned=anxious?9:0
    path('M-30 '+(-19-concerned)+' Q-3 -38 35 -19 Q8 -23 -25 '+(-12-concerned)+'Z','#402832')
    path('M-24 0Q-6 -19 25 -4Q14 15-24 0','#773439')
    c.save();c.scale(1,Math.max(.018,blink))
    path('M-24 0Q-4 -14 22 -2Q8 14-24 0','#ffdebe')
    dot(-2+s*2,-1,8.5,8.5,'#302436');dot(-2+s*2,0,4.2,5,coalInk);dot(-4+s*2,-3,2,2,'#fff6bb')
    c.restore()
    path('M-24 1Q-6 '+(-18*blink)+' 27 -3L30 -6',null,'#321f2a',3.3)
    path('M-13 12Q8 21 20 11M22 4L34 7',null,'#793e42',1.8)
    c.restore()
   }
   path('M-59 244Q-49 241-46 235M41 241Q52 250 51 262',null,'#924034',2.1)
   const top=263,bottom=top+4+mouth*13,lip=joy?254:anxious?268:262
   path('M-43 '+lip+' Q-31 261-18 257L-11 259L-4 257Q18 261 23 '+lip+' Q-9 '+(bottom+20)+'-43 '+lip,'#87323a')
   path('M-42 '+lip+' Q-15 '+(top-2)+' 22 '+lip+' Q-12 '+(bottom+6)+'-42 '+lip,'#391e30')
   if(mouth>.45)path('M-31 263Q-12 261 10 263Q-12 269-31 263','#ffddbf')
   path('M-19 '+(bottom+3)+'Q-13 '+(bottom+4)+'-4 '+(bottom+2),null,'#ee9879',2.5)
   // Headset and boom mic.
   for(const s of [-1,1]){
    const x=132*s
    dot(x,193,25,53,'#0b172a');dot(x+s*5,193,18,44,'#4f6878')
    dot(x+s*9,193,14,39,'#142638')
    c.fillStyle=lamp;c.fillRect(x+s*9-4,164,8,40)
   }
   path('M143 199Q136 282 55 281',null,coalInk,11)
   path('M145 199Q137 277 56 280',null,'#7699a4',3)
   dot(44,280,24,12,slate);dot(33,278,4,4,lamp)
   c.restore();c.restore()
   c.fillStyle='#ffe8c9';c.font='500 23px Plex';c.fillText('INCOMING',25,38)
   dot(821,30,7,7,lamp)
   for(let i=0;i<6;i++){
    c.fillStyle=lamp;c.fillRect(728+12*i,39-i*4,7,5+i*4)
   }
   c.fillStyle='#03111fe8';c.fillRect(0,413,864,99)
   c.fillStyle=lamp;c.font='700 51px Raj';c.fillText('NIA VENN',31,464)
   c.fillStyle='#e3f7ff';c.font='500 24px Plex';c.fillText('STATION RADIO',34,494)
   for(let i=0;i<42;i++){
    const h=4+(words?58:11)*(.5+.5*Math.sin(i*.72+t*7.8))*(.5+.5*Math.sin(i*1.39+t*26))
    c.fillStyle=i%6===0?'#ffe9c9':lamp
    c.fillRect(418+i*10,462-h*.5,5,h)
   }
   c.fillStyle='#83b6eb0d'
   for(let y=1;y<510;y+=5)c.fillRect(0,y,864,2)
   map.needsUpdate=true
  }
  unit.visible=false
  return {unit,picture}
 }

 // The receiver and the buried instruments share three recognisable
 // colours, marks and pitches. The words appear with Pip's translation.
 function towers(f,projector){
  const {group,box,panel,sprite}=f.w
  const root=f.marks=group(projector)
  const translated=[14,9,10].includes(f.id)
  const units=['TIDE','FIRE','STAR'].map((name,i)=>{
   const gate=group(root,(i-1)*.111,.036,0)
   const col=[0x86edf6,0xffbc68,0xa9ffb5][i],ink='#'+col.toString(16)
   box(gate,0,.076,0,.076,.152,.025,0x243945)
   for(const s of [-1,1]){
    box(gate,.039*s,.077,0,.016,.155,.016,steel,0,PI/4)
    box(gate,.039*s,.072,.012,.0015,.129,.001,col,0,0,0,true)
    for(let k=0;k<4;k++)box(gate,.039*s,.140+.003*k,.012,.004+k*.0015,.001,.001,col,0,0,0,true)
   }
   box(gate,0,.16,0,.079,.006,.02,col,0,0,0,true)
   const {map,c,mesh}=panel(gate,0,.074,.013,.069,.14,256,512)
   c.fillStyle='#061826';c.fillRect(0,0,256,512)
   c.fillStyle=c.strokeStyle=ink
   c.lineWidth=9;c.lineJoin='round'
   c.beginPath()
   if(i===0){
    c.arc(128,214,78,0,PI);c.fill()
    c.arc(128,214,78,PI,TAU)
   }else if(i===1){
    c.moveTo(128,126);c.lineTo(212,284);c.lineTo(44,284)
   }else{
    c.moveTo(128,116);c.lineTo(208,214);c.lineTo(128,312);c.lineTo(48,214)
   }
   c.closePath();c.stroke()
   for(let j=0;j<21;j++)c.fillRect(21+10.5*j,61,3,j%5?7:19)
   if(translated){
    c.font='600 55px Plex';c.textAlign='center'
    c.fillText(name,128,428,220)
   }else for(let j=0;j<29;j++){
    const h=7+47*Math.sin(j/28*PI)**2*Math.abs(Math.cos((j-14)*(.43+.31*i)))
    c.fillRect(27+j*7.1,408-h/2,4,h)
   }
   map.needsUpdate=true
   return {plate:mesh.material,light:sprite(gate,0,.162,.024,.196,col)}
  })
  return ()=>{
   const n=Math.min(2,Math.floor(f.age/.45)-1)
   units.forEach(({plate,light},i)=>{
    const power=motion&&i===n?Math.exp(-5*(f.age-.45*(i+1))):0
    plate.color.setScalar(i<=n||!motion?1:.31)
    light.material.opacity=.19+.78*power
   })
   if(n<0||f.note===n)return
   f.note=n
   if(audio?.state==='running'){
    const hz=[292,392,587][n]
    bend(hz,hz*1.003,.94,.037,.021)
    bend(hz*2.613,hz*2.607,.46,.014,.006)
   }
  }
 }

 // Pip projects the actual trade stops, including on a custom world.
 function deliverySlip(f,root){
  const {from,to,fee}=F.modules.story.freight()
  const {c,map}=f.w.panel(root,0,.119,0,.366,.20,900,492)
  c.fillStyle='#061725';c.fillRect(0,0,900,492)
  c.fillStyle='#103044';c.fillRect(0,0,900,90)
  c.fillStyle='#82efce';c.fillRect(40,38,42,14);c.fillRect(54,24,14,42)
  c.font='600 44px Plex';c.fillText('CLINIC RUN',107,61)
  c.fillStyle='#ffcb84';c.textAlign='right';c.fillText('+'+fee+' CR FEE',858,61)
  c.textAlign='left'
  c.fillStyle='#3e8392';c.fillRect(63,173,5,119)
  for(const [label,place,y,color] of [['BUY',from,172,'#8de6ff'],['SELL',to,292,'#94ffcf']]){
   c.fillStyle=color;c.beginPath();c.arc(65,y,13,0,TAU);c.fill()
   c.font='600 39px Plex';c.fillText(label,108,y+14)
   c.fillStyle='#f0fbff';c.font='600 54px Plex';c.fillText(place.name,259,y+18,596)
  }
  c.fillStyle='#29546c';c.fillRect(42,373,816,3)
  c.fillStyle='#9ae7ff';c.font='600 36px Plex'
  c.fillText('CARGO EXCHANGE   /   1 TANK OF COOLANT',42,446,816)
  map.needsUpdate=true
  const dot=f.w.sprite(root,-.157,.149,.003,.035,ice,.9)
  f.delivery=()=>{dot.position.y=.149-.049*(motion?ease(f.age/f.duration):1)}
 }
 // The far end of a transmission appears as a palm-sized projection.
 // A recording, a lamp, and a live reunion can be seen from any cockpit
 // or suit without moving the pilot to the sender's location.
 function transmitter(f){
  const {group,box,drum,bulb,sprite,panel}=f.w
  const base=f.projector=group(f.stage)
  const cyan=0x70effe,amber=0xffac54
  const root=f.evidence=group(base)
  if(f.id===1){deliverySlip(f,root);return}
  if(f.lines.some(l=>l[0]==='bells'))f.ring=towers(f,base)
  const trace=[2,4].includes(f.id)?f.trace=group(root):null
  if(trace){
   const {c,mesh,map}=panel(trace,0,.098,-.009,.357,.158,760,336)
   c.fillStyle='#061826';c.fillRect(0,0,760,336)
   c.fillStyle='#184153'
   for(let j=0;j<19;j++)c.fillRect(20+j*40,0,1.5,336)
   for(let j=0;j<9;j++)c.fillRect(0,8+j*40,760,1.5)
   c.fillStyle='#497587'
   for(let j=0;j<69;j++)c.fillRect(40+j*10,307,2,j%5?7:16)
   mesh.material.transparent=true;mesh.material.opacity=.87;mesh.material.depthWrite=false
   map.needsUpdate=true
  }
  const readout=trace?panel(trace,0,.193,-.009,.357,.033,704,72):
    panel(root,0,.011,.158,.326,.032,704,72)
  const c=readout.c
  c.fillStyle='#061826';c.fillRect(0,0,704,72)
  c.font='600 43px Plex';c.textAlign='center';c.fillStyle='#b9feff'
  const label={2:'MAYDAY    //    121.5 MHz',3:'FLIGHT CAMERA    //    RECOVERED',4:'LIGHTKEEPER    //    RESTORED',5:'RELAY    //    SYSTEM',6:'LIGHTKEEPER    //    LIVE',8:'HABITAT    //    01',9:'BEACON    //    01',13:'VENN    //    LIVE'}
  c.fillText(label[f.id]||title(f.id).toUpperCase(),352,50,665)
  readout.map.needsUpdate=true
  f.spin=group(base)
  for(const [r,w,col,p] of [[.155,.0016,cyan,0],[.15,.0005,cyan,0],[.135,.002,amber,1]]){
   const ring=new T.Mesh(new T.RingGeometry(r-w,r,96,1,0,p?PI*.67:TAU),new T.MeshBasicMaterial({color:col,side:T.DoubleSide}))
   ring.rotation.x=-PI/2;ring.position.y=.003
   ;(p?f.spin:base).add(ring)
  }
  for(let i=0;i<36;i++){
   const h=i*TAU/36
   box(base,.142*Math.sin(h),0,.142*Math.cos(h),.002,.002,i%3?.004:.01,ice,0,h,0,true)
  }
  f.pulse=sprite(root,0,.042,0,.52,f.id===9?gold:cyan,.46)
  if(f.id===17)f.memory=raincoat(f,root)
  if(f.id===14||f.id===18)f.memory=ocean(f,f.sea=group(root))
  if(f.id===5||f.id===16)f.chart=starChart(f,root)
  if(f.id===8||f.id===15)f.roofs=rooftops(f,root)
  if(spectacle.has(f.id)){
   const echo=f.echo=group(root,0,.128,0)
   echo.scale.setScalar(.119)
   f.echoEffect=apparition(f,echo)
  }
  if(trace){
   f.bars=[]
   for(let j=0;j<57;j++){
    const b=group(trace,(j-28)*.0053,.098,0)
    box(b,0,0,0,.0036,1,.0036,f.id===2?(j%3?0xff4036:amber):j>31?amber:cyan,0,0,0,true)
    f.bars.push(b)
   }
   for(const s of [-1,1])box(trace,s*.171,.099,0,.002,.083,.002,ice,0,0,0,true)
  }
  if(f.id===9){
   for(const s of [-1,1])for(let i=0;i<4;i++){
    const x=(.052+.022*i)*s,z=-.052+.039*Math.cos(i),h=.026+.026*(1+Math.sin(i*3.97+s))
    drum(root,x,h/2,z,.031,h,.031,0x366a88)
    bulb(root,x,h,z,.031,.023,.031,steel)
    box(root,x,h*.65,z+.015,.021,.005,.002,ice,0,0,0,true)
   }
   drum(root,0,.064,0,.023,.128,.023,steel)
   for(let i=0;i<4;i++)drum(root,0,.073+i*.013,0,.038,.007,.038,coal)
   for(const y of [.133,.221]){
    drum(root,0,y,0,.081,.013,.081,steel)
    drum(root,0,y+.008,0,.074,.003,.074,gold)
   }
   for(let i=0;i<6;i++)drum(root,.033*Math.sin(i*PI/3),.175,.033*Math.cos(i*PI/3),.003,.082,.003,coal)
   const light=f.lamp=new T.Mesh(new T.SphereGeometry(.027,26,16),new T.MeshBasicMaterial({color:0xffd797}))
   light.scale.y=1.36;light.position.y=.177
   root.add(light)
   f.pulse.position.set(0,.177,.024)
  }
  if(f.id===6||f.id===13){
   const feed=group(root)
   feed.scale.setScalar(.132)
   if(f.id===6)f.father=astronaut(f.w,feed,f.bot,'IVO VENN',0xf3b736)
   else f.family=[astronaut(f.w,feed,f.bot,'NIA VENN',0x328c92),astronaut(f.w,feed,f.bot,'IVO VENN',0xf3b736)]
   f.scan={value:0}
   const curtain=new T.Mesh(new T.CylinderGeometry(.156,.156,.286,96,1,true,PI*.49,PI*1.02),new T.ShaderMaterial({
    uniforms:{clock:f.scan},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
     #include <common>
     #include <logdepthbuf_pars_vertex>
     varying vec2 coord;
     void main(){
      coord=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      #include <logdepthbuf_vertex>
     }`,
    fragmentShader:`
     #include <common>
     #include <logdepthbuf_pars_fragment>
     varying vec2 coord;
     uniform float clock;
     void main(){
      #include <logdepthbuf_fragment>
      float bars=.5+.5*sin(coord.y*480.+clock*18.);
      float edge=pow(abs(coord.y-.5)*2.,12.);
      gl_FragColor=vec4(.18,.73,1.,.07+.067*bars+.34*edge);
     }`
   }))
   curtain.position.y=.143;root.add(curtain)
  }
 }
 function updateRelay(f,view,phase,t){
  if(!f.projector)return
  const {index,id,projector}=f
  projector.visible=!!phase
  if(!phase)return
  projector.scale.setScalar(phase)
  projector.position.set(f.seated?-.201:.201,1.336,.571)
  projector.rotation.y=f.seated?.368:-.21
  if(f.delivery){f.delivery();return}
  f.spin.rotation.y=-t*.8
  if(f.ring){
   f.marks.visible=view==='bells'
   f.evidence.visible=!f.marks.visible
   if(f.marks.visible){f.ring();return}
  }
  const reveal=index||!motion?1:ease(f.age/f.duration)
  if(f.sea)f.sea.visible=view==='ocean'
  if(f.memory)f.memory(t)
  if(f.echo){
   f.echo.visible=id===3||!['chart','village','reel','wave','ocean'].includes(view)
   if(f.trace)f.trace.visible=!f.echo.visible
   f.echoEffect(t,reveal,1)
  }
  if(f.chart)f.chart(t,reveal,view==='chart'||view==='reel')
  if(f.roofs)f.roofs(t,reveal,view==='village'||view==='lamps')
  if(f.scan)f.scan.value=t
  if(f.father){
   f.father.actor.rotation.y=.176*Math.sin(t*1.41)
   f.father.pose(t,!!F.getLine(),-.14,.59,.65+.21*Math.cos(t*2))
  }
  if(f.bars){
   const signal=!!F.getLine()
   for(const [j,b] of f.bars.entries()){
    b.scale.y=.004+(.04+(signal?.099:0))*(.5+.5*Math.sin(j*1.26+t*17))*(.5+.5*Math.cos(t*7+j*.37))
   }
   f.pulse.material.opacity=.32+.082*Math.cos(t*9)
  }
  if(id===9){
   const power=index?1:ease((f.age-.52)/1.22)
   f.lamp.material.color.setRGB(1,.62,.22).multiplyScalar(.024+power)
   f.pulse.material.opacity=power*(.81+.08*Math.sin(4*t))
  }
  if(f.family){
   const p=ease(f.age/f.duration),speaker=f.lines[index][1]
   const walk=index===1?ease((p-.14)*1.24):index>1?1:0
   const hug=index===2?ease(p*2.76):index>2?1:0
   for(const [i,a] of f.family.entries()){
    const s=i===0?-1:1
    a.actor.position.set(s*(.86-.47*walk-.185*hug),0,.142*s*hug)
    a.actor.rotation.y=-s*(1.16+.38*hug)
    a.actor.scale.setScalar(i===0?.978:1.04)
    a.pose(t,Number(speaker===(i===0?'Nia Venn':'Ivo Venn')),.12*-s,.28+.52*hug,0,index===1&&motion?Math.sin(PI*walk):0,hug)
   }
  }
 }
 // A pulse travels along the plotted route, lighting each actual world
 // in turn. Use a schematic spiral so close orbits remain distinguishable.
 function starChart(f,parent){
  const {group,sprite,box,bulb}=f.w
  const chart=group(parent,0,.116,0),bodies=[],paths=[]
  const center=V()
  bulb(chart,0,0,0,.028,.028,.028,0xffdb9a,0,0,0,true)
  sprite(chart,0,0,0,.178,gold,.99)
  let prev=center
  for(const [i,p] of planets.entries()){
   const r=.055+.114*(i+1)/planets.length,a=i*2.39
   const location=V(r*Math.sin(a),.024*Math.sin(i+.4),r*Math.cos(a))
   const body=group(chart,...location.toArray())
   const color=[0x3aa6da,0xc57850,0x92d6f9,0xac8cb8][p.type]
   const size=.018+clamp(p.radius/6e8,.0,.011)
   bulb(body,0,0,0,size,size,size,color)
   const light=sprite(body,0,0,0,.063,color,.83)
   if(f.id===16){
    for(let j=0;j<3;j++){
     const loop=new T.Mesh(new T.RingGeometry(size*.82,size*.864,54),new T.MeshBasicMaterial({side:T.DoubleSide,color:j===0?0xffbe6e:ice,transparent:true,opacity:.8}))
     loop.rotation.set(.33+j*.28,TAU*j/3,0)
     body.add(loop)
    }
   }
   bodies.push({body,light})
   const ring=new T.Mesh(new T.RingGeometry(r-.00057,r,128),new T.MeshBasicMaterial({color:0x73c6ff,side:T.DoubleSide,transparent:true,opacity:.43,depthWrite:false}))
   ring.position.y=location.y
   ring.rotation.x=PI/2;chart.add(ring)
   const start=f.id===16?prev:center,end=location
   const arc=u=>start.clone().lerp(end,u).addScaledVector(up,.047*Math.sin(PI*u))
   const path=[]
   for(let j=0;j<=32;j++)path.push(arc(j/32))
   const strand=new T.Line(new T.BufferGeometry().setFromPoints(path),new T.LineBasicMaterial({color:ice,transparent:true,opacity:.86}))
   chart.add(strand)
   const node=group(chart)
   box(node,0,0,0,.004,.004,.004,gold,0,0,0,true)
   sprite(node,0,0,0,.032,gold,.77)
   paths.push({strand,node,arc});prev=location
  }
  chart.rotation.x=.446
  return function(t,p,show){
   chart.visible=show
   chart.rotation.y=t*.27
   for(const [i,b] of bodies.entries()){
    const glow=ease(p*1.8-i/bodies.length)
    b.light.material.opacity=.13+.87*glow
    b.body.scale.setScalar(.41+.59*glow)
    const {strand,node,arc}=paths[i]
    strand.geometry.setDrawRange(0,Math.round(glow*33))
    node.position.copy(arc((.47*t+i*.236)%1*glow))
   }
  }
 }
 function rooftops(f,parent){
  const {group,sprite,box,bulb,drum}=f.w
  const village=group(parent),houses=[]
  const rng=F.rng('the-tide/roofs')
  for(let i=0;i<17;i++){
   const h=i?.047+rng()*.062:.165
   const r=i>6?.112:i?.061:0,a=i>6?TAU*i/10:TAU*i/6
   const house=group(village,Math.cos(a)*r,0,Math.sin(a)*r)
   const windows=group(house)
   drum(house,0,h*.5,0,.044,h,.044,0x31648c)
   bulb(house,0,h,0,.045,.023,.045,0x97bcc0)
   for(let j=0;j<7;j++){
    const angle=TAU*j/7
    for(let k=0;k<2;k++){
     box(windows,.022*Math.cos(angle),h-.011-k*.011,.022*Math.sin(angle),.003,.006,.011,rng()>.3?0xffcc75:ice,0,-angle,0,true)
    }
   }
   for(const y of [h-.002,h-.031])drum(house,0,y,0,.046,.003,.046,steel)
   houses.push({house,windows})
  }
  drum(village,0,.203,0,.002,.07,.002,steel)
  sprite(village,0,.238,0,.081,gold,.98)
  box(village,0,.238,0,.006,.006,.006,gold,0,0,0,true)
  return function(t,p,show){
   village.visible=show
   village.rotation.y=t*.134
   for(const [i,b] of houses.entries()){
    const k=ease(p*1.87-i/houses.length)
    b.house.scale.y=.25+.75*k;b.windows.visible=k>.55&&(f.id!==15||f.savedCity)
   }
  }
 }
 // The Tide is a physical object in the same scene as the ship. Its
 // interference front, pupil and tidal caustics share one glassy material.
 // It sits beyond the local vessels and can be occluded by them, by a
 // mountain, or by the cockpit frame. A suit inside can see a miniature.
 function apparition(f,parent){
  const {group,sprite,box}=f.w
  const root=group(parent),id=f.id===4?14:f.id
  const clock={value:0},rise={value:0},strength={value:1}
  const aura=new T.Mesh(new T.PlaneGeometry(3.9,2.4),new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,
   uniforms:{clock,rise,strength,kind:{value:id}},
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec2 plane;
    void main(){
     plane=position.xy;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec2 plane;
    uniform float clock,rise,strength,kind;
    float hash(vec2 p){
     vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
     q+=dot(q,q.yzx+33.33);
     return fract((q.x+q.y)*q.z);
    }
    float grain(vec2 x){
     vec2 b=floor(x),u=fract(x);
     u=u*u*(3.-2.*u);
     return mix(mix(hash(b),hash(b+vec2(1.,0.)),u.x),mix(hash(b+vec2(0.,1.)),hash(b+1.),u.x),u.y);
    }
    float folds(vec2 p){
     float n=0.,amp=.54;
     for(int i=0;i<5;i++){
      n+=amp*grain(p);
      p=mat2(1.81,1.06,-1.06,1.81)*p+5.;amp*=.505;
     }
     return n;
    }
    float ray(float d,float w){return exp(-abs(d)*w);}
    void main(){
     #include <logdepthbuf_fragment>
     vec2 uv=plane;
     float r=length(uv),a=atan(uv.y,uv.x),t=clock;
     float n=folds(uv*vec2(3.8,5.7)-t*.073);
     vec3 haze=vec3(.215,.51,1.),gold=vec3(1.,.55,.18),teal=vec3(.11,.91,.89);
     vec3 light=vec3(0.);
     float shadow=0.;
     if(kind==7.||kind==15.){
      // A thunderhead hits the prow. Its filaments advance at different
      // speeds and each fine electrical branch follows the same front.
      float x=uv.x+.32*uv.y;
      float y=uv.y-.16*uv.x;
      float ridge=.43*(folds(vec2(x*3.1-t*.27,t*.134))-.5);
      float d=y+ridge+(.15+.49*(rise-.43));
      vec3 ink=kind==7.?vec3(.19,.62,1.):vec3(.67,.14,.23);
      float current=folds(vec2(x*2.,d*9.+t*.73));
      light+=ink*ray(d,4.)*(.44+current*1.6);
      light+=vec3(1.,.94,.76)*ray(d,67.)*(.42+.88*n);
      light+=gold*ray(d+.04,11.)*pow(n,2.)*1.6;
      for(int i=0;i<4;i++){
       float k=float(i);
       float path=d+(.13+.05*k)*(folds(vec2(x*10.+k*8.6,t*.83+k))-.32);
       light+=mix(ink,vec3(1.),.7)*ray(path,410.)*(.83+.41*sin(11.*x+t*1.7+k));
      }
      if(kind==15.){
       shadow=.995*smoothstep(-.05,.05,d);
       light*=1.-.94*smoothstep(.01,.17,d);
      }
     }else if(kind==3.){
      float y=uv.y+.23*sin(uv.x*2.+t*.12);
      float veil=folds(vec2(uv.x*12.+t*.41,y*.84));
      light+=mix(haze,teal,n)*ray(y,2.9)*(.54+pow(veil,3.)*6.);
      light+=vec3(.64,.86,1.)*ray(y-.1,7.)*(.22+.84*n);
     }else{
      float rim=kind==10.?.33+.39*rise:kind==14.?.53:.625;
      float d=r-rim;
      vec3 ink=kind==10.?vec3(.87,.194,.325):kind==12.?gold:kind==14.?teal:vec3(.24,.57,1.);
      float stripe=folds(vec2(uv*4.+uv/max(r,.001)*6.-t*.1));
      float flare=.37+1.86*pow(2.*abs(stripe-.45),2.);
      float tide=ray(d+.072*(n-.52),10.);
      light+=ink*(tide*(.64+stripe)+ray(d,123.)*1.43+ray(d,4.)*.24)*flare;
      light+=vec3(.63,.9,1.)*(ray(d-.055,257.)+.68*ray(d+.12,355.));
      float ribs=pow(abs(cos(a*35.-t*.18)),13.);
      light+=ink*ray(d-.087,32.)*ribs*1.6;
      if(kind==10.){
       shadow=.998*(1.-smoothstep(-.064,.0,d));
       light*=smoothstep(-.073,-.005,d);
       light+=ink*ray(uv.y-.39*uv.x,45.)*ray(d,7.);
      }else if(kind==14.){
       float opening=.024+.91*rise;
       float lid=abs(uv.y)-opening*(.343-.42*uv.x*uv.x);
       shadow=.96*(1.-smoothstep(-.055,.0,d));
       float iris=r-.17;
       float veins=pow(abs(sin(72.*a+4.*n)),7.);
       vec3 core=teal*(ray(iris,5.)*(.58+veins)*stripe+ray(iris,57.));
       core+=vec3(1.,.82,.38)*ray(iris+.025,224.);
       core*=smoothstep(.082,.143,r);
       core+=vec3(.61,.96,1.)*ray(length(uv-vec2(-.076,.105)),59.);
       light+=core*(1.-smoothstep(-.015,.01,lid));
       light+=vec3(.53,.82,1.)*ray(lid,120.)*(1.-smoothstep(.59,.98,abs(uv.x)));
      }else{
       light+=vec3(.76,.97,1.)*(ray(r,12.)+.22*ray(uv.x,92.)*ray(uv.y,2.));
       for(int i=0;i<3;i++){
        float k=float(i);
        float wave=r-.17*fract(.32*t+k*.333)-.19;
        light+=ink*ray(wave,98.)*.42;
       }
       light+=mix(ink,haze,stripe)*ray(r-.297,7.)*n*.57;
      }
     }
     float fade=(1.-smoothstep(.86,1.2,abs(uv.y)))*(1.-smoothstep(1.25,1.91,abs(uv.x)));
     float amount=clamp(max(max(light.r,light.g),light.b)*1.24+shadow,0.,1.);
     gl_FragColor=vec4(min(light/max(.24,amount),vec3(1.)),amount*fade*strength);
    }`
  }))
  aura.renderOrder=1;root.add(aura)
  const wheel=group(root),hulls=[],eyes=[],lattice=group(root)
  const rng=F.rng('the-tide/'+id)
  if([10,12,14,16].includes(id)){
   // Three interlocking sickles, each with a dark rim and a pip of light.
   // Their spacing recurs in the chamber map and the final reply.
   for(let j=0;j<3;j++){
    const offset=j*TAU/3,r=.768
    for(const [w,col] of [[.023,0x102335],[.0024,j===1?gold:ice]]){
     const track=new T.Mesh(new T.TorusGeometry(r,w,8,90,1.581),new T.MeshBasicMaterial({color:col}))
     track.rotation.z=offset
     track.position.z=w<.01?.063:.032;wheel.add(track)
    }
    for(let i=0;i<14;i++){
     const a=offset+.117*i
     const width=.014+.01*(i%3)
     box(wheel,r*Math.cos(a),r*Math.sin(a),.045,.07,width,.037,0x304a65,0,0,a)
     if(!(i%3))box(wheel,.81*Math.cos(a),.81*Math.sin(a),.065,.044,.008,.024,gold,0,0,a,true)
    }
    const a=offset-.27
    sprite(wheel,.763*Math.cos(a),.763*Math.sin(a),.08,.38,ice,.69)
    box(wheel,.763*Math.cos(a),.763*Math.sin(a),.083,.076,.076,.013,ice,0,0,a+PI*.25,true)
   }
  }
  if(id===3){
   // The three witnesses are tall, empty carapaces. No human silhouettes.
   for(let i=-1;i<=1;i++){
    const w=group(root,.64*i,.2-.135*Math.abs(i),.04)
    const obsidian=0x060d1b
    w.scale.setScalar(i?.76:1)
    for(const s of [-1,1]){
     box(w,s*.14,.06,0,.048,.58,.08,obsidian,0,0,-s*.43,true)
     box(w,s*.193,.317,0,.037,.353,.054,obsidian,0,0,s*.57,true)
     box(w,s*.11,-.146,0,.029,.475,.062,obsidian,0,0,-s*.19,true)
     box(w,s*.122,.195,.04,.021,.243,.027,obsidian,0,0,s*.62,true)
    }
    box(w,0,.118,0,.116,.438,.057,obsidian,0,0,0,true)
    box(w,0,.289,0,.17,.17,.12,obsidian,0,0,.785,true)
    const aperture=group(w,0,.289,.076)
    box(aperture,0,0,0,.122,.011,.012,gold,0,0,0,true)
    sprite(aperture,0,0,.02,.264,gold,.5)
    eyes.push(aperture)
   }
   for(let i=0;i<12;i++){
    const liner=group(root)
    hulls.push(liner)
    box(liner,0,0,0,.059,.03,.107,steel)
    box(liner,0,0,.01,.192,.009,.033,coal)
    for(const s of [-1,1]){
     box(liner,.061*s,0,.009,.02,.02,.072,coal)
     box(liner,.061*s,0,.047,.015,.013,.008,ice,0,0,0,true)
     sprite(liner,.061*s,0,.054,.083,ice,.85)
    }
   }
  }
  if(id===16||id===12){
   const lines=[]
   const span=id===12?.93:1.04
   const pt=(i,r,z)=>V(r*Math.cos(i),r*Math.sin(i),z)
   const strands=id===12?3:12
   for(let i=0;i<strands;i++){
    const phase=i*TAU/strands
    let prev=pt(phase,.16,.11)
    for(let j=1;j<=80;j++){
     const u=j/80,d=u*PI*2
     const r=span*(.16+.69*Math.sin(PI*u))
     const p=pt(phase+d*.38,r,.24*Math.sin(d)+.21)
     lines.push(prev,p)
     if(id===16&&j%10===0){
      lines.push(p,pt(phase+d*.38+TAU/strands,r,p.z))
      box(lattice,p.x,p.y,p.z,.019,.019,.019,j%20?ice:gold,0,0,phase,true)
     }
     prev=p
    }
   }
   lattice.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(lines),new T.LineBasicMaterial({color:ice,transparent:true,opacity:.83})))
  }
  if(id===16){
   // Thousands of pinpricks follow the lattice out of the aperture. Each
   // stream has a different orbital plane and drifts towards the lens.
   const lights=[],paths=new T.BufferGeometry()
   for(let i=0;i<2140;i++)lights.push(i%12,rng(),rng())
   paths.setAttribute('position',new T.Float32BufferAttribute(lights,3))
   const procession=new T.Points(paths,new T.ShaderMaterial({
    uniforms:{clock,rise},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
     #include <common>
     #include <logdepthbuf_pars_vertex>
     uniform float clock,rise;
     varying float power,colour;
     void main(){
      float lane=position.x;
      float slip=position.z;
      float u=fract(position.y+clock*(.062+.017*slip));
      float a=lane*.52359878+u*.932+(slip-.5)*.084;
      float r=rise*(.061+u*u*1.52);
      vec3 p=vec3(cos(a)*r,sin(a)*r*.58,.07+u*u*.62);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=1.+u*(3.+7.*pow(slip,7.));
      power=rise*min(1.,u*4.)*(1.-smoothstep(.77,1.,u));
      colour=slip;
      #include <logdepthbuf_vertex>
     }`,
    fragmentShader:`
     #include <common>
     #include <logdepthbuf_pars_fragment>
     varying float power,colour;
     void main(){
      #include <logdepthbuf_fragment>
      vec2 p=gl_PointCoord-.5;
      float shine=exp(-19.*dot(p,p));
      gl_FragColor=vec4(mix(vec3(.43,.88,1.),vec3(1.,.75,.41),step(.74,colour)),shine*power);
     }`
   }))
   procession.frustumCulled=false
   root.add(procession)
  }
  const scatter=new T.BufferGeometry(),dots=[]
  for(let i=0;i<900;i++){
   const a=rng()*TAU,r=(.161+rng())**.87
   dots.push(r*Math.cos(a),r*Math.sin(a)*(id===7?.31:.85),rng()*.7-.25)
  }
  scatter.setAttribute('position',new T.Float32BufferAttribute(dots,3))
  const dust=new T.Points(scatter,new T.PointsMaterial({color:id===10?0xffbe6f:0xd9fcff,size:1.72,sizeAttenuation:false}))
  root.add(dust)
  return function(t,p,alpha){
   clock.value=t;rise.value=p;strength.value=alpha
   wheel.rotation.z=t*.106
   lattice.rotation.z=-t*.124
   lattice.scale.setScalar(.12+.88*p)
   dust.rotation.z=-t*.048
   dust.scale.setScalar(id===10?1.12-1.09*p:.81+.19*p)
   for(const [i,lid] of eyes.entries())lid.scale.y=.014+.986*ease(Math.abs(Math.cos(t*1.14+i*1.68))*3.6)
   for(const [i,h] of hulls.entries()){
    const s=i%2?1:-1,k=(i/2)|0
    h.position.set((.123+k*.174)*s,.032-k*.071-.13*p,.2+.053*k)
    h.rotation.set(-.19,.416*s,.25*s)
    h.scale.setScalar(.45+.126*k)
   }
  }
 }
 const distanceShots=new Set(['beyond','witness','horizon'])
 const inserts=new Set(['relay','wave','lamp','family','embrace','visage','chart','portrait','village','constellation','iris','memory','ocean','bells'])
 function skyEffect(f){
  // Use the physical horizon. A camera inside the airlock, passage or
  // wreck views the incoming transmission on a projector instead.
  const exposed=f.seated||mode==='field'||mode==='wild'||mode==='deck'&&walker.z<29
  if(!exposed)return
  const root=f.w.group(f.stage),s=f.seated?1:-1
  const high=alt<1500||dock
  const forward=V(f.seated?(f.id===14?.044:-.061):.067,high?.36:.181,s)
  if(alt<1500){
   const n=pos.clone().sub(nearWorld.pos).normalize().applyQuaternion(f.basis.clone().invert())
   if(n.dot(forward)<.15)forward.addScaledVector(n,.22-n.dot(forward))
  }
  // Bind the incoming light to the actual relay on first contact. The
  // centre can be well off the nose when the pilot was tracing a side
  // instrument or made an evasive burn before the conversation.
  const relays=F.modules.relays,i=f.id-14
  const active=f.seated&&!dock&&i>=0&&i<3&&relays?.done?.(i)
  const signal=active&&relays.focus?.(i)
  let distance=high?1470:2920
  if(signal&&signal.distanceTo(f.origin)<6800){
   const relative=signal.clone().sub(f.origin).applyQuaternion(f.basis.clone().invert())
   if(relative.length()>650){
    distance=Math.max(relative.length()*.57,relative.length()-632)
    forward.copy(relative)
    f.localRelay=true
   }
  }
  forward.normalize()
  f.direction=forward
  root.position.copy(forward).multiplyScalar(distance)
  root.quaternion.copy(aim(forward))
  const radius=f.id===7||f.id===15?.529:f.id===14?.369:.319
  root.scale.setScalar(distance*radius)
  const effect=apparition(f,root)
  f.worldEffect=(t,p,alpha)=>{
   root.visible=alpha>.001
   if(root.visible)effect(t,p,alpha)
  }
 }
 function vista(f,view,move){
  const u=f.direction
  if(f.seated){
   // Cut from behind the pilot to a flyby so the hull gives the
   // phenomenon a readable foothold in space.
   if(view==='witness'&&(!f.localRelay||u.z>.962)){
    const lens=V(-.529-.059*move,1.772+.039*move,-.926+.216*move)
    const aim=lens.clone().addScaledVector(u,4)
    aim.x+=.43;aim.y-=.385
    frame(f,lens,aim,55)
    return
   }
   f.outside=true
   const overPad=dock||nearPort.pos.distanceToSquared(pos)<95**2
   const n=fleet[tier].size,broad=view==='horizon'
   const side=broad||f.id===14?-1:1,dist=(f.id===16?39+10*n:32+9*n)*(1-.097*move)
   const lens=V(side*(broad?4.7+3.1*move:10-5*move),3.12+1.15*(1-move),-dist)
   if(overPad){
    lens.x*=1.43;lens.z=-19-n
    lens.y=3.64
   }
   const target=lens.clone().addScaledVector(f.localRelay?V(0,0,1):u,35)
   target.x-=lens.x*.31
   target.y-=overPad?4.8:3.54
   if(f.localRelay){
    const orient=aim(u).multiply(Q().setFromAxisAngle(up,PI))
    const pivot=V(0,.92,-3.8-2*n)
    for(const v of [lens,target])v.sub(pivot).applyQuaternion(orient).add(pivot)
   }
   frame(f,lens,target,overPad?54:broad||f.id===16?48:42)
  }else{
   const distance=Math.min(f.range,view==='witness'?1.61:3.16+.63*move)
   const lens=V(-.18,1.118+.137*move,distance)
   const target=lens.clone().addScaledVector(u,distance)
   target.x+=.368
   target.y-=.042
   frame(f,lens,target,49)
  }
 }
 function tideEffect(f,view,move,t){
  const {id,index}=f
  const contact=distanceShots.has(view)
  const p=index?1:move
  const swell=id===4&&index===5?move:p
  const closing=(index===f.lines.length-1)
  const strength=closing?1-ease((move-.74)/.26):1
  if(f.worldEffect)f.worldEffect(t,motion?swell:.89,id===4&&index<5?0:strength)
  if(contact&&!f.worldEffect)view=index===0||view==='witness'?'return':'iris'
  if(!f.location&&view==='site')view='arrival'
  if(!f.location&&view==='clue')view='face'
  f.hero.actor.visible=f.bot.shell.visible=view!=='clue'
  if(view==='over'&&!f.seated)view='duo'
  // Colour changes are on the letterbox only. They never touch a saved
  // exposure, the sun, the instrument canvas, or the user's motion setting.
  let shade=0
  if(id===2)shade=(.16+.39*Math.sin(PI*move))*(index<3?1:.21)
  if(id===7&&contact)shade=.24+.27*Math.sin(PI*move)
  if(id===15&&index<2)shade=(index?.91-.72*move:.84*move)
  if(id===10)shade=(.24+.3*p)*strength
  if(id===16)shade=(.36+.32*p)*strength
  f.veil.style.opacity=shade
  return view
 }
 function resonance(id,index){
  if(audio?.state!=='running')return
  const low=id===15||id===2||id===10
  if(!index){
   if(id===17){bend(392,391,.82,.025);bend(587,583,1.31,.019,.084,.18)}
   if(id===18){
    // A slowly rising pair of harmonics in the drowned instrument.
    bend(116,198,2.38,.064,.681)
    bend(231,399,2.17,.029,.546)
    bend(289,186,1.57,.026,.29,.514)
   }
   if(id===2){bend(412,344,.46,.035);bend(406,327,.51,.027);return}
   if(id===9){
    for(const [i,hz] of [292,392,587].entries())bend(hz,hz*1.004,1.07,.024,.065,i*.31)
   }
   if(spectacle.has(id)){
    const a=low?55:id===16?98:73.416
    for(const [i,k] of [1,1.501,2,2.994,4.007].entries()){
     bend(a*k*(low?1.57:.84),a*k,2.36,.083/(1+.69*i),.262+i*.094)
    }
   }
  }
  if(index===1&&id===15){
   bend(144,31,1.2,.15,.039)
   bend(67,36,1.58,.08,.23)
  }
  if((id===14||id===16||id===12)&&index<3){
   const root=[292,392,587][index]
   for(const [i,k] of [1,1.498,2.002].entries())bend(root*k,root*k*1.003,1.47,.026,.13,i*.163)
  }
 }
 // Candidate sight lines use the same metre-scale walk bounds as the game.
 // The actor stays on the exact step where the conversation began. We only
 // choose which side is clear for Pip, and how far the lens can pull back.
 function blocking(f){
  const origin=f.origin,base=f.basis
  origin.copy(f.seated?ship.seat:walker)
  if(mode==='wild'&&swimming)origin.y-=.87
  origin.y-=1.65
  origin.applyQuaternion(rot).add(pos)
  if(f.seated){
   base.copy(rot).multiply(Q().setFromAxisAngle(up,PI))
   return
  }
  if(mode==='eva'){
   base.copy(camera.quaternion).multiply(Q().setFromAxisAngle(up,PI))
   f.range=1.34
   return
  }
  const cabin=mode==='ship'||mode==='seat'
  const hall=mode==='deck'&&walker.z>33
  const residents=dock?.model?.residents||[]
  function clear(x,z){
   if(cabin)return ship.walk(x,z)
   if(mode==='deck'){
    if(!dock.model.walk(x,z)||ship.obstructs(x,z))return false
    for(const r of residents){
     const p=r.actor.position
     if((x-p.x)**2+(z-p.z)**2<.34**2)return false
    }
   }
   if(mode==='wild'||mode==='field'){
    if(ship.obstructs(x,z)||F.veto('canWalk',x,z))return false
    if(mode==='field')return cosmos.openGround(x,z,walker.x,walker.z)
   }
   return true
  }
  let best=-Infinity,angle=yaw+PI
  for(let i=0;i<20;i++){
   const a=yaw+PI+i*TAU/20
   const c=Math.cos(a),s=Math.sin(a)
   const free=(x,z)=>clear(walker.x+c*x+s*z,walker.z+c*z-s*x)
   const end=cabin||hall?2.36:4.26
   let length=.25
   while(length<end&&free(0,length))length+=.17
   let score=Math.min(length,1.52)*3+length*.32+.54*Math.cos(a-yaw-PI)
   for(const [x,z] of [[.52,.36],[.21,.58],[.25,1.04],[-.17,.92]])if(free(x,z))score+=2
   if(score>best){best=score;angle=a;f.range=Math.max(.76,length-.13)}
  }
  base.copy(rot).multiply(Q().setFromAxisAngle(up,angle))
 }
 function frame(f,from,look,fov){
  const q=f.basis
  camera.quaternion.copy(q).multiply(aim(look.sub(from)))
  camera.aspect=W/H
  camera.fov=2*Math.atan(Math.tan(fov*PI/360)*Math.max(1,1.48/camera.aspect))*180/PI
  camera.updateProjectionMatrix()
  eye.copy(from).applyQuaternion(q).add(f.origin)
  f.stage.quaternion.copy(q)
  f.stage.position.copy(from).negate().applyQuaternion(q)
 }
 function establish(f,p){
  // Use the live hull, livery, plume and berth, with room for the wings.
  // The lens clears the ground before the dolly reaches the end of its arc.
  const size=fleet[tier].size
  const apron=dock||nearPort.pos.distanceToSquared(pos)<95**2
  const radius=(24+6*size)*(1.12-.185*p),sweep=apron?2.07+.32*p:.676-.323*p
  const pivot=V(0,2.1,3.8+2*size)
  const point=V(radius*Math.sin(sweep),radius*(apron?.25-.129*p:.34-.141*p),radius*Math.cos(sweep)).add(pivot)
  if(alt<150&&(!dock||dock.ground)){
   const above=point.clone().applyQuaternion(rot).add(pos).sub(nearWorld.pos)
   const h=above.length()-nearWorld.radius
   above.normalize()
   const raise=Math.max(0,levelAt(nearWorld,above)+1.4-h)
   point.addScaledVector(above.applyQuaternion(rot.clone().invert()),raise)
  }
  const relative=v=>v.sub(ship.seat).addScaledVector(up,1.65).applyAxisAngle(up,PI)
  frame(f,relative(point),relative(pivot),38.5)
 }
 function compose(f,view,move){
  const {seated,bot}=f
  f.outside=false
  if(view==='nia'){
   const unit=f.video.unit,side=seated?-1:1
   const near=f.lines[f.index-1]?.[1]==='Nia Venn'
   // In the cockpit the feed hovers above the instrument panel. Look
   // forward from inside the helmet so the pilot’s seat stays behind us.
   const z=seated?.805:Math.min(.52,f.range-.615)
   unit.position.set(seated?.086:.165,seated?1.67:1.519,z)
   unit.rotation.set(-.018,(seated?PI:0)-side*(near?.16:.26),0)
   const eyeOffset=V(side*(near?-.092+.102*move:.134-.084*move),.031-.044*move,(near?.598:.676)-.038*move)
   const lens=unit.position.clone().add(eyeOffset.applyQuaternion(unit.quaternion))
   const focus=unit.position.clone().addScaledVector(up,-.028)
   frame(f,lens,focus,40)
   return
  }
  if(view==='site'||view==='clue'){fieldLens(f,view,move);return}
  if(distanceShots.has(view)){vista(f,view,move);return}
  const wide=['arrival','end'].includes(view)
  f.outside=wide&&seated
  if(f.outside){establish(f,view==='arrival'?move:1-move);return}
  const side=seated?-1:1
  const pip=bot.shell.position.clone().addScaledVector(up,.144)
  const lens=V(),target=V()
  let angle=39,travel=.065
  if(wide){
   const distance=mix(1.41,Math.max(f.range,1.5),view==='end'?move:1-move)
   lens.set(.062+.14*move,1.32+.41*move,distance)
   target.set(.196,1.46-distance*.113,.15)
   angle=43;travel=0
  }else if(view==='over'&&seated){
   // Starboard glass, instrument brow and the exchange beyond them.
   lens.set(-.706-.16*move,1.943,-.86+.265*move)
   target.set(-.244,1.564,1.016);angle=52;travel=.04
  }else if(view==='pip'||view==='listen'){
   const close=view==='listen'
   lens.copy(pip).add(V(-side*(close?.624:.74),close?.078:.05,close?.079:seated?-.279:.25))
   if(seated&&view==='pip'&&f.id===1){
    lens.set(-.071,1.683,.334)
    if(move>.3)lens.x+=.151*ease((move-.3)/.7)
   }
   target.copy(pip).addScaledVector(up,-.011)
   angle=close?34:37
  }else if(view==='face'){
   lens.set(side*(seated?.286:.618),1.685,seated?1.048:.928)
   target.set(side*.038,1.58,.075)
   angle=39;travel=.061
  }else if(inserts.has(view)){
   const obj=f.projector,close=view==='embrace',memory=view==='ocean'||view==='memory',s=seated?1:-1
   const offset=V(s*(close?.04:.119)*(1-move),close?.175:.206,close?.476:memory?.562:.506).applyAxisAngle(up,obj.rotation.y)
   lens.copy(obj.position).add(offset)
   target.copy(obj.position).addScaledVector(up,close?.163:view==='family'||view==='portrait'?.145:.119)
   angle=close?32:memory?42:38;travel=close?.026:memory?.046:.072
  }else if(['touch','hand','pledge'].includes(view)){
   const near=view==='touch'
   if(seated)lens.set(near?.433:.698,near?1.501:1.75,near?.942:1.022)
   else lens.set(near?.079:.042,near?1.411:1.683,near?1.423:1.612)
   target.set(side*.086,near?1.527:1.475,.327)
   angle=42
   if(view==='pledge'){lens.y-=.165;travel=-.036}
  }else{
   if(seated)lens.set(.688,view==='lantern'?1.368:1.766,1.054)
   else lens.set(.396,view==='lantern'?1.257:1.741,1.885)
   target.set(side*.254,1.488,.277)
   angle=seated?44:38
  }
  if(!seated){
   // Tight aisles keep the same framing via the lens rather than letting
   // the camera pass through a bulkhead or closed pressure door.
   const dist=lens.distanceTo(target)
   if(lens.z>f.range&&target.z<f.range){
    const shift=(lens.z-f.range)/(lens.z-target.z)
    lens.lerp(target,shift)
    angle=Math.min(79,2*Math.atan(Math.tan(angle*PI/360)*dist/lens.distanceTo(target))*180/PI)
   }
  }
  lens.addScaledVector(target.clone().sub(lens).normalize(),travel*move)
  if(motion)lens.x+=Math.sin(move*PI*.72)*.04
  frame(f,lens,target,angle)
 }
 function siteInfo(f){
  const exp=F.modules.expeditions,index=f.id-17
  if(!exp?.visible?.(index)||!['field','wild'].includes(mode))return
  const site=exp.frame(index),look=exp.focus(index),close=exp.close(index)
  if(!site||!look||!close||close.distanceTo(f.origin)>30)return
  return {site,look,close}
 }
 function fieldLens(f,view,move){
  // The lander and tower are the exploration models. In a distant replay
  // the projected scan takes over instead of sending the player back here.
  const {site,look,close}=f.location
  const local=v=>v.clone().sub(f.origin).applyQuaternion(f.basis.clone().invert())
  const tower=f.id===18
  if(view==='clue'){
   const d=close.clone().sub(f.origin).applyQuaternion(site.inv)
   const side=d.x>0?1:-1
   const lens=V(side*(.4-.26*move),.115+.093*move,(tower?1.89:1.034)-.25*move)
   lens.applyQuaternion(site.rot).add(close)
   frame(f,local(lens),local(close),tower?40:42)
   return
  }
  const lens=tower?V(47-29*move,19-10*move,81-13*move):V(28-13*move,13-6*move,26-4*move)
  lens.applyQuaternion(site.rot).add(site.pos)
  const n=lens.clone().sub(site.planet.pos),height=n.length()-site.planet.radius
  n.normalize()
  lens.addScaledVector(n,Math.max(0,levelAt(site.planet,n)+2.4-height))
  frame(f,local(lens),local(look),tower?62:42)
 }
 function raincoat(f,root){
  const {group,bulb,box,sprite}=f.w
  const print=group(root,0,.112,0)
  const color=0xec953b
  bulb(print,0,-.013,0,.106,.114,.019,color,0,0,.038,true)
  bulb(print,-.042,-.018,0,.032,.091,.012,color,0,0,.728,true)
  bulb(print,-.061,.012,0,.019,.052,.009,color,0,0,.411,true)
  for(let i=0;i<4;i++){
   const h=[.071,.084,.079,.059][i],s=i-1.49
   bulb(print,s*.026,.057+h*.223,0,.019,h,.013,color,0,0,-.086*s,true)
   bulb(print,s*.024,.037,0,.02,.031,.013,color,0,0,-.086*s,true)
  }
  for(const s of [-1,1]){
   box(print,s*.099,0,0,.001,.131,.001,ice,0,0,0,true)
   for(let j=0;j<7;j++)box(print,s*.103,-.057+j*.019,0,.008,.001,.001,ice,0,0,0,true)
  }
  const halo=sprite(print,0,.013,.013,.39,color,.43)
  return t=>{print.rotation.y=.189*Math.sin(t*.88);halo.material.opacity=.29+.087*Math.cos(4*t)}
 }
 function ocean(f,root){
  const {group,bulb,sprite}=f.w,globe=group(root,0,.119,0)
  const clock={value:0}
  const sea=new T.Mesh(new T.SphereGeometry(.089,64,38),new T.ShaderMaterial({
   uniforms:{clock},
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec3 normalView,coord;
    void main(){
     normalView=normalMatrix*normal;coord=normal;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec3 normalView,coord;
    uniform float clock;
    void main(){
     #include <logdepthbuf_fragment>
     vec3 m=normalize(normalView),n=normalize(coord);
     float sun=dot(m,normalize(vec3(-.57,.79,.51)));
     vec2 p=vec2(atan(n.z,n.x),asin(n.y))*3.;
     float field=.0,a=.5;
     for(int i=0;i<5;i++){
      p=mat2(1.59,1.3,-1.3,1.59)*p+sin(p.yx+clock*.28);
      field+=a*(.5+.5*cos(p.x)*sin(p.y));a*=.54;
     }
     vec3 c=mix(vec3(.01,.13,.26),vec3(.11,.83,.88),field*field*1.35);
     c=mix(c,vec3(.91,.97,.99),smoothstep(.59,.85,field));
     c*=.118+max(.0,sun);
     c+=vec3(.26,.64,1.)*pow(1.-clamp(m.z,.0,1.),2.);
     c+=vec3(1.,.84,.47)*smoothstep(.74,.87,field)*smoothstep(.45,.7,-sun);
     gl_FragColor=vec4(c,1.);
    }`
  }))
  globe.add(sea)
  const moons=group(globe)
  for(const s of [-1,1]){
   bulb(moons,.133*s,.041*s,.02,s===1?.033:.019,s===1?.033:.019,s===1?.033:.019,s===1?0xffcc9a:shell)
   sprite(moons,.133*s,.041*s,.02,.071,ice,.49)
  }
  sprite(globe,0,0,-.021,.39,ice,.68)
  return t=>{clock.value=t;sea.rotation.y=-t*.32;moons.rotation.y=t*.27}
 }
 function direct(f){
  const {id,bot,hero,age,index,seated}=f
  const [shot,speaker,,emotion]=f.lines[index],focus=F.getLine()
  const p=ease(age/f.duration),move=motion?p:.4,t=motion?f.time:0
  const view=tideEffect(f,shot,move,t)
  if(f.video){
   f.video.unit.visible=view==='nia'
   if(view==='nia'){
    f.hero.actor.visible=f.bot.shell.visible=false
    f.video.picture(t,F.speaking('radio'),emotion)
   }
  }
  const chatting=!!focus&&speaker==='Pip',speaking=!!focus&&speaker==='You'
  const happy=emotion==='happy'||id===13
  const anxious=id===11&&index<3||emotion==='worried'
  const touching=['hand','touch','pledge'].includes(view)
  const projected=inserts.has(view)||['reel','lantern','lamps','return'].includes(view)
  const reach=projected||touching?(view==='hand'&&motion?ease(age/1.26):1):0
  const lean=(seated?.21:.44)+.42*reach
  const aimAtPip=seated?-.54:.29
  const listen=chatting||touching||projected||anxious
  hero.actor.rotation.y=seated?-.02:.672
  if(mode==='eva'&&motion){
   hero.actor.rotation.x=.135+.036*Math.cos(t*1.14)
   hero.actor.position.z=-Math.sin(hero.actor.rotation.x)*1.65
  }
  hero.pose(t,Number(speaking),aimAtPip*(listen?.93:.67)+.055*Math.cos(t*1.93),lean,reach)
  hero.reflection.value=touching||view==='face'?.86:.22
  const bob=motion?Math.sin(3*t)*.019+.009*Math.cos(5.3*t):0
  const offMount=seated&&id===1?(index<2?0:index===2?ease((p-.24)/.76):1):1
  const onHand=touching?reach:0
  const side=seated?-1:1
  const hover=V(side*(projected?.606:.552)+.021*Math.sin(t*1.95),1.35+bob,projected?.395:seated?.46:.341)
  hover.lerp(V(side*.223,1.316,.556),onHand)
  bot.shell.position.set(-.761,1.414,1.053).lerp(hover,offMount)
  if(motion)bot.shell.position.y+=.078*Math.sin(offMount*PI)
  updateRelay(f,view,projected?1:0,t)
  compose(f,view,move)
  // Follow the eyeline to the pilot. As Pip speaks, turn the optic just
  // enough toward the lens for the aperture and pulse to read on screen.
  const where=bot.shell.position
  const lens=eye.clone().sub(f.origin).applyQuaternion(f.basis.clone().invert()).sub(where)
  const toward=Math.atan2(-where.x,-where.z)
  const delta=Math.atan2(lens.x,lens.z)-toward
  const swivel=toward+Math.atan2(Math.sin(delta),Math.cos(delta))*(view==='over'?.07:chatting?.85:.66)
  const talk=motion&&chatting?Math.sin(t*22)*.039:0
  bot.shell.rotation.set(0,mix(PI-.576,swivel,offMount),.043*Math.sin(1.38*t)*offMount)
  bot.head.rotation.set((anxious?.062:-.147)+talk,.078*Math.sin(t*1.78),anxious?-.156:.104+.047*Math.sin(t*2.35))
  for(let i=0;i<2;i++){
   const s=i?1:-1
   bot.arms[i].rotation.set(-.24*offMount,0,s*(.16+.056*Math.sin(t*3.48))*(1-onHand))
   bot.ears[i].rotation.set(projected?-.38:-.074+talk,0,-s*((anxious?.134:.072)+.037*Math.sin(t*2.14)))
  }
  const lock=touching&&happy&&p>.38
  bot.pulse.value=(chatting?.47:.19)*(1+Math.sin(t*(chatting?21:3)))
  bot.glow.value.set(lock?0x63ffb2:anxious?0xffb952:0x62efff).convertLinearToSRGB()
  f.w.solar.value.copy(sunDir).applyQuaternion(camera.quaternion.clone().invert())
  f.w.flux.value=Math.min(1,sunlight.intensity*.28)
  f.w.tide.value=projected?.84:.19
  bot.enamel.uniforms.sunView.value.copy(f.w.solar.value)
  bot.face(t,anxious?'worried':happy?'happy':chatting?'curious':'calm',chatting,lock)
 }
 function prepare(id,done){
  const w=workshop(),stage=new T.Group(),seated=pilot()
  const bot=F.modules.pip.makeRig()
  stage.add(bot.shell)
  if(seated){
   stage.add(bot.base)
   bot.base.position.set(-.761,1.414,1.053)
   bot.base.rotation.y=PI-.576
  }
  const hero=astronaut(w,stage,bot,F.modules.hangar.name(),0xc35f2c,seated)
  hero.shadow.visible=!seated&&mode!=='eva'&&mode!=='wild'&&mode!=='field'
  const resume={eye:eye.clone(),angle:camera.quaternion.clone(),fov:camera.fov,near:camera.near,aspect:camera.aspect,glance:{...glance}}
  if(seated&&resume.eye.distanceToSquared(pos)>1e8){
   resume.eye.copy(ship.seat).applyQuaternion(rot).add(pos)
   resume.angle.copy(rot)
  }
  const f={id,done,stage,bot,hero,w,seated,resume,origin:V(),basis:Q(),index:0,age:0,time:0,lines:sequence(id)}
  blocking(f)
  if(id>16)f.location=siteInfo(f)
  f.savedCity=F.modules.relays?.state?.().choice==='city'
  // The crash survivor's evidence is a flight-camera recording. Keep
  // the silhouettes inside that image until we see the Sleeper in orbit.
  if(spectacle.has(id)&&id!==3)skyEffect(f)
  if(id!==11)transmitter(f)
  if(f.lines.some(l=>l[0]==='nia'))f.video=receiver(f)
  w.flush()
  scene.add(stage)
  return f
 }
 function release(f){
  scene.remove(f.stage)
  const resources=new Set()
  function collect(o){
   if(o.isMesh||o.isLine||o.isPoints)resources.add(o.geometry)
   if(!o.material)return
   resources.add(o.material)
   if(o.material.map)resources.add(o.material.map)
  }
  f.stage.traverse(collect)
  f.bot.base.traverse(collect)
  for(const item of resources)item.dispose()
  f.stage.clear()
 }
 // Keep the whole live scene on its usual eye-relative origin. There is
 // no ship copy, independent sky, movement step or guidance tick here.
 function render(outside,elapsed,restore=false){
  ship.root.position.subVectors(pos,eye);ship.root.quaternion.copy(rot)
  ship.update(0,gear,restore&&pilot()&&!orbit.active&&!lookingAside(),time,!!dock,surfaceSite())
  ship.plume(outside&&pilot()&&!dock,Math.max(Math.abs(throttle),sat(speed/490)),time+elapsed)
  updateSlipstream(0)
  F.call('draw',0)
  renderEnvironment(0)
  if(glare)finish()
 }
 function end(){
  const f=film
  if(!f)return
  film=null;F.dismiss();F.modules.score.endScene()
  menu.classList.remove('cutscene')
  overlay.style.visibility=f.overlay
  release(f)
  const r=f.resume
  Object.assign(glance,r.glance)
  eye.copy(r.eye);camera.quaternion.copy(r.angle)
  camera.fov=r.aspect===W/H?r.fov:baseFov
  camera.near=r.near;camera.aspect=W/H;camera.updateProjectionMatrix()
  render(orbit.active,0,true)
  closeDialog()
  if(f.done)f.done()
 }
 function cue(index){
  if(!film)return
  if(index>=film.lines.length){end();return}
  F.dismiss()
  film.reading=null
  setPaused(false)
  film.index=Math.max(0,index)
  film.age=0;film.note=-1
  const [,speaker,words,emotion='calm',hold]=film.lines[film.index]
  film.duration=hold||words.length/32+Math.max(1.65,words.length*.018)+1.08
  if(film.lines[film.index][0]==='nia'&&film.lines[film.index-1]?.[1]!==speaker&&audio?.state==='running'){
   bend(831,819,.102,.018,.009)
   bend(659,659,.158,.021,.01,.093)
  }
  if(speaker)F.say(speaker,words,speaker==='Pip'?'pip':speaker==='You'?'crew':'radio',emotion)
  for(const [i,bar] of film.barsUI.entries())bar.style.transform='scaleX('+(i<film.index?1:0)+')'
  resonance(film.id,film.index)
 }
 function setPaused(paused){
  film.paused=paused
  film.pause.textContent=paused?'Resume':'Pause'
  film.pause.setAttribute('aria-pressed',String(paused))
  if(paused){
   F.modules.speech.mute()
   const line=F.getLine()
   if(line)film.reading={text:line.text,element:document.querySelector('#transmission p')}
  }
 }
 function channel(plan){
  const story=F.modules.story
  if(!film?.reply||story.state().chapter!==1)return
  if(plan)story.reply(plan)
  const privateLink=story.state().channel==='private'
  film.reply.textContent=privateLink?'Private · Open channel [1]':'Open · Private channel [2]'
  film.reply.setAttribute('aria-pressed',String(privateLink))
  film.reply.title=privateLink?'Let other crews hear dispatch':'Keep the call between your crew and Nia'
 }
 function unlock(){
  if(!film)return
  startAudio()
  silenceComms()
  audioStep(true)
 }
 function play(id,done,shot=0){
  if(!Number.isInteger(id)||id<=0||!title(id)||film||cinematic)return false
  if(!Number.isInteger(shot)||shot<0||shot>=sequence(id).length)return false
  const f=prepare(id,done)
  film=f
  exitPanel()
  if(document.pointerLockElement)document.exitPointerLock()
  keys.clear();resetView();dialog='cutscene';menu.hidden=false;menu.classList.add('cutscene')
  f.overlay=overlay.style.visibility
  overlay.style.visibility='hidden'
  const reply=id===1&&F.modules.story.state().chapter===1
  const location=mode==='eva'?'Suit link':dock?.name||nearWorld.name
  const byline=id===1&&pilot()&&!dock&&nearPort.pos.distanceToSquared(pos)<5000**2?
    'Freight pilot · '+nearPort.name+' / '+nearWorld.name:location
  panel.innerHTML=`<div class="film-veil tide-${id}"></div><div class="film-head">
   <small>The Long Tide · ${id===13?'Epilogue':id>13?'Interlude':pad(id)}</small><strong class="grow">${F.esc(title(id))}</strong>
   <button data-film="back" aria-label="Previous shot" title="Previous shot · Left arrow">‹</button>
   <button data-film="pause" title="Pause or resume · P">Pause</button>
   <button data-film="next" title="Next shot · Space">Next ›</button>
   <button data-film="end" title="Skip scene · Escape">Skip</button>
   </div><div class="film-extras">
    <button data-film="sound" hidden aria-label="Activate sound" title="Activate sound · M">Enable sound</button>
    ${reply?'<button data-film="reply" hidden></button>':''}
   </div>
   <div class="film-place"><b>${F.esc(F.modules.hangar.name())}</b><span>${F.esc(byline)}</span></div>
   <div class="film-cues">${f.lines.map(()=>'<span><i></i></span>').join('')}</div>`
  f.barsUI=Array.from(panel.querySelectorAll('.film-cues i'))
  f.sound=panel.querySelector('[data-film="sound"]')
  f.pause=panel.querySelector('[data-film="pause"]')
  f.reply=reply&&panel.querySelector('[data-film="reply"]')
  f.veil=panel.querySelector('.film-veil')
  f.place=panel.querySelector('.film-place')
  channel()
  silenceComms();audioStep(true);cue(shot);F.modules.score.scene(id)
  return true
 }
 function command(key){
  if(!film)return
  const active=document.activeElement?.dataset?.film
  if(key==='Enter'&&active){activate(active);return}
  if(key==='Escape')end()
  else if(key==='KeyP')setPaused(!film.paused)
  else if(['Space','Enter','ArrowRight'].includes(key))cue(film.index+1)
  else if(key==='ArrowLeft')cue(film.index-1)
  else if(key==='Digit2'||key==='Numpad2')channel('private')
  else if(key==='Digit1'||key==='Numpad1')channel('open')
  else if(key==='KeyM')unlock()
 }
 function activate(action){
  unlock()
  if(action==='reply')channel(F.modules.story.state().channel==='private'?'open':'private')
  else if(action==='sound'&&film?.index===0&&film.id===1)cue(0)
  else command(({back:'ArrowLeft',pause:'KeyP',next:'Space',end:'Escape'})[action])
 }
 function click(e){
  const action=e.target.closest('[data-film]')?.dataset.film
  if(action)activate(action)
  else if(audio?.state!=='running')unlock()
 }
 function drawFrame(dt){
  const f=film
  if(!f)return
  if(f.reading?.element&&f.reading.element.textContent!==f.reading.text)f.reading.element.textContent=f.reading.text
  if(!f.paused){
   f.time+=dt;f.age+=dt
   if(f.age>=f.duration&&!F.getLine())cue(f.index+1)
  }
  if(!film)return
  direct(f)
  f.barsUI[f.index].style.transform='scaleX('+sat(f.age/f.duration)+')'
  f.place.hidden=!!f.index||!!f.lines[0][1]
  f.place.style.opacity=motion?ease(f.age*2.7)*ease((f.duration-f.age)*2.8):1
  if(f.reply)f.reply.hidden=f.index<5&&F.modules.story.state().channel==='open'
  f.sound.hidden=captureMode||!sound||!window.AudioContext||audio?.state==='running'
  render(f.outside,motion?f.time:0)
 }
 F.add('cinematics',{play,command,click,drawFrame,shots:id=>sequence(id).length,paused:()=>!!film?.paused,current:()=>film&&{id:film.id,shot:film.index}})
})()
