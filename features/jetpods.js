// Paired impulse nacelles. The inlet profiles vary by team, but the
// exhausts all meet the plume at z=7.21 on the existing engine axes.
;(()=>{
 function build({id,pod,paint,accent,white,steel,dark,black,detail,loft,plate,box,patch}){
  // Lip depth, inlet radii, lift, jacket radii, roundness, enamel, spine.
  const [nose,a,b,lift,w,h,exp,coat,stripe]=[
   [-4.72,.72,.72,0,  1.18,1.08,1,  paint,white],
   [-3.88,1.1,.56,0,  1.34,.98, .62,white,paint],
   [-3.62,.99,.86,0,  1.38,1.19,.67,paint,dark],
   [-4.35,.61,.8,.18,1.09,1.11,.87,accent,paint]
  ][id]
  const n=detail?32:12,profile={n,exponent:exp}
  const titanium=0x9cadbd,bronze=0x83624c,hot=0xd9fbff
  for(const s of [-1,1]){
   const x=s*pod
   const mouth=(z,r,c)=>[nose+z,x,lift,r*a,r*b,c]
   const shell=(z,r,c)=>[z,x,0,r*w,r*h,c]
   const ring=(z,r,c)=>[z,x,0,r,r,c]

   // Roll the lip into a deep, shaded recess. Vesper and Rook have
   // swept impellers, Kite and Sable have divided ram ducts.
   if(detail){
    loft([mouth(.48,0,black),mouth(.48,.75,dark),mouth(.13,.78,steel),
     mouth(.04,.8,titanium),mouth(0,.84,titanium),mouth(0,.94,steel),
     mouth(.07,1,dark),mouth(.29,1.05,black),mouth(.36,1.06,black)],{...profile,metal:true})
    loft([mouth(.18,.758,paint),mouth(.24,.758,paint)],{...profile,lit:true})
    if(id===0||id===3){
     const blade=(r,t,z)=>[x+s*a*r*Math.cos(t),lift+b*r*Math.sin(t),nose+z]
     for(let i=0;i<16;i++){
      const t=TAU*i/16
      plate([blade(.2,t,.24),blade(.78,t+.31,.34),blade(.78,t+.6,.41),
       blade(.2,t+.42,.36)],steel,{metal:true})
     }
     loft([mouth(-.03,0,titanium),mouth(.02,.13,steel),mouth(.17,.24,accent),
      mouth(.26,.26,dark),mouth(.48,.26,black)],{n:16,metal:true})
    }else{
     for(let j=-2;j<=2;j++){
      box(x,j*.25*b,nose+.33,(1.59-.05*j*j)*a,.055,.18,steel,{rx:.35,metal:true})
     }
     for(const i of id===1?[-.32,.32]:[0])box(x+i,0,nose+.23,.07,b*1.57,.14,accent)
    }
   }else loft([mouth(.15,0,black),mouth(0,.82,steel),mouth(.04,1,dark),mouth(.36,1.06,dark)],profile)

   // Adjacent coloured sectors share a contour, with no overlapping
   // decal surfaces. A dark service strip runs underneath the engine.
   const arc=(start,end)=>({n:end-start,exponent:exp,arc:[start*TAU/n,end*TAU/n]})
   const sections=detail?[[-4,6,coat],[6,10,stripe],[10,20,coat],[20,28,dark]]:
    [[-2,2,coat],[2,4,stripe],[4,8,coat],[8,10,dark]]
   for(const [lo,hi,c] of sections){
    const body=[mouth(.36,1.06,c),[nose*.53,x,lift*.35,.7*w+.32*a,.7*h+.32*b,c],shell(-.67,1,c)]
    if(detail)body.push(shell(2.98,1,dark),shell(3.045,1,c))
    body.push(shell(3.52,.98,coat===white?paint:white),shell(3.84,.96,accent),
     shell(4.16,.94,dark),shell(4.23,.87,dark),ring(4.23,.76,dark))
    loft(body,arc(lo,hi))
   }
   if(detail){
    // Paired louvres on the crown and belly, with a bright rail down
    // each shoulder. Each raised blade tapers back into the jacket.
    for(const mid of [8,24]){
     const vent=arc(mid-2,mid+2)
     loft([shell(-.43,1.008,black),shell(1.59,1.008,black)],vent)
     for(let j=0;j<5;j++){
      const z=-.37+j*.39
      loft([shell(z,1,steel),shell(z+.16,1.078,titanium),
       shell(z+.21,1.078,dark),shell(z+.23,1,dark)],{...vent,metal:true})
     }
    }
    for(const mid of [4,12,20,28]){
     loft([shell(-.52,1.008,accent),shell(2.76,1.008,accent)],arc(mid-1,mid+1))
     const light=s>0?arc(mid,mid+1):arc(mid-1,mid)
     loft([shell(1.64,1.02,paint),shell(2.49,1.02,paint)],{...light,lit:true})
    }
    // Follow the same two radial segments as the outboard service rail.
    patch(1,2,(u,v)=>{
     const a=(3+2*v)*TAU/n
     return [x+s*w*1.019*Math.cos(a)**exp,h*1.019*Math.sin(a)**exp,.55+s*(.5-u)*2]
    },white,{lit:true,badge:true})
   }

   // The round pressure sleeve fits through the end of the fairing.
   // Leave the heat exchanger exposed between two raised collars.
   if(detail){
    const alloy={n,metal:true}
    loft([ring(4.12,.92,titanium),ring(4.32,1.01,steel),ring(4.46,1.01,dark),
     ring(4.54,.96,black),ring(5.41,.96,steel),ring(5.52,1.13,dark),
     ring(5.65,1.13,titanium),ring(5.7,1.15,accent),ring(6.08,1.14,steel),
     ring(6.18,1.1,black),ring(6.99,1,dark),ring(7.23,.94,steel),
     ring(7.23,.85,black),ring(7.07,.75,dark),ring(7.07,0,black)],alloy)
    for(let i=0;i<4;i++){
     const z=4.57+i*.21
     loft([ring(z,.95,bronze),ring(z+.055,1.035,steel),
      ring(z+.115,1.035,dark),ring(z+.13,.95,dark)],alloy)
    }
    loft([ring(5.79,1.16,paint),ring(5.86,1.16,paint)],{n,lit:true})
    // Individual nozzle petals leave narrow dark slots between them.
    const count=[12,10,8,14][id]
    for(let i=0;i<count;i++){
     const step=TAU/count,angle=i*step,arc=[angle,angle+.89*step]
     const petal=[ring(6.14,1.09,steel),ring(6.34,1.155,i%2?steel:dark),
      ring(7.06,1.08,steel),ring(7.31,.99,titanium),ring(7.31,.87,dark),
      ring(7.14,.86,black)]
     loft(petal,{n:3,arc,metal:true})
     for(const t of arc){
      plate(petal.map(([z,,,r])=>[x+r*Math.cos(t),r*Math.sin(t),z]),dark,{metal:true})
     }
     loft([ring(7.32,.957,paint),ring(7.32,.91,paint)],{n:2,arc:[angle+.14*step,angle+.75*step],lit:true})
    }
   }else{
    loft([ring(4.1,.91,dark),ring(4.4,1,steel),ring(5.36,1,accent),
     ring(5.61,1.13,dark),ring(7.26,1.02,steel),ring(7.26,.77,black),ring(7.07,0,black)],{n,metal:true})
   }
   loft([ring(7.1,.79,paint),ring(7.16,.69,hot),ring(7.16,.62,dark),
    ring(7.17,.54,paint),ring(7.21,.43,hot),ring(7.21,0,hot)],{n,lit:true})
  }
 }
 F.add('jetpods',{build})
})()
