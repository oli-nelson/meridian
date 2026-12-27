// The subtitle clock keeps running for a line spoken inside a paused menu.
// It never advances a simulation objective or an orbital clock.
;(()=>{
 const box=document.createElement('aside')
 box.id='transmission';box.hidden=true
 box.innerHTML='<div><svg aria-hidden="true" viewBox="0 0 24 24"><path/></svg><b></b><small></small></div><p></p><span class="objective-input" hidden>Press <kbd></kbd> to respond</span>'
 document.body.appendChild(box)
 const icon=box.querySelector('path')
 const symbols={
  pilot:'M5 18V10a7 7 0 0 1 14 0v8l-4 3H9ZM5 9h14l-2 6H7ZM10 18h4M2 11v5m20-5v5',
  nia:'M12 9a1.5 1.5 0 1 1 0 .1M12 11 8 21m4-10 4 10M10 17h4M8 5a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M5 2a10 10 0 0 0 0 14M19 2a10 10 0 0 1 0 14',
  pip:'M5 7h14v10H5ZM2 9v6m20-6v6M12 7V3h3m-3 6a3 3 0 1 0 .1 0M9 20h6',
  radio:'M2 10v4m4-7v10m4-14v18m4-15v12m4-9v6m4-5v4',
  crew:'M12 3a4.5 4.5 0 1 0 .1 0M4 21a8 7 0 1 1 16 0Z'
 }
 const speaker=box.querySelector('b'),channel=box.querySelector('small'),caption=box.querySelector('p')
 const hint=box.querySelector('.objective-input'),keycap=hint.querySelector('kbd')
 const transcript=[],queue=[]
 let currentLine=null,reply=null,elapsed=0,stop=0,syllable=0,cursor=0,beat=0
 const names=['Samir','Orla','Kian','May','Dara','Liv','Tali','Rafi','Luz','Keiko','Mathis','Vera','Kip','Dani']
 const visits=new Map()
 let partner,chatUntil=0
 function updateHint(){
  const hidden=!!(dialog||seatAction||F.modules.recall.active()||!reply.available())
  if(hint.hidden!==hidden)hint.hidden=hidden
 }
 function end(){
  currentLine=null;box.hidden=true
  reply=null;hint.hidden=true
  F.modules.speech?.mute()
 }
 function dismiss(){
  queue.length=0;end()
 }
 function say(name,words,kind='radio',emotion='calm',response){
  if(cinematic||F.modules.races?.engine()||!words||!name)return false
  const text=String(words).trim().slice(0,480)
  if(!text||currentLine?.text===text||queue.some(q=>q.line.text===text))return false
  const request={name:String(name).slice(0,50),kind,text,emotion}
  if(emotion==='urgent'&&currentLine){queue.length=0;end()}
  if(queue.length>=3)return false
  // Only the spoken line belongs in the saved transcript and replays.
  queue.push({line:request,response})
  if(!currentLine)next()
  return true
 }
 function next(){
  const request=queue.shift()
  currentLine=request.line
  reply=request.response
  if(reply){keycap.textContent=reply.key;updateHint()}
  const l=currentLine
  elapsed=syllable=cursor=beat=0
  stop=(l.text.length/32)+Math.max(1.65,l.text.length*.018)+(dialog==='cutscene'?.6:0)
  box.hidden=false
  box.dataset.source=l.kind;box.dataset.mood=l.emotion
  box.dataset.speaker=l.name==='You'?'pilot':l.name==='Nia Venn'?'nia':l.kind
  icon.setAttribute('d',symbols[box.dataset.speaker]||symbols.radio)
  speaker.textContent=l.name
  channel.textContent=F.modules.story?.role?.(l.name)||({pip:'Companion',radio:'Incoming',crew:'Local'})[l.kind]||'Incoming'
  caption.textContent=instantText||!motion?l.text:''
  transcript.unshift(l)
  if(transcript.length>20)transcript.pop()
 }
 function pulse(dt){
  if(!currentLine||document.hidden||F.modules.cinematics?.paused?.())return
  if(reply)updateHint()
  box.classList.toggle('beside-tool',!!F.modules.equipment.held())
  const {name,kind,text,emotion}=currentLine
  elapsed+=dt
  const n=Math.min(text.length,1+Math.floor(elapsed*32))
  if(n>cursor){
   caption.textContent=instantText||!motion?text:text.slice(0,n)
   const part=text.slice(cursor,n)
   if(elapsed>=beat&&/[^\s,.!?·…/]/.test(part)){
    if(audio&&!cinematic){
     F.modules.speech.syllable(name,kind,emotion,syllable,part.trim().at(-1),n/text.length)
    }
    beat=elapsed+(/[.?!…]/.test(part)?.26:/[,·]/.test(part)?.18:.076+((syllable*7)%5)*.009)
    syllable++
   }
   cursor=n
  }
  if(elapsed>stop){
   end()
   if(queue.length)next()
  }
 }
 function hearAgain(i){
  const line=transcript[i]
  if(!line)return
  dismiss();say(line.name,line.text,line.kind,line.emotion)
 }
 function history(){
  if(!transcript.length)return ''
  return '<h2 style="margin:22px 0 8px">Recent transmissions</h2>'+transcript.map((l,i)=>
   '<div class="row"><div class="grow"><small class="cyan">'+F.esc(l.name)+'</small><p>'+F.esc(l.text)+'</p></div>'+F.btn('comms','replay '+i,'Replay')+'</div>').join('')
 }
 function nearby(){
  if(mode!=='deck'||!dock?.model)return
  const staff=seller()
  if(staff)return {name:staff.name,role:staff.role}
  let choice,closest=2.9
  for(const [i,t] of dock.model.residents.entries()){
   if(i===0||i===1&&dock.yard)continue
   const d=Math.hypot(walker.x-t.actor.position.x,walker.z-t.actor.position.z)
   if(d<closest){
    closest=d
    choice={name:names[(dock.seed%names.length+names.length+i)%names.length],role:t.deck?'deck':i===2?'cafe':'visitor',t}
   }
  }
  return choice
 }
 function talk(s){
  const st=dock,p=st.planet,other=ports.find(port=>port.planet!==p),i=st.prices.indexOf(Math.min(...st.prices))
  const buyer=bestMarket(i),trade=bid(buyer,i)-st.prices[i],cargoName=goods[i].toLowerCase()
  const grid=st===planets.at(-1).hub?F.modules.markets.grid():''
  const key=st.id+'/'+s.name+'/'+grid,number=visits.get(key)||0
  const salutation=number?'You made it back!':'First time at '+st.name+'?'
  const lines={
   trade:[salutation+' I can get you '+cargoName+' at '+st.prices[i]+' credits a rack.',
    trade>0?buyer.name+' was paying '+trade+' more per unit. Check their bid before you load up.':'I’d sit on that stock a while. Watch the market wire.',
    'My first run was one lonely crate of coolant. I strapped it down three times.'],
   yard:['A '+current()+'! I could pick out that engine with my eyes shut.',
    'The Osprey will get you into a clearing and out again. The trick is leaving room for the ramp.',
    'Did you name your ship yet? People keep asking for a ship by her paint job.'],
   deck:['See the scorch marks? Someone tried to leave with the gear half down.',
    'If your drive runs hot, stay on the blue current. You’ll know you’ve caught it when it turns gold.',
    'I’m on the late shift. Wave on your way out, will you?'],
   cafe:['I have two kinds of coffee. Hot, and cleared for orbital flight.',
    'That little robot of yours keeps coming back to watch the milk foam.',
    'The crew from '+other.name+' left a whole bag of beans. Today’s on me.'],
   visitor:['I booked passage to '+other.planet.name+'. What does it look like from the pilot’s seat?',
    'I heard somebody calling out on the guard channel. Try N after you leave here.',
    'We used to count ships from the school roof on '+p.name+'. I always liked the ones with mismatched paint.']
  }
  const linesForRole=lines[s.role],idx=(number+(s.t?Math.floor(s.t.phase):0))%linesForRole.length
  let words=linesForRole[idx]
  if(grid&&number%3===0){
   const counter=s.role==='trade',cafe=s.role==='cafe'
   if(grid==='dark')words=counter?'We’re on batteries. Sell me '+F.modules.markets.relief()+' more SCU of microchips. The crew can restart the mains and there’s a 280 credit bonus.':
    cafe?'The ovens went out at noon. If you have microchips, the broker can get them to the repair crew.':
    'We’ve been taking turns on the hand pumps. The broker needs microchips for the grid.'
   if(grid==='saved')words=counter?'You kept us online. The factory has a third line running now. Twelve percent off local output.':
    cafe?'The lights dipped once. You kept the ovens running long enough to feed everyone.':
    'My father was in surgery when the surge hit. The lights stayed on. I wanted to thank you in person.'
   if(grid==='restored')words=counter?'Those chips you brought did the trick. The plant is open again, with six percent off local output.':
    cafe?'First thing I did when the power came back was bake a loaf for the repair crew.':
    'When the lifts started running again, the kids rode all the way up just to see the lights.'
  }
  dismiss();say(s.name,words,'crew',grid==='dark'?'worried':grid||number%2?'happy':'curious')
  if(s.t){partner=s.t;chatUntil=time+stop}
  visits.set(key,number+1)
 }
 function facePlayer(t,x,z){
  if(partner!==t||time>=chatUntil||mode!=='deck')return false
  const a=t.actor.position
  if(Math.hypot(a.x-x,a.z-z)>4){partner=null;return false}
  const angle=Math.atan2(a.x-x,a.z-z),turn=angle-t.actor.rotation.y
  t.actor.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*.23
  t.actor.scale.y=t.h+.005*Math.sin(time*7)
  for(const [i,limb] of t.limbs.entries())limb.rotation.x=i===1?-.3+.22*Math.sin(time*5):0
  return true
 }
 Object.assign(F,{say,dismiss,pulse,facePlayer,transmissions:history,
  getLine:()=>currentLine,speaking:kind=>currentLine?.kind===kind&&cursor<currentLine.text.length})
 F.add('comms',{
  init(data){if(Array.isArray(data))transcript.push(...data.filter(l=>typeof l?.text==='string'&&typeof l.name==='string').slice(0,20))},
  state:()=>transcript,
  action(cmd){if(cmd.startsWith('replay '))hearAgain(Number(cmd.split(' ')[1]))},
  key(code){
   if(code==='Backspace'&&currentLine){dismiss();return true}
   if(mode!=='deck'||!['KeyF','KeyE'].includes(code))return
   const s=nearby()
   if(!s||code==='KeyE'&&!s.t)return
   talk(s);return true
  },
  prompt(){
   const s=nearby()
   if(!s)return
   if(s.t)return ['E','TALK TO '+s.name.toUpperCase(),'KeyE',green]
   return ['E',(s.role==='trade'?'TRADE':'SHIPYARD')+'  ·  F TALK TO '+s.name.toUpperCase(),'KeyE']
  }
 })
})()
