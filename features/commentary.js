// Only the local commentary server's /live page opens a connection. A socket
// belongs to one attempt. Replays, captures and the standalone file stay offline.
;(()=>{
 const available=!rehearsal&&!cinematic&&location.protocol==='http:'&&
  ['127.0.0.1','localhost'].includes(location.hostname)&&location.pathname==='/live'
 let active=null,enabled=available
 const round=n=>Math.round(n*1000)/1000
 // Match the level of voiced passages across takes. Exclude quiet pauses,
 // cap the boost on soft recordings and let the mixer catch excited peaks.
 function voiceGain(buffer){
  const samples=buffer.getChannelData(0)
  let peak=0,sum=0,count=0
  for(const sample of samples){
   const v=Math.abs(sample)
   if(v<.008)continue
   peak=Math.max(peak,v);sum+=v*v;count++
  }
  return count?Math.min(6,1.35/peak,.19/Math.sqrt(sum/count)):1
 }
 function remaining(a){
  const live=a.source?Math.max(0,a.endsAt-audio.currentTime):0
  return round(a.clips.reduce((s,c)=>s+c.buffer.duration,live))
 }
 function cancel(){
  const a=active
  if(!a)return
  active=null
  a.socket.close()
  a.source?.stop()
 }
 function frame(){
  const a=active
  if(!a)return
  const paused=document.hidden||!!dialog&&!a.done
  if(paused){
   if(a.source){a.source.stop();a.source=null}
   a.clips.length=0
   return
  }
  if(a.source||!a.clips.length||!audio)return
  const node=audio.createBufferSource()
  a.source=node
  const {buffer,gain}=a.clips.shift()
  node.buffer=buffer
  a.endsAt=audio.currentTime+buffer.duration
  node.connect(gainTo(mixer,gain*commentaryLevel))
  node.onended=()=>{if(a.source===node)a.source=null}
  node.start()
 }
 function begin(c,r,events){
  cancel()
  let socket
  try{socket=new WebSocket('ws://'+location.host+'/commentary')}
  catch(e){enabled=false;console.warn('Commentary connection unavailable',e);return}
  const a=active={socket,run:r,clock:0,start:r.elapsed,seq:0,next:2,sampleAt:0,rows:[],clips:[],received:0,
   events:r.elapsed?events.length:0,passed:r.elapsed?r.splits.length:undefined,
   meta:{track:c.title,mode:c.circuit?'Grand Prix':'time trial',laps:c.laps||1,
    gatesPerLap:c.lapSize||c.gates.length,worlds:(c.worlds||[c.p]).map(p=>p.name),
    rivals:r.grid?.rivals.map(p=>p.name)||[]}}
  if(c.circuit){
   // A compact road book gives the booth something to anticipate on long runs.
   a.meta.sections=[]
   for(let i=0;i<c.lapSize;i++){
    const g=c.gates[i]
    if(g.phase===c.gates[i-1]?.phase)continue
    const leg={gate:i+1,phase:g.phase}
    if(g.phase==='warp'){
     leg.from=g.planet.name
     leg.destination=c.gates[i+1].planet.name
    }else leg.planet=g.planet.name
    a.meta.sections.push(leg)
   }
  }else{
   a.meta.goldSeconds=c.par
   a.meta.finish=c.orbit?'dock':'final gate'
  }
  socket.binaryType='arraybuffer'
  let decoding=Promise.resolve()
  socket.onmessage=({data})=>{
   if(typeof data==='string'){console.info('Race commentary:',data);return}
   // Decode in script order. Bound the queue if two exchanges arrive together.
   decoding=decoding.then(async()=>{
    if(active!==a||!audio)return
    const clip=await audio.decodeAudioData(data)
    if(active!==a)return
    if(a.clips.length>=2)a.clips.shift()
    a.clips.push({buffer:clip,gain:voiceGain(clip)})
    frame()
   }).catch(e=>console.warn('Commentary audio unavailable',e)).finally(()=>a.received++)
  }
  socket.onopen=()=>{if(active===a&&a.pending){socket.send(a.pending);a.pending=null}}
  socket.onclose=()=>{
   if(active===a&&!a.done){
    console.warn('Commentary disconnected. Racing will continue.')
    notify('Race commentary offline  /  Check the local server',4)
   }
  }
 }
 function sample(c,r,dt,events=[],done=false){
  if(!enabled||!commentaryLevel){if(active)cancel();return}
  if(active?.run!==r)begin(c,r,events)
  const a=active
  if(!a||a.done||a.socket.readyState>=WebSocket.CLOSING)return
  // Use simulation time, including the grid lights. Menus and hidden tabs
  // never advance this clock. Preserve every race event between samples.
  a.clock=r.grid?a.clock+dt:r.elapsed-a.start
  const t=round(a.clock),passed=r.splits.length,g=c.gates[passed]
  for(;a.events<events.length;a.events++){
   const {type,gate,from,place,lapTime,planetName}=events[a.events]
   const row={seq:++a.seq,t,event:type,gate,from,place,lapTime:lapTime&&round(lapTime),planetName}
   if(type==='gate'&&gate>c.lapSize){
    const n=c.lapSize,start=Math.floor((gate-1)/n)*n
    const split=i=>r.splits[gate-1-i]-(r.splits[start-1-i]??0)
    row.vsLastLapS=round(split(0)-split(n))
   }
   a.rows.push(row)
  }
  if(!r.grid&&passed!==a.passed){
   a.rows.push({seq:++a.seq,t,event:a.passed===undefined?'go':'gate',gate:passed})
   a.passed=passed
  }
  const send=done||a.clock+1e-8>=a.next
  if(send||a.clock+1e-8>=a.sampleAt){
   const warp=inJump()&&r.grid
   const row={seq:++a.seq,t,elapsed:round(r.elapsed),phase:done?'finish':r.countdown?'grid':
    warp?'warp':r.docking?'docking':g?.phase==='warp'?'warp approach':g?.phase||'trial',planet:(g?.planet||c.p).name,
    lap:Math.min(c.laps||1,1+Math.floor(passed/(c.lapSize||c.gates.length))),
    passed,speedMps:Math.round(speed),resets:r.resets||0}
   if(!warp&&alt<15000&&!dock){
    const w=scene.userData.weather
    row.altitudeM=Math.round(alt)
    row.weather={label:w.label,windMps:round(w.wind),cloud:round(w.cloud),
     storm:round(w.storm),dust:round(w.dust),[nearWorld.type===2?'snow':'rain']:round(w.rain),
     turbulenceWarning:turbulenceWarning(airLoad())}
   }
   if(r.grid){
    row.place=r.grid.place
    row.gaps=r.grid.rivals.map(p=>round(p.progress-r.grid.progress))
    if(r.countdown)row.countdown=round(r.countdown)
    if(warp){row.slipstream=round(guidance.boost||0);row.flyby=guidance.race.flyby?.name}
   }else row.penalty=r.penalty
   a.rows.push(row)
   a.sampleAt+=.5
  }
  if(!send)return
  a.next+=2
  a.done=done
  a.rows=a.rows.filter(row=>row.t>=round(t-4))
  if(done)a.clips.length=0
  const packet=JSON.stringify({race:a.meta,rows:a.rows,done,playerName:playerName||'The Player',
   playback:{remaining:remaining(a),received:a.received}})
  if(a.socket.readyState===WebSocket.OPEN)a.socket.send(packet)
  else a.pending=packet
 }
 document.addEventListener('visibilitychange',frame)
 window.addEventListener('pagehide',cancel)
 F.add('commentary',{available,enabled:()=>enabled,speaking:()=>!!active?.source,
  toggle(){enabled=!enabled;if(!enabled)cancel()},
  sample,cancel,frame})
})()
