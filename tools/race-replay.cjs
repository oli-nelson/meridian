// Timeline scouting also works without Chrome, WebGL or Playwright.
const {statSync,readFileSync}=require('node:fs')
const {resolve,dirname}=require('node:path')
const epsilon=1e-8 // same allowance for summing simulation ticks as the player

function readJSON(file){
 const info=statSync(file)
 if(!info.isFile()||info.size>128*1024*1024)throw Error('Expected a regular JSON file up to 128 MiB: '+file)
 const data=JSON.parse(readFileSync(file,'utf8'))
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Expected a JSON object in '+file)
 return data
}

function check(ok,message){
 if(!ok)throw Error('Race replay: '+message)
}

// Check the v1 envelope and timeline before starting a browser. The
// in-game player verifies the flight state against the generated system.
function validate(data){
 const {format,version,world,legacy,course,ship,rivals,duration,samples,events}=data
 check(format==='meridian-race'&&version===1,'expected a version 1 Meridian race export')
 check(typeof world==='string'&&/^(?:B-)?[0-9a-f]{8}$/i.test(world)&&typeof legacy==='boolean','invalid world')
 check(Number.isFinite(duration)&&duration>0&&duration<=7200,'invalid duration')
 check(typeof data.completed==='boolean'&&typeof data.truncated==='boolean','invalid recording status')
 check(Number.isInteger(course?.id)&&typeof course.title==='string'&&Number.isInteger(course.station)&&
  Number.isInteger(course.destination)&&Array.isArray(course.gates)&&Number.isInteger(course.warpIndex)&&
  course.warpIndex>=0&&course.warpIndex<course.gates.length-1&&course.gates.length<=1024,'invalid course')
 if(course.laps!=null){
  check(Number.isInteger(course.laps)&&course.laps>0&&Number.isInteger(course.lapSize)&&
   course.laps*course.lapSize===course.gates.length,'invalid lap count or gate count')
  check(Array.isArray(course.worlds)&&course.worlds.length>=2&&course.worlds.every(p=>
   Number.isInteger(p?.id)&&typeof p.name==='string')&&
   course.gates.every(g=>course.worlds.some(p=>p.id===g?.planet)),'invalid course worlds')
 }
 check(Number.isInteger(ship?.model)&&Array.isArray(rivals)&&rivals.length===4&&
  rivals.every(p=>typeof p?.name==='string'&&typeof p.skill==='string')&&
  new Set(['player',...rivals.map(p=>p.name)]).size===5,'invalid cast')
 check(Array.isArray(samples)&&samples.length>=2&&samples.length<=72000,'invalid sample count')
 const numbers=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite)
 for(let i=0;i<samples.length;i++){
  const row=samples[i],warp=row?.[25]
  check(Array.isArray(row)&&row.length===31&&row.slice(0,25).every(Number.isFinite)&&
   (i?row[0]>samples[i-1][0]:row[0]===0)&&(warp===null||numbers(warp,23)&&warp[1]>=0&&warp[0]>=-warp[1])&&
   row.slice(26,30).every(p=>Array.isArray(p)&&p.length===14&&p.every((v,k)=>Number.isFinite(v)||k===11&&v===null))&&
   Number.isInteger(row[30])&&row[30]>=0&&row[30]<=15,'invalid sample '+i)
 }
 check(samples.at(-1)[0]===duration,'duration does not match the final sample')
 check(Array.isArray(events)&&events[0]?.type==='grid'&&events.length<=5*samples.length&&events.every((e,i)=>
  Number.isFinite(e?.t)&&e.t>=0&&e.t<=duration&&(!i||e.t>=events[i-1].t)&&typeof e.type==='string'&&
  (e.lap==null||Number.isInteger(e.lap)&&e.lap>=1&&e.lap<=course.laps)&&
  (e.lapTime==null||Number.isFinite(e.lapTime)&&e.lapTime>0&&e.lapTime<=duration)&&
  (e.gate==null||Number.isInteger(e.gate)&&e.gate>=1&&e.gate<=course.gates.length)),'invalid timeline events')
 return data
}

function loadShot(file,list){
 const input=readJSON(file)
 if(input.format==='meridian-race'||file.endsWith('.meridian-race.json')){
  check(list,'use --list on a race export, or render a shot plan with replay.file')
  const data=validate(input)
  return {fps:60,frames:Math.floor((data.duration+epsilon)*60)+1,replay:{data,from:0,rate:1}}
 }
 const t={width:1920,height:1080,fps:60,...input}
 if(t.dolly?.tourSpline!=null){
  const {tourSpline,eye,lookAt,anchor,lockAim}=t.dolly
  check(typeof tourSpline==='boolean','tourSpline must be a boolean')
  if(tourSpline){
   check(t.replay&&anchor!=null&&lockAim===true&&Array.isArray(eye)&&eye.length>=2&&
    Array.isArray(lookAt)&&eye.length===lookAt.length&&eye.every((v,k)=>
     Array.isArray(v)&&Number.isInteger(v[0])&&v[0]>=0&&(!k||eye[k-1][0]<v[0])&&
     Array.isArray(lookAt[k])&&lookAt[k][0]===v[0]&&[v[1],lookAt[k][1]].every(p=>
      Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))),
    'tourSpline needs a locked replay anchor and matched eye and lookAt keys')
   const apart=(p,q)=>Math.hypot(...p.map((x,j)=>x-q[j]))>.0001
   check(eye.every(([,p],k)=>apart(p,lookAt[k][1])&&(!k||apart(p,eye[k-1][1]))),
    'tourSpline needs nonzero directions and distinct consecutive positions')
  }
 }
 if(!('replay' in input))return t
 const r=t.replay
 check(typeof r?.file==='string'&&r.file.trim()&&Object.keys(r).every(k=>['file','from','rate'].includes(k)),
  'use replay.file, with optional from and rate')
 for(const field of ['world','chapter','scene','shot','ending','shield','skipIntro','tour','inputs'])
  check(!(field in input),'omit '+field+' from a replay plan')
 if('start' in input)check(t.start?.orbit===true&&Object.keys(t.start).length===1&&!t.dolly,
  'omit start or use only {"orbit":true} without a dolly')
 const {from=0,rate=1}=r
 check(Number.isFinite(from)&&from>=0,'from must be a nonnegative time in seconds')
 check(Number.isFinite(rate)&&rate>=.05&&rate<=4,'rate must be between 0.05 and 4')
 check(Number.isInteger(t.fps)&&t.fps>=10&&t.fps<=120&&Number.isSafeInteger(t.frames)&&t.frames>0,
  'use a positive frame count and integer fps from 10 to 120')
 const data=validate(readJSON(resolve(dirname(file),r.file)))
 const last=from+(t.frames-1)/t.fps*rate
 check(last<=data.duration+epsilon,'last frame at '+last+' s exceeds the recording ('+data.duration+' s)')
 if(t.dolly){
  if(t.dolly.linear!=null)check(typeof t.dolly.linear==='boolean','dolly.linear must be a boolean')
  const cast=['player',...data.rivals.map(p=>p.name)]
  for(const field of ['subject','lookAtSubject'])if(t.dolly[field]!=null)
   check(cast.includes(t.dolly[field]),'dolly.'+field+' must be one of '+cast.join(', '))
  const anchor=t.dolly.anchor
  check(anchor==null||Number.isFinite(anchor)&&anchor>=0&&anchor<=data.duration,'dolly.anchor outside the recording')
  const {ground,eye}=t.dolly
  if(ground!=null)check(typeof ground==='boolean'&&(!ground||anchor!=null&&!t.dolly.lockAim&&
   Array.isArray(eye)&&eye.length===1&&Array.isArray(eye[0]?.[1])&&eye[0][1].length===3&&
   eye[0][1].every(Number.isFinite)&&eye[0][1][1]>0),
   'ground requires a replay anchor, a single eye with positive height and a tracking lens')
  const lag=t.dolly.elasticity??0
  check(Number.isFinite(lag)&&lag>=0&&lag<=2&&(!lag||anchor==null),
   'elasticity requires an unanchored replay dolly and 0 to 2 seconds')
  if(t.dolly.studio!=null)check(['black','pearl'].includes(t.dolly.studio)&&cast.slice(1).includes(t.dolly.subject)
   &&anchor==null&&t.dolly.lookAtSubject==null&&!t.hud,'studio needs pearl or black, a replay rival and a clean, unanchored dolly')
  if(t.dolly.lockAim!=null)check(typeof t.dolly.lockAim==='boolean'&&
   (!t.dolly.lockAim||anchor!=null&&t.dolly.lookAtSubject==null),
   'lockAim requires a replay anchor and no lookAtSubject')
 }
 if(t.camera?.vibration!=null)check(t.dolly&&t.dolly.anchor==null&&!t.dolly.elasticity&&!t.dolly.studio&&
  Array.isArray(t.camera.vibration)&&t.camera.vibration.length>0&&
  t.camera.vibration.every(k=>Array.isArray(k)&&Number.isFinite(k[1])&&k[1]>=0&&k[1]<=2),
  'vibration requires a rigid replay mount and 0 to 2 degrees')
 if(t.camera?.lens!=null)check(t.dolly&&!t.camera.fov&&Array.isArray(t.camera.lens)&&t.camera.lens.length>0&&
  t.camera.lens.every(k=>Array.isArray(k)&&Number.isFinite(k[1])&&k[1]>=.05&&k[1]<=110),
  'lens requires a dolly, 0.05 to 110 degrees and no fov channel')
 for(const [name,lo,hi] of [['glanceYaw',-123,123],['glancePitch',-68,72]]){
  const keys=t.camera?.[name]
  if(keys!=null)check(!t.dolly&&!t.start?.orbit&&Array.isArray(keys)&&keys.length>0&&
   keys.every(k=>Array.isArray(k)&&Number.isFinite(k[1])&&k[1]>=lo&&k[1]<=hi),
   name+' requires a replay cockpit and '+lo+' to '+hi+' degrees')
 }
 t.world=data.world
 t.replay={file:r.file,from,rate,data}
 return t
}

// Inclusive timestamps of the first and last available samples. Split
// at hidden intervals so a dolly never has to guess a rival's pose.
function available(samples,id){
 const ranges=[]
 let start
 for(const row of samples){
  if(row[26+id][7]<=.001){start=undefined;continue}
  if(!start){start=[row[0],row[0]];ranges.push(start)}
  start[1]=row[0]
 }
 return ranges
}

function timeline({replay,fps,frames}){
 const {data,from,rate}=replay
 const {world,legacy,course,ship,rivals,duration,completed,truncated,events,samples}=data
 const end=samples.at(-1),last=Math.min(duration,from+(frames-1)/fps*rate)
 const {laps=1,lapSize=course.gates.length,worlds}=course
 const warpGates=course.gates.flatMap((g,i)=>g.phase==='warp'?[i+1]:[])
 return {
  world,legacy,duration,completed,truncated,samples:samples.length,
  course:{id:course.id,title:course.title,station:course.station,destination:course.destination,
   gates:course.gates.length,warpGate:course.warpIndex+1,warpGates,laps,lapSize,worlds},
  cast:[{subject:'player',model:ship.model,available:[[0,duration]]},
   ...rivals.map(({name,skill,color},i)=>({subject:name,skill,color,available:available(samples,i)}))],
  final:{elapsed:end[3],passed:end[5],place:end[6],resets:end[7]},
  take:{from,rate,fps,frames,last},
  events:events.map(({t,type,gate,place,from:previous,planet,planetName,destination,flyby,lap,lapTime})=>{
   const outside=replay.file&&(t<from-epsilon||t>last+epsilon)
   const frame=outside?null:Math.min(frames-1,Math.round((t-from)*fps/rate))
   return {t,frame,type,gate,place,from:previous,planet,planetName,destination,flyby,lap,lapTime}
  })
 }
}

module.exports={loadShot,timeline}
