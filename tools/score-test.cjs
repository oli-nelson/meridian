// Run with node tools/score-test.cjs. The browser test checks the actual
// MP3s. This clock covers long scenes and transport timing without waiting.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const vm=require('node:vm')

const sources=[],decoded=[]
const param=()=>({value:0,ramps:[],cancelScheduledValues(){},setValueAtTime(){},
 linearRampToValueAtTime(value,at){this.ramps.push({value,at})},
 setTargetAtTime(value){this.value=value}})
const gainTo=()=>({gain:param(),connect(){},disconnect(){}})
const audio={
 currentTime:0,
 createBiquadFilter:()=>({...gainTo(),frequency:param(),Q:param()}),
 async decodeAudioData(bytes){
  const title=Buffer.from(bytes).toString().slice(4)
  decoded.push(title)
  if(title==='Hyperdrive_Grand_Prix'){
   const data=Float32Array.from({length:120000},(_,i)=>i/120000)
   return {duration:120,title,sampleRate:1000,numberOfChannels:1,length:data.length,getChannelData:()=>data}
  }
  return {duration:30.04,title}
 },
 createBufferSource(){
  return {
   connect(dest){this.gain=dest.gain},disconnect(){},
   start(at,offset,duration){
    if(this.loop){
     assert.equal(this.buffer.title,'Hyperdrive_Grand_Prix')
     assert.equal(duration,undefined)
     assert.ok(this.loopStart<this.loopEnd&&this.loopEnd<=this.buffer.duration&&offset<this.loopEnd)
     duration=Infinity
    }else assert.ok(offset>=0&&offset+duration<=this.buffer.duration)
    this.at=at;this.offset=offset;this.end=at+duration;sources.push(this)
   },
   stop(at){this.end=at}
  }
 }
}
const state={paused:false,choice:'city',line:null,chatter:true,racing:false,gridTime:null}
const modules={
 races:{racing:()=>state.racing,gridTime:()=>state.gridTime},
 speech:{audible:()=>state.chatter},
 commentary:{speaking:()=>state.onAir},
 cinematics:{paused:()=>state.paused},
 relays:{state:()=>({choice:state.choice})},
 markets:{grid:()=>state.choice==='ship'?'dark':'saved'}
}
const game={
 F:{modules,rng:()=>()=>.5,add:(id,m)=>{modules[id]=m},getLine:()=>state.line,speaking:()=>!!state.line},
 audio,gainTo,scoreBus:gainTo(),document:{hidden:false,getElementById:id=>({textContent:id})},atob:s=>s,
 time:0,speed:0,music:true,musicLevel:.8,sound:true,speechLevel:.65,cinematic:false,filmFrame:null,dialog:'cutscene',
 calling:null,nearWorld:{},seatAction:null,guidance:null,dock:null,mode:'flight',alt:200000,
 atmosphereTop:82000,pilot:()=>true,inJump:()=>!!game.guidance,target:{planet:{}}
}
for(const name of ['grandprix','score'])vm.runInNewContext(readFileSync(resolve(__dirname,'../features/'+name+'.js'),'utf8'),game)
const {score}=modules
async function step(dt=0){
 audio.currentTime+=dt
 if(!game.dialog){game.time+=dt;score.tick()}
 for(const s of sources)if(!s.ended&&s.end<=audio.currentTime){s.ended=true;s.onended()}
 score.update()
 await new Promise(resolve=>setImmediate(resolve))
}
async function test(){
 score.scene(1)
 await step()
 const first=sources[0]
 assert.ok(first.offset<5&&first.end-first.at>22)
 const openingGain=game.scoreBus.gain.value
 assert.ok(openingGain>.75&&openingGain<.8,'Default scene gain')
 for(const level of [0,.4,1,.8]){
  game.musicLevel=level
  await step()
  assert.ok(Math.abs(game.scoreBus.gain.value-openingGain*level/.8)<1e-8,'Music volume scales the full mix')
  assert.equal(sources.at(-1),first,'Adjusting the level should keep the playhead')
 }
 state.line={kind:'crew'}
 await step(3)
 assert.ok(game.scoreBus.gain.value>.45)
 const dialogueGain=game.scoreBus.gain.value
 state.chatter=false;await step()
 assert.ok(game.scoreBus.gain.value>dialogueGain,'Muted chatter must not lower the score')
 state.chatter=true
 game.calling=true
 await step()
 assert.ok(game.scoreBus.gain.value<.5)
 state.line=null;game.calling=null;state.paused=true
 await step(0);await step(55)
 assert.ok(!score.now().playing)
 state.paused=false;await step()
 assert.ok(Math.abs(sources.at(-1).offset-first.offset-3)<.001)
 const resumed=sources.length-1
 for(let i=0;i<500;i++){
  await step(.2)
  assert.ok(score.now()?.playing&&score.now().scene===1)
  assert.ok(sources.filter(n=>!n.ended).length<=2)
 }
 const music=sources.slice(resumed)
 assert.ok(music.length<=5,'A long conversation should let each passage develop')
 for(const [i,s] of music.entries()){
  assert.ok(s.gain.ramps[0].at-s.at>=.6)
  if(i){
   assert.ok(s.offset<5)
   assert.ok(music[i-1].end-s.at>2.8,'Leave a full crossfade')
  }
 }
 assert.ok(new Set(sources.map(n=>n.buffer.title)).size>=4)
 assert.equal(game.time,0)
 score.endScene()
 assert.equal(score.now(),null)
 for(const choice of ['ship','city']){
  state.choice=choice;score.scene(15);await step()
  assert.equal(score.now().title,choice==='city'?'Stellar_Horizon':'Empty_Orbit')
  score.endScene()
 }
 game.dialog='';game.guidance={clock:-1,remaining:45,factor:1}
 await step()
 assert.equal(decoded.at(-1),'Cosmic_Threshold')
 game.guidance.clock=0;score.play('warp');await step()
 const drive=sources.at(-1)
 assert.ok(drive.offset<3&&drive.end-drive.at>25)
 assert.ok(drive.gain.ramps[0].at-drive.at>1.5)
 await step(7.5);score.play('contract');await step()
 assert.equal(sources.at(-1),drive)
 game.guidance.remaining=22;await step(15.6)
 assert.equal(score.now().title,'Empty_Orbit')
 assert.ok(drive.end-audio.currentTime>3)
 game.guidance.remaining=2;await step(20)
 assert.equal(score.now().title,'Empty_Orbit')
 game.guidance=null
 game.target={ground:true,planet:game.nearWorld}
 score.arrive({},game.nearWorld)
 await step()
 const descent=sources.at(-1)
 assert.equal(descent.buffer.title,'Cosmic_Loneliness')
 assert.ok(descent.offset<1)
 await step(4);score.play('entry');await step()
 assert.equal(sources.at(-1),descent,'A surface arrival and entry should share a single source')
 await step(11);score.play('entry');score.play('station');await step()
 assert.equal(sources.at(-1),descent,'Recrossing or disembarking should not restart the music')
 game.dialog='ops';await step(1)
 assert.ok(!score.now().playing)
 game.dialog='';await step()
 assert.ok(score.now().playing)
 await step(12);await step(10)
 assert.equal(score.now().event,'explore')
 const ambient=score.now().title
 score.play('contract');score.play('eva');score.play('archive');await step()
 assert.equal(score.now().event,'explore')
 await step(28);await step(19)
 assert.notEqual(score.now().title,ambient)
 await step(28)
 // The first local jump takes about twelve seconds, with a further
 // four seconds from the entry beacon to the atmospheric boundary.
 game.guidance={clock:0,remaining:12,factor:1}
 score.play('warp');await step()
 const local=sources.at(-1)
 await step(12);game.guidance=null
 score.arrive(game.nearWorld,game.nearWorld)
 await step(4);score.play('entry');await step()
 assert.equal(sources.at(-2),local)
 assert.equal(score.now().event,'entry')
 assert.ok(local.end-audio.currentTime>3)
 await step(27)
 game.target.ground=false;score.arrive({},game.nearWorld);await step()
 const orbital=sources.at(-1)
 assert.equal(orbital.buffer.title,'Stellar_Horizon')
 score.scene(1);await step()
 assert.equal(sources.at(-1),orbital,'Opening with the same theme should retain the playhead')
 assert.equal(score.now().scene,1)
 score.scene(2);game.music=false;await step()
 assert.equal(score.now(),null)
 game.music=true;score.play('warp');await step()
 const before=sources.at(-1)
 await score.prepareRace()
 assert.equal(sources.at(-1),before,'Staging should only preload')
 const {lights,lightStage,beat}=modules.grandprix
 const drop=39.744
 assert.ok(Math.abs(beat-60/145)<1e-8&&Math.abs(lights-16*beat)<1e-8)
 assert.deepEqual([16,11,6,5,4,3,2,1,0].map(n=>lightStage(n*beat)),[4,4,3,3,2,2,1,1,0])
 assert.equal(lightStage(8*beat,8*beat/3),3,'Original v1 grids open on the first light')
 state.racing=true;state.gridTime=-lights
 await step()
 const race=sources.at(-1),period=race.loopEnd-race.loopStart
 assert.ok(before.end-audio.currentTime<1,'Count-in takes precedence')
 assert.equal(score.now().event,'race')
 assert.ok(Math.abs(game.scoreBus.gain.value-.76)<1e-8,'Race uses the same music slider')
 state.onAir=true;await step(0)
 assert.ok(game.scoreBus.gain.value<.5,'Make room for the commentators')
 state.onAir=false;await step(0)
 assert.ok(Math.abs(game.scoreBus.gain.value-.76)<1e-8,'Restore the race score after the call')
 assert.ok(race.loop&&race.loopEnd<112.57&&Math.abs(period-176*beat)<.001)
 assert.ok(Math.abs(race.offset+lights-drop)<.001,'Kick at green')
 state.gridTime=192-lights
 await step(192)
 score.play('warp');score.arrive({},{});score.play('entry');score.play('distress')
 await step()
 assert.equal(sources.at(-1),race,'One source through warp, entry and multiple loops')
 game.dialog='ops';await step();await step(5)
 assert.ok(!score.now().playing)
 game.dialog='';await step()
 const resume=sources.at(-1)
 assert.ok(resume.loop&&Math.abs(resume.offset-race.offset-192+2*period)<.001)
 game.music=false;await step()
 assert.equal(score.now(),null)
 game.music=true;await step()
 assert.ok(sources.at(-1).loop&&score.now().playing)
 assert.equal(decoded.filter(x=>x==='Hyperdrive_Grand_Prix').length,1)
 state.racing=false;await step()
 assert.equal(score.now(),null)
 assert.ok(sources.at(-1).end-audio.currentTime<1.5)
 state.racing=true;state.gridTime=null;await step()
 assert.ok(Math.abs(sources.at(-1).offset+beat-drop)<.001,'Flying time trial pickup')
 score.resetRace()
 state.gridTime=192-lights
 await step()
 assert.ok(Math.abs(sources.at(-1).offset-resume.offset)<.001,'Replay cut matches the paused race after two loops')
 score.resetRace()
 state.gridTime=-8*beat
 await step()
 assert.ok(Math.abs(sources.at(-1).offset+8*beat-drop)<.001,'Old replay still hits GO on the downbeat')
 state.racing=false;game.dialog='ops';await step()
 assert.equal(score.now(),null,'Withdrawal from a menu also releases the loop')
 game.dialog='';await step(5)
 assert.equal(score.now().event,'explore')
 console.log('Score builds, dialogue, crossfades, jumps, approach, race count-in and looping, pause and mute passed')
}
test().catch(error=>{console.error(error);process.exitCode=1})
