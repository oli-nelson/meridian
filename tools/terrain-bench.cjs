// Measure whole game steps, with a GPU synchronization after each frame.
// Add --save DIRECTORY to record the last timed frame of each static plan.
const {mkdirSync,writeFileSync,readFileSync}=require('node:fs')
const {createHash}=require('node:crypto')
const {chromium,executablePath}=require('./browser.cjs')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const walk=process.argv.includes('--walk')
const args=process.argv.slice(2).filter(arg=>arg!=='--walk')
const save=args.indexOf('--save')
const output=save<0?null:args.splice(save,2)[1]
const [selection='both',samples=output?'31':selection==='fly'?'461':walk?'180':'120']=args
const count=Number(samples)
const biomes=['forest','jungle','snow','swamp']
const pairs=['ground','vista']
const all=[...pairs,...biomes.flatMap(b=>pairs.map(p=>b+'-'+p))]
const shots=selection==='both'?pairs:selection==='all'?all:biomes.includes(selection)?pairs.map(p=>selection+'-'+p):[selection]
const digest=data=>createHash('sha256').update(data).digest('hex')
const game=join(__dirname,'..','meridian.html')
const build=digest(readFileSync(game))

async function measure(browser,shot){
 const plan=require('./shots/'+shot+'.json')
 const url=pathToFileURL(game)
 url.searchParams.set('capture','1')
 url.searchParams.set('world',plan.world)
 const {width,height}=plan
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.stack))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(url.href)
 const result=await page.evaluate(async ({plan,count,walk,record})=>{
  const fly=plan.dolly?.eye.length>1
  const warmup=record?plan.frames-count:fly?plan.dolly.eye[0][0]:60,expected=plan.start.flight?'flight':'wild'
  if(record&&(warmup<60||plan.scale!==100||plan.hud))throw Error('Use a native, clean shot with at least 60 warmup frames')
  if(fly&&warmup+count>plan.frames)throw Error('Sample count exceeds flyover duration')
  if(walk){
   if(plan.dolly)throw Error('Choose a walking camera for --walk')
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
  let first,state
  for(let i=0;i<warmup+count;i++){
   const start=performance.now()
   // skip omits encoding only. Wait for the composited framebuffer before
   // starting the next step so queued GPU work stays in the measurement.
   state=(await MeridianCapture.step('skip')).state
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
   const ms=performance.now()-start
   if(state.mode!==expected||gl.isContextLost())throw Error('Invalid terrain frame '+i)
   if(i===warmup)first=state.eye
   if(i>=warmup)times.push(ms)
  }
  // Still in the same browser task, before WebGL releases the back buffer.
  // Save the actual timed draw, with PNG encoding outside the measurement.
  const image=record?gl.canvas.toDataURL('image/png').split(',')[1]:null
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error during measurement')
  const sorted=times.slice().sort((a,b)=>a-b)
  const median=(sorted[Math.floor((count-1)/2)]+sorted[Math.floor(count/2)])/2
  const ms=value=>Number(value.toFixed(3))
  const start=plan.start.walk,{walker:[endX,,endZ],eye}=MeridianCapture.inspect()
  const metres=plan.dolly?Math.hypot(...eye.map((x,i)=>x-first[i])):start?Math.hypot(endX-start.x,endZ-start.z):0
  if(walk&&!(metres>.1))throw Error('Walker did not advance')
  if(fly&&!(metres>10*(count-1)))throw Error('Camera did not follow the flyover')
  return {gpu,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,warmup,count,walk,metres:ms(metres),
   mean:ms(times.reduce((a,b)=>a+b)/count),median:ms(median),p95:ms(sorted[Math.ceil(count*.95)-1]),
   max:ms(sorted.at(-1)),over16:times.filter(t=>ms(t)>=16).length,frame90:times[90-warmup]!=null?ms(times[90-warmup]):undefined,
   ...(record?{image,state,times:times.map(ms),frame:state.frame-1,frameMs:ms(times.at(-1))}:{})}
 },{plan,count,walk,record:!!output}).catch(error=>{
  throw Error(shot+' '+[error.message,...errors.slice(0,2)].join('\n'))
 }).finally(()=>page.close())
 if(errors.length)throw Error(errors.join('\n'))
 if(result.width!==width||result.height!==height)throw Error('Resolution mismatch')
 const {image,state,times,...summary}=result
 const report={shot,browser:browser.version(),...summary}
 if(output){
  if(build!==digest(readFileSync(game)))throw Error('Game changed while recording')
  const bytes=Buffer.from(image,'base64')
  report.build=build
  report.sha256=digest(bytes)
  writeFileSync(join(output,shot+'.png'),bytes,{flag:'wx'})
  writeFileSync(join(output,shot+'.json'),JSON.stringify({...report,plan,state,times},null,2)+'\n',{flag:'wx'})
 }
 console.log(JSON.stringify(report))
 if(result.over16)process.exitCode=1
}
async function main(){
 if(args.length>2||save>=0&&(!output||walk)||!shots.every(s=>all.includes(s)||(s==='kestia'||s==='fly')&&!walk&&!output)||!Number.isSafeInteger(count)||count<31)
  throw Error('Usage: node tools/terrain-bench.cjs [both|all|biome|shot|kestia|fly] [sample count >= 31] [--walk | --save directory]')
 if(output)mkdirSync(output)
 const browser=await chromium.launch({executablePath,args:process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:[]})
 try{
  for(const shot of shots)await measure(browser,shot)
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
