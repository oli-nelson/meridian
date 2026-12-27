// Grand Prix shells share the same scale, local axes and wingtip locations
// as the recorded grid. Everything except the exhaust is fixed to the hull.
;(()=>{
 const white=0xe6edf2,steel=0x8094a6,dark=0x172736,black=0x070e18,glass=0x102e45
 const accents=[0xae1c33,0x087889,0xb64c0d,0x5731a1]
 const teams=[0xf64030,0x13daca,0xffc333,0x9861f6]
 const mix=(a,b,u)=>a+(b-a)*u
 const signed=(x,e)=>Math.sign(x)*Math.abs(x)**e
 // The projected span is also used to choose the mesh for a long lens.
 const shapes=[[8.9,6.1,1.3,3.8],[10.4,2.1,-.8,5.1],[8.6,4.2,2,4.7],[9.2,6.8,-1.2,3.2]]
 const tips=shapes.map(([span,sweep,rise])=>V(span,rise,sweep+2))

 // One indexed skin per resolution, plus the luminous details. Duplicate
 // vertices at hard edges and paint boundaries, share them on curved panels.
 function batch(){
  const create=()=>({xyz:[],colors:[],index:[],finish:[]})
  const hull=create(),lamps=create(),uv=[],palette=new Map()
  function vertex(b,p,tint,o,u=0,v=0){
   if(!palette.has(tint))palette.set(tint,new T.Color(tint))
   const c=palette.get(tint)
   b.xyz.push(...p);b.colors.push(c.r,c.g,c.b)
   if(b===hull)b.finish.push(o.glass?2:o.metal?1:0)
   else if(o.badge)uv.push((70+430*u)/512,(10+108*v)/128)
   else uv.push(.05,.5)
  }
  function plate(points,tint,o={}){
   const b=o.lit?lamps:hull,start=b.xyz.length/3
   for(const p of points)vertex(b,p,tint,o)
   for(let i=2;i<points.length;i++)b.index.push(start,start+i-1,start+i)
  }
  function patch(m,n,at,tint,o={},wrap=false){
   const b=o.lit?lamps:hull,start=b.xyz.length/3,stride=wrap?m:m+1
   for(let j=0;j<=n;j++)for(let i=0;i<stride;i++){
    vertex(b,at(i/m,j/n),tint,o,i/m,j/n)
    if(i===m||j===n)continue
    const a=start+j*stride+i,c=i===stride-1?a-i:a+1
    b.index.push(a,c,a+stride,c,c+stride,a+stride)
   }
  }
  function loft(rows,o={}){
   const {arc=[0,TAU],exponent=1,n=24}=o
   const circle=Array.from({length:n+1},(_,i)=>{
    const a=mix(arc[0],arc[1],i/n)
    return [signed(Math.cos(a),exponent),signed(Math.sin(a),exponent)]
   })
   for(let i=1;i<rows.length;i++){
    patch(n,1,(u,v)=>{
     const [z,x,y,w,h]=rows[i-1+v],c=circle[Math.round(u*n)]
     return [x+w*c[0],y+h*c[1],z]
    },rows[i-1][5],o,Math.abs(arc[1]-arc[0])>=TAU-1e-6)
   }
  }
  function box(x,y,z,w,h,d,tint,o={}){
   const q=Q().setFromEuler(new T.Euler(o.rx||0,o.ry||0,o.rz||0)),pts=[]
   for(let i=0;i<8;i++){
    const v=V(i&1?w/2:-w/2,i&2?h/2:-h/2,i&4?d/2:-d/2).applyQuaternion(q)
    pts.push([x+v.x,y+v.y,z+v.z])
   }
   for(const face of [[0,2,3,1],[4,5,7,6],[1,3,7,5],[0,4,6,2],[0,1,5,4],[2,6,7,3]])
    plate(face.map(i=>pts[i]),tint,o)
  }
  function geometry(b){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(b.xyz,3))
   g.setAttribute('color',new T.Float32BufferAttribute(b.colors,3))
   g.setIndex(b.index)
   if(b===hull){
    g.setAttribute('finish',new T.Float32BufferAttribute(b.finish,1))
    g.computeVertexNormals()
   }else g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   return g
  }
  return {loft,plate,box,patch,geometry:()=>[geometry(hull),geometry(lamps)],lamps:()=>geometry(lamps)}
 }
 // The illuminated callsign plaque shares a texture with the running
 // lights. The white strip along the left edge preserves their colours.
 function plaque(pilot){
  const tex=makeScreen(512,128),c=tex.image.getContext('2d')
  c.fillStyle='#fff';c.fillRect(0,0,512,128)
  c.fillStyle='#0a1422';c.fillRect(60,0,452,128)
  c.transform(1,0,-.19,1,13,0)
  c.fillStyle=pilot.color
  for(let i=0;i<3;i++)c.fillRect(86+i*21,25,12,77)
  c.fillRect(170,97,301,6)
  c.fillStyle='#deeaf6';c.font='900 72px sans-serif'
  c.fillText(pilot.name.toUpperCase(),164,84,310)
  tex.anisotropy=4;tex.needsUpdate=true
  return tex
 }

 // A closed blue visor reflects the sky and a hard horizon. Keep a little
 // bounce from the paint in orbital shadow, where the ambient light is tiny.
 function enamel(){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.38,metalness:.22})
  m.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float finish; varying float coating;\n'+shader.vertexShader
    .replace('#include <color_vertex>','#include <color_vertex>\n coating=finish;')
   shader.fragmentShader='varying float coating;\n'+shader.fragmentShader
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+`
     if(coating>.5){metalnessFactor=coating>1.5?.24:.58;roughnessFactor=coating>1.5?.14:.29;}
    `)
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+`
     vec3 toEye=normalize(vViewPosition);
     float rim=pow(1.-clamp(dot(normal,toEye),0.,1.),3.);
     totalEmissiveRadiance+=diffuseColor.rgb*.074+vec3(.11,.18,.26)*(.028+.36*rim);
     if(coating>1.5){
      vec3 r=reflect(-toEye,normal);
      float y=r.y+.12*r.x;
      totalEmissiveRadiance+=vec3(.15,.43,.65)*(.6*rim+.16*smoothstep(-.2,.25,y)
        +.57*exp(-abs(y-.15)*24.)+.25*exp(-abs(y-.7)*13.));
     }
    `)
  }
  return m
 }
 // Frame stations run from the radome to the aft bulkhead. Each row gives
 // length, waterline, half-beam, depth and the extra rise of the visor.
 function fuselage(ctx){
  const {id,paint,accent,detail,patch,box,loft}=ctx
  const [length,beam,height,crown,shape,base,trim]=[
   [12.4,.95,.94,1.08,.83,paint,white],
   [10.5,1.06,.87,.96,.72,white,paint],
   [9.6,1.12,1,1.02,.58,paint,dark],
   [11.6,.89,1,1.20,.78,dark,paint]
  ][id]
  const nose=id===2?.55:.13
  const frames=[
   [-length,-.20,nose,.08,0],[-length+.55,-.17,nose+.33,.24,0],
   [-7.65,-.08,1.04,.52,0],[-6.3,0,1.37,.7,0],
   [-5,0,1.61,.91,.32],[-3.4,0,1.88,1.07,.83],
   [-1.6,0,2.1,1.21,1],[-.15,0,2.2,1.27,.91],
   [1.32,0,2.29,1.3,.57],[3.3,0,2.22,1.28,.19],
   [5.36,.015,1.94,1.11,0],[6.38,0,1.63,.93,0]
  ]
  function surface(s,u,a,offset=0){
   const i=Math.min(frames.length-2,Math.floor(u)),f=u-i
   const A=frames[Math.max(0,i-1)],B=frames[i],C=frames[i+1],D=frames[Math.min(frames.length-1,i+2)]
   const at=k=>mix(B[k],C[k],f)+.5*f*(1-f)*((2*B[k]-A[k]-C[k])*(1-f)+(2*C[k]-D[k]-B[k])*f)
   const visor=Math.max(0,1-(a/1.055)**2)**1.5*Math.max(0,at(4))*crown
   return [s*(at(2)*beam+offset)*signed(Math.sin(a),shape),
    at(1)+(at(3)*height+offset)*signed(Math.cos(a),shape)+visor,at(0)]
  }
  // Split neighbouring panels at identical coordinates. Even a narrow
  // stripe needs the profile's edge vertices to avoid cracks in a flyby.
  function stations(bounds,density){
   const list=[bounds[0]]
   for(let j=1;j<bounds.length;j++){
    const a=bounds[j-1],b=bounds[j],count=Math.max(1,Math.round((b-a)*density))
    for(let i=1;i<count;i++)list.push(mix(a,b,i/count))
    list.push(b)
   }
   return list
  }
  const angles=stations([0,.27,.4,1.06,1.16,1.49,1.63,2.13,PI],detail?7:2)
  const lengths=stations([0,.81,2,3.21,3.34,6.6,6.71,7.88,8.05,10.06,11],detail?4:1.35)
  for(const s of [-1,1]){
   function band(a,b,from,to,tint,o={}){
    const arc=[a,...angles.filter(t=>t>a&&t<b),b],along=[from,...lengths.filter(t=>t>from&&t<to),to]
    const m=arc.length-1,n=along.length-1
    patch(m,n,(u,v)=>surface(s,along[Math.round(v*n)],arc[Math.round(u*m)],o.pad||0),tint,o)
   }
   // The canopy and its sill meet the surrounding skin along shared
   // contours. The underside is a graphite heat shield with side chines.
   band(0,1.06,0,.81,dark,{metal:true})
   band(0,.27,.81,3.21,trim)
   band(.27,1.06,.81,3.21,base)
   band(0,1.06,3.21,3.34,dark)
   band(0,1.06,3.34,6.6,glass,{glass:true})
   band(0,1.06,6.6,6.71,dark)
   band(0,1.06,6.71,7.88,glass,{glass:true})
   band(0,1.06,7.88,8.05,steel,{metal:true})
   band(0,.4,8.05,10.06,trim)
   band(.4,1.06,8.05,10.06,base)
   band(0,1.06,10.06,11,dark)
   band(1.06,1.16,0,11,dark)
   band(1.16,1.49,0,11,base)
   band(1.49,1.63,0,11,trim)
   band(1.63,2.13,0,11,accent)
   band(2.13,PI,0,11,dark)
   for(let k=1;k<angles.length;k++)for(const u of [0,11]){
    ctx.plate([[0,frames[u][1],frames[u][0]],surface(s,u,angles[k-1]),surface(s,u,angles[k])],dark)
   }
   if(!detail)continue
   // Tinted brow, windscreen rail and the recessed running lamps.
   band(1.105,1.15,3.14,8.22,steel,{metal:true,pad:.018})
   band(.99,1.06,3.34,7.88,0x356389,{pad:.024})
   band(1.27,1.55,1.52,3.7,black,{pad:.021})
   band(1.33,1.43,1.64,2.94,0xaff6ff,{pad:.037,lit:true})
   band(1.33,1.43,3.06,3.36,paint,{pad:.037,lit:true})
   for(const a of [1.32,1.71,2.84])band(a,a+.045,8.42,10.68,steel,{pad:.028,metal:true})
   for(const t of [2.28,4.46,8.37,9.83])band(1.16,2.68,t,t+.036,black,{pad:.024})
   for(let j=0;j<7;j++){
    const t=8.44+j*.18
    band(.51,.89,t,t+.12,black,{pad:.04})
    band(.51,.89,t,t+.046,steel,{pad:.068,metal:true})
   }
   // Ceramic tiles along the ventral keel.
   band(2.28,2.53,2,10,base,{pad:.028})
   for(let i=0;i<8;i++)band(2.18,PI,2+i,2+i+.055,black,{pad:.034})
  }
  const opts={exponent:shape,n:detail?36:14,metal:true}
  loft([[6.32,0,0,1.63*beam,.93*height,steel],[6.53,0,0,1.59*beam,.89*height,black],
   [6.53,0,0,1.39*beam,.73*height,dark],[6.46,0,0,1.32*beam,.68*height,dark],[6.46,0,0,0,0]],opts)
  // Distinct tail lights for overtakes in shadow. These are visible even
  // at distances where individual radiator vanes have been dropped.
  const lamp=(x,y,w,h,tint)=>box(x*beam,y,6.655,w*beam,h,.035,tint,{lit:true})
  if(id===1){
   lamp(0,.31,2.52,.092,paint)
   lamp(0,.11,1.74,.048,white)
  }
  if(id===3){
   const rim=(z,r,col)=>[z,0,0,r,r,col]
   loft([rim(6.42,.61,steel),rim(6.63,.53,black),rim(6.63,.39,dark),rim(6.55,0)],opts)
   loft([rim(6.65,.47,paint),rim(6.65,.414)],{n:detail?24:12,lit:true})
  }
  for(const s of [-1,1]){
   if(id!==1)box(.91*beam*s,.06,6.54,.79*beam,.68,.18,black)
   if(!id){
    lamp(.89*s,.24,.71,.085,paint)
    lamp(.89*s,.03,.52,.06,white)
   }
   if(id===2)for(let i=0;i<3;i++)lamp(s*(.67+i*.22),.04,.115,.5-.08*i,paint)
   if(id===3)for(const y of [.23,.04,-.15])lamp(.96*s,y,.48,.069,y===.04?white:paint)
  }
  if(detail&&id===1)for(let i=0;i<3;i++)box(0,-.08-.13*i,6.56,2-i*.23,.054,.18,steel,{metal:true})
  if(detail&&(id===0||id===2))for(let i=-3;i<=3;i++)box(.097*i,0,6.56,.046,1.08,.23,steel,{metal:true})
 }
 // Vesper's swept delta, Kite's downturned crescent, Sable's high gull
 // wing and Rook's cranked arrow. Each station is x, lift, leading edge,
 // trailing edge and half-thickness. The outboard lamps shed the wake.
 function wings(ctx){
  const {id,paint,accent,detail,pod,plate,box,loft}=ctx
  const [span,sweep,rise]=shapes[id]
  const [inner,outer,tipLead,deck,stripe]=[
   [[1.14,0,-6.1,5.15,.42],[6.8,.46,2.1,7.36,.25],5.54,paint,white],
   [[1.14,0,-4.8,5.26,.46],[8.1,.12,-.15,5.7,.26],.14,paint,dark],
   [[1.14,0,-5.24,5.32,.52],[7.38,.67,.47,6.1,.32],2.65,paint,dark],
   [[1.04,0,-6.72,5.2,.42],[7.43,.04,3.54,7.95,.28],6.03,dark,paint]
  ][id]
  const spanPlan=[inner,[pod,0,-2.62,5.28,.37],outer,[span,rise,tipLead,sweep+2,.065]]
  const chords=detail?[0,.048,.077,.142,.165,.71,.725,.91,.94,1]:[0,.08,.165,.72,.94,1]
  const profile=t=>t<.08?.16+t*9.5:t<.165?.92+(t-.08)*.94:1-(t-.165)*1.13
  for(const s of [-1,1]){
   for(let j=1;j<spanPlan.length;j++){
    const prev=spanPlan[j-1],next=spanPlan[j]
    const intervals=j===2?[0,.39,.61,.68,.72,.89,1]:[0,.82,.92,1]
    const skin=(t,u,face)=>{
     const v=k=>mix(prev[k],next[k],t)
     return [s*v(0),v(1)+face*v(4)*profile(u),mix(v(2),v(3),u)]
    }
    for(const face of [-1,1])for(let i=1;i<intervals.length;i++){
     const a=intervals[i-1],b=intervals[i]
     const panel=j===2?(i===3||i===5?stripe:i===4?white:deck):j===3?(i===2?white:i===3?accent:deck):deck
     for(let k=1;k<chords.length;k++){
      const c=chords[k-1],d=chords[k]
      const tint=c===0?steel:c<.077?black:c===.142||c===.71||c===.91?dark:
       c>=.94?accent:c>=.72?(i%2===0?dark:accent):panel
      plate([skin(a,c,face),skin(a,d,face),skin(b,d,face),skin(b,c,face)],tint,{metal:c===0})
     }
     if(detail&&j>1&&face===1){
      // Control-surface seams, actuators and matched navigation lamps.
      const [x,y,z]=skin(b,.81,face)
      if(i<intervals.length-1&&b-a>.12)box(x,y,z,.09,.075,.46,steel,{metal:true})
     }
    }
    for(const t of [0,1])plate([skin(0,t,-1),skin(1,t,-1),skin(1,t,1),skin(0,t,1)],dark)
   }
   const x=s*span
   loft([[tipLead-.24,x,rise,0,0,steel],[tipLead+.11,x,rise,.128,.145,dark],
    [sweep+1.62,x,rise,.114,.11,accent],[sweep+1.76,x,rise,.11,.1]],{n:detail?12:6})
   loft([[sweep+1.76,x,rise,.118,.106,paint],[sweep+1.97,x,rise,.08,.077,white],
    [sweep+2,x,rise,0,0]],{lit:true,n:8})
   if(detail)box(x,rise+.1,tipLead+.48,.084,.063,.49,s>0?0x42ffb6:0xff5141,{lit:true})
   if(id===1||id===3){
    // Kite has raked foreplanes. Rook uses compact swept canards.
    const tip=id===1?4.56:3.37,front=id===1?-6.34:-5.72
    const a=[s*.95,.18,-6.65],b=[s*tip,.42,front],c=[s*tip,.42,front+.7],d=[s*1.35,.18,id===1?-3.15:-4.58]
    const e=[s*1.32,-.06,-5]
    const root=f=>a.map((v,i)=>mix(v,b[i],f)),rear=f=>d.map((v,i)=>mix(v,c[i],f))
    for(const [u,v,color] of [[0,.62,paint],[.62,.68,dark],[.68,.78,white],[.78,1,accent]])
     plate([root(u),root(v),rear(v),rear(u)],color)
    plate([a,b,e],white);plate([b,c,e],accent);plate([e,c,d],dark)
   }
  }
 }

 // Cut racing numbers into the broad outboard face of each stabilizer.
 // Stroke ends are bevelled. All markings share the skin's draw call.
 function number(code,point,tint,plate){
  for(let n=0;n<2;n++){
   const strokes=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abcdfg'][+code[n]]
   const bars=[[0,0,1,0],[1,0,1,1],[1,1,1,2],[0,2,1,2],[0,1,0,2],[0,0,0,1],[0,1,1,1]]
   for(const key of strokes){
    const [x,y,a,b]=bars[key.charCodeAt(0)-97],dx=a-x,dy=b-y
    const p=(u,v)=>{
     const h=y+dy*u+dx*v
     return point((x+dx*u-dy*v+1.55*n+.18*(1-h)-1.275)*.485,(1-h)*.51)
    }
    plate([p(-.05,0),p(.1,-.15),p(.9,-.15),p(1.05,0),p(.9,.15),p(.1,.15)],tint)
   }
  }
 }
 function fins(ctx){
  const {id,pod,detail,paint,accent,plate}=ctx
  // Root, tip height, outward cant, leading sweep, top chord, race number.
  const [start,height,cant,rake,chord,code]=[
   [1.32,3.16,1.31,3.28,1.25,'07'],[1.16,2.5,2.23,1.26,2.46,'14'],
   [1.61,3.42,.48,1.71,2.43,'32'],[1.22,3.58,-.91,2.64,1.88,'86']
  ][id]
  for(const s of [-1,1]){
   const at=(u,v,f)=>[s*(pod+cant*v+f*(.175-.115*v)),.45+height*v,
    start+rake*v+mix(5.36-start,chord,v)*u]
   for(const f of [-1,1]){
    const panel=(a,b,c,d,color)=>plate([at(a,c,f),at(b,c,f),at(b,d,f),at(a,d,f)],color)
    panel(0,.075,0,1,steel)
    panel(.075,.83,0,.14,accent)
    panel(.075,.83,.14,.76,id===1||id===2?dark:paint)
    panel(.075,.83,.76,.815,white)
    panel(.075,.83,.815,.93,id===1?paint:accent)
    panel(.075,.83,.93,1,paint)
    panel(.83,.86,0,1,black);panel(.86,1,0,1,dark)
   }
   for(const u of [0,1])plate([at(u,0,-1),at(u,0,1),at(u,1,1),at(u,1,-1)],dark)
   plate([at(0,1,-1),at(0,1,1),at(1,1,1),at(1,1,-1)],white)
   if(detail){
    const scale=height<3?.86:1
    const mark=(x,y)=>{
     const v=.472+y*scale/height
     const p=at(.446,v,1)
     p[0]+=s*.012;p[2]-=s*x*scale
     return p
    }
    number(code,mark,id===1||id===2?paint:white,plate)
    plate([mark(-.66,-.74),mark(.65,-.74),mark(.74,-.65),mark(-.57,-.65)],white)
   }
  }
 }
 let halo
 function build(pilot,id){
  const group=new T.Group(),lights=[],paint=teams[id],accent=accents[id],pod=shapes[id][3]
  group.name=pilot.name
  const materials=[enamel(),new T.MeshBasicMaterial({map:plaque(pilot),vertexColors:true,side:T.DoubleSide})]
  function shell(detail){
   const b=batch(),ctx={id,pod,paint,accent,white,steel,dark,black,detail,...b}
   fuselage(ctx);wings(ctx);fins(ctx)
   F.modules.jetpods.build(ctx)
   return b.geometry().map((g,i)=>{
    const mesh=new T.Mesh(g,materials[i])
    group.add(mesh)
    return mesh
   })
  }
  const near=shell(true),far=shell(false)
  if(!halo){
   halo=makeScreen(64,64)
   const c=halo.image.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32)
   for(const [r,a] of [[0,1],[.16,.65],[.38,.2],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')')
   c.fillStyle=g;c.fillRect(0,0,64,64);halo.needsUpdate=true
  }
  const glow=new T.SpriteMaterial({map:halo,color:pilot.color,blending:T.AdditiveBlending,depthWrite:false})
  const jets=batch()
  for(const s of [-1,1]){
   const x=s*pod
   const light=new T.Sprite(glow)
   light.position.set(x,0,7.6);lights.push(light);group.add(light)
   jets.loft([[0,x,0,.61,.61,paint],[1.9,x,0,.68,.68,paint],
    [6.8,x,0,.47,.47,paint],[25,x,0,.03,.03]],{lit:true,n:16})
  }
  const exhaust=new T.MeshBasicMaterial({
   vertexColors:true,transparent:true,opacity:.7,depthWrite:false,blending:T.AdditiveBlending})
  // Fade each plume across its projected width as well as along the flow.
  // The brighter compression cells should disappear before the wispy tail.
  exhaust.onBeforeCompile=shader=>{
   const vary='varying float jetZ,jetFace;\n'
   shader.vertexShader=vary+shader.vertexShader
    .replace('#include <project_vertex>','#include <project_vertex>\n'+`
     jetZ=position.z;
     jetFace=dot(normalize(normalMatrix*normal),normalize(-mvPosition.xyz));
    `)
   shader.fragmentShader=vary+shader.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>\n'+`
     float core=smoothstep(.03,.85,abs(jetFace));
     float cells=pow(.5+.5*cos(2.15*jetZ),3.)*exp(-.25*jetZ);
     float falloff=exp(-jetZ*.153)*(1.-smoothstep(11.,25.,jetZ));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),.88*falloff*core*core);
     diffuseColor.a*=falloff*core*(.65+.54*core+.55*cells);
    `)
  }
  const plumeGeometry=jets.lamps()
  plumeGeometry.computeVertexNormals()
  const plumes=new T.Mesh(plumeGeometry,exhaust)
  plumes.position.z=7.21;group.add(plumes)
  cosmos.weatherOutpost(group)
  scene.add(group)
  return {group,lights,plumes,near,far}
 }
 F.add('racer',{build,tips})
})()
