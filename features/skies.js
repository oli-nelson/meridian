// The sky atlas and the ship use the same positions, atmosphere and optics.
// The atlas can sample a predicted conjunction without advancing world time.
;(()=>{
 const events=[],seen=new Set(),rings=[]
 const east=V().crossVectors(up,sunDir).normalize(),north=V().crossVectors(sunDir,east).normalize()
 const companion=sunDir.clone().addScaledVector(east,.157).addScaledVector(north,-.045).normalize()
 const dark=sunDir.clone().negate(),pole=dark.clone().addScaledVector(north,.43).normalize()
 const photos=new T.Group()
 const uniforms={
  companion:{value:companion},wanderer:{value:V()},satellite:{value:new T.Vector4()},
  arcPlane:{value:V()},earthLight:{value:1},electrical:{value:new T.Vector4()},
  ringWorld:{value:0},polarWorld:{value:0},polarAxis:{value:pole},eventTime:{value:0}
 }
 let chosen='',localLight=1,flare=0,stones,plasma,spire,flow
 let ringWorld,eclipseWorld,polarWorld,stormWorld,igneous
 const radiusOfMoon=.048,orbitOfMoon=4.25,eclipsePeriod=740,passTime=52
 const station=p=>ports.find(s=>!s.ground&&s.planet===p&&!s.orbit)
 const relative=(p,n,h)=>p.pos.clone().addScaledVector(n,p.radius+h)
 const ground=(p,n)=>relative(p,n,levelAt(p,n))
 const event=(id,p,n,title,description,where)=>events.push({id,p,n,title,description,where})
 const get=id=>events.find(e=>e.id===id)
 function init(saved){
  ringWorld=planets[1];eclipseWorld=planets[0]
  polarWorld=planets.find(p=>p.type===2)||planets.find(p=>p.type===3)
  stormWorld=planets.find(p=>p.type===0)
  igneous=planets.find(p=>p.type===3)||planets.find(p=>p.type===1)
  for(const p of [eclipseWorld,ringWorld]){
   const exchange=station(p),n=world(exchange,0,250,-1120).sub(p.pos).normalize()
   const tangent=up.clone().projectOnPlane(n).normalize()
   // The home belt is inclined to the pilot's line of sight. The second
   // cuts across the standard arrival path at the next orbital exchange.
   const normal=p===ringWorld?tangent:tangent.addScaledVector(n,.32).normalize()
   rings.push({p,n,normal,along:V().crossVectors(normal,n).normalize()})
  }
  const twinHorizon=north.clone().addScaledVector(sunDir,.065).normalize()
  event('rings',ringWorld,null,'The glass belt','Travel to the orbital exchange and fly among the ice fragments outside its wheel. The bands separate into individual rocks as you approach.','Orbital exchange')
  event('eclipse',eclipseWorld,sunDir,'Totality','Watch the moon cross the sun from the subsolar point. Its moving shadow cools the daylight to deep blue.','Subsolar meridian')
  event('aurora',polarWorld,dark,'Polar ribbons','The magnetic oval ripples above the night side. Look up from the landing site or watch it wrap around the planet from orbit.','Night side')
  event('meteors',polarWorld,dark.clone().addScaledVector(east,.65).normalize(),'The long rain','A stream of ice crosses the upper atmosphere. Descend through the night side to see short amber and cyan trails.','Entry corridor')
  event('lightning',stormWorld,east.clone().addScaledVector(dark,.13).normalize(),'Storm cells','Follow the weather to a wet front. Watch for forks of light beneath the clouds, then listen for thunder.','Twilight belt')
  spire=findPeak(igneous)
  event('lava',igneous,spire.n,'Firefall','Fly low over the vent to see molten rock follow the terrain. The jet marks the summit. Keep your landing gear clear of the hot rock.','Volcanic summit')
  event('comet',eclipseWorld,null,'The messenger','The ion tail stretches away from the suns. The broader dust trail curves behind the nucleus. Best seen in orbit.','Deep sky')
  event('binary',stormWorld,twinHorizon,'Twin sunset','The smaller blue star grazes the horizon while the amber primary hangs just above it. Watch both from the twilight belt.','Western horizon')
  for(const id of Array.isArray(saved?.observed)?saved.observed:[])if(get(id))seen.add(id)
  if(get(saved?.track))chosen=saved.track
  scene.add(photos)
  // Extend both the local and orbital variants before their first compile.
  // The atmosphere and clouds sit between the far and near arcs of the belt.
  for(const m of cosmos.skyMaterials){
   Object.assign(m.uniforms,uniforms)
   m.fragmentShader=m.fragmentShader
    .replace('vec3 solar(vec3 ray) {',celestial+'\nvec3 solar(vec3 ray) {')
    .replace('col+=solar(ray);','col+=solar(ray)*earthLight; col=deepSky(col,ray,px,exposure);')
    .replace('/* local sky layers */',`
      vec4 frontRing;
      col=nearSky(col,ray,px,surfaceDistance,frontRing);`)
    .replace('gl_FragColor=vec4(cloudMist(col)+grit(gl_FragCoord.xy),1.);',`
      col=mix(col,frontRing.rgb,frontRing.a);
      col+=electrical.w*vec3(.39,.55,1.)*exp(-5.*length(ray-electrical.xyz));
      gl_FragColor=vec4(cloudMist(col)+grit(gl_FragCoord.xy),1.);`)
  }
 }
 const celestial=`
  uniform vec3 companion,wanderer,arcPlane,polarAxis;
  uniform vec4 satellite,electrical;
  uniform float earthLight,eventTime,ringWorld,polarWorld;
  vec3 deepSky(vec3 color,vec3 ray,float px,float daylight){
    // Blue companion and two tails, aligned to the incident stellar wind.
    float b=length(ray-companion);
    if(b<.28){
      float disc=1.-smoothstep(.005-px*.5,.006+px*.5,b);
      color+=vec3(.51,.78,1.)*(2.2*disc+skyTuning.z*exp(-17.*b)*.013/(.009+b));
    }
    vec3 q=ray-wanderer;
    if(dot(q,q)<.23){
      vec3 tangent=normalize(wanderer*dot(wanderer,sun)-sun);
      float x=dot(q,tangent),y=dot(q,cross(wanderer,tangent));
      float size=max(px,.002);
      float core=exp(-length(q)/size)*2.1+.52*exp(-length(q)*92.);
      float trail=smoothstep(-.004,.012,x)*exp(-9.*max(0.,x))*(1.-smoothstep(.21,.44,x));
      float ions=exp(-abs(y)/(.002+.037*abs(x)));
      float gas=exp(-abs(y+.54*x*x)/(.004+.136*abs(x)));
      color+=(vec3(.57,1.,.92)*core+trail*(vec3(.33,.64,1.)*ions+vec3(.88,.63,.36)*gas*.58))*(1.-daylight);
    }
    if(satellite.w>0.){
      float d=length(ray-satellite.xyz);
      // The occulted disc hides the photosphere. The irregular corona
      // extends beyond its edge, with the brightest bead at first contact.
      float alignment=length(sun-satellite.xyz);
      if(alignment<.035&&d<.18){
        vec3 axis=normalize(cross(sun,vec3(0.,1.,0.)));
        vec3 tangent=cross(axis,sun);
        vec3 q=ray-satellite.xyz;
        float a=atan(dot(q,tangent),dot(q,axis));
        float strands=.67+.15*sin(a*7.+.44)+.09*sin(51.*a)+.06*sin(137.*a+sin(43.*a));
        float width=abs(d-satellite.w);
        float glow=exp(-width*91./strands)*.57+exp(-width*39./strands)*.24;
        float limb=exp(-width/max(px,.00062));
        vec3 hot=normalize(sun-satellite.xyz+1.e-6*axis);
        vec3 r=q-hot*satellite.w;
        float glint=length(r);
        vec3 plasma=vec3(.69,.86,1.)*glow*strands+vec3(1.,.88,.66)*limb;
        plasma+=vec3(1.,.82,.52)*(1.79*exp(-glint*265.)+.54*exp(-glint*100.));
        color+=plasma*(1.-smoothstep(.012,.035,alignment));
      }
      if(d<satellite.w+px){
        vec3 n=normalize(ray-satellite.xyz-satellite.xyz*sqrt(max(0.,satellite.w*satellite.w-d*d)));
        float phase=max(0.,dot(n,sun));
        float mottle=f(n*5.2)*.28+.58+f(n*17.)*.14;
        vec3 rock=vec3(.014,.019,.032)+vec3(.83,.78,.74)*phase*mottle;
        color=mix(color,rock,1.-smoothstep(satellite.w-px,satellite.w+px,d));
      }
    }
    return color;
  }
  vec3 nearSky(vec3 color,vec3 ray,float px,float stopAt,out vec4 frontRing){
    frontRing=vec4(0.);
    vec3 c=balls[activeId].xyz;
    float R=radii[activeId];
    if(ringWorld>0.){
      float side=dot(arcPlane,ray);
      float t=dot(arcPlane,c)/(abs(side)>.00001?side:.00001);
      if(t>0.&&t<stopAt){
        vec3 q=(ray*t-c)/R;
        float r=length(q);
        if(r>1.17&&r<2.17){
          float width=px*t/max(.02,abs(side))/R;
          float tight=1.-smoothstep(.001,.009,width);
          float lines=.69+.09*sin(r*93.)+.07*sin(r*168.);
          lines+=tight*(.13*sin(543.*r)+.06*sin(2319.*r)+.07*sin(814.*r+sin(r*91.)));
          float alpha=smoothstep(1.17,1.25,r)*(1.-smoothstep(2.07,2.17,r));
          alpha*=.08+.92*smoothstep(.018,.034,abs(r-1.742));
          alpha*=.27+.73*smoothstep(.002,.012,abs(r-1.475));
          alpha*=.15+.85*smoothstep(.002,.014,abs(r-1.882));
          alpha*=smoothstep(1800.,37000.,t);
          float umbra=dot(sun,q)<0.?smoothstep(.978,1.02,length(cross(sun,q))):1.;
          vec3 ice=mix(vec3(.81,.64,.43),vec3(.67,.87,1.),smoothstep(1.47,1.96,r));
          ice*=.07+umbra*(.41+.36*abs(dot(sun,arcPlane))+.23*lines);
          // The entire belt is outside the air shell. A hit before the
          // closest approach to the centre is in front of any air on the ray.
          float opacity=clamp(alpha*lines,0.,.9);
          if(t<dot(c,ray))frontRing=vec4(ice,opacity);
          else color=mix(color,ice,opacity);
        }
      }
    }
    // Intersect three layers of the magnetic oval on the visible chord.
    if(polarWorld>0.){
      float along=dot(c,ray),impact=length(cross(ray,c));
      for(int k=0;k<3;k++){
        float row=float(k),r=R+76000.+row*33200.;
        if(impact>r)continue;
        float chord=sqrt(max(0.,(r-impact)*(r+impact)));
        float t=along-chord;
        if(t<=0.)t=along+chord;
        if(t<=0.||t>=stopAt)continue;
        vec3 n=normalize(ray*t-c);
        float lat=dot(n,polarAxis);
        if(lat<.79||dot(n,sun)>-.015)continue;
        vec3 east=normalize(cross(vec3(0.,1.,0.),polarAxis));
        float angle=atan(dot(n,east),dot(n,cross(polarAxis,east)));
        float fold=.018*sin(angle*14.+eventTime*.22)+.014*sin(angle*31.-eventTime*.26);
        float off=lat-.919+fold+.0035*row+.008*sin(angle*6.-eventTime*.07);
        float sheet=exp(-abs(off)*106.)+.33*exp(-abs(off+.048)*127.);
        float raylet=.58+.42*pow(.5+.5*sin(angle*301.+sin(angle*37.+eventTime)*9.),2.);
        raylet*=.7+.3*sin(9.*angle+2.*sin(25.*angle)+eventTime*.15);
        vec3 tint=mix(vec3(.10,.99,.67),vec3(.46,.22,.93),row*.48);
        color+=tint*sheet*raylet*.75*(1.-smoothstep(-.22,-.015,dot(n,sun)));
      }
    }
    return color;
  }`
 function moon(t,p){
  const angle=(t-passTime)*TAU/eclipsePeriod
  return p.pos.clone().addScaledVector(sunDir,Math.cos(angle)*p.radius*orbitOfMoon)
   .addScaledVector(east,Math.sin(angle)*p.radius*orbitOfMoon)
 }
 function updateSky(p,location,t){
  const rel=location.clone().sub(p.pos),r=p.radius
  const w=uniforms,dist=rel.length(),ring=rings[p.id]
  w.ringWorld.value=ring&&dist<r*64?1:0
  if(ring)w.arcPlane.value.copy(ring.normal)
  w.polarWorld.value=p===polarWorld&&dist<r*30?1:0
  w.wanderer.value.copy(east).multiplyScalar(Math.cos(t*.00065)).addScaledVector(north,.22+Math.sin(t*.00065)).addScaledVector(dark,.47).normalize()
  w.eventTime.value=motion?t:0
  const satDir=moon(t,p).sub(location),angular=p.radius*radiusOfMoon/satDir.length()
  satDir.normalize()
  w.satellite.value.set(satDir.x,satDir.y,satDir.z,p===eclipseWorld?Math.min(.5,angular):0)
  const separation=satDir.distanceTo(sunDir)
  const darkening=p===eclipseWorld&&rel.dot(sunDir)>0?sat((angular+.009-separation)/.017):0
  w.earthLight.value=1-.96*darkening
  localLight=1-.59*darkening
  return rel
 }
 // A patch of co-moving fragments replaces the orbital bands at close
 // range. Wrapped local coordinates keep each fragment stable in flight.
 function belt(p,rel,t){
  if(stones)stones.visible=false
  const ring=rings[p.id],r=rel.length()/p.radius
  if(!ring||r<1.17||r>2.17||Math.abs(ring.normal.dot(rel))>3100)return
  if(!stones){
   const rng=F.rng('ice'),geo=new T.InstancedBufferGeometry()
   const rock=new T.SphereGeometry(1,6,4)
   const pos=rock.attributes.position
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const m=1+.22*Math.sin(13*x+5*y-z)+.16*Math.sin(x*5-y*4+z*2)
    pos.setXYZ(i,x*m,y*m*.72,z*m)
   }
   rock.computeVertexNormals()
   geo.setAttribute('position',pos);geo.setAttribute('normal',rock.attributes.normal);geo.setIndex(rock.index)
   const salt=[]
   for(let i=0;i<1850;i++)salt.push(rng(),rng(),rng(),rng())
   geo.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(salt),4))
   const mat=new T.ShaderMaterial({
    uniforms:{offset:{value:V()},axis:{value:ring.normal},tangent:{value:ring.along},radial:{value:ring.n},star:{value:sunDir}},
    vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec4 cell;
    uniform vec3 offset,axis,tangent,radial,star;
    varying vec3 rock;
    void main(){
      vec3 q=vec3((fract(cell.x-offset.x)-.5)*4600.,(cell.y-.5)*3100.-offset.y,(fract(cell.z-offset.z)-.5)*4600.);
      float extent=1.-smoothstep(1450.,2300.,length(q));
      float spin=cell.y*45.;
      mat2 m=mat2(cos(spin),-sin(spin),sin(spin),cos(spin));
      vec3 n=normal;n.xy=m*n.xy;
      vec3 p=position;p.xy=m*p.xy;
      float radius=(1.1+29.*pow(cell.w,5.))*extent*smoothstep(32.,180.,length(q));
      rock=mix(vec3(.32,.43,.58),vec3(.91,.89,.82),cell.x)*(.13+.83*max(0.,dot(star,n)));
      gl_Position=projectionMatrix*viewMatrix*vec4(q.x*radial+q.y*axis+q.z*tangent+p*radius,1.);
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec3 rock;
    void main(){
      #include <logdepthbuf_fragment>
      gl_FragColor=vec4(rock,1.);
    }`})
   stones=new T.Mesh(geo,mat);stones.frustumCulled=false;photos.add(stones)
  }
  stones.visible=true;stones.geometry.instanceCount=fidelity===2?470:quality<.85?940:1850
  const u=stones.material.uniforms
  u.offset.value.set((rel.dot(ring.n)%4600)/4600,rel.dot(ring.normal),((rel.dot(ring.along)-t*2.35)%4600)/4600)
  u.axis.value=ring.normal;u.tangent.value=ring.along;u.radial.value=ring.n
 }

 // Each stream hugs the same height field used by landing gear. Find a
 // summit on the dark side of an arid world, clear of the port footprints.
 function findPeak(p){
  let n=east.clone().addScaledVector(dark,.34).normalize()
  const x=V().crossVectors(n,north).normalize(),z=V().crossVectors(x,n).normalize()
  let h=levelAt(p,n)
  for(const span of [9400,4600,2300,1200,600,300,150,75,35,17]){
   const origin=n
   for(let j=0;j<20;j++){
    const a=TAU*j/20
    const test=origin.clone().addScaledVector(x,Math.sin(a)*span/p.radius).addScaledVector(z,Math.cos(a)*span/p.radius).normalize()
    const y=levelAt(p,test)
    if(y>h){h=y;n=test}
   }
  }
  x.crossVectors(n,north).normalize();z.crossVectors(x,n).normalize()
  return {n,x,z,point:relative(p,n,h)}
 }
 function lavaMesh(){
  const {point,n,x,z}=spire,p=igneous,rng=F.rng('firefall')
  const coords=[],uv=[],indices=[]
  function sample(a,b){
   const normal=n.clone().addScaledVector(x,a/p.radius).addScaledVector(z,b/p.radius).normalize()
   return relative(p,normal,levelAt(p,normal)+2.1).sub(point)
  }
  function vertex(v,side,t){coords.push(...v.toArray());uv.push(side,t)}
  function pair(a,b,c,d){indices.push(a,b,d,b,c,d)}
  // Hot crust over the vent.
  for(let i=0;i<64;i++){
   const a=i/64*TAU,r=57+15*Math.sin(7*a)+8*Math.sin(16*a)
   const start=coords.length/3
   vertex(sample(0,0),0,i*.16)
   vertex(sample(r*Math.cos(a),r*Math.sin(a)),1,i*.16)
   if(i)pair(start-2,start-1,start+1,start)
  }
  pair(126,127,1,0)
  for(let i=0;i<9;i++){
   let a=i/9*TAU,xx=0,zz=0,last=0,height=0
   for(let j=0;j<109;j++){
    const width=(19+4*Math.sin(j*.47)+3*rng())*(1-j/112)
    const v=coords.length/3
    for(const s of [-1,0,1])vertex(sample(xx-Math.sin(a)*width*s,zz+Math.cos(a)*width*s),s,j*.12)
    if(j){
     pair(v-3,v-2,v+1,v);pair(v-2,v-1,v+2,v+1)
    }
    let best=Infinity,bend=0
    for(let k=-3;k<=3;k++){
     const turn=k*.215,dir=a+turn
     const y=sample(xx+Math.cos(dir)*15,zz+Math.sin(dir)*15).dot(n)
     const cost=y+.45*k*k+.35*Math.abs(last-turn)+rng()*.7
     if(cost<best){best=cost;bend=turn}
    }
    if(j>24&&best>height+1.4)break
    last=bend;height=best;a+=bend;xx+=Math.cos(a)*15;zz+=Math.sin(a)*15
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices)
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{t:{value:0}},
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec2 flow;
    void main(){
      flow=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec2 flow;uniform float t;
    void main(){
      #include <logdepthbuf_fragment>
      float y=flow.y-t*.25;
      float c=.82-abs(flow.x)*.69+.23*sin(y*13.+flow.x*7.)+.12*sin(y*71.+flow.x*8.);
      c+=.09*sin(flow.x*32.+sin(y*11.));
      gl_FragColor=vec4(mix(vec3(.29,.046,.017),vec3(2.,.68,.041),smoothstep(.19,.91,c)),1.);
    }`})
  const m=new T.Mesh(geo,mat);photos.add(m);return m
 }

 // A shared pool of camera-facing strips represents lightning channels,
 // meteor trains and incandescent ejecta. Empty skies cost no draws.
 function trails(){
  const g=new T.BufferGeometry(),cap=768
  const xyz=new T.BufferAttribute(new Float32Array(cap*12),3),shades=new T.BufferAttribute(new Float32Array(cap*16),4)
  g.setAttribute('position',xyz);g.setAttribute('shade',shades)
  const indices=[]
  for(let i=0;i<cap;i++)indices.push(4*i,4*i+1,4*i+2,4*i+1,4*i+3,4*i+2)
  g.setIndex(indices)
  const mat=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec4 shade;varying vec4 fire;
    void main(){
     fire=shade;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
     #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec4 fire;
    void main(){
      #include <logdepthbuf_fragment>
      float a=abs(fire.a);
      gl_FragColor=vec4(fire.rgb,exp(-a*4.)+.4*exp(-a*23.));
    }`})
  const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;photos.add(mesh)
  let used=0
  const dir=V(),lateral=V()
  function emit(a,b,width,color,gain){
   if(used>=cap||gain<.003)return
   lateral.crossVectors(dir.subVectors(b,a),a).normalize()
   for(let i=0;i<4;i++){
    const start=i<2,v=start?a:b,k=i%2?1:-1
    const w=width*k*(start?1:.74),strength=gain*(start?1:.2)
    xyz.setXYZ(used*4+i,v.x+w*lateral.x,v.y+w*lateral.y,v.z+w*lateral.z)
    shades.setXYZW(used*4+i,color[0]*strength,color[1]*strength,color[2]*strength,k)
   }
   used++
  }
  function finish(){
   mesh.visible=used>0
   if(used){
    xyz.needsUpdate=shades.needsUpdate=true
    g.setDrawRange(0,6*used)
   }
   used=0
  }
  return {emit,finish}
 }
 const ice=[.43,.79,1.3],gold=[1.43,.64,.19],fork=[.55,.65,1.34]
 function shower(n,x,z,h,t){
  const high=Math.max(52000,Math.min(97000,h+25000))-h
  const count=fidelity===2?16:38
  for(let i=0;i<count;i++){
   const delay=(t*.24+i*.618034)%1,lifetime=.24+.074*Math.sin(i*17)
   if(delay>lifetime)continue
   const f=delay/lifetime
   const a=n.clone().multiplyScalar(high+11000-21600*f)
    .addScaledVector(z,41200+19200*Math.sin(i*17.155))
    .addScaledVector(x,39700*Math.cos(i*13.61)+24100*(f-.5))
   const b=a.clone().addScaledVector(x,-11800).addScaledVector(n,9940)
   plasma.emit(a,b,475,i%4?ice:gold,2.69*Math.sin(f*PI))
  }
 }
 let lastStrike=-1,rumble=-1
 function charge(n,x,z,h,t,preview){
  const period=t/7.6,epoch=Math.floor(period),elapsed=(period-epoch)*7.6
  if(elapsed>1.82)return
  const pulse=motion?Math.exp(-elapsed*3.2)+.55*Math.exp(-Math.abs(elapsed-.38)*18):.25*Math.sin(elapsed*PI/1.82)
  const rng=F.rng('bolt-'+epoch),off=preview?0:rng()*TAU
  const a=n.clone().multiplyScalar(3080-h)
     .addScaledVector(z,Math.cos(off)*3600).addScaledVector(x,Math.sin(off)*3600)
  uniforms.electrical.value.set(a.x,a.y,a.z,a.length()).multiplyScalar(1/a.length())
  uniforms.electrical.value.w=pulse;flare=pulse
  const walk=(start,count,step,power,drift)=>{
   let tail=start
   for(let i=0;i<count;i++){
    const end=tail.clone().addScaledVector(n,-step).addScaledVector(z,(rng()-.5)*step*2)
     .addScaledVector(x,(rng()-.5+drift)*step*1.62)
    plasma.emit(tail,end,17*power,fork,pulse*power*3.1)
    if(power===1&&rng()<.135)walk(end,9,step*.76,.49,Math.sign(rng()-.5))
    tail=end
   }
  }
  walk(a,48,70,1,.08)
  if(!preview&&lastStrike!==epoch){
   lastStrike=epoch;rumble=time+5.4
  }
 }
 function eruption(t){
  const origin=flow.position,{n,x,z}=spire
  for(let i=0;i<(fidelity===2?37:86);i++){
   const phase=(t*.24+i*.38196)%1
   const at=f=>origin.clone().addScaledVector(x,Math.sin(i*11.17)*348*f).addScaledVector(z,Math.cos(i*13.8)*281*f)
    .addScaledVector(n,41+(1+.42*Math.cos(i*3.4))*2140*f*(.79-f))
   plasma.emit(at(phase),at(phase-.054),5.5,gold,2.1)
  }
 }
 function localEvents(p,location,rel,t,preview){
  const h=rel.length()-p.radius,n=rel.clone().normalize(),x=V().crossVectors(n,north).normalize(),z=V().crossVectors(x,n).normalize()
  if(!plasma)plasma=trails()
  if(flow)flow.visible=false
  uniforms.electrical.value.set(0,0,0,0);flare=0
  const nearVent=location.distanceToSquared(spire.point)<70000**2
  if(nearVent){
   if(!flow)flow=lavaMesh()
   flow.visible=true;flow.position.subVectors(spire.point,location);flow.material.uniforms.t.value=t
   eruption(t)
  }
  if(h<152000&&p===polarWorld&&n.dot(sunDir)<0)shower(n,x,z,h,t)
  if(h<6000&&p===stormWorld&&(preview==='lightning'||scene.userData.weather.storm>.72))charge(n,x,z,h,t,preview)
  plasma.finish()
  if(!preview&&time>=rumble&&rumble>=0){
   rumble=-1
   if(h<6000&&p===stormWorld){oneShot(noise,.42,2.3,178,.76);bend(102,34,2,.07,.15)}
  }
 }

 function record(e,how){
  if(seen.has(e.id))return
  seen.add(e.id)
  F.log(e.title+'  /  '+e.p.name,how+'  ·  '+e.description,'skies')
  if(!guidance)F.save()
 }
 function fieldSight(p,location,rel,chosen){
  const e=get(chosen)
  if(!e||seen.has(chosen)||inJump()||mode==='deck'&&walker.z>39||mode==='ship')return
  const forward=ahead.clone().applyQuaternion(camera.quaternion)
  const n=rel.clone().normalize(),height=rel.length()-p.radius
  let view=false
  if(chosen==='comet')view=height>75000&&forward.dot(uniforms.wanderer.value)>.85&&n.dot(uniforms.wanderer.value)>-.1
  if(chosen==='binary')view=forward.dot(sunDir)>.88&&n.dot(companion)>.002&&n.dot(sunDir)>.002
  if(p===e.p){
   if(chosen==='aurora')view=n.dot(dark)>.97&&forward.dot(n)>.45
   if(chosen==='rings')view=!!stones?.visible
   if(chosen==='lava')view=flow?.visible&&forward.dot(spire.point.clone().sub(location).normalize())>.82
   if(chosen==='eclipse')view=localLight<.85&&forward.dot(sunDir)>.8
   if(chosen==='meteors')view=height<112000&&n.dot(dark)>.5&&forward.dot(n)>0
   if(chosen==='lightning')view=flare>.05&&forward.dot(V().copy(uniforms.electrical.value))>.73
  }
  if(view){
   record(e,'Witnessed from the field')
   notify(e.title+'  /  Sky atlas updated',4)
   return true
  }
 }
 function draw(){
  const p=nearest(eye,planets),rel=updateSky(p,eye,orbitalClock)
  belt(p,rel,orbitalClock);localEvents(p,eye,rel,orbitalClock)
  if(dialog==='cutscene'||guidance)return
  if(!fieldSight(p,eye,rel,chosen)&&F.modules.equipment?.scanning()){
   for(const e of events)if(e.id!==chosen&&fieldSight(p,eye,rel,e.id))break
  }
 }
 function light(){
  sunlight.intensity*=localLight
  ambient.intensity=ambient.intensity*localLight+.32*flare
  if(ship)ship.lighting.solarFlux.value.multiplyScalar(localLight)
 }
 function state(){return {observed:[...seen],count:seen.size,track:chosen}}
 function status(){
  if(!chosen||guidance)return
  const e=get(chosen)
  return e.title+'  /  '+(seen.has(chosen)?'Logged':chosen==='eclipse'?'Transit in '+nextPass()+' s':e.where)
 }
 function hud(){
  if(!chosen||inJump()||mode==='eva')return
  const ray=chosen==='eclipse'||chosen==='binary'?sunDir:chosen==='comet'?uniforms.wanderer.value:null
  if(ray)F.mark('skies',eye.clone().addScaledVector(ray,1e10),get(chosen).title,cyan)
 }
 const nextPass=()=>Math.ceil((passTime-orbitalClock%eclipsePeriod+eclipsePeriod)%eclipsePeriod)
 const btn=(cmd,name,on=false,off=false)=>F.btn('skies',cmd,name,on,off)
 function html(){
  let page='<p class="fx-note"><strong>'+seen.size+' / '+events.length+' observations</strong> &nbsp; · &nbsp; Use the telescope to record a forecast or plot a route to observe in person. The next lunar transit is in '+nextPass()+' s.</p>'
  if(chosen)page+=btn('clear','Stop tracking '+get(chosen).title)
  page+='<div id="sky-forecast"></div><div class="fx-grid">'
  for(const [index,e] of events.entries()){
   page+='<section class="fx-card"><small class="'+(seen.has(e.id)?'mint':'cyan')+'">'+pad(index+1)+' · '+e.p.name+' / '+(seen.has(e.id)?'Logged':e.where)+'</small><h2>'+e.title+'</h2><p>'+e.description+'</p><div class="toolbar">'+
    btn('see '+e.id,'Telescope')+btn('fly '+e.id,e.id==='comet'?'Track':'Plot route',chosen===e.id,!!guidance||mode==='eva')+'</div></section>'
  }
  return page+'</div>'
 }
 function action(cmd){
  const [op,key]=cmd.split(' '),e=get(key)
  if(op==='clear'){
   chosen='';F.clearTarget('skies');F.save();F.open('skies');return
  }
  if(!e)return
  if(op==='fly'&&!guidance&&mode!=='eva'){
   chosen=key
   if(key==='comet'){closeDialog();notify('Look for the cyan marker in orbit',4)}
   else if(e.n)F.travel('skies',e.p,ground(e.p,e.n),e.title)
   else route(station(e.p),[],'skies')
   F.save()
  }
  if(op==='see'){
   const el=panel.querySelector('#sky-forecast')
   if(!el)return
   const i=events.indexOf(e)
   el.innerHTML='<section class="fx-card"><small>Orbital telescope  /  Predicted view  ·  '+e.p.name+'</small><canvas aria-label="'+e.title+'" width="896" height="400" style="position:static;width:100%;height:auto;max-height:47vh;object-fit:contain;transform:scaleY(-1);margin:10px auto"></canvas><h2>'+e.title+'</h2><p>'+e.description+'</p><div class="toolbar">'+btn('see '+events[(i+7)%8].id,'‹ Prev')+btn('see '+events[(i+1)%8].id,'Next ›')+btn('list','Close')+'</div></section>'
   panel.scrollTop=0
   const canvas=el.querySelector('canvas')
   requestAnimationFrame(()=>{
    if(!canvas.isConnected||dialog!=='ops')return
    observe(e,canvas)
    record(e,'Orbital telescope forecast')
    panel.querySelector('.fx-note strong').textContent=seen.size+' / '+events.length+' observations'
   })
  }
  if(op==='list'){
   panel.querySelector('#sky-forecast')?.replaceChildren()
   F.open('skies')
  }
 }
 // One off-screen exposure per request, using the existing GPU context.
 // Freeze simulation, then put the weather and camera uniforms back.
 function observe(e,canvas){
  const p=e.p,r=p.radius,n=e.n||sunDir
  let fov=50,t=orbitalClock,location=relative(p,n,81000),dir=n.clone(),vertical=north.clone()
  if(e.id==='rings'){
   const ring=rings[p.id]
   location=p.pos.clone().addScaledVector(ring.n,3.8*r).addScaledVector(ring.normal,1.3*r)
   dir.subVectors(p.pos,location);vertical.copy(ring.normal).addScaledVector(ring.along,.3)
  }else if(e.id==='eclipse'){
   t=passTime+.51;fov=5.5
  }else if(e.id==='aurora'){
   const lateral=V().crossVectors(pole,north).normalize()
   const lookout=pole.clone().multiplyScalar(.59).addScaledVector(lateral,.81).normalize()
   location=relative(p,lookout,.59*r)
   dir.copy(pole).multiplyScalar(.86).addScaledVector(lateral,.39).multiplyScalar(r).add(p.pos).sub(location)
   vertical.copy(pole).addScaledVector(lateral,-.23);fov=35
  }else if(e.id==='meteors'||e.id==='lightning'){
   const x=V().crossVectors(n,north).normalize(),z=V().crossVectors(x,n).normalize()
   const storm=e.id==='lightning'
   t=storm?15.23:13.6
   location=relative(p,n,storm?1720:48300)
   dir.copy(z).addScaledVector(n,storm?.045:.42);vertical.copy(n)
   if(storm)location=relative(p,n,Math.max(1450,levelAt(p,n)+430))
  }else if(e.id==='lava'){
   location=spire.point.clone().addScaledVector(n,1320).addScaledVector(spire.z,1340)
   dir.subVectors(spire.point,location);vertical.copy(n);fov=46
  }else if(e.id==='comet'){
   updateSky(p,location,t)
   dir.copy(uniforms.wanderer.value);location=relative(p,dir,r)
   vertical.crossVectors(dir,sunDir).normalize()
   dir.addScaledVector(sunDir,-.082);fov=16
  }else if(e.id==='binary'){
   location=relative(p,n,8250)
   dir.copy(sunDir).add(companion).normalize().addScaledVector(n,-.028);vertical.copy(n);fov=19
  }
  const lens=new T.PerspectiveCamera(fov,canvas.width/canvas.height,.04,1e12)
  lens.quaternion.copy(aim(dir.normalize(),vertical))
  const output=new T.WebGLRenderTarget(canvas.width,canvas.height)
  const prev=renderer.getRenderTarget(),weather=scene.userData.humidity
  // Local subjects such as the companion occupy eye-relative coordinates
  // and must stay outside the telescope's remote observing frame.
  const allowed=new Set([...cosmos.environment(),photos,camera,ambient,sunlight,sunlight.target])
  const hidden=scene.children.filter(o=>o.visible&&!allowed.has(o))
  const weatherCache={...scene.userData.weather},shadow=renderer.shadowMap.autoUpdate
  const previousLight=localLight,previousFlare=flare
  try{
   renderer.shadowMap.autoUpdate=false
   hidden.forEach(o=>o.visible=false)
   scene.userData.humidity=e.id==='lightning'?.97:.13
   cosmos.update(location,lens,t,false)
   const rel=updateSky(p,location,t)
   belt(p,rel,t);localEvents(p,location,rel,t,e.id)
   renderer.setRenderTarget(output)
   renderer.render(scene,lens)
   const c=canvas.getContext('2d'),img=c.createImageData(canvas.width,canvas.height)
   renderer.readRenderTargetPixels(output,0,0,canvas.width,canvas.height,new Uint8Array(img.data.buffer))
   c.putImageData(img,0,0)
  }finally{
   renderer.setRenderTarget(prev);output.dispose()
   renderer.shadowMap.autoUpdate=shadow
   hidden.forEach(o=>o.visible=true)
   scene.userData.humidity=weather
   localLight=previousLight;flare=previousFlare
   cosmos.update(eye,camera,time,mode==='deck'&&walker.z>44)
   Object.assign(scene.userData.weather,weatherCache)
  }
 }
 F.add('skies',{title:'Sky atlas',subtitle:'Orbital telescope  /  Follow the events in your system.',
  assignment(){
   if(!chosen||seen.has(chosen))return
   const e=get(chosen)
   const matches=e.n?F.tracking('skies')&&target.planet===e.p&&target.name===e.title:
    chosen==='rings'&&target===station(e.p)
   const views={
    rings:'Fly among the ice at the orbital exchange',
    eclipse:'Watch the sun at transit · '+nextPass()+'s',
    aurora:'Look up from the night side',
    meteors:'Look up below 112 km on the night side',
    lightning:'Watch for lightning below 6 km',
    lava:'Fly low and face the volcanic vent',
    comet:'Face the cyan marker from orbit',
    binary:'Look towards both suns at dusk'
   }
   return {title:e.title,goal:views[chosen]+' · Press B for the Sky atlas telescope',step:chosen,matches}
  },
  summary:()=>seen.size+' of '+events.length+' observations  ·  Telescope',init,state,action,html,draw,hud,status,light,exposure:()=>localLight})
})()
