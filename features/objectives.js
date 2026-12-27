// Navigation and mission focus are independent. Changing a brief never
// touches target, the rest of the itinerary, or the guidance computer.
;(()=>{
 const M=F.modules
 const root=document.createElement('aside')
 root.id='objectives'
 root.hidden=true
 root.setAttribute('aria-label','Navigation and current objective')
 root.innerHTML=`
 <div class="course">
  <div class="strip"><svg viewBox="0 0 20 20" aria-hidden="true"><g class="clear"><path d="M10 1 19 10 10 19 1 10Z"/><circle cx="10" cy="10" r="2"/></g><g class="obstructed"><circle cx="10" cy="10" r="9"/><path d="M4 16 16 4"/></g></svg><span class="place"></span><span class="distance"></span></div>
  <strong class="destination"></strong>
  <div class="reason"></div>
  <div class="detour"></div>
 </div>
 <div class="mission">
  <div class="strip"><span class="category"></span><span class="cycle"></span></div>
  <div class="task"><strong></strong><div class="goal"></div><p></p></div>
  <div class="change" role="status"></div>
 </div>
 <div class="readout"></div>`
 document.body.appendChild(root)
 const get=name=>root.querySelector('.'+name)
 const course=get('course'),place=get('place'),distance=get('distance'),destination=get('destination'),reason=get('reason')
 const detour=get('detour')
 const mission=get('mission'),category=get('category'),cycle=get('cycle'),task=get('task'),goal=get('goal')
 const title=task.querySelector('strong'),context=task.querySelector('p'),change=get('change'),readout=get('readout')
 let focus='',source='',sourceTarget=null,requested='',last=null,refreshAt=-1,noticeEnd=0
 const bounds={bottom:0,right:0}
 const origin=()=>target.custom||(sourceTarget===target?source:'')
 const state=()=>({focus:requested||focus,source:origin()})
 function init(saved){
  if(typeof saved?.focus==='string'&&M[saved.focus])focus=saved.focus
  if(typeof saved?.source==='string'&&M[saved.source]){
   source=saved.source;sourceTarget=target
  }
 }
 function plot(id){
  source=id;sourceTarget=target
  requested=['expeditions','relays'].includes(id)?'story':id
  refreshAt=-1
 }
 function relevant(s,id){
  switch(s.chapter){
   case 2:return id==='rescue'
   case 3:return id==='eva'||id==='expeditions'
   case 4:return id==='survey'||id==='skies'||id==='relays'
   case 5:{
    if(id!=='jobs')return false
    const job=M.jobs.state().active?.id
    return (s.cargoPlan!=='cold'&&[0,3].includes(job))||(s.cargoPlan!=='courier'&&[1,10].includes(job))
   }
   case 6:return id==='pilots'
   case 7:return id==='races'||id==='relays'
   case 8:return id==='settlement'||id==='expeditions'
   case 9:return id==='mystery'
   case 10:return id==='relays'||id==='hangar'
   case 12:return id==='story'
   default:return false
  }
 }
 // Match the current stop, including manual map selections. Each leg
 // can serve a different purpose. A past chapter's relic isn't a lead.
 function destinationFor(s,main,sides){
  const from=origin()
  const matching=sides.filter(a=>a.matches)
  const links=[...matching,...M.assignments.related(from,sides)]
  if(main&&s.chapter===1&&s.sold&&target.id===M.coolant.state().destination)
   return {kind:'story',label:'Main story · Coolant delivered'}
  let why=''
  if(main&&!main.ready){
   if(s.chapter===1&&!s.sold&&(from==='story'||!links.length))why=M.coolant.matches()
   if(target===M.relays.destination())why=['The Sleeper','The Mouth','The Loom'][[4,7,10].indexOf(s.chapter)]
   if(from==='expeditions'&&M.expeditions.goal()){
    const site=M.expeditions.frame(s.chapter===3?0:1)
    if(site&&site.pos.distanceToSquared(target.pos)<150**2)why=s.chapter===3?'Crash investigation':'Observatory ruins'
   }
   if(s.chapter===12&&from==='story')why='The crossing'
   if(s.chapter===10&&!M.story.relayReady(10)&&target.yard)why='Shipyard'
   const linked=links.find(r=>relevant(s,r.id))
   if(!why&&linked)why=linked.title
  }
  if(why)return {kind:'story',label:'Main story · '+why}
  if(links.length){
   const first=links.find(r=>r.id===from)||links[0]
   const label=matching.some(m=>m.id===first.id)?'Side mission':'Side activity'
   return {kind:'side',label:label+' · '+first.title}
  }
  if(from==='expeditions'||from==='story'&&target.custom)return {kind:'free',label:'Exploration · Return visit'}
  return {kind:'free',label:itinerary.length?'Flight plan · '+(itinerary.length+1)+' stops':'Free flight'}
 }
 function read(){
  const s=M.story.state(),brief=M.story.brief(),sides=M.assignments.list()
  const main=brief&&{...brief,id:'story',chapter:s.chapter}
  return {s,course:destinationFor(s,main,sides),main,rows:main?[main,...sides]:sides}
 }
 function description(row){
  if(row.id!=='story')return {
   rescue:row.ready?'The survivor is aboard. Their clinic is waiting.':'A stranded pilot is transmitting a distress signal.',
   pilots:'A rival pilot has challenged you to a race to port.',
   jobs:'The client pays on arrival. Careful handling protects your bonus.',
   races:M.races.circuit()?'Race four pilots through the mountain gates and back to the station for three laps.':'Cross every gate in order. Your best run becomes a ghost.',
   eva:'Bring the wreck’s flight log back through your airlock.',
   mystery:'Each instrument holds part of an ancient transmission.',
   settlement:'Your beacon connects the settlers to your cargo racks.',
   markets:'The hospital is on reserves until the grid restarts.',
   skies:'An observation adds this event to your sky atlas.'
  }[row.id]
  switch(row.chapter){
   case 1:return row.ready?'The clinic has its coolant. Answer Nia for your fee and news of the missing pilot.':
    M.coolant.state().loaded?'Sell the tank at '+M.coolant.nextPort().name+' so the clinic can keep its vaccines cold.':
    'Nia needs someone to cover the clinic run. Deliver one tank of coolant for '+M.story.freight().fee+' CR plus the sale.'
   case 2:return row.ready?'The pilot you rescued wants to show you their flight camera footage.':
    M.rescue.state().active?.aboard?'The pilot is aboard. Get them to the receiving station for treatment.':
    'The pilot who missed the clinic run has sent a mayday. Follow their beacon.'
   case 3:return M.expeditions.done(0)?'A ship in orbit picked up the same signal as the lander.':
    'A coastguard crew searching for Nia’s father crashed on '+planets[0].name+'.'
   case 4:return M.relays.done(0)?'Pip needs survey data to match the old harbour charts to today’s sky.':
    'The marks on the Sleeper match the bell notes from the wreck.'
   case 5:return 'Pip can send the time to the convoy through a cargo tag.'
   case 6:return 'Other ships can relay Nia’s fading call to her father.'
   case 7:return M.story.relayReady(7)?'A wave threatens the power grid on '+planets.at(-1).name+'.':
    'Race clocks can pinpoint a gap in the storm.'
   case 8:return M.expeditions.done(1)?'The families aboard the convoy need a place to land.':
    'An ancient lamp could guide the families home.'
   case 9:return 'Three instruments are answering the lamp’s song.'
   case 10:return 'The Loom needs a ship’s name to open the way home.'
   case 11:return 'Pip is afraid of losing contact inside the storm.'
   case 12:return 'Pip will guide the convoy through the crossing you open.'
  }
 }
 function choose(data){
  const {s,main,rows}=data,byId=id=>rows.find(r=>r.id===id)
  const added=last&&rows.find(r=>!last.ids.includes(r.id))
  const next=byId(requested)||added
  if(next)focus=main&&relevant(s,next.id)?'story':next.id
  else if(main&&last&&s.chapter!==last.chapter)focus='story'
  else if(!byId(focus))focus=(rows.find(r=>r.matches)||main||rows[0])?.id||''
  requested=''
  return byId(focus)
 }
 function select(id){
  const data=read()
  if(!data.rows.some(m=>m.id===id))return
  focus=id;requested=''
  paint(data,data.rows.find(r=>r.id===id))
  F.save()
 }
 function cycleFocus(reverse){
  const {rows}=read()
  if(rows.length<2){notify(rows.length?'Only one active objective':'No active objectives',2);return}
  const i=rows.findIndex(r=>r.id===focus)
  select(rows[(i+(reverse?-1:1)+rows.length)%rows.length].id)
  interfaceClick(1.05)
 }
 function focusButton(id){
  if(!id||!read().rows.some(m=>m.id===id))return ''
  const active=focus===id
  return F.btn('objectives','track '+id,active?'In focus':'Focus mission',active,active)
 }
 function action(cmd){
  const [op,id]=cmd.split(' ')
  if(op==='track'){select(id);F.open(id)}
 }
 function set(el,value){
  if(el.textContent!==value)el.textContent=value
 }
 // Keep the text readable in notifications and the log. Only explicit
 // instructions get keycaps, never a count, waypoint name or distance.
 function goalHTML(text){
  return F.esc(text).replace(/\b([Pp]ress|[Hh]old) (Enter|Backquote|1–3|[A-Z1-3])(?: or ([A-Z]))?\b/g,
   (_,verb,key,alternative)=>{
    const cap=k=>'<kbd>'+k+'</kbd>'
    const keys=key==='1–3'?cap('1')+'–'+cap('3'):cap(key)
    return '<span class="objective-input">'+verb+' '+keys+(alternative?' or '+cap(alternative):'')+'</span>'
   })
 }
 function announce(label){
  noticeEnd=time+3.1
  set(change,label)
  mission.classList.remove('updated')
  // Only restart the sweep at a milestone, never for a distance or timer.
  if(motion)void mission.offsetWidth
  mission.classList.add('updated')
 }
 function detourHint(){
  if(dock||!pilot())return ''
  if(alt<atmosphereTop)return 'Climb above 82 km, then press J'
  if(heat>91)return 'Press 3 for cooling before transit'
  return 'Press J to route around the planet'
 }
 function paint(data,row){
  const ids=data.rows.map(r=>r.id)
  const rerouted=last&&target!==last.target
  const story=row?.id==='story'
  root.classList.toggle('still',!motion)
  root.classList.toggle('compact',inJump()||M.equipment.scanning())
  course.dataset.kind=data.course.kind
  const blocker=courseBlocker()
  course.classList.toggle('blocked',!!blocker)
  set(place,blocker?'Blocked by '+blocker.name:(dock===target?'Docked':'Destination')+' · '+target.planet.name)
  set(destination,target.name+(blocker&&blocker!==target.planet?' · '+target.planet.name:''))
  set(reason,data.course.label)
  const hint=blocker?detourHint():''
  if(detour.textContent!==hint)detour.innerHTML=goalHTML(hint)
  if(rerouted){course.classList.remove('plotted');if(motion)void course.offsetWidth;course.classList.add('plotted')}
  mission.hidden=!row
  if(row){
   mission.dataset.kind=story?'story':'side'
   mission.classList.toggle('ready',row.ready)
   set(category,story?'The Long Tide · '+pad(row.chapter)+'/12':'Side mission')
   set(title,row.title)
   if(goal.textContent!==row.goal)goal.innerHTML=goalHTML(row.goal)
   set(context,description(row)||'')
   set(cycle,ids.length>1?'Tab  '+(ids.indexOf(row.id)+1)+'/'+ids.length:'')
   if(last){
    if(last.id!==row.id)announce(last.ids.includes(row.id)?'Mission in focus':'New mission')
    else if(story&&row.chapter!==last.chapter)announce('Chapter '+pad(row.chapter)+' unlocked')
    else if(row.step!==last.step||row.ready!==last.ready)announce(row.ready?'Objective met':'Objective updated')
   }else if(!restoredCheckpoint)announce('New objective')
  }
  const status=M.equipment.status()||(!M.equipment.scanning()&&M.survey.status())
  const cargoStatus=M.jobs.status()
  const extra=status||(cargoStatus&&cargoStatus!==row?.goal?cargoStatus:'')
  set(readout,extra)
  readout.hidden=!extra
  last={ids,id:row?.id,step:row?.step,ready:row?.ready,chapter:data.s.chapter,target}
  refreshAt=time+.12
 }
 function display(){
  root.hidden=!!(cinematic||dialog||seatAction||M.races.engine()||lookingAside()&&pilot())
  if(root.hidden){bounds.bottom=bounds.right=0;return}
  if(time>=refreshAt||last?.target!==target||!bounds.right){
   const data=read()
   paint(data,choose(data))
   const rect=root.getBoundingClientRect()
   bounds.bottom=rect.bottom;bounds.right=rect.right
  }
  if(noticeEnd&&time>=noticeEnd){
   noticeEnd=0;mission.classList.remove('updated')
  }
  set(distance,dock===target?'':range(dist))
 }
 function mapLabel(){
  const data=read()
  return '<div class="plot-label"><div class="pair"><small>Plotted · '+F.esc(target.planet.name)+'</small><small>'+range(dist)+'</small></div>'+
   '<div class="pair"><strong>'+F.esc(target.name)+'</strong><button class="subtle" data-do="locate '+target.id+'">Locate ↗</button></div>'+
   '<p data-kind="'+data.course.kind+'">'+F.esc(data.course.label)+'</p></div>'
 }
 function waypointDetails(){
  const {course,main,rows}=read()
  const task=course.kind==='story'?main:rows.find(r=>r.id===target.custom&&r.matches)
  const port=F.chartPort()
  const blocker=courseBlocker()
  const approach=blocker?'The direct path is blocked by '+F.esc(blocker.name)+'. Climb above 82 km and press J to fly around it.':'Fly toward the amber marker. For a landing, slow down and press L below 500 m over clear terrain.'
  return '<section class="grow">'+(task?'<small class="cyan">'+F.esc(task.title)+'</small><h2>'+goalHTML(task.goal)+'</h2><p>'+F.esc(description(task))+'</p>':'')+
   '<h2>Surface waypoint</h2><p>'+approach+'</p>'+
   '<button class="subtle" data-do="locate '+port.id+'">Nearest port · '+F.esc(port.name)+' ↗</button></section>'+
   '<div class="mapCommit"><button class="commit grow" data-do="close">Resume flight</button></div>'
 }
 F.add('objectives',{init,state,plot,cycleFocus,focusButton,action,display,read,mapLabel,waypointDetails,bounds})
})()

