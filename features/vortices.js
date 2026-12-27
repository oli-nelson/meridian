// Each tip sheds a ribbon into the air it passed through. Store the
// trailing edge and span in world doubles so a bank, chase camera pan
// or a cut to another ship cannot rotate the old wake with the new pose.
;(()=>{
 const M=F.modules,capacity=48,lifetime=.54
 const ease=x=>sat(x)**2*(3-2*sat(x))
 const other=[],tip=V(),wind=V(),dir=V(),nose=V()
 const tracks=Array.from({length:1+M.grid.roster.length},()=>({
  at:V(),dir:V(),count:0,load:0,
  knots:Array.from({length:capacity},()=>({center:V(),wing:V(),lift:V(),wind:V()}))
 }))
 let mesh,xyz,trace,used=0,previousReset
 // Batch both sides of the whole field. A narrow, dense condensation
 // core gradually breaks into softer wisps as the vortices expand.
 function build(){
  const g=new T.BufferGeometry(),max=tracks.length*2*(capacity-1)
  xyz=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage)
  trace=new T.BufferAttribute(new Float32Array(max*16),4).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',xyz);g.setAttribute('trace',trace)
  const indices=[]
  for(let i=0;i<max*4;i+=4)indices.push(i,i+1,i+2,i+1,i+3,i+2)
  g.setIndex(indices)
  const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,
   uniforms:{light:{value:1},range:{value:1}},
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec4 trace;
    varying vec4 flow;
    uniform float range;
    void main(){
     flow=trace;
     vec4 mv=modelViewMatrix*vec4(position,1.);
     float d=length(mv.xyz);
     flow.y*=smoothstep(2.,6.,d)*(1.-smoothstep(40.,range,d));
     gl_Position=projectionMatrix*mv;
     #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec4 flow;
    uniform float light;
    void main(){
     #include <logdepthbuf_fragment>
     float age=flow.z,p=flow.w;
     float eddy=.55*sin(p+age*8.)+.3*sin(2.4*p-age*6.)+.15*sin(5.1*p+age*9.);
     float x=(flow.x+.22*eddy*age)*(1.+.22*eddy);
     float core=exp(-x*x*48.);
     float haze=exp(-x*x*5.)*(.72+.28*eddy);
     float thread=x+.18*sin(3.*p+age*8.)*(.35+age);
     float alpha=((.38*core+.21*exp(-thread*thread*88.))*(1.-age)+.58*haze)*flow.y;
     gl_FragColor=vec4(vec3(.82,.93,1.)*light,min(.8,alpha));
     #include <colorspace_fragment>
    }`
  })
  mat.forceSinglePass=true
  mesh=new T.Mesh(g,mat)
  mesh.name='Wingtip vapour';mesh.frustumCulled=false;mesh.renderOrder=8
  scene.add(mesh)
 }
 function clear(){
  for(const path of tracks)path.count=0
  if(mesh)mesh.visible=false
 }
 // Use observed motion for the entire field. This also supplies G load
 // and sideslip on older recordings that only store opponents' poses.
 function shed(id,t,at,q,scale,edge){
  const path=tracks[id],knots=path.knots
  const dt=t-path.t
  dir.subVectors(at,path.at)
  const distance=dir.length()
  if(path.count&&dt===0&&distance<.001)return
  if(!path.count||dt<=0||dt>.2||distance>dt*5500+2||path.hull!==ship){
   path.count=0;path.load=0;path.hull=ship
  }
  path.t=t;path.at.copy(at)
  const speed=path.count?distance/dt:0
  dir.normalize();nose.copy(ahead).applyQuaternion(q)
  const facing=dir.dot(nose)
  const turn=path.count>1?dir.distanceTo(path.dir)/dt:0
  path.dir.copy(dir)
  const demand=speed>100?sat(turn*speed/250+2.2*(1-facing)):0
  if(path.count)path.load+=(demand-path.load)*(1-Math.exp(-dt*12))
  const height=Math.max(0,at.distanceTo(nearWorld.pos)-nearWorld.radius)
  const w=scene.userData.weather
  const wet=sat(.38+nearWorld.humidity+.7*w.cloud+.34*w.rain+.25*w.storm-.34*w.dust)
  // Condensation needs dynamic pressure, a lifting wing and moisture.
  // Fade into the separate hot shock layer during hypersonic entry.
  const airspeed=speed*Math.exp(-height/26400)
  const pressure=ease((airspeed-100)/230)*ease(facing*2)*ease((2400-speed)/1000)*ease((34000-height)/14000)
  // The head always follows the exact tip. Limit retained samples at
  // high refresh rates without shortening the lifetime of the wake.
  if(path.count<2||t-knots[1].t>1/60+1e-6){
   knots.unshift(knots.pop());path.count=Math.min(capacity,path.count+1)
  }
  const knot=knots[0]
  knot.t=t
  knot.center.set(0,edge.y,edge.z).multiplyScalar(scale).applyQuaternion(q).add(at)
  knot.wing.set(edge.x*scale,0,0).applyQuaternion(q)
  knot.lift.copy(up).applyQuaternion(q)
  knot.wind.copy(wind)
  knot.strength=scale*pressure*(.23+.24*wet+.16*sat(airspeed/850)+.4*path.load)
  knot.life=.21+.2*wet+.13*path.load
 }
 const center=V(),prev=V(),width=V(),lastWidth=V()
 function ribbon(path,side,seed){
  let alpha,fade,phase
  for(let i=0;i<path.count;i++){
   const k=path.knots[i],age=time-k.t,u=sat(age/k.life)
   // The pair descends in downwash, entrains surrounding air, and
   // breaks up in the local crosswind. Each wing rolls in opposite sense.
   const p=k.t*19+seed+side*2.7,curl=p+age*15
   center.subVectors(k.center,eye).addScaledVector(k.wind,age)
    .addScaledVector(k.wing,side*(1+age*(.07*Math.sin(curl)-.12)))
    .addScaledVector(k.lift,age*(.7*Math.cos(curl)-2*k.strength))
   const a=k.strength*(1-u*u)*(1-.55*u)
   if(i){
    width.crossVectors(dir.subVectors(center,prev),prev).normalize()
    if(i===1)lastWidth.copy(width).multiplyScalar(.23)
    if(width.dot(lastWidth)<0)width.negate()
    width.multiplyScalar(.23+age*(2.5+k.strength*2.1))
    if(a>.003||alpha>.003){
     if(!mesh)build()
     for(let j=0;j<4;j++){
      const point=j<2?prev:center,offset=j<2?lastWidth:width
      const sign=j%2?1:-1,n=used*4+j
      xyz.setXYZ(n,point.x+sign*offset.x,point.y+sign*offset.y,point.z+sign*offset.z)
      trace.setXYZW(n,sign,j<2?alpha:a,j<2?fade:u,j<2?phase:p)
     }
     used++
    }
    lastWidth.copy(width)
   }
   prev.copy(center);alpha=a;fade=u;phase=p
   if(age>lifetime)break
  }
 }
 function update(t,at,q,rivals){
  const w=scene.userData.weather
  // Same direction as the moving weather field, tangent to the planet.
  wind.set(-18,-2.3,-6).projectOnPlane(groundNormal).normalize().multiplyScalar(w.wind)
  const [x,y,,z]=ship.wake.plan.at(-1)
  shed(0,t,at,q,1,tip.set(x,y,z))
  for(let i=0;i<M.grid.roster.length;i++){
   const p=rivals[i]
   if(p?.scale>0)shed(i+1,t,p.pos,p.rot,p.scale,M.grid.tips[i])
   else if(t-tracks[i+1].t>lifetime)tracks[i+1].count=0
  }
 }
 function rival(p,scale){other[p.id]={pos:p.pos,rot:p.rot,scale}}
 function light(){
  if(!pilot()||dock||guidance||alt>34000){
   other.length=0;clear();return
  }
  const reset=M.races.resetAt()
  if(reset!==previousReset){clear();previousReset=reset}
  update(time,pos,rot,other)
  other.length=0;used=0
  for(let i=0;i<tracks.length;i++){
   if(!i&&!orbit.active&&!M.capture?.isDolly())continue
   const path=tracks[i]
   if(path.count<2)continue
   ribbon(path,1,i);ribbon(path,-1,i)
  }
  if(!mesh)return
  mesh.visible=used>0
  if(!used)return
  const u=mesh.material.uniforms
  u.light.value=.14+ease((groundNormal.dot(sunDir)+.22)*2)*(.89-.29*scene.userData.weather.shade)
  u.range.value=Math.max(41,Math.min(scene.fog.far,2500))
  mesh.geometry.setDrawRange(0,used*6)
  trace.needsUpdate=xyz.needsUpdate=true
 }
 // Seed a direct replay cut from actual recorded positions rather than
 // drawing a straight tail or making the vapour grow in from nothing.
 function prime(from,sample){
  if(guidance||alt>34000)return
  clear()
  const resets=sample(from).resets
  for(let i=Math.min(Math.floor(from*60),Math.ceil(lifetime*60)+1);i>=0;i--){
   const s=sample(from-i/60)
   if(!s.warp&&s.resets===resets)update(s.time,s.pos,s.rot,s.rivals)
  }
 }
 F.add('vortices',{light,rival,prime})
})()
