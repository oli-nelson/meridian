// Most cues are single phrases. A race keeps one continuous beat from
// the count-in through the flag, independent of flight and travel events.
;(()=>{
 const M=F.modules
 const {beat}=M.grandprix
 const drop=39.744 // orchestral downbeat after the rising strings and drums
 // Title, trim, start, end. Keep the recorded crescendos and breath
 // between notes. Only trim near-silence at either end. See SCORE.md.
 const tracks={
  distance:['Cosmic_Loneliness',.84,.18,26.6],
  threshold:['Cosmic_Threshold',1.04,1.65,27.85],
  echo:['Echoes_of_Orbit',1.03,0,27.95],
  empty:['Empty_Orbit',1.91,1.15,25.8],
  decay:['Signal_Decay',.79,2.45,26.4],
  horizon:['Stellar_Horizon',1.36,4.65,27.95],
  solitude:['Stellar_Solitude',.78,.2,27.2],
  // Loop 44 bars from just before the downbeat to just before the outro.
  prix:['Hyperdrive_Grand_Prix',.61,drop-.013,drop-.013+176*beat]
 }
 // Recording and cooldown in flight seconds. Routine events can start
 // music in open space but never take a phrase away from the player.
 const cues={
  warp:['threshold',0],
  arrival:['horizon',25],
  entry:['distance',26],
  surface:['horizon',55],
  station:['horizon',85],
  eva:['empty',48],
  distress:['decay',32],
  safe:['solitude',40],
  contract:['horizon',45],
  settlement:['horizon',40],
  archive:['echo',45],
  crossing:['threshold',45]
 }
 const major=new Set(['warp','arrival','entry','distress','safe','crossing'])
 // A routine dispatch turns personal as the crew learns who's missing.
 const scenes=[
  null,
  ['horizon','echo','solitude','empty'],
  ['decay','empty','echo'],
  ['empty','distance','echo','horizon'],
  ['echo','decay','horizon'],
  ['horizon','echo','distance'],
  ['solitude','echo','horizon'],
  ['threshold','decay','distance'],
  ['echo','empty','solitude'],
  ['distance','echo','horizon'],
  ['distance','empty','echo'],
  ['echo','empty','solitude'],
  ['threshold','distance','horizon'],
  ['solitude','horizon','echo'],
  ['distance','empty','echo','solitude'],
  ['empty','echo','distance'],
  ['threshold','horizon','solitude'],
  ['echo','solitude','decay'],
  ['horizon','solitude','echo']
 ]
 const relief=['horizon','solitude','echo']
 const cache=new Map(),recent=new Map(),failed=new Set()
 let live=null,current=null,volume=-1,space=null,cut=0,restUntil=9
 let lastMode=null,lastWorld=null,walked=false,visited=new Set()
 const history=[],choose=F.rng('incidental-music')
 function joinLoop(buffer){
  // Blend the fill into the pickup on both channels once at decode time.
  // The next sample across the native loop boundary then follows naturally.
  const rate=buffer.sampleRate,n=Math.round(.05*rate)
  const from=Math.round(tracks.prix[2]*rate),to=Math.round(tracks.prix[3]*rate)
  if(to>buffer.length)throw Error('Race recording ends before the last bar')
  for(let channel=0;channel<buffer.numberOfChannels;channel++){
   const data=buffer.getChannelData(channel)
   for(let i=1;i<=n;i++){
    const weight=.5+.5*Math.cos(Math.PI*i/n)
    data[to-i]+=weight*(data[from-i]-data[to-i])
   }
  }
 }
 function load(key){
  if(failed.has(key))return Promise.resolve(null)
  if(cache.has(key))return cache.get(key)
  const encoded=document.getElementById('cue-'+tracks[key][0]).textContent
  const raw=atob(encoded),data=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i)
  // About 11 MiB per phrase, 44 MiB for the race. Keep just a few cues.
  if(cache.size>=3)cache.delete(cache.keys().next().value)
  const promise=audio.decodeAudioData(data.buffer).then(buffer=>{
   if(key==='prix')joinLoop(buffer)
   return buffer
  }).catch(error=>{
   failed.add(key)
   if(cache.get(key)===promise)cache.delete(key)
   console.warn('Could not decode '+tracks[key][0],error)
   return null
  })
  cache.set(key,promise)
  return promise
 }
 function release(seconds){
  if(!live)return
  const {node,gain,started,job,end}=live,t=audio.currentTime
  job.offset+=Math.max(0,t-started)
  if(node.loop&&job.offset>=node.loopEnd)
   job.offset=node.loopStart+(job.offset-node.loopStart)%(node.loopEnd-node.loopStart)
  seconds=Math.min(seconds,Math.max(0,end-t))
  const param=gain.gain,level=param.value
  param.cancelScheduledValues(t)
  param.setValueAtTime(level,t)
  param.linearRampToValueAtTime(0,t+seconds)
  node.stop(t+seconds+.01)
  live=null
 }
 function stop(seconds=.8,rest=6){
  current=null
  restUntil=time+rest
  release(seconds)
 }
 function paused(){
  return document.hidden||filmFrame||dialog&&dialog!=='cutscene'||M.cinematics.paused()
 }
 function mix(quiet){
  if(!space){
   // Carve out room for the character tones and ship announcements
   // without losing the low end or turning down a whole conversation.
   space=audio.createBiquadFilter()
   space.type='peaking';space.frequency.value=1120;space.Q.value=.72
   space.connect(scoreBus)
  }
  const line=F.getLine()
  const talking=line&&M.speech.audible()&&F.speaking(line.kind)
  const radio=calling||M.commentary.speaking()
  // The slider trims the entire score, including both sides of a
  // crossfade. Keep the extra room for speech at every listening level.
  let next=.95
  if(quiet||!music)next=0
  else if(radio)next=.60
  else if(talking)next=.82
  else if(current?.scene)next=.98
  else if(current?.event==='explore')next=.80
  next*=musicLevel
  const notch=radio?-4:talking?-2.8:0
  if(notch!==cut){
   space.gain.setTargetAtTime(notch,audio.currentTime,notch<cut?.05:.28)
   cut=notch
  }
  if(volume!==next){
   scoreBus.gain.setTargetAtTime(next,audio.currentTime,next<volume?.1:.34)
   volume=next
  }
 }
 function start(job){
  if(current!==job||!job.buffer||!music||paused())return
  const loop=job.event==='race'
  // Use the live or recorded time relative to GO. Late decodes and direct
  // replay cuts can start inside a loop, and older races have shorter grids.
  // A flying time trial has no grid, so give it one beat of pickup.
  if(loop&&job.offset==null){
   const [, ,begin,end]=tracks.prix
   job.offset=Math.max(0,drop+(M.races.gridTime()??-beat))
   if(job.offset>=end)job.offset=begin+(job.offset-begin)%(end-begin)
  }
  const duration=loop?Infinity:Math.min(job.buffer.duration,tracks[job.key][3])-job.offset
  if(duration<.1){advance(job);return}
  const node=audio.createBufferSource(),gain=gainTo(space)
  const started=audio.currentTime,level=tracks[job.key][1]
  node.buffer=job.buffer;node.connect(gain)
  const attack=Math.min(duration*.24,job.attack),tail=Math.min(duration*.28,2.4)
  gain.gain.setValueAtTime(0,started)
  gain.gain.linearRampToValueAtTime(level,started+attack)
  if(loop){
   node.loop=true
   node.loopStart=tracks.prix[2]
   node.loopEnd=tracks.prix[3]
  }else{
   gain.gain.setValueAtTime(level,started+duration-tail)
   gain.gain.linearRampToValueAtTime(0,started+duration)
  }
  node.onended=()=>{
   node.disconnect();gain.disconnect()
   if(live?.node===node){live=null;advance(job)}
  }
  live={node,gain,started,job,end:started+duration}
  if(loop)node.start(started,job.offset)
  else node.start(started,job.offset,duration)
 }
 function request(event,key,scene=0,part=0){
  // A scene may inherit the music it opens with. Keep the playhead.
  if(current?.key===key){
   Object.assign(current,{event,scene,part})
   return
  }
  release(3.2)
  // Echoes begins with a single piano note, followed by six seconds
  // of decay. Let that first note through under the outgoing music.
  const attack=key==='echo'?.65:event==='explore'?2.8:1.8
  current={event,key,offset:tracks[key][2],scene,part,attack,at:time}
  history.unshift(key);history.length=Math.min(3,history.length)
  update()
 }
 function sceneThemes(id){
  if(id===15&&M.relays.state().choice==='city'||id===8&&M.markets.grid()!=='dark')return relief
  return scenes[id]
 }
 function nextPhrase(job){
  if(job.scene){
   const themes=sceneThemes(job.scene)
   return themes[(job.part+1)%themes.length]
  }
  // On a long crossing let the engines come forward in the quieter
  // second passage. Don't start another piece just before braking.
  if(inJump()&&guidance.clock>=0&&guidance.factor>.12&&guidance.remaining>9){
   if(job.event!=='warp'&&job.key!=='threshold')return 'threshold'
   return job.key==='empty'?'horizon':'empty'
  }
 }
 function advance(job){
  if(current!==job)return
  const key=nextPhrase(job)
  if(key)request(job.scene?'scene':'warp',key,job.scene,job.part+1)
  else stop(.42,job.event==='explore'?(speed>90?12:18):9)
 }
 // This runs on the render clock, including while flight time is frozen
 // during dialogue. Only the current request may claim a completed decode.
 function update(){
  if(!music&&current)stop(.13,2)
  if(!audio||!scoreBus||cinematic)return
  if(music&&!current?.scene&&dialog!=='cutscene'){
   if(M.races.racing()){
    if(current?.event!=='race'&&!failed.has('prix')){
     release(.65)
     current={event:'race',key:'prix',scene:0,attack:.16,at:time}
    }
   }else if(current?.event==='race')stop(1.3,4)
  }
  const quiet=paused()
  mix(quiet)
  if(quiet){release(.075);return}
  if(!current)return
  const job=current
  if(live){
   const left=live.end-audio.currentTime
   if(left<=6){
    const next=nextPhrase(job)
    if(next){
     if(left<=3.2)advance(job)
     else if(!cache.has(next)&&!failed.has(next))load(next)
    }
   }
   return
  }
  if(job.buffer){start(job);return}
  if(job.loading)return
  job.loading=load(job.key).then(buffer=>{
   if(current!==job)return
   if(!buffer){stop();return}
   job.buffer=buffer
   start(job)
  })
 }
 function play(event,key=cues[event]?.[0]){
  if(!music||cinematic||current?.scene||dialog==='cutscene'||!cues[event]||M.races.racing()||current?.event==='race')return
  if(event==='entry')lastWorld=nearWorld
  if(time-(recent.get(event)??-Infinity)<cues[event][1])return
  // Ignore incidental requests rather than queueing stale cues. Even a
  // major event must let a new piece establish itself before changing it.
  if(current&&(!major.has(event)||current.key===key||time-current.at<14))return
  recent.set(event,time)
  request(event,key)
 }
 function scene(id){
  if(!music||cinematic||!scenes[id])return
  request('scene',sceneThemes(id)[0],id)
 }
 function endScene(){
  if(current?.scene)stop(2.4,6)
 }
 // The ground beacon is just a few seconds above the atmosphere. Start
 // the descent theme once at the beacon and let it play across the line.
 function approach(to){
  return target.ground&&target.planet===to?'distance':cues.arrival[0]
 }
 function arrive(from,to){
  if(from!==to){
   lastWorld=to
   play('arrival',approach(to))
  }
 }
 // Return to the world after a set piece. The next phrase depends on
 // where the pilot actually is, with space for wind, footfalls and engines.
 const palettes={
  suit:['empty','echo','solitude','distance'],
  deck:['horizon','solitude','echo','empty'],
  ground:['horizon','solitude','echo','empty','distance'],
  orbit:['distance','empty','echo','horizon']
 }
 function explore(){
  if(time<restUntil||current||!audio||!music||guidance||dialog||cinematic||seatAction)return
  const place=mode==='eva'?'suit':dock?.ground||!dock&&alt<atmosphereTop?'ground':dock?'deck':'orbit'
  const available=palettes[place].filter(k=>!history.includes(k))
  request('explore',available[Math.floor(choose()*available.length)])
 }
 function tick(){
  if(!lastWorld)lastWorld=nearWorld
  if(M.races.racing()){
   lastWorld=nearWorld
   lastMode=mode
   return
  }
  // Decode in advance while spooling and before the approach.
  if(audio&&music&&!current?.scene){
   let warm
   if(inJump()){
    if(guidance.clock<0)warm='threshold'
    else if(guidance.remaining<4&&guidance.departed!==target.planet)warm=approach(target.planet)
   }else if(pilot()&&!dock&&alt>=atmosphereTop&&alt<atmosphereTop+18000)warm='distance'
   if(warm&&!cache.has(warm)&&!failed.has(warm))load(warm)
  }
  if(pilot()&&!guidance&&!dock&&nearWorld!==lastWorld&&alt<nearWorld.radius*1.25)arrive(lastWorld,nearWorld)
  if(mode!==lastMode){
   if(mode==='eva')play('eva')
   if(lastMode==='ship'&&dock&&!walked&&(mode==='deck'||mode==='wild')){
    walked=true
    if(dock.ground){
     const first=!visited.has(dock.planet.id)
     visited.add(dock.planet.id)
     play(first?'surface':'station')
    }else play('station')
   }
   lastMode=mode
  }
  explore()
 }
 F.add('score',{update,play,arrive,tick,scene,endScene,
  prepareRace(){if(audio&&music&&!cinematic)return load('prix')},
  resetRace(){if(current?.event==='race')stop(.075,1)},
  // An offline take can wait at the cue boundary while the MP3 decodes.
  ready:()=>current?.loading,
  abortWarp(){if(current?.event==='warp')stop(1.6)},
  touchdown(){walked=false},
  init(saved){if(Array.isArray(saved?.visited))visited=new Set(saved.visited.filter(i=>Number.isInteger(i)&&planets[i]))},
  state:()=>({visited:[...visited]}),
  now:()=>current&&{event:current.event,title:tracks[current.key][0],scene:current.scene,playing:!!live}
 })
})()
