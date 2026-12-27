// Fixed flight paths in the packed game, with no dependency on GPU timing.
const {chromium,executablePath}=require('./browser.cjs')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')

async function test(){
 const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  await page.goto(pathToFileURL(resolve(__dirname,'../meridian.html')).href+'?capture=1&world=1A040262')
  console.log(await page.evaluate(()=>{
   F.boot()
   const air=F.modules.vortices,port=planets[0].hub
   const check=(ok,message)=>{if(!ok)throw Error(message)}
   const mesh=()=>scene.children.find(o=>o.name==='Wingtip vapour')
   const head=()=>mesh().geometry.attributes.trace.getY(0)
   const offset=V(0,6,36).applyQuaternion(port.rot)
   const tip=()=>{
    const xyz=mesh().geometry.attributes.position
    return V().fromBufferAttribute(xyz,0).lerp(V().fromBufferAttribute(xyz,1),.5)
   }
   function fly({hz=60,speed=600,height=1200,yaw=0,rival=false}={}){
    orbit.active=!rival
    for(let i=-hz;i<=0;i++){
     time+=1/hz
     const t=i/hz
     pos.copy(world(port,-.5*speed*yaw*t*t,height,-speed*t))
     rot.copy(port.rot).multiply(Q().setFromAxisAngle(up,yaw*t))
     eye.copy(pos).add(offset)
     telemetry()
     if(rival)air.rival({id:1,pos:world(port,0,height,-speed*t-80),rot},1)
     air.light()
    }
   }
   fly()
   check(mesh()?.visible,'Missing chase-view wake')
   const strength=head(),count=mesh().geometry.drawRange.count
   const [x,y,,z]=ship.wake.plan.at(-1)
   const expected=V(x,y,z).applyQuaternion(rot).sub(offset)
   check(tip().distanceTo(expected)<.001,'Detached wingtip')
   eye.addScalar(4);air.light()
   check(tip().distanceTo(expected.addScalar(-4))<.001,'Camera moved wake')
   fly({yaw:.6})
   check(head()>strength,'Turn load')
   fly({height:18000})
   check(head()<strength,'Air density')
   fly({height:80000})
   check(!mesh().visible,'Vacuum wake')
   fly({speed:70})
   check(!mesh().visible,'Low speed wake')
   fly({rival:true})
   check(mesh().visible,'Missing rival wake in cockpit')
   const end=time
   air.prime(1,t=>({time:end+t-1,pos:world(port,0,1200,600*(1-t)),rot,rivals:[]}))
   orbit.active=true
   air.light()
   check(mesh().visible&&mesh().geometry.drawRange.count===count,'Incomplete wake on replay cut')
   pos.addScalar(4000);time+=1/60;air.light()
   check(!mesh().visible,'Wake bridged a teleport')
   return 'Wingtip vapour checks passed'
  }))
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
