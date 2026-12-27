// Check the packed generator against the game's actual terrain field.
// Pass world codes to investigate a particular course or seed.
const {chromium,executablePath}=require('./browser.cjs')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')

async function test(){
 const path=resolve(__dirname,'../meridian.html')
 const html=readFileSync(path,'utf8').replace('\nprepareFlight()\n','\npreflight.remove()\n')
 const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  await page.route('**/meridian.html*',route=>route.fulfill({contentType:'text/html',body:html}))
  const worlds=process.argv.slice(2)
  if(!worlds.length)worlds.push('1A040262','00000001','DEADBEEF','FFFFFFFF','DAA66D2B','F519F85A')
  for(const world of worlds){
   await page.goto(pathToFileURL(path).href+'?capture=1&world='+encodeURIComponent(world))
   const result=await page.evaluate(()=>{
    const {list,prepare}=F.modules.circuits
    const courses=list(),repeat=list()
    const ensure=(ok,why)=>{if(!ok)throw Error(worldCode(seed)+' '+why)}
    ensure(courses.length===planets.length&&new Set(courses.map(c=>c.destination)).size===planets.length,'calendar')
    let clearance=Infinity,turns=Infinity,gaps=0,close=0
    for(const [index,c] of courses.entries()){
     prepare(c)
     const {warpIndex,title,laps,lapSize,worlds}=c
     const copy=prepare(repeat[index]),gates=c.gates.slice(0,lapSize)
     ensure(c.st.planet===c.p&&!c.st.ground&&!c.st.orbit&&c.destination!==c.p,title+' station')
     ensure(laps>=3&&c.gates.length===lapSize*laps&&gates.at(-1).pos.equals(c.grid),title+' open course')
     ensure(c.gates.every((g,i)=>g.pos.equals(copy.gates[i].pos)&&g.pos.equals(gates[i%lapSize].pos)),title+' changed on rebuild')
     const jumps=gates.filter(g=>g.phase==='warp')
     ensure(jumps.length===worlds.length&&jumps.every((g,j)=>g.planet===worlds[j]),title+' itinerary')
     const home=gates.slice(-2)
     ensure(home[0].planet===c.p&&home[1].planet===c.p&&!ringIntercept(c.st,home[0].pos,c.grid,600),title+' home sprint')
     for(const [j,p] of worlds.slice(1).entries()){
      const start=gates.indexOf(jumps[j])+1,end=gates.indexOf(jumps[j+1])
      const section=gates.slice(j?start:0,end+1)
      const entry=gates[start],height=x=>x.distanceTo(p.pos)-p.radius
      ensure(entry.phase==='entry'&&height(entry.pos)>10000&&height(entry.pos)<12000,title+' ingress')
      ensure(gates[start+1].pos.clone().sub(entry.pos).normalize().dot(entry.dir)>.99999,title+' exit heading')
      const plunge=section.filter(g=>g.phase==='entry')
      ensure(plunge.length>=5&&plunge[1].speed>=4000&&plunge[1].speed<=5000,title+' short dive')
      ensure(plunge.slice(2).every((g,i)=>g.speed<plunge[i+1].speed),title+' dive braking')
      const gap=x=>height(x)-levelAt(p,x.clone().sub(p.pos).normalize())
      let prev=c.grid,last,bends=0,station=0,bank=0,reversals=0,throat=false,tight=false
      for(const [i,g] of section.entries()){
       const label=title+' gate '+i
       ensure(g.seconds>0&&g.speed>0&&g.radius>0&&ahead.clone().applyQuaternion(g.q).dot(g.dir)>.99999,label+' frame')
       if(g===entry){prev=g.pos;last=null;continue}
       const axis=g.pos.clone().sub(prev).normalize(),side=axis.clone().cross(g.up).normalize()
       const degrees=last?last.angleTo(axis)*180/PI:0
       ensure(degrees<60&&g.seconds>1,label+' turn or timing')
       if(!j&&i<=warpIndex){
        if(degrees>=35)station++
        ensure(g.speed>=650&&!ringIntercept(c.st,prev,g.pos,600),label+' station speed or clearance')
       }else{
        if(g.phase==='pass'||g.phase==='warp'){
         ensure(g.speed>=800&&g.speed<=1000,label+' mountain pace')
         if(degrees>=35&&degrees<=55){
          const side=last.clone().cross(axis).dot(g.up)
          if(side*bank<0)reversals++
          bank=side;bends++
         }
        }
        const count=Math.ceil(prev.distanceTo(g.pos)/45)
        for(let j=0;j<=count;j++){
         const at=prev.clone().lerp(g.pos,j/count)
         for(const offset of [-110,0,110]){
          const d=gap(at.clone().addScaledVector(side,offset))
          ensure(d>120,label+' low corridor '+d)
          clearance=Math.min(clearance,d)
         }
         // A genuine notch has terrain above the flight path on both
         // sides at the same time. Check between gates as well as at them.
         if(!tight&&g.phase==='pass'&&j%3===0){
          const wall=sign=>[300,400,500,600,750,920,1080,1225].find(d=>gap(at.clone().addScaledVector(side,sign*d))<0)
          const left=wall(-1),right=wall(1)
          if(left&&right){throat=true;tight=Math.max(left,right)<=600}
         }
        }
        for(let j=0;j<90;j++){
         const radial=right.clone().applyAxisAngle(ahead,TAU*j/90).applyQuaternion(g.q)
         ensure(gap(g.pos.clone().addScaledVector(radial,1.105*g.radius))>0,label+' buried rim')
        }
       }
       last=axis;prev=g.pos
      }
      // Carry the last flight vector through the line without braking.
      for(let d=0;d<=3000;d+=40)ensure(gap(prev.clone().addScaledVector(last,d))>120,title+' finish runoff')
      ensure((j||station>=3)&&bends>=5&&reversals>=2,title+' missing switchbacks')
      turns=Math.min(turns,bends)
      if(throat&&!j)gaps++
      if(tight&&!j)close++
     }
    }
    ensure(gaps>=courses.length-1,'too few courses between mountain walls')
    if(seed===defaultSeed)ensure(close>=4,'default courses lost their tight 600 m passages')
    return worldCode(seed)+' · '+courses.length+' circuits passed · '+turns+'+ hard turns · '+gaps+' narrow passes ('+close+' within 600 m) · '+Math.floor(clearance)+' m minimum clearance'
   })
   console.log(result)
  }
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
