// Measure whole game steps, with a GPU synchronization after each frame.
// Usage: node tools/terrain-bench.cjs [both|ground|vista|kestia|fly] [sample count] [--walk]
const {chromium,executablePath}=require('./browser.cjs')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const walk=process.argv.includes('--walk')
const args=process.argv.slice(2).filter(arg=>arg!=='--walk')
const [selection='both',samples=selection==='fly'?'461':walk?'180':'120']=args
const count=Number(samples)
const shots=selection==='both'?['ground','vista']:[selection]

async function measure(browser,shot){
 const plan=require('./shots/'+shot+'.json')
 const url=pathToFileURL(join(__dirname,'..','meridian.html'))
 url.searchParams.set('capture','1')
 url.searchParams.set('world',plan.world)
 const {width,height}=plan
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.stack))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(url.href)
 const result=await page.evaluate(async ({plan,count,walk})=>{
  const warmup=plan.dolly?.eye[0][0]??60,expected=plan.start.flight?'flight':'wild'
  if(plan.dolly&&warmup+count>plan.frames)throw Error('Sample count exceeds flyover duration')
  if(walk){
   plan.motion=true
   plan.inputs.push({key:'KeyW',frame:warmup,hold:count-1})
   const yaw=plan.camera.yaw[0][1]
   plan.camera.yaw=[[warmup,yaw],[warmup+count-1,yaw+18]]
  }
  await MeridianCapture.setup({...plan,frames:Math.max(plan.frames,warmup+count)})
  const gl=document.getElementById('space').getContext('webgl2')
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  if(/swiftshader|llvmpipe/i.test(gpu))throw Error('Software renderer: '+gpu)
  const pixel=new Uint8Array(4),times=[]
  let first
  for(let i=0;i<warmup+count;i++){
   const start=performance.now()
   // skip omits encoding only. Wait for the composited framebuffer before
   // starting the next step so queued GPU work stays in the measurement.
   const {state}=await MeridianCapture.step('skip')
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
   const ms=performance.now()-start
   if(state.mode!==expected||gl.isContextLost())throw Error('Invalid terrain frame '+i)
   if(i===warmup)first=state.eye
   if(i>=warmup)times.push(ms)
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error during measurement')
  const sorted=times.slice().sort((a,b)=>a-b)
  const median=(sorted[Math.floor((count-1)/2)]+sorted[Math.floor(count/2)])/2
  const ms=value=>Number(value.toFixed(3))
  const start=plan.start.walk,{walker:[endX,,endZ],eye}=MeridianCapture.inspect()
  const metres=plan.dolly?Math.hypot(...eye.map((x,i)=>x-first[i])):start?Math.hypot(endX-start.x,endZ-start.z):0
  if(walk&&!(metres>.1))throw Error('Walker did not advance')
  if(plan.dolly&&!(metres>10*(count-1)))throw Error('Camera did not follow the flyover')
  return {gpu,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,warmup,count,walk,metres:ms(metres),
   mean:ms(times.reduce((a,b)=>a+b)/count),median:ms(median),p95:ms(sorted[Math.ceil(count*.95)-1]),
   max:ms(sorted.at(-1)),over16:times.filter(t=>t>16).length,frame90:ms(times[90-warmup])}
 },{plan,count,walk})
 await page.close()
 if(errors.length)throw Error(errors.join('\n'))
 if(result.width!==width||result.height!==height)throw Error('Resolution mismatch')
 console.log(JSON.stringify({shot,browser:browser.version(),...result}))
 if(result.over16)process.exitCode=1
}
async function main(){
 if(args.length>2||!shots.every(s=>s==='ground'||s==='vista'||(s==='kestia'||s==='fly')&&!walk)||!Number.isSafeInteger(count)||count<31)
  throw Error('Usage: node tools/terrain-bench.cjs [both|ground|vista|kestia|fly] [sample count >= 31] [--walk only for ground and vista]')
 const browser=await chromium.launch({executablePath,args:process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:[]})
 try{
  for(const shot of shots)await measure(browser,shot)
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
