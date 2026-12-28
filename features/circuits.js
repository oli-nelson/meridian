// Each fixed harbour hosts a closed circuit. Alternate single and double
// mountain stages, following the same seeded order around the system.
;(()=>{
 const names={
  Forest:'Timberline',Jungle:'Canopy Run',Snowfields:'Glacier Pass',Swamp:'Blackwater',
  Temperate:'Emerald Divide',Archipelago:'Needle Strait',Grasslands:'Golden Vale','Cloud forest':'Cloudbreak',
  'Red desert':'Copper Cut','Salt flats':'Salt Rush','Ochre canyons':'Serpent Gorge',
  Glacial:'Frostbite','Ice shelf':'White Horizon',Volcanic:'Cinder Run','Basalt peaks':'Black Spires','Slate mesas':'Slate Narrows'
 }
 function list(){
  const remaining=planets.slice(1),order=[planets[0]]
  while(remaining.length){
   const here=order.at(-1).pos
   remaining.sort((a,b)=>a.pos.distanceToSquared(here)-b.pos.distanceToSquared(here))
   order.push(remaining.pop())
  }
  return planets.map((p,i)=>{
   const offset=order.indexOf(p),count=i%2===0&&order.length>2?3:2
   const worlds=Array.from({length:count},(_,j)=>order[(offset+j)%order.length])
   const destination=worlds[1]
   const st=ports.find(s=>s.planet===p&&!s.ground&&!s.orbit)
   return {id:2*planets.length+i,circuit:true,orbit:false,p,st,destination,worlds,laps:3,title:names[destination.biome]}
  })
 }

 // Look for a daylight saddle with high walls on BOTH sides and a
 // traversable floor along its length. Fly across the sun for side light.
 function saddles(p,rng){
  const ray=sunDir,side=ray.clone().cross(up).normalize(),candidates=[]
  for(let i=0;i<300;i++){
   const light=.25+.52*rng()
   const n=side.clone().applyAxisAngle(ray,TAU*rng()).multiplyScalar(Math.sqrt(1-light*light)).addScaledVector(ray,light)
   const h=levelAt(p,n)
   if(h<5&&candidates.length)continue
   const east=n.clone().cross(ray).normalize(),base=n.clone().multiplyScalar(p.radius)
   const at=(d,k)=>levelAt(p,base.clone().addScaledVector(d,k).normalize())
   for(const a of [-.88,-.28,.34,.92]){
    const f=east.clone().applyAxisAngle(n,a),s=f.clone().cross(n)
    const wall=k=>Math.max(at(s,k*550),.58*at(s,k*910)+.42*h)-h
    const left=wall(-1),right=wall(1)
    const slope=Math.abs(at(f,1350)-h)+Math.abs(at(f,-1350)-h)
    const score=Math.min(left,right)+.09*(left+right)-.31*slope-.15*Math.max(0,h-1400)
    candidates.push({n,f,score})
   }
  }
  return candidates.sort((a,b)=>b.score-a.score).slice(0,10)
 }

 function trace(p,{n,f},rng){
  const base=n.clone().multiplyScalar(p.radius)
  // Coordinates relative to the planet preserve metre accuracy far from
  // home. Keep the optimum saddle in the middle and trace both exits.
  const span=[1490,1410,1540,1450][p.type],path=[base]
  const floor=v=>levelAt(p,v.clone().normalize())
  for(const sign of [-1,1]){
   let prev=base,heading=0
   for(let j=1;j<=6;j++){
    let best=Infinity,next,angle
    // Alternate mandatory switchbacks with turns selected for the valley.
    const turns=j===1?[-.33,-.16,0,.16,.33]:j%2?[-.77,-.32,0,.32,.77]:[-.86,-.68,.68,.86]
    for(const delta of turns){
     const a=heading+delta
     if(Math.abs(a)>1.09)continue
     const axis=f.clone().applyAxisAngle(n,a)
     const v=prev.clone().addScaledVector(axis,sign*span),cross=axis.cross(n)
     const wall=k=>floor(v.clone().addScaledVector(cross,k))
     const h=Math.max(floor(v),wall(-155),wall(155),floor(prev.clone().lerp(v,.5)))
     const ridge=Math.min(wall(-900),wall(900))
     const score=h-.34*ridge+24*rng()
     if(score<best){best=score;next=v;angle=a}
    }
    if(sign<0)path.unshift(next)
    else path.push(next)
    prev=next;heading=angle
   }
  }
  const first=path[0],along=path[1].clone().sub(first).normalize(),across=along.clone().cross(n)
  const bend=(rng()<.5?-1:1)*(.73+.47*rng())
  // The drive cuts out well inside the atmosphere. Open the rings up
  // for the 4.5 km/s dive, then ease the flight path through the pull-out.
  const plunge=[
   [23600,11200,0,1480],[17500,7650,0,1090],[12600,4980,480,810],
   [8550,2670,670,550],[5260,1160,-530,405],[2500,270,-360,290]
  ]
  const points=plunge.map(([z,h,x,radius])=>({
   v:first.clone().addScaledVector(along,-z).addScaledVector(across,bend*x),h,radius,phase:'entry'
  }))
  const k=points.length
  for(const [i,v] of path.entries())points.push({v,h:0,radius:i===0||i===path.length-1?205:155,phase:'pass'})
  // Sample the lower arc of a continuous tunnel through the gates. The
  // necessary height at one end tapers off towards the other end.
  for(let i=2;i<points.length;i++){
   const a=points[i-1],b=points[i],side=b.v.clone().sub(a.v).cross(n).normalize()
   const steps=Math.ceil(a.v.distanceTo(b.v)/67)
   const strip=[]
   for(let j=0;j<=steps;j++){
    const t=j/steps,v=a.v.clone().lerp(b.v,t),r=a.radius*(1-t)+b.radius*t
    let high=0
    for(const w of [-1,-.5,0,.5,1]){
     const h=floor(v.clone().addScaledVector(side,w*r*1.1))
     high=Math.max(high,h+r*Math.sqrt(1-.7*w*w)+68)
    }
    strip.push(high)
    a.h=Math.max(a.h,high-.26*span*t)
    b.h=Math.max(b.h,high-.26*span*(1-t))
   }
   for(let j=0;j<=steps;j++){
    const t=j/steps,lift=strip[j]-a.h*(1-t)-b.h*t
    if(lift>0){a.h+=lift;b.h+=lift}
   }
  }
  // Extend the dive smoothly over a high mountain range.
  let lift=points[k].h
  for(let i=2;i<k;i++)lift=Math.max(lift,(points[i].h-plunge[i][1])/(1-plunge[i][1]/plunge[1][1]))
  points[k].h=lift
  const grade=.335*span
  for(let i=k+1;i<points.length;i++)points[i].h=Math.max(points[i].h,points[i-1].h-grade)
  // Keep the start of the outbound climb clear even for a low departure.
  const end=points.at(-1),exit=end.v.clone().sub(points.at(-2).v).normalize()
  const wing=exit.clone().cross(n)
  end.h=Math.max(end.h,points.at(-2).h)
  for(let d=0;d<=3000;d+=60)for(const w of [-240,-120,0,120,240]){
   const v=end.v.clone().addScaledVector(exit,d).addScaledVector(wing,w)
   end.h=Math.max(end.h,floor(v)+end.radius+95)
  }
  for(let i=points.length-2;i>=k;i--)points[i].h=Math.max(points[i].h,points[i+1].h-grade)
  for(let i=2;i<k;i++)points[i].h=plunge[i][1]+points[k].h*(1-plunge[i][1]/plunge[1][1])
  // Round pitch reversals without lowering any clearance floor.
  const heights=points.map(a=>a.h)
  for(let i=k-2;i<heights.length-1;i++)points[i].h=Math.max(heights[i],(heights[i-1]+2*heights[i]+heights[i+1])*.25)
  // Smoothing can raise the penultimate ring above a flat finish.
  end.h=Math.max(end.h,points.at(-2).h)
  // Judge the walls from the ship's actual height. A promising valley
  // can disappear under the flight path once neighbouring peaks are cleared.
  let score=0,peak=-Infinity,pinch=-Infinity
  for(let i=k+1;i<points.length;i++){
   const a=points[i-1],b=points[i],side=b.v.clone().sub(a.v).cross(n).normalize()
   for(const t of [.125,.375,.625,.875]){
    const v=a.v.clone().lerp(b.v,t),h=a.h+(b.h-a.h)*t
    const wall=d=>floor(v.clone().addScaledVector(side,d))-h
    const port=Math.max(wall(-410),wall(-590)),starboard=Math.max(wall(410),wall(590))
    pinch=Math.max(pinch,Math.min(port,starboard))
    const left=Math.max(port,wall(-850),wall(-1140))
    const right=Math.max(starboard,wall(850),wall(1140))
    const pass=Math.min(left,right)
    peak=Math.max(peak,pass)
    score+=.1*Math.max(0,port,starboard)+.45*Math.max(0,pass)-.16*(h-floor(v))
   }
  }
  // Favour a close squeeze, but avoid selecting low, open countryside
  // on a world that offers a deeper valley with wider shoulders.
  score+=15*Math.min(365,peak)+25*clamp(pinch,-145,225)+20*Math.min(0,peak-105)
  return {points,n,score,peak,pinch}
 }
 // Frame each side of the warp independently. The interplanetary chord
 // has no bearing on the tangent at either end of the drive corridor.
 function orient(gates,start){
  for(const [i,g] of gates.entries()){
   const prev=gates[i-1]?.pos||start,next=gates[i+1]?.pos
   g.dir=prev?g.pos.clone().sub(prev).normalize():V()
   if(next)g.dir.add(next.clone().sub(g.pos).normalize())
   g.dir.normalize();g.q=aim(g.dir,g.up)
  }
 }
 function descent(p,id,rng){
  const routes=saddles(p,rng).map(s=>trace(p,s,rng))
  let winner=routes.sort((a,b)=>b.score-a.score)[0]
  // Shallow and ocean-rich biomes may require a second survey region.
  const search=F.rng('ravine-'+id)
  for(let i=0;i<3&&(winner.peak<180||winner.pinch<10);i++){
   for(const saddle of saddles(p,search)){
    const route=trace(p,saddle,search)
    if(route.score>winner.score)winner=route
    if(winner.peak>=180&&winner.pinch>=10)break
   }
  }
  const {points,n}=winner
  const gates=points.map(({v,h,radius,phase})=>{
   const r=v.clone().addScaledVector(n,h)
   return {pos:r.clone().add(p.pos),up:r.normalize(),radius,phase,planet:p}
  })
  orient(gates)
  // At sharp turns a tilted ring can extend outside the swept strip.
  // Clear the physical rim, lifting the pass together to preserve banking.
  let raise=0
  for(const g of gates){
   const centre=g.pos.clone().sub(p.pos)
   if(centre.length()-p.radius>5000+1.105*g.radius)continue
   for(let j=0;j<90;j++){
    const radial=right.clone().applyAxisAngle(ahead,TAU*j/90).applyQuaternion(g.q)
    const edge=centre.clone().addScaledVector(radial,1.105*g.radius)
    const altitude=edge.length()-p.radius
    raise=Math.max(raise,levelAt(p,edge.normalize())+35-altitude)
   }
  }
  if(raise){
   for(const g of gates.slice(2)){
    g.pos.addScaledVector(n,raise)
    g.up.copy(g.pos).sub(p.pos).normalize()
   }
   orient(gates)
  }
  gates.at(-1).phase='warp'
  for(const [i,g] of gates.entries())g.speed=[4500,4500,3300,2300,1600,1180][i]||880
  return gates
 }

 // Compare surface clearance to the direct route. A world behind either
 // endpoint can still be the closest assist on a sparse system.
 function closestWorld(a,b){
  const axis=b.pos.clone().sub(a.pos),length2=axis.lengthSq()
  let best=null,clearance=Infinity
  for(const p of planets){
   if(p===a.planet||p===b.planet)continue
   const delta=p.pos.clone().sub(a.pos)
   const t=sat(delta.dot(axis)/length2)
   const gap=delta.addScaledVector(axis,-t).length()-p.radius
   if(gap<clearance){best=p;clearance=gap}
  }
  return best
 }
 function station(c,rng,dive){
  // Aim the outbound tangent toward the first slingshot. Stay clear
  // of the home planet when the flyby is behind the station.
  const flyby=closestWorld(c.st,dive)
  const toward=c.st.pos.clone().sub(flyby.pos).normalize()
  const ingress=flyby.pos.clone().addScaledVector(toward,flyby.radius+180000)
  const centre=c.st.pos,first=plotCourse(centre,ingress)?.[0]||ingress
  const out=first.clone().sub(centre).normalize()
  const side=out.clone().cross(Math.abs(out.y)>.96?right:up).normalize(),normal=side.clone().cross(out)
  if(side.dot(centre.clone().sub(c.p.pos))<0)side.negate()
  const radius=1480+170*rng(),count=5+c.p.type%2,step=.74+.04*rng(),sweep=count*step
  const point=(a,d)=>centre.clone().addScaledVector(side,Math.cos(a)*radius-Math.sin(a)*d)
   .addScaledVector(out,Math.sin(a)*radius+Math.cos(a)*d).addScaledVector(normal,265*Math.sin(2*a))
  const gates=[]
  function add(pos,radius,phase='station'){gates.push({pos,up:normal,radius,phase,planet:c.p,speed:690})}
  c.grid=point(-sweep,-1700)
  add(point(-sweep,-740),240)
  for(let i=0;i<=count;i++)add(point((i-count)*step,0),225)
  add(point(0,1090),230)
  add(point(0,2580),290,'warp')
  return gates
 }

 function prepare(c){
  if(c.gates)return c
  const rng=F.rng('circuit-'+c.id)
  const first=descent(c.destination,c.id,rng),launch=station(c,rng,first[0])
  orient(launch,c.grid)
  c.warpIndex=launch.length-1
  const lap=launch.concat(first)
  if(c.worlds.length===3){
   const id=c.id+'-second'
   lap.push(...descent(c.worlds[2],id,F.rng('circuit-'+id)))
  }
  // Rejoin the starting tangent with a manual sprint to the line.
  const dir=launch[0].pos.clone().sub(c.grid).normalize(),up=launch[0].up
  for(const back of [1900,0]){
   lap.push({pos:c.grid.clone().addScaledVector(dir,-back),up,dir,q:aim(dir,up),
    radius:back?360:240,phase:'station',planet:c.p,speed:690})
  }
  c.lapSize=lap.length
  c.gates=Array(c.laps).fill(lap).flat()
  c.length=c.par=0
  for(const [i,g] of lap.entries()){
   const prev=lap[i-1],d=g.pos.distanceTo(prev?.pos||c.grid)
   if(prev?.phase==='warp')g.flyby=closestWorld(prev,g)
   g.seconds=g.flyby?20:d/g.speed
   c.length+=d*c.laps;c.par+=g.seconds*c.laps
  }
  c.par=Math.round(c.par)
  return c
 }
 F.add('circuits',{list,prepare})
})()
