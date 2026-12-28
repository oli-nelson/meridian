// node tools/capture.cjs shot.json output.mp4 [--stills 0,72,360]
// Real game frames, isolated browser state and offline stereo sound.
const {loadShot,timeline}=require('./race-replay.cjs')
const {writeFileSync,mkdirSync,mkdtempSync,existsSync,rmSync,readdirSync}=require('node:fs')
const {spawnSync}=require('node:child_process')
const {join,resolve,dirname}=require('node:path')
const {pathToFileURL}=require('node:url')
const {tmpdir}=require('node:os')
const root=resolve(__dirname,'..')
const [file,dest,option,selection]=process.argv.slice(2)
const frameName=i=>String(i).padStart(6,'0')
const gameAudio=t=>t.effects||t.score
// Ride the game effects independently of the recording. Use the same
// position in the score for an excerpt as for the whole continuous tour.
function effectsFader({effectsGain:keys,effects,score,tour=0}){
 if(keys==null)return pcm=>pcm
 if(!effects||score||!Array.isArray(keys)||!keys.length||keys.some((k,i)=>
  !Array.isArray(k)||k.length!==2||!k.every(Number.isFinite)||k[0]<0||k[1]<0||
  (i&&k[0]<=keys[i-1][0])))throw Error('effectsGain needs increasing [seconds, gain] keys and separate effects')
 return pcm=>{
  const samples=new Float32Array(pcm.buffer,pcm.byteOffset,pcm.byteLength/4)
  let next=0
  for(let i=0;i<samples.length;i+=2){
   const t=tour+i/96000
   while(next<keys.length&&keys[next][0]<=t)next++
   const a=keys[next-1]||keys[0],b=keys[next]||a
   const gain=a===b?a[1]:a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])
   samples[i]*=gain
   samples[i+1]*=gain
  }
  return pcm
 }
}
function musicFile({track,offset=0,gain=1}){
 const files=readdirSync(join(root,'music')).filter(f=>f===track+'.mp3'||f.startsWith(track+'_')&&f.endsWith('.mp3'))
 if(files.length!==1||!Number.isFinite(offset)||offset<0||!Number.isFinite(gain)||gain<0)throw Error('Check music title, offset and gain')
 return join(root,'music',files[0])
}
function run(bin,args){
 const result=spawnSync(bin,args,{encoding:'utf8'})
 if(result.error)throw result.error
 if(result.status)throw Error(bin+' failed: '+result.stderr)
 return result.stdout
}
function encode(t,dir,ext,dest){
 const seconds=t.frames/t.fps
 const args=['-v','error','-n','-framerate',t.fps,'-i',join(dir,'%06d.'+ext)]
 let inputs=0
 if(gameAudio(t)){
  args.push('-f','f32le','-ar',48000,'-ac',2,'-i',join(dir,'effects.pcm'))
  inputs++
 }
 if(t.music){
  args.push('-ss',t.music.offset??0,'-i',musicFile(t.music))
  inputs++
 }
 if(inputs){
  const chain=[]
  if(t.music){
   chain.push('['+inputs+':a]volume='+(t.music.gain??1)+'[music]')
   if(t.effects)chain.push('[1:a][music]amix=inputs=2:normalize=0:duration=first[mix]')
  }
  const fade=Math.min(.85,seconds*.22)
  const src=t.music?t.effects?'[mix]':'[music]':'[1:a]'
  chain.push(src+'apad,atrim=duration='+seconds+',afade=t=in:d='+Math.min(.18,fade)+',afade=t=out:st='+(seconds-fade)+':d='+fade+',alimiter=limit=0.93:level=false:latency=true[a]')
  args.push('-filter_complex',chain.join(';'),'-map','0:v','-map','[a]','-c:a','aac','-b:a','256k','-ar','48000')
 }
 // A Chromium PNG can have unspecified primaries and transfer. Tag the
 // filtered frames as well as the stream so x264 writes all three fields.
 args.push('-vf','scale='+t.width+':'+t.height+':flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p,'+
   'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709',
   '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','medium','-crf',15,
   '-t',seconds,'-movflags','+faststart',resolve(dest))
 run('ffmpeg',args)
 const streams=JSON.parse(run('ffprobe',['-v','error','-show_streams','-of','json',resolve(dest)])).streams
 const v=streams.find(s=>s.codec_type==='video')
 if(+v.nb_frames!==t.frames||v.width!==t.width||v.height!==t.height||v.avg_frame_rate!==t.fps+'/1'||
    Math.abs(+v.duration-seconds)>.001||inputs&&!streams.some(s=>s.codec_type==='audio'))throw Error('Output verification failed')
 console.log('Verified',v.nb_frames+' frames',v.width+'×'+v.height,t.fps+' fps',v.duration+' s',dest)
}
async function render(t,dir,stills,dest){
 const fadeEffects=effectsFader(t)
 const {chromium,executablePath}=require('./browser.cjs')
 const url=pathToFileURL(join(root,'meridian.html'))
 url.searchParams.set('capture','1')
 if(t.tour!=null)url.searchParams.set('cinematic','capture')
 if(t.world!=null)url.searchParams.set('world',t.world)
 if(t.replay?.data.legacy)url.searchParams.set('legacy','1')
 if(t.chapter!=null)url.searchParams.set('chapter',t.chapter)
 if(t.scene!=null){
  url.searchParams.set('scene',t.scene)
  if(t.ending)url.searchParams.set('ending',t.ending)
  if(t.shield)url.searchParams.set('shield',t.shield)
 }
 const mac=process.platform==='darwin'
 const args=process.env.MERIDIAN_SOFTWARE==='1'?
  ['--single-process','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader-webgl','--disable-gpu','--enable-webgl']:
  mac?['--use-angle=metal','--enable-gpu']:[]
 const browser=await chromium.launch({executablePath,args})
 try{
  const page=await browser.newPage({viewport:{width:t.width,height:t.height},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.stack))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(url.href)
  if(errors.length)throw Error(errors.join('\n'))
  const atlas=await page.evaluate(()=>MeridianCapture.scenes())
  if(t.scene!=null){
   const scene=atlas.find(s=>s.scene===t.scene)
   if(!scene)throw Error('Unknown scene '+t.scene)
   if(t.chapter!=null&&t.chapter!==scene.chapter)throw Error('Scene belongs to chapter '+scene.chapter)
  }
  if(dest==='--list'){
   console.table(atlas)
   console.log(JSON.stringify(await page.evaluate(()=>MeridianCapture.atlas()),null,2))
   return
  }
  // A replay contains millions of numeric fields. Transfer it as JSON so
  // the browser driver doesn't have to wrap and unwrap every single number.
  const start=await page.evaluate(json=>MeridianCapture.setup(JSON.parse(json)),JSON.stringify(t))
  console.log('Start',start)
  const screen=t.hud||t.tourLabels
  const ext=screen||t.lossless?'png':'jpg'
  const log=[],end=stills?Math.max(...stills)+1:t.frames
  for(let i=0;i<end;i++){
   const capture=!stills||stills.has(i)
   const kind=!capture?'skip':screen?'screen':t.lossless?'png':'jpeg'
   const {state,data}=await page.evaluate(format=>MeridianCapture.step(format),kind)
   if(errors.length)throw Error(errors.join('\n'))
   if(i%t.fps===0||i+1===end||state.mode!==log.at(-1)?.mode)console.log(i,state.mode,state.walker.map(x=>+x.toFixed(2)),state.shot||state.weather)
   if(capture){
    const bytes=screen?await page.screenshot():Buffer.from(data,'base64')
    writeFileSync(join(dir,frameName(i)+'.'+ext),bytes,{flag:'wx'})
   }
   log.push(state)
  }
  if(stills||t.log)writeFileSync(stills?join(dir,'frames.json'):resolve(dest)+'.json',JSON.stringify({start,log}),{flag:'wx'})
  if(!stills&&gameAudio(t)){
   const bytes=await page.evaluate(()=>MeridianCapture.pcm())
   writeFileSync(join(dir,'effects.pcm'),fadeEffects(Buffer.from(bytes,'base64')))
  }
  return ext
 }finally{await browser.close()}
}
async function shoot(file,dest,option,selection){
 if(!file||!dest||option&&option!=='--stills')throw Error('Usage: node tools/capture.cjs shot.json output.mp4 | shot.json --list | race.meridian-race.json --list | shot.json directory --stills 0,120,240')
 const t=loadShot(file,dest==='--list')
 if(dest==='--list'&&t.replay){
  console.log(JSON.stringify(timeline(t),null,2))
  return
 }
 if(![t.width,t.height].every(n=>Number.isInteger(n)&&n>=2&&n%2===0))throw Error('Expected even video dimensions')
 if(dest==='--list')return render(t,null,null,dest)
 if(existsSync(dest)||!option&&t.log&&existsSync(dest+'.json'))throw Error('Choose a new destination, already exists: '+dest)
 if(t.music)musicFile(t.music)
 if(t.ending!=null&&(t.scene!==13||!['bridge','harbour'].includes(t.ending)))throw Error('Scene 13 accepts ending bridge or harbour')
 if(t.shield!=null&&(t.scene!==15||!['city','ship'].includes(t.shield)))throw Error('Scene 15 accepts shield city or ship')
 const stills=option?new Set(selection?.split(',').map(Number)):null
 if(stills&&(!stills.size||[...stills].some(i=>!Number.isInteger(i)||i<0||i>=t.frames)))throw Error('Specify frame numbers in the take')
 mkdirSync(dirname(resolve(dest)),{recursive:true})
 const dir=stills?resolve(dest):mkdtempSync(join(tmpdir(),'meridian-'))
 if(stills)mkdirSync(dir)
 try{
  const ext=await render(t,dir,stills,dest)
  if(!stills)encode(t,dir,ext,dest)
 }finally{
  if(!stills)rmSync(dir,{recursive:true,force:true})
 }
}
async function main(){
 if(option!=='--batch')return shoot(file,dest,option,selection)
 const names=selection?.split(',')
 if(!names?.length||!names.every(n=>/^[a-zA-Z0-9_-]+$/.test(n))||new Set(names).size!==names.length)
  throw Error('Use shot-directory output-directory --batch name1,name2')
 for(const name of names){
  try{
   console.log('Recording',name)
   await shoot(join(file,name+'.json'),join(dest,name+'.mp4'))
  }catch(error){console.error(name,error);process.exitCode=1}
 }
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
module.exports={effectsFader}

