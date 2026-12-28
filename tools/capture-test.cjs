// Exercise the public JSON format against the packed game at preview size.
const assert=require('node:assert/strict')
const {mkdtempSync,readFileSync,writeFileSync,rmSync}=require('node:fs')
const {spawnSync}=require('node:child_process')
const {join}=require('node:path')
const {tmpdir}=require('node:os')
const {effectsFader}=require('./capture.cjs')
const temp=mkdtempSync(join(tmpdir(),'meridian-test-'))
function run(bin,args){
 const result=spawnSync(bin,args,{encoding:'utf8'})
 if(result.error)throw result.error
 assert.equal(result.status,0,result.stderr)
 return result.stdout
}
function take(name,plan,stills){
 const path=join(temp,name+'.json'),dest=join(temp,name+(stills?'':'.mp4'))
 writeFileSync(path,JSON.stringify({...plan,width:480,height:270,scale:100,log:true}))
 const args=[join(__dirname,'capture.cjs'),path,dest]
 if(stills)args.push('--stills',stills)
 run(process.execPath,args)
 return JSON.parse(readFileSync(stills?join(dest,'frames.json'):dest+'.json','utf8'))
}
try{
 const gains={effects:true,tour:39,effectsGain:[[40,.25],[42,.75]]}
 const pcmTest=new Float32Array(2*48000*5).fill(1)
 effectsFader(gains)(Buffer.from(pcmTest.buffer))
 for(const [i,g] of [.25,.25,.5,.75,.75].entries()){
  assert.equal(pcmTest[i*96000],g)
  assert.equal(pcmTest[i*96000+1],g)
 }
 assert.throws(()=>effectsFader({...gains,score:true}),/effectsGain/)
 assert.throws(()=>effectsFader({...gains,effectsGain:[[2,1],[1,.5]]}),/effectsGain/)
 const {log}=take('scene',{...require('./shots/scene.json'),fps:30,frames:30})
 assert.equal(log.length,30)
 assert.deepEqual(log[0].shot,{id:17,shot:1})
 assert.equal(log[0].chapter,3)
 assert.equal(log.at(-1).elapsed,1)
 assert.ok(log.every(x=>x.score?.playing&&x.time===0&&x.chatter))
 const hashes=run('ffmpeg',['-v','error','-i',join(temp,'scene.mp4'),'-map','0:v:0','-f','framemd5','-'])
   .trim().split('\n').filter(line=>!line.startsWith('#')).map(line=>line.split(',').at(-1))
 assert.equal(hashes.length,30)
 assert.equal(new Set(hashes).size,30)
 // Start on Pip's reply. The middle of this line alone should be audible.
 const speech=take('chatter',{scene:1,shot:2,fps:30,frames:54,effects:true,chatter:false,
  inputs:[{frame:15,chatter:true},{frame:36,chatter:false}]})
 assert.equal(speech.start.chatter,false)
 assert.ok(speech.log.every((x,i)=>x.chatter===(i>=15&&i<36)&&x.shot?.shot===2))
 const pcm=spawnSync('ffmpeg',['-v','error','-i',join(temp,'chatter.mp4'),'-ac','1','-ar','24000','-f','f32le','-'])
 assert.equal(pcm.status,0,pcm.stderr.toString())
 const samples=new Float32Array(pcm.stdout.buffer,pcm.stdout.byteOffset,Math.floor(pcm.stdout.length/4))
 const peak=(a,b)=>samples.subarray(a*24000,b*24000).reduce((max,x)=>Math.max(max,Math.abs(x)),0)
 assert.ok(peak(.55,1.15)>.01,'Missing Pip chatter after enabling it')
 assert.ok(peak(.1,.45)<.001&&peak(1.3,1.7)<.001,'Chatter audible outside the requested frames')
 const broker=take('broker',{world:'1A040262',frames:9,hud:true,effects:true,chatter:false,
  start:{port:0,walk:{area:'deck',z:53.7},credits:4650},
  inputs:[{frame:1,key:'KeyE'},{frame:3,button:'buy 2'},{frame:5,button:'buy 2'},{frame:7,button:'sell 2'}]},'0,3,5,8')
 assert.ok(broker.log.every(x=>!x.chatter))
 assert.equal(broker.log[1].dialog,'trade')
 assert.equal(broker.log[3].press.button,'buy 2')
 assert.ok(broker.log[3].press.width>0&&broker.log[3].credits<4650)
 assert.deepEqual(broker.log[5].cargo,[2,2])
 assert.deepEqual(broker.log[8].cargo,[2])
 assert.ok(broker.log[8].credits>broker.log[5].credits)
 assert.equal(broker.log[8].press,undefined)
 const chart=take('chart',{world:'1A040262',frames:9,hud:true,start:{port:0,cargo:[2,2]},
  inputs:[{frame:0,key:'KeyM'},{frame:1,commodity:2},{frame:2,search:'Vel'},{frame:3,search:'Vela Mill'},
   {frame:4,button:'locate 3'},{frame:5,button:'append'},{frame:7,button:'commit'}]},'0,3,5,8')
 assert.equal(chart.log[1].commodity,2)
 assert.equal(chart.log[2].press.field,'search')
 assert.equal(chart.log[4].focus,'Vela Mill')
 assert.equal(chart.log[8].target,'Vela Mill')
 assert.equal(chart.log[8].dialog,'')
 const mission=take('mission',{chapter:12,skipIntro:true,frames:15,inputs:[{frame:0,key:'KeyW',hold:12}]},'0,14')
 assert.equal(mission.start.chapter,12)
 assert.equal(mission.log[0].shot,null)
 assert.ok(mission.log.at(-1).time>0)
 const walk=take('walk',require('./shots/summit.json'),'0,208,210,599')
 assert.equal(walk.log[0].mode,'ship')
 assert.equal(walk.log[210].mode,'wild')
 assert.equal(walk.log.at(-1).elapsed,10)
 assert.ok(walk.log.at(-1).fov<walk.log[0].fov)
 const tour=take('tour',{tour:21.5,frames:18,effects:true})
 assert.equal(tour.log[0].time,21.5)
 assert.ok(tour.log.at(-1).metres>tour.log[0].metres)
 assert.ok(!('label' in tour.log[0]))
 // Cover the wet-to-dry transition with a shutter and the dedicated
 // recording. One output frame owns one label, mixer tick and log entry.
 const film=take('labelled',{tour:140,fps:24,frames:25,tourLabels:true,tourSamples:3,effects:true,
  effectsGain:[[40,.32],[62,.88]],music:{track:'25-Emerald-Canopy-Skyward',gain:1.31,offset:140}})
 assert.equal(film.log.length,25)
 assert.ok(film.log.every((r,i)=>r.frame===i+1&&r.time===140+i/24&&r.label==='Jungle'&&!r.dialog))
 assert.ok(film.log.at(-1).metres>film.log[0].metres+10)
 const [picture,sound]=JSON.parse(run('ffprobe',['-v','error','-show_streams','-of','json',join(temp,'labelled.mp4')])).streams
 assert.deepEqual([picture.avg_frame_rate,picture.color_space,picture.color_primaries,picture.color_transfer],
  ['24/1','bt709','bt709','bt709'])
 assert.deepEqual([sound.channels,+sound.sample_rate],[2,48000])
 // Start well away from punch and drop so an isolated cue cannot hide
 // missing continuous automation in the suspended offline audio context.
 take('wind',{tour:28.2,frames:18,effects:true})
 for(const name of ['tour','wind']){
  const loop=spawnSync('ffmpeg',['-v','error','-i',join(temp,name+'.mp4'),'-ac','1','-ar','24000','-f','f32le','-'])
  assert.equal(loop.status,0,loop.stderr.toString())
  const data=new Float32Array(loop.stdout.buffer,loop.stdout.byteOffset,loop.stdout.length/4)
  assert.ok(data.length>=7200&&data.slice(3600,7200).some(v=>Math.abs(v)>.005),name+' missing ambience')
 }
 const racer=take('racer',{frames:126,fps:60,world:'1A040262',start:{ship:3,features:{races:{staged:0}}},
  inputs:[{frame:0,key:'KeyW',hold:126},{frame:16,key:'ShiftLeft',hold:82},
   {frame:28,stick:[-.61,-.28]},{frame:56,stick:[-.78,-.31]},{frame:84,stick:[-.25,.07]}]},'0,125')
 assert.equal(racer.log.at(-1).race.passed,2)
 assert.equal(racer.log.at(-1).race.penalty,0)
 const prix=take('prix',{world:'1A040262',frames:80,fps:10,hud:true,score:true,start:{orbit:true},
  inputs:[{frame:0,key:'ShiftLeft',hold:2},{frame:0,key:'KeyZ'},
   {frame:1,button:'feature races stage'},{frame:2,key:'KeyW',hold:78}]},'0,1,42,67,79')
 assert.equal(prix.log[0].page,'races')
 assert.ok(prix.log[1].race.countdown>6)
 assert.equal(prix.log[1].score.title,'Hyperdrive_Grand_Prix')
 assert.ok(prix.log[42].race.countdown<2.5&&prix.log[42].speed===0)
 assert.equal(prix.log[1].race.place,5)
 const launch=prix.log.at(-1)
 assert.equal(launch.score.event,'race')
 assert.ok(launch.score.playing&&launch.race.countdown===0&&launch.speed>0)
 const glider=take('glider',{frames:110,fps:60,world:'1A040262',start:{port:3,time:27},
  dolly:{subject:'glider',eye:[[0,[32,-14,-65]]],lookAt:[[0,[0,0,1]]]}},'0,109')
 assert.ok(Math.hypot(...glider.log[109].eye.map((v,i)=>v-glider.log[0].eye[i]))>5)
 const field=take('field',{chapter:3,skipIntro:true,frames:5,start:{expedition:0,walk:{area:'wild',x:3.7,z:-42.6}},
   dolly:{eye:[[0,[5,3,-42]],[4,[6,3,-42]]],lookAt:[[0,[3,2,-46]]] }},'0,4')
 assert.equal(field.log[0].mode,'wild')
 assert.ok(Math.abs(Math.hypot(...field.log[4].eye.map((v,i)=>v-field.log[0].eye[i]))-1)<.001)
 const piano=take('archive',{frames:2,start:{archive:0,walk:{area:'wild',z:-42}}},'0,1')
 assert.equal(piano.log[0].chord.length,3)
 // On first approach no grass or tree shadow maps have been rendered.
 // A rejected terrain draw leaves a black disc below a still-bright limb.
 // Sample below that limb, clear of the Kestrel's dashboard and canopy.
 const approach=take('approach',{...require('./shots/kestia.json'),frames:1,inputs:[],hud:false},'0')
 assert.equal(approach.log[0].planet,'Kestia')
 const surface=spawnSync('ffmpeg',['-v','error','-i',join(temp,'approach','000000.png'),
   '-vf','crop=100:30:190:121,scale=1:1:flags=area,format=gray','-f','rawvideo','-'])
 assert.equal(surface.status,0,surface.stderr.toString())
 assert.ok(surface.stdout[0]>64,'Missing sunlit terrain at 43 km on first approach to Kestia')
 // On a steep ridge 58 km from the ship, a mismatch between the
 // collision and rendering projections put the camera under the hill.
 // The upper right should show open sky, even as the walker advances.
 const ridge=require('./shots/ground.json')
 take('ridge',{world:ridge.world,frames:25,lossless:true,hud:false,motion:false,
  start:{surface:ridge.start.surface,time:141,sun:[358,25],walk:{area:'wild',x:41232,z:-40224}},
  camera:{level:[[0,1]],yaw:[[0,69.1]],pitch:[[0,-10.19]],fov:[[0,38]]},
  inputs:[{frame:0,expect:'wild',key:'KeyW',hold:24}]},'0,24')
 for(const frame of ['000000','000024']){
  const sky=spawnSync('ffmpeg',['-v','error','-i',join(temp,'ridge',frame+'.png'),
   '-vf','crop=156:24:296:12,scale=1:1:flags=area,format=gray','-f','rawvideo','-'])
  assert.equal(sky.status,0,sky.stderr.toString())
  assert.ok(sky.stdout[0]>112,'Terrain obscures the sky above the distant ridge at '+frame)
 }
 // In this Kestia view the ring crosses the local horizontal at y=180.
 // Average six rows on each side so fine ice bands don't count as a seam.
 take('rings',{world:'1A040262',frames:1,lossless:true,motion:false,
  start:{ship:4,flight:{port:3,position:[5500,6050,-6400],lookAt:[0,7900,0]},sun:[81,8],orbit:true},
  camera:{azimuth:[[0,14]],elevation:[[0,6]],range:[[0,1.9]],fov:[[0,58]]}},'0')
 const limb=spawnSync('ffmpeg',['-v','error','-i',join(temp,'rings','000000.png'),
   '-vf','crop=48:12:128:174,scale=1:2:flags=area,format=rgb24','-f','rawvideo','-'])
 assert.equal(limb.status,0,limb.stderr.toString())
 const [r1,,b1,r2,,b2]=limb.stdout
 const colorJump=Math.abs((b1-r1)-(b2-r2))
 assert.ok(colorJump<18,'Ring color jumps by '+colorJump+' at the horizon')
 // On the 480px summit frame a latitude boundary used to cut down the
 // valley at x=227. Average along the line so individual trees cancel out.
 const valley=spawnSync('ffmpeg',['-v','error','-i',join(temp,'walk','000599.png'),
   '-vf','crop=5:32:225:206,scale=5:1:flags=area,format=gray','-f','rawvideo','-'])
 assert.equal(valley.status,0,valley.stderr.toString())
 const [a,b,,c,d]=valley.stdout
 const step=Math.abs(a+b-c-d)/2
 assert.ok(step<12,'Forest brightness jumps by '+step+' across the summit valley')
 console.log('Verified chatter, scene, mission, trading, navigation, tour audio, race gates, glider, Kestia approach, ridge walk, ring haze, summit ramp and forest seam')
}finally{
 rmSync(temp,{recursive:true,force:true})
}
