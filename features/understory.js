// The same deciduous litter lies under the ground plants on either side
// of the tropics. Rasterize the folds and ribs of a few thousand leaves
// into the scanned material array once. R/G are slopes, B is pigmentation
// and A separates fresh leaves from the decomposed layers below them.
function fallenLeaves(){
 const rand=randomStream(0x653d9ca),size=1024,area=size*size
 const height=new Float32Array(area),ink=new Uint8ClampedArray(area*4)
 const index=(x,y)=>(x&1023)+(y&1023)*size
 for(let i=0;i<area;i++){
  height[i]=rand()*.32
  ink[i*4+2]=rand()*95
 }
 // Work from the back of the litter up, preserving the underlying layer
 // between torn edges. Bark chips and twigs have a narrow, straighter rib.
 for(let i=0;i<4100;i++){
  const x=rand()*size|0,y=rand()*size|0,angle=rand()*TAU
  const c=Math.cos(angle),s=Math.sin(angle),twig=rand()<.11
  const span=5+rand()**1.25*(twig?34:18),reach=Math.ceil(1.38*span)
  const width=twig?1+rand():span*(.19+.44*rand())
  const turn=rand()-.5,bend=rand()-.5,fold=rand()*1.7-.58
  const stain=rand(),curl=rand(),torn=rand()<.22
  const layer=.37+i/1480
  for(let v=-reach;v<=reach;v++)for(let u=-reach;u<=reach;u++){
   const t=(u*c+v*s)/span
   if(Math.abs(t)>1)continue
   const w=(v*c-u*s)/width-turn*t*t
   const a=Math.abs(w)
   if(a>1.3)continue
   const margin=twig?.88-.12*t:(1-t*t)*(.95-.32*t)
   if(a>margin+.085*Math.cos(21*t+w)+.07*(rand()-.5))continue
   if(torn&&w>.1&&Math.sin(t*13+w*3.2)>.93)continue
   const k=index(x+u,y+v),rib=Math.max(0,1-a*width)
   const veins=Math.cos(28*(t-.42*a+.063*w*w))
   const shape=twig?1-a:.71*fold*a+curl*t*t+t*bend+.38*rib+.14*veins
   const h=layer+shape+.16*rand()
   if(h<height[k])continue
   height[k]=h
   ink[k*4+2]=twig?15+rand()*53:52+stain*181+rib*51+veins*19+rand()*33-34*a
   ink[k*4+3]=Math.min(1,.15+h*.232)*255
  }
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=index(x,y)*4
  ink[i]=128+87*(height[index(x-1,y)]-height[index(x+1,y)])
  ink[i+1]=128+87*(height[index(x,y-1)]-height[index(x,y+1)])
 }
 return new Uint8Array(ink.buffer)
}

// Build a small number of instanced plants with solid, curled blades. The
// midrib of each frond is a space curve. Its side branches grow out of the
// very same points and bend under their own weight towards the soil.
function makeUnderstory(pool){
 function model(kind,variant=0){
  const pos=[],uv=[],faces=[],middle=[],coarse=[]
  const rand=randomStream(0x7cad80e+kind*371+7919*variant)
  function tip(p,x,y,tint,shade){
   pos.push(p.x,p.y,p.z)
   uv.push(x,y,tint,shade)
  }
  // The simplified index buffer uses a subset of the same vertices.
  // Keep the seams of torn leaves in both meshes, including at a shadow.
  function join(dst,start,end,width,step=1){
   for(let j=0;j<width-1;j+=step){
    const a=start+j,b=end+j
    dst.push(a,a+step,b,b,a+step,b+step)
   }
  }
  const fern=kind===1,shield=kind===2,paddle=kind===3,bracken=fern&&variant
  const count=bracken?7:fern?8:shield?7:paddle?6:11,wide=shield||paddle
  for(let j=0;j<count;j++){
   // Successive blades spiral out of the tight central spear. Keep the
   // lowest tier farthest out so adjacent stalks can pass under the crown.
   const angle=j*2.39996+(wide?.38:.92)*rand(),c=Math.cos(angle),s=Math.sin(angle)
   const out=V(c,0,s),side=V(-s,0,c)
   const age=wide?(j+.74*rand())/count:rand()
   const extent=wide?.29+.96*age+.24*rand():.19+.68*age+.37*rand()
   const rise=(paddle?.83:shield?.62:.53)+.61*(1-age)+(wide?.18:.29)*rand()
   const drop=wide?.39+.65*age+.18*rand():.49+.47*age+.45*rand()
   const lean=(rand()-.5)*(wide?.25:.49)
   const curl=.19+rand()*.47,tint=rand(),turn=rand()*2-1
   const mid=t=>out.clone().multiplyScalar(extent*t*(.31+t*(1.12-.43*t)))
    .addScaledVector(side,t*t*lean).setY(-.066+rise*t*(1.64-drop*t*t))
   if(bracken){
    // A pinna curls down at the end. Split the silhouette into lobes,
    // with an occasional missing leaflet and a light central rachis.
    const pairs=18+(rand()*6|0)
    const span=.6+.48*age+.19*rand(),arch=.67+.54*(1-age)+.29*rand()
    const hood=.39+.56*age+.16*rand()
    const stem=t=>out.clone().multiplyScalar(span*(.58+.42*t)*t)
     .addScaledVector(side,lean*t*t).setY(-.07+arch*t*(1.47-hood*t*t))
    for(let i=0;i<=pairs;i++){
     const t=i/pairs,n=pos.length/3,at=stem(t),w=.0061*(1.19-t)
     for(const edge of [-1,0,1]){
      const p=at.clone().addScaledVector(side,edge*w)
      p.y+=w*.69*(1-Math.abs(edge))
      tip(p,edge,t,.82,.59+.41*t)
     }
     if(i)join(faces,n-3,n,3)
     if(i)join(coarse,n-3,n,3,2)
    }
    for(let i=3;i<=pairs;i++)for(const dir of [-1,1]){
     if(rand()<.062*age)continue
     const t=(i-.36+dir*.22)/pairs,root=stem(t)
     const length=(.011+.16*Math.sin(PI*t)**.76)*(.84+.34*rand())*(1.26-.66*t)
     const aim=side.clone().multiplyScalar(dir*length).addScaledVector(out,length*(.26+.54*t))
     const vane=out.clone().multiplyScalar(.016+.017*rand()).addScaledVector(side,-dir*.011)
     const tilt=.43*turn+.64*(rand()-.5),colour=tint*.62+.38*rand()
     const twist=.18+.51*rand(),flip=rand()-.5
     for(let k=0;k<=12;k++){
      const n=pos.length/3,u=k/12
      const p=root.clone().addScaledVector(aim,u).addScaledVector(vane,flip*u*u)
      p.y+=length*u*(.29+tilt*dir-.56*u)
      const w=(.094+Math.sin(PI*u)**.64)*(1.12-.65*u)
      for(const edge of [-1,0,1]){
       const split=1.-(k%2?.37*rand():0.)
       const v=p.clone().addScaledVector(vane,w*edge*split)
       v.y+=.023*w*edge*(tilt-edge*twist+.23*Math.sin(20*u))
       tip(v,edge,u,colour,.38+.53*t+.18*u)
      }
      if(k)join(faces,n-3,n,3)
      if(k&&k%6===0)join(coarse,n-18,n,3,2)
     }
    }
    continue
   }
   if(fern){
    const pairs=12+(rand()*5|0)
    for(let i=0;i<=pairs;i++){
     const t=i/pairs,n=pos.length/3,at=mid(t)
     const w=.007*(1.24-t)
     tip(at.clone().addScaledVector(side,-w),-1,t,tint,.86)
     tip(at.clone().addScaledVector(side,w),1,t,tint,.86)
     if(i){join(faces,n-2,n,2);join(coarse,n-2,n,2)}
    }
    for(let i=3;i<pairs;i++)for(const dir of [-1,1]){
     const t=(i+dir*.146)/pairs
     const root=mid(t),length=(.032+.187*Math.sin(t*PI))*(1.21-.56*t)*(.68+rand()*.52)
     const aim=side.clone().multiplyScalar(dir*length).addScaledVector(out,length*(.33+.67*t))
     const vane=out.clone().multiplyScalar(.012+.015*rand()).addScaledVector(side,-dir*.012)
     const colour=tint*.62+.38*rand(),twist=turn*.41+.77*(rand()-.5)
     for(let k=0;k<=6;k++){
      const n=pos.length/3,u=k/6
      const p=root.clone().addScaledVector(aim,u)
      p.y+=length*u*(.39+twist*dir-.76*u)
      for(const edge of [-1,0,1]){
       const v=p.clone().addScaledVector(vane,edge*(.045+Math.sin(PI*u)**.73)*(.95-.41*u+.14*(k%2)))
       v.y+=.018*edge*Math.sin(PI*u)*(twist-.3*edge)
       tip(v,edge,u,colour,.38+.55*t+.14*u)
      }
      if(k)join(faces,n-3,n,3)
      if(k&&k%3===0)join(coarse,n-9,n,3,2)
     }
    }
    continue
   }
   const width=paddle?.077+.092*rand():shield?.107+.131*rand():.023+.049*rand()
   const stem=paddle?.26+.18*rand():shield?.29+.16*rand():.04
   const stages=wide?12:2
   // Carry a tapered round petiole up to the underside of the blade.
   for(let k=0;k<=stages;k++){
    const n=pos.length/3,t=k/stages,at=mid(t*stem)
    const w=width*(.046+.043*(1-t))
    for(let l=0;l<=6;l++){
     const a=l*TAU/6
     tip(at.clone().addScaledVector(side,Math.cos(a)*w).addScaledVector(out,Math.sin(a)*w),Math.sin(a),-.4+.38*t,tint,.32+.33*t)
    }
    if(k)join(faces,n-7,n,7)
    if(k&&k%2===0)join(coarse,n-14,n,7,2)
    if(wide&&k&&k%2===0)join(middle,n-14,n,7)
   }
   const segments=wide?96:15,half=wide?6:2,cols=2*half+1,skip=wide?6:3
   const fold=.23+rand()*.48,phase=rand()*TAU
   const veins=12+(rand()*11|0),wither=rand()
   const sway=.36*turn+(rand()-.5)*.24
   let prior=0,last=0,slit=0,split=0
   for(let k=0;k<=segments;k++){
    // Cosine spacing keeps small chords at the tip and broad basal lobes.
    const u=.5-.5*Math.cos(PI*k/segments),t=stem+u*(1-stem)
    const swell=Math.max(0,Math.sin(PI*Math.pow(u,shield?.79+.22*variant:1.04)))
    const widthAt=width*(.047*(1-u)+.002+Math.pow(swell,paddle?.69:shield?.69:.89)*(1.23-u*(paddle?.45:.54)))
    const origin=mid(t),axis=mid(t+.001).sub(mid(t-.001)).normalize()
    const normal=axis.clone().cross(side).normalize()
    const tangent=normal.clone().cross(axis)
    const twist=sway*(u-.21)*2.14+.112*Math.sin(13*u+phase)
    const transverse=tangent.clone().multiplyScalar(Math.cos(twist)).addScaledVector(normal,Math.sin(twist))
    const up=axis.clone().cross(transverse)
    const splitNow=wide&&k%skip===0&&k>15&&k<segments-8&&!split&&rand()<(paddle?.196:.042)*(.43+age)
    split=splitNow?(rand()>.5?1:-1):0
    const n=pos.length/3
    for(let i=-half;i<=half;i++){
     const edge=i/half,e=Math.abs(edge)
     const ripple=Math.sin(38.*u+3.1*edge+phase)*.7+Math.sin(63.*u-4.2*edge+phase)*.3
     const ragged=e*e*(.03*ripple+.022*Math.sin(102*u+phase+edge*1.6)+.009*(rand()-.5))
     const w=widthAt*(1.+ragged+.12*turn*edge)
     // Surface corrugations radiate from a lifted spine. Old margins
     // roll back under the blade, and intact leaf tips twist into a point.
     const band=(u-.124*e+.083*e*e)*veins
     const flute=.014*Math.sin(TAU*band+edge)+.073*ripple
     const cup=e*(fold*(.67-1.14*e)+e*flute-.24*wither*e*e)
     const point=origin.clone().addScaledVector(transverse,edge*w*(1.-.14*e*curl))
     point.addScaledVector(up,w*(cup+.027*(1-e)**7))
     point.addScaledVector(axis,e*w*(shield?.97*u-.64:paddle?.38*u-.09:-.25))
     if(slit*edge>0)point.addScaledVector(up,-w*e*e*.135)
     tip(point,edge,u,tint,.33+.51*t+.18*(1-age))
    }
    if(k)join(faces,n-cols,n,cols)
    if(wide&&k&&k%2===0){
     join(middle,last,n,cols,2)
     last=n
    }
    if(!k)prior=last=n
    else if(k%skip===0){
     join(coarse,prior,n,cols,wide?3:2)
     prior=n
    }
    slit=split
    // The opposite sides of a tear end at the same midrib. Give one
    // lip its own tangent so the gap changes shape around a moving eye.
    if(split){
     prior=last=n+cols
     for(let i=-half;i<=half;i++){
      const edge=i/half,point=V().fromArray(pos,3*(n+i+half))
      if(split*edge>0){
       point.addScaledVector(axis,.143*widthAt*edge*edge)
       point.addScaledVector(up,-.31*widthAt*edge*edge)
      }
      tip(point,edge,u,tint,.33+.51*t+.18*(1-age))
     }
    }
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('spray',new T.Float32BufferAttribute(uv,4))
  g.setIndex(faces);g.computeVertexNormals()
  g.shadowFaces=coarse
  if(wide)g.middleFaces=middle
  return pool(g,1200,{BOUGH:1,SHRUB:1,UNDERSTORY:kind+1})
 }
 // Wood sorrel carpets the moist, protected pockets between roots. Three
 // rounded leaflets meet at a flexible joint on a shared stem.
 function sorrel(){
  const pos=[],uv=[],faces=[],coarse=[],rand=randomStream(392833)
  function row(p,u,t,tint,shade){
   pos.push(p.x,p.y,p.z);uv.push(u,t,tint,shade)
  }
  function join(dst,start,width,step,skip){
   for(let j=0;j<width-1;j+=step){
    const b=start+j,a=b-width*skip
    dst.push(a,a+step,b,b,a+step,b+step)
   }
  }
  for(let i=0;i<14;i++){
   const a=rand()*TAU,r=Math.sqrt(rand())*.79,tint=rand(),h=.22+.47*rand()
   const out=V(Math.cos(a),0,Math.sin(a)),side=V(-out.z,0,out.x)
   const bow=.49*rand()-.24
   let top
   for(let j=0;j<=4;j++){
    const t=j/4,n=pos.length/3
    top=out.clone().multiplyScalar(r*(.49+.51*t)).addScaledVector(side,bow*(1.-t)*t*2.7).setY(h*t-.42*(1-t))
    for(let k=0;k<=4;k++){
     const b=k*PI*.5
     row(top.clone().addScaledVector(side,.008*Math.cos(b)).addScaledVector(out,.008*Math.sin(b)),k*.5-1,-.2,tint,.42+.45*t)
    }
    if(j)join(faces,n,5,1,1)
    if(j&&j%2===0)join(coarse,n,5,2,2)
   }
   for(let l=0;l<3;l++){
    const b=a+l*TAU/3+.23*rand()
    const u=V(Math.cos(b),0,Math.sin(b)),v=V(-u.z,0,u.x)
    const size=.165+.12*rand(),rise=rand()*.85-.12,twist=rand()*.7-.35
    for(let j=0;j<=12;j++){
     const t=j/12,n=pos.length/3
     for(let k=-6;k<=6;k++){
      const edge=k/6,e=Math.abs(edge)
      const lobe=1.-(2.*e-1.)**2
      const notch=(.24*Math.sqrt(lobe)-.174*e**4)*t*t
      const w=.54*Math.sin(t*PI*.683)+.089*t
      const p=top.clone().addScaledVector(u,size*(t+notch)).addScaledVector(v,size*edge*w)
      p.y+=size*t*(rise-.54*t+(twist+.39*edge)*edge+.038*Math.cos(9*t+edge*4))
      row(p,edge,t,tint,.52+.37*t+.12*Math.abs(edge))
     }
     if(j)join(faces,n,13,1,1)
     if(j&&j%4===0)join(coarse,n,13,3,4)
    }
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('spray',new T.Float32BufferAttribute(uv,4))
  g.setIndex(faces);g.computeVertexNormals();g.shadowFaces=coarse
  return pool(g,320,{BOUGH:1,SHRUB:1,UNDERSTORY:6})
 }
 function fallMesh(pos,uv,faces,coarse){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('spray',new T.Float32BufferAttribute(uv,4))
  g.setIndex(faces);g.computeVertexNormals()
  if(coarse)g.shadowFaces=coarse
  const flags={BOUGH:1,SHRUB:1,UNDERSTORY:5,LITTER:1,REACH:'7.6'}
  if(coarse)flags.DRY=1
  return pool(g,320,flags)
 }
 // Rain weighs the longer tropical blades down against the soil.
 function wetLeaves(){
  const rand=randomStream(0x6462c3)
  const pos=[],uv=[],faces=[]
  for(let i=0;i<70;i++){
   const angle=rand()*TAU,radius=.96*Math.sqrt(rand())
   const x=radius*Math.cos(angle),z=radius*Math.sin(angle),a=TAU*rand()
   const dx=Math.cos(a),dz=Math.sin(a)
   const twig=rand()<.065,len=twig?.055+.19*rand():.063+.152*rand()
   const width=twig?.003+.006*rand():len*(.19+.27*rand())
   const curl=.04+.38*rand(),fold=rand()*.91-.26,tint=twig?-rand():rand(),decay=rand()
   const serrate=rand()>.92,bend=rand()-.5,tilt=(rand()-.5)*.81
   const steps=twig?4:serrate?9:7
   for(let j=0;j<=steps;j++){
    const n=pos.length/3,t=j/steps,u=2*t-1
    for(let k=-1;k<=1;k++){
     const tooth=serrate&&j%2?.59:1
     const r=twig?width*k*(1.-t*.62):width*k*(.012+(.99-.29*u)*(1-u*u))*(.8+.4*rand())*tooth
     const along=len*u+(.08+.27*u)*Math.abs(r)
     const across=r+len*bend*u*u*.64
     // One midrib vertex rests in the soil. Other edges catch the
     // low sun as the blade curls up or folds over a neighbouring leaf.
     const y=twig?.006+.006*decay+width*(1-Math.abs(k)):
       .005+len*(curl*u*u+decay*.084)+Math.abs(r)*(fold+.21*Math.sin(t*7+k))+r*tilt
     pos.push(x+along*dx-across*dz,y,z+along*dz+across*dx)
     uv.push(k,t,tint,.21+decay*.46+.23*Math.abs(k)+.19*Math.abs(u))
    }
    if(j)for(const m of [n-3,n-2])faces.push(m,m+1,m+3,m+3,m+1,m+4)
   }
  }
  return fallMesh(pos,uv,faces)
 }
 // Build the dry litter in layers. Each blade comes to rest on a ridge
 // or a curled edge of the previous layer. A temporary height grid bakes
 // short-range occlusion into the vertices, leaving moving sun shadows
 // to the blade cascade. Neither operation runs during flight.
 const footprint=new Uint8Array(256*256)
 function dryLeaves(){
  const rand=randomStream(0x455bfb),pos=[],uv=[],faces=[],coarse=[]
  const n=256,top=new Float32Array(n*n)
  const cell=(x,z)=>Math.round(n/2+96*x)+Math.round(n/2+96*z)*n
  function join(dst,row,width,step,skip){
   for(let j=0;j<width-1;j+=step){
    const b=row+j,a=b-width*skip
    dst.push(a,a+step,b,b,a+step,b+step)
   }
  }
  for(let i=0;i<191;i++){
   const angle=rand()*TAU,radius=.96*Math.sqrt(rand())
   const x=radius*Math.cos(angle),z=radius*Math.sin(angle),a=TAU*rand()
   const dx=Math.cos(a),dz=Math.sin(a)
   const twig=rand()<.116,len=twig?.072+.171*rand():.036+.066*rand()
   const width=twig?.003+.007*rand():len*(.3+.391*rand())
   const curl=.085+.435*rand(),fold=rand()*.84-.23,tint=twig?-rand():rand()
   const lobe=rand(),decay=rand(),bend=rand()-.5,tilt=(rand()-.5)*.9,twist=rand()*1.3-.65
   const steps=twig?4:len<.078?8:12,cols=twig?3:5,mid=(cols-1)/2
   const start=pos.length/3,phase=rand()*TAU
   let support=-Infinity
   for(let j=0;j<=steps;j++){
    const row=pos.length/3,t=j/steps,u=2*t-1
    for(let k=-mid;k<=mid;k++){
     const edge=k/mid,e=Math.abs(edge)
     // Narrow hornbeam leaves, scalloped oak lobes and broken points.
     const scallop=lobe>.68?.81+.182*Math.sin(t*23+1.15*(1+edge)):1.
     const tooth=j%2&&lobe<.44?.88:1
     const outline=twig?1.-t*.62:.016+(1-u*u)**.66*(1-.28*u)*scallop*tooth
     const r=width*outline*edge*(1.+(.2*rand()-.1)*e)
     const along=len*u+(.13+.32*u)*Math.abs(r)
     const across=r*(1.-e*e*curl*.36)+len*bend*u*u*.63
     const px=x+along*dx-across*dz,pz=z+along*dz+across*dx
     const h=twig?width*(1-e)+len*.061*u*u:
      len*(curl*u*u*.75+.006)+r*(tilt+u*twist)*.86+Math.abs(r)*
       (.67*fold+.18*Math.sin(7.*t+phase+edge)+curl*e*e*.38)
     support=Math.max(support,Math.min(.042,top[cell(px,pz)])-h)
     pos.push(px,h,pz)
     uv.push(edge,t,tint,.68+.23*decay+.13*e)
    }
    if(j)join(faces,row,cols,1,1)
    if(j&&j%2===0)join(coarse,row,cols,mid,2)
   }
   for(let j=start*3;j<pos.length;j+=3){
    const at=cell(pos[j],pos[j+2]),y=pos[j+1]+=support+.004
    // The edges of brittle leaves can stand above a neighbouring
    // blade. A single high point should not suspend the whole pile.
    for(let dz=-n;dz<=n;dz+=n)for(let dx=-1;dx<=1;dx++){
     const k=at+dx+dz
     top[k]=Math.max(top[k],.6*y)
    }
   }
  }
  for(let i=0;i<pos.length;i+=3){
   const at=cell(pos[i],pos[i+2]),y=pos[i+1]
   let shade=0
   for(let dz=-3*n;dz<=3*n;dz+=3*n)for(let dx=-3;dx<=3;dx+=3){
    shade+=Math.min(1,Math.max(0,37*(top[at+dx+dz]-y+.009)))
   }
   uv[4*(i/3)+3]*=(1.-.086*shade)*(.48+.62*Math.min(1,y*24))
  }
  // Soften the shadow where an upturned margin leaves the soil.
  for(let i=0;i<top.length;i++)if(top[i])footprint[i]=Math.max(46,235-3520*top[i])
  return fallMesh(pos,uv,faces,coarse)
 }
 const plants=[model(0),model(1),model(2),model(3),dryLeaves(),model(2,1),model(3,1),wetLeaves(),model(1,1),sorrel()]
 return {
  reset(){for(const p of plants)p.reset()},
  finish(){for(const p of plants)p.finish()},
  // Place overlapping mats directly on the same geographic chart as
  // the walker. Grass thins in deep shade, precisely where fallen leaves
  // accumulate, so a blade or tuft is a poor seed point for this layer.
  litter(centre,X,Z,n,origin,heights,px,pz,delta,tropical,stamp){
   const root=V(),x=delta.dot(X),z=delta.dot(Z),size=1.25
   const cx=Math.floor((px+x)/size),cz=Math.floor((pz+z)/size)
   for(let j=cz-8;j<=cz+8;j++)for(let i=cx-8;i<=cx+8;i++){
    const u=i*size-px,v=j*size-pz
    if((u-x)**2+(v-z)**2>9.7**2)continue
    const at=Math.round(u)+48+(48+Math.round(v))*97
    const h=heights[at]
    if(h<14||h>1040)continue
    const grade=Math.hypot(heights[at+1]-heights[at-1],heights[at+97]-heights[at-97])
    if(grade>1.82)continue
    root.copy(centre).sub(origin).addScaledVector(X,u-x).addScaledVector(Z,v-z).addScaledVector(n,h)
    const roll=randomStream(mixSeed(Math.imul(i,69739)^Math.imul(j,313127)))
    const scale=.69+.45*roll(),spin=roll()
    plants[tropical?7:4].add(root,scale,spin,roll(),roll(),grade)
    if(!tropical)stamp(root,scale,spin,footprint)
    if(tropical&&roll()<.32)plants[1].add(root,.14+.39*roll(),roll(),roll(),0,0)
    if(!tropical&&roll()<.43)plants[9].add(root,.17+.18*roll(),roll(),roll(),0,0)
   }
  },
  add(root,jungle,scale,azimuth,wet,grade,slope){
   const variant=(azimuth*31.12+wet*7.37)%1
   const kind=jungle?(variant>.88?3:variant>.51?2:variant>.25?1:0):variant<.84?1:0
   const shape=!jungle?(kind===1?8:9):kind>1&&((azimuth*7.713+wet*.75)%1)>.55?kind+3:kind
   plants[shape].add(root,scale*(kind===3?1.23:kind===2?1:kind===1?.82:.61),azimuth,wet,grade,slope)
   if(jungle&&kind>1&&wet>.17)plants[0].add(root,scale*(.16+.14*wet),wet,azimuth,grade,slope)
  }
 }
}
