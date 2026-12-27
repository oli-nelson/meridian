// New pilots hear the call on their first flight. All activity remains
// available if they set it aside, and past field work still counts.
;(()=>{
 const M=F.modules
 const btn=(...a)=>F.btn('story',...a)
 const sign=['First flight','The clinic run','A call for help','The missing convoy','Lightkeeper','A clock for the convoy','A voice from home','The fastest line','The spare room','The lost choir','A ship with a name','Stay on the line','Bring them home','Forty-three birthdays']
 const pay=[0,450,720,860,1240,1480,1200,1600,2200,2700,1800,1200,8400]
 const nia='Nia Venn',father='Ivo Venn'
 let chapter=0,complete=false,paused=false,channel='',cargoPlan='',ending='',ally='',home=-1,gates=0
 let view=-1,expand=false,gateRun=null,sceneClock=-1,proximity=false,rescueAtCall=''
 const awake=()=>chapter>0&&!paused&&!complete
 const total=n=>pay.slice(0,n+1).reduce((a,b)=>a+b,0)
 const act=n=>n<=4?'I · On the radio':n<=8?'II · Across the system':'III · The crossing'
 const stat=id=>M[id]?.state?.()||{}
 function town(){return stat('settlement').towns?.[home]}
 const homeName=()=>town()?.name||'the settlement'
 function state(){
   return {started:chapter>0,chapter,complete,paused,channel,cargoPlan,ending,sold:M.coolant.state().delivered,ally,home,gates,rescueAtCall}
 }
 function init(s){
   if(!s||!Number.isInteger(s.chapter))return
   chapter=clamp(s.chapter,0,12)
   if(!chapter)return
   paused=!!s.paused;channel=s.channel==='private'?'private':'open'
   if(s.cargoPlan==='cold'||s.cargoPlan==='courier')cargoPlan=s.cargoPlan
   rescueAtCall=['search','aboard','safe'].includes(s.rescueAtCall)?s.rescueAtCall:''
   ally=typeof s.ally==='string'?s.ally.slice(0,40):''
   if(Number.isInteger(s.home))home=s.home
   if(Number.isInteger(s.gates))gates=clamp(s.gates,0,3)
   if(chapter===12&&s.complete&&gates===3){
     complete=true;paused=false;ending=s.ending==='bridge'?'bridge':'harbour'
   }
   if(chapter>8&&!town()?.stage&&!complete){
     home=-1;chapter=8;gates=0
   }
   if(M.developer?.active()){
     if(!captureMode)credits+=total(chapter-1)
     M.developer.stage(chapter>=11?course():null)
   }
 }
 // A name stays the same on the radio and in the transcript. Give an
 // unfamiliar voice a job, before expecting the pilot to recognise it.
 function role(name){
   if(name==='You')return 'Freight pilot'
   if(name==='Pip')return 'Your survey drone'
   if(name===nia)return 'Station radio operator'
   if(name===father)return 'Nia’s father · Convoy captain'
   if(name==='The archivist')return 'Harbour records · Translated'
   if(name==='Rescued pilot'||name===(ally||stat('rescue').lastPilot))return 'Pilot you rescued'
 }
 const witness=()=>ally||stat('rescue').lastPilot||'Rescued pilot'
 const exchange=()=>ports[0].name
 const ringWorld=()=>planets.at(-1)
 function freight(){
   const tank=M.coolant.state()
   return {from:ports[tank.source]||M.coolant.nextPort(),to:ports[tank.destination],fee:pay[1]}
 }
 // The player can answer a mayday before finishing the delivery. Keep
 // Nia's version of the call intact for the transcript and later replays.
 function rescueProgress(){
   const r=stat('rescue')
   return r.rescued?'safe':r.active?.aboard?'aboard':r.active?'search':''
 }
 function script(n){
   const guest=witness(),port=homeName(),open=channel==='open'
   const rim=ringWorld(),city=rim.hub,grid=M.markets?.grid?.()
   const savedCity=stat('relays').choice==='city'
   switch(n){
    case 0:case 1:{
     const {from,to,fee}=freight()
     return [
      ['You','Pip, anything on the freight board?'],
      ['Pip','One job. They need a pilot for the clinic run. I’ll call dispatch.','happy'],
      [nia,'Morning, Captain. Nia Venn, freight dispatch at '+exchange()+'. Can you cover a run to '+to.name+'?'],
      ['You','Sure, Nia. What do they need?'],
      [nia,'One tank of coolant. They’ve patched the leak in the vaccine fridge. Now they need to refill it.'],
      ['Pip','I thought the same pilot flew that route every morning.','curious'],
      [nia,'Six years straight. Today they missed check-in. I’ll keep trying their radio while you fly.','worried'],
      ['Pip','Here’s the route. Buy one tank at '+from.name+' and sell it at '+to.name+'.'],
      [nia,'The broker pays you for the tank. I’ll send another '+fee+' credits when it gets there.'],
      ['You','Tell the clinic we’re on our way. And Nia? Let us know when you hear from that pilot.']]
    }
    case 2:{
     const paid=[nia,'The clinic’s fridge is running again. The vaccines are safe. I’ve sent your '+pay[1]+' credits.','happy']
     if(rescueAtCall==='safe')return [paid,
      [nia,'I checked the name on your rescue report. '+guest+' was supposed to fly that delivery.'],
      ['You','How are they doing?'],
      [nia,'Well enough to ask for you. They want to show you something from their flight camera.'],
      ['Pip','I’ve got the clinic on the line, Captain.','happy']]
     if(rescueAtCall==='aboard')return [paid,
      [nia,'That pilot you picked up was due to fly the clinic run. How are they?','worried'],
      ['You','They’re aboard. Where can we get them some help?'],
      ['Pip','I have the receiving station. I’ll keep the medical team on the line.'],
      ['You','Let’s get our passenger to a doctor.']]
     return [paid,
      ['You','Any word from the pilot we covered for?'],
      [nia,'I got a mayday. They went down on the way to pick up the coolant.','worried'],
      ['Pip','I can hear their beacon. It’s faint, but I can get a bearing from the air.','worried'],
      [nia,rescueAtCall==='search'?'I see you’ve picked up the call. I’ll stay on the radio until you find them.':
       'You’re the first pilot I could reach. Can you go out and bring them in?'],
      ['You','We’ll go. Stay on the line, Nia. I want them to hear a voice they know.']]
    }
    case 3:return [
      [guest,'Thanks for covering my run. And for coming to find me. Can I show you what my flight camera caught?'],
      [guest,'I flew into a storm. For a second I could see twelve ships, just hanging there. Then I lost power.','worried'],
      [nia,'Pip, hold that picture. The ship out in front. I know those lights.'],
      [nia,'That’s Lightkeeper. My dad, Ivo Venn, was her captain. I was eight when he left.','worried'],
      ['You','The Long Tide convoy? Twelve ships full of families, lost forty-three years ago. We read their names at the docks every year.'],
      ['Pip','Hear those three bells on the recording? I heard them when I was a search buoy looking for those ships.'],
      [nia,'A coastguard crew followed those bells. They found part of Dad’s ship before they crashed on '+planets[0].name+'.'],
      ['Pip','I kept their last position. I’ll mark the wreck for you.','curious'],
      ['You','Nia, we’ll find out what happened to your dad. Pip, get the scanner ready.']]
    case 17:return [
      ['Pip','The coastguard salvaged this window. A child in a yellow coat left a handprint on the glass.'],
      [nia,'That’s my raincoat. Dad took me up to see the rings once. I left it on Lightkeeper.','worried'],
      ['Pip','The lander recorded part of a distress call. A wreck in orbit has the rest. Both recordings have the same three bells.'],
      ['You','I know those three marks. They’re carved on the stone towers. Those were here before the first human landing.'],
      ['Pip','Each mark stands for one of the notes. I can use them to line up the two recordings and fill the gaps.'],
      ['You',hasRecorder()?'We’ve got an orbital recorder. Let’s see what’s on the other track.':'Then I’ll go out on a tether and recover the other recording from the wreck in orbit.']]
    case 4:return [
      ['Pip','The bells line up. I’ve filled the gaps in the coastguard tape. Listen.'],
      [father,'Mayday. This is Ivo Venn aboard Lightkeeper. Twelve ships, 109 people. All our clocks have stopped.','urgent'],
      [nia,'Dad. I used to fall asleep to that voice through the wall. He sounds younger than I am now.','worried'],
      ['You','Those bells were on the pilot’s radio too. Where are they coming from?'],
      ['Pip','The signal leads to the Sleeper. We thought it was a moon of '+planets[1].name+'. Look at the marks on it.'],
      ['You','It looks like one of the shapes in that pilot’s picture. Pip, it’s opening up.','curious'],
      ['Pip','It’s listening. Let’s scan the three lights and see if we can answer.']]
    case 14:return [
      ['Pip','Each light plays one of the bell notes. I’m getting pictures back.','curious'],
      ['You','An ocean. Cities on the seabed. I can see the same towers in their harbour.'],
      ['Pip','The marks are a language. These charts pair them with stars I know. I think I can translate.'],
      ['You','We found an alien harbour. Did they leave any records?','curious'],
      ['The archivist','I keep the harbour records. Our towers use bells to guide ships through the fog.'],
      ['The archivist','One voice called us every night from the ice. “Lightkeeper, this is Pip. I’m still here.”'],
      ['Pip','You heard me? I kept sending that until my battery died. I thought I was talking to myself.','worried'],
      ['You','That’s where I found you, Pip. Frozen into the ice with your antenna still up.'],
      ['Pip','They heard me. Captain, let’s compare their maps with our field samples and sky observations.','happy']]
    case 5:return [
      ['Pip','The maps line up. The people who built those towers sailed between planets.'],
      ['You','One route runs through the Long Tide. Let’s find out if we can bring those families home.'],
      ['Pip','Their records are sorted by time. If we send today’s date, we can ask where the convoy is now.'],
      [guest,'I fly priority mail. Every delivery gets an official time stamp. Cold shipments get one too.'],
      ['Pip','I can send that time stamp through the towers. A reply would tell us if those ships are still out there.'],
      [nia,'If someone answers, will you let me speak first?']]
    case 6:return [
      [father,'Lightkeeper here. Is the date on this cargo tag right? My little girl would be fifty-one. She turned eight this morning.','worried'],
      [nia,'Dad? You made a cake like a moon. We used the back of a spoon for the craters.'],
      [father,'Nia? I’ve still got icing on my sleeve.'],
      ['You','Pip, is this live?','curious'],
      ['Pip','Yes. All twelve ships are still flying. Forty-three years out here took a few hours inside the storm.','happy'],
      [guest,open?'I’m losing their voices. Hail two pilots near a port. Their radios can pass the call along.':'I’m losing their voices. Hail one pilot you trust. They can relay the call on our private channel.']]
    case 7:return [
      ['Pip','Our pilots traced the convoy’s call to an opening in the storm over '+rim.name+'. The chart calls it the Mouth.'],
      [guest,'That’s my home. My sister’s on the night train down there.','worried'],
      [nia,'The opening is drawing power out of the city. One more wave could black out all of '+city.name+'.','urgent'],
      ['You','Our clocks went wrong near the storm. How do we know when the wave will hit?'],
      ['Pip','Compare our clock to the timing gates at a race course. With those readings I can find the wave.'],
      ['You',finishedRace()?'Use our last time trial. We’ll fly to the Mouth and see what we can shield.':'I’ll fly a time trial. Once we have the readings, we’ll head for the Mouth and scan it.']]
    case 15:return [
      [guest,'There it is. Brace!','urgent'],
      ['Pip',savedCity?'The wave hit our shield. We lost our charge and burned out the coils. Look down at the city.':'Our shield held. I’ve lost the ground transmitters. '+city.name+' is dark.','worried'],
      [nia,savedCity?'The streetlights are on. Listen. Those sirens mean everyone’s safe.':'The hospital is on reserves. Two racks of microchips sold to the city broker will get the power back.'],
      ['You',savedCity?'Give them a minute to hear each other. We can replace the coils.':'Put my name on the incident report. I made the call.']]
    case 8:return [
      [guest,grid==='dark'?'My sister’s safe. They walked the train tunnels by the light of their phones. She asked why we let it happen.':grid==='restored'?'My sister was on the first train out when the lights came back. That delivery mattered.':'My sister called. She saw our shield above the city. Everyone on the platform was cheering.',grid==='dark'?'worried':'happy'],
      [father,'Our landing permits still say we can go home. The youngest passenger wants to know if the houses have windows.'],
      [nia,'They built a rail yard over our old street, Dad. Somebody planted roses where our front door was.'],
      ['You','Then we’ll give them a new address. How do we tell those towers where the ships should land?'],
      ['Pip','The harbour map shows a guiding lamp at an old observatory on '+planets[2].name+'. There’s dry land where that sea used to be.'],
      ['You','We’ll find the lamp on foot, then put it in a settlement with room for the families.']]
    case 18:return [
      ['The archivist','We built this tower at the bottom of the sea. For a thousand years the whales brought their young here to hear us sing.'],
      ['Pip','I can still hear them. There’s an entire ocean in that lamp.','curious'],
      ['The archivist','When the fog came, we put a lamp in every window. The bells rang until every boat was home.'],
      ['You','Let’s put this one in the first window at the settlement. Tell the children they’ll have a sea view.','happy']]
    case 9:return [
      [nia,'I set the lamp in the window at '+port+'. It blinked twice. Now the ground is singing.'],
      ['Pip','Three towers are answering, each on a different world. Listen. Our three bell notes again.','curious'],
      [father,'We hear them too. It’s like a choir. The children are singing along.'],
      ['You','We’ve lit the way home. What’s keeping the ships in the storm?'],
      ['Pip','There’s a record inside each tower. Listen to the notes and play a reply at each one to open it.']]
    case 10:return [
      ['The archivist','You found our last bell. This was our last night sky. Our sun went out while we were still climbing.'],
      ['The archivist','We built a harbour between seconds. One day aboard ship bought us decades outside to find a home.'],
      ['The archivist','Our bells heard your captain calling for help. We brought his twelve ships inside before the storm could tear them apart.'],
      ['Pip','That’s what the pilot saw before the crash. The storm opened for a second and they looked right into the harbour.'],
      ['You','Those families have a home now. How do we get them out?'],
      ['The archivist','A pilot must meet them. Send your ship’s name to the Loom, the gate above '+planets[0].name+'.'],
      ['Pip','We need a registered name on our ship. I can turn any fitted module into a transmitter for the gate.']]
    case 16:return [
      [father,'I can see lights along the crossing. Every one of them is a ship.'],
      ['The archivist','Every ship we have ever carried. We kept their last night sky so their children could see it again.'],
      ['Pip','The Loom accepted our name. We’ve opened a crossing to '+port+'.'],
      ['The archivist','One light must go inside the harbour and lead the ships out. The pilot must stay outside to keep the path open.'],
      ['You','Pip, wait. Let’s talk about this.']]
    case 11:return [
      ['Pip','The towers know my signal. Let me go in and guide the convoy out.'],
      ['Pip','Before you found me in the ice, my battery ran out. The last thing I heard was Nia saying goodnight.','worried'],
      ['You','You’re afraid you’ll be out there on your own again.'],
      ['Pip','What if another forty-three years go by? How will I know you’re still there?','worried'],
      [nia,'I’ll be at '+port+'. I’ve kept that frequency clear for forty-three years. I can do one more night.'],
      ['Pip',stat('pip').comforted?'You promised you’d come looking for me. I’m ready, Captain.':'Captain? Will you stay on the line too?',stat('pip').comforted?'happy':'worried']]
    case 12:return [
      [guest,'The pilots marked three rings above '+port+'. Fly through their centres in order. I’ll hold the far side.','urgent'],
      ['Pip','Each ring you cross lights another part of my path. I’ll guide the convoy through.'],
      ['Pip','Once everyone’s safe, we can leave the bridge open or use its light to give them their old stars back.'],
      [nia,'I found the spoon Dad used for my birthday cake. I’ve been carrying it around all day.','happy']]
    case 13:return closing()
   }
 }

 function closing(){
   return [
     [father,'I knew that voice on the radio. Nia? I’m sorry, love. I missed your birthday.','worried'],
     [nia,'Forty-three of them, Dad. You can start with the craters. I brought the spoon.','happy'],
     ['You','One hundred and nine people. They’re all here. You did it, Pip.','happy'],
     ['Pip',ending==='bridge'?'Captain, this is Pip. I’m still here. The bridge is lit. Nia can finally turn her radio off.':'Captain, this is Pip. I’m still here. I put the stars where he remembers them.','happy'],
     ['You','Come on, little navigator. They’ve saved us a slice.','happy']]
 }
 function speak([name,words,emotion]){
   F.say(name,words,name==='Pip'?'pip':name==='You'?'crew':'radio',emotion||'calm')
 }
 function pilotCount(){return M.pilots?.stats?.().met||0}
 function jobs(plan=cargoPlan){
   const flights=stat('jobs').flights||[]
   return plan==='cold'?(flights[1]||0)+(flights[10]||0):(flights[0]||0)+(flights[3]||0)
 }
 function finishedRace(){return (M.races?.stats?.().finished||0)>0}
 function hasRecorder(){return stat('eva').ships?.some(w=>w.record)}
 function rigged(){
   const vessel=M.hangar.state().active
   return !!vessel.name&&vessel.mods.length>0
 }
 const junctions=[4,7,10,3,8]
 const encounters=['The Sleeper','The shadow front','The third answer','The yellow raincoat','The drowned observatory']
 const encounter=i=>i<3?M.relays:M.expeditions
 const unlocked=i=>i>=0&&i<5&&encounter(i)?.done(i%3)
 function signal(){
   const i=junctions.indexOf(chapter)
   return awake()&&i>=0?encounter(i)?.goal():null
 }
 function goal(n){
   const base=task(n),relic=signal()
   if(relic){
     return [relic.label,false,relic.detail,[]]
   }
   return base
 }
 function task(n){
   const publicLine=channel==='open',num=publicLine?2:3
   switch(n){
     case 1:return M.coolant.goal()
     case 2:return ['Bring a survivor to safety',stat('rescue').rescued>0,'N answers the emergency call. Trace two bearings, land and evacuate the pilot to the receiving station.',['rescue']]
     case 3:return ['Recover a derelict flight recorder',hasRecorder(),'Press O to plot the orbital wreck. At the exchange, stop with X and press O to match drift. Walk aft, cycle the suit lock and restore power inside.',['eva']]
     case 4:{
       const scanned=stat('survey').records?.length||0,sky=stat('skies').count||0
       return ['Chart the Tide · '+Math.min(scanned,num)+' / '+num+' samples · '+Math.min(1,sky)+' / 1 sky event',scanned>=num&&sky>0,
         'Use I in orbit and the atmosphere. On foot, equip 1 and scan a local sample with G. Sweep a visible sky event with I or use the telescope.', ['survey','skies']]
     }
     case 5:return cargoPlan?[
       cargoPlan==='cold'?'Deliver a cold shipment':'Deliver a priority shipment',jobs()>0,cargoPlan==='cold'?
       'Sign The cold chain or Three horizons at a regular port. Divert power to cooling. A reduced handling bonus still counts.':
       'Sign The last post or Split second at a regular port. The delivery counts even if you lose the speed bonus.',['jobs']]:
       ['Choose how to carry the signal',false,'Choose a contract type. Existing deliveries count. You can change the plan before completing the chapter.',[]]
     case 6:return ['Make radio contact · '+Math.min(pilotCount(),publicLine?2:1)+' / '+(publicLine?2:1),pilotCount()>=(publicLine?2:1),
       'U hails a nearby pilot. Look for independent traffic at an active port. The pilot directory shows who you know.',['pilots']]
     case 7:return ['Triangulate the opening',finishedRace(),'Use Z at a port to stage a race. Finish any course to collect its timing data and locate the opening.',['races']]
     case 8:return ['Build a habitat and select its beacon',town()?.stage>=1,
       'Land on dry ground at least 560 m from existing sites. Near your ship, equip 3 and press G twice to found a settlement. Send 2 SCU of alloy and 1 of microchips with G. Use Enter there or select its beacon here.',['settlement','markets']]
     case 9:return ['Recover all three transmissions · '+(stat('mystery').step||0)+' / 3',stat('mystery').awakened,
       'K opens the first bearing. Land near each structure, approach on foot and answer the instrument.',['mystery']]
     case 10:{
       const h=M.hangar.state().active
       return ['Prepare a ship for the Loom',rigged(),(h.name?'Name registered. ':'Register your active ship’s name. ')+(h.mods.length?'Relay fitted.':'Fit any module in Outfitting at a shipyard.'),['hangar']]
     }
     case 11:return ['Reassure Pip',!!stat('pip').comforted,'Press Enter to answer Pip on the radio. Your answer travels with Pip into the final crossing.',['pip']]
     case 12:return ['Fly the thresholds · '+gates+' / 3',gates>=3,
       gates<3?'Approach '+homeName()+' in manual flight. Follow the cyan rings above the beacon in order. There is no time limit.':
       'Keep your ship near the third ring in manual flight. Make the last choice and look toward the light to see the convoy.',[]]
   }
 }
 function link(id){return M[id]?.title?button(F.esc(M[id].title),'ops '+id):''}
 function announcement(){
   if(chapter===0)return 'Local freight job · '+pay[1]+' CR'
   if(complete)return 'Epilogue · '+homeName()
   return (paused?'Paused · ':'')+pad(chapter)+' / '+sign[chapter]
 }
 function checkpoint(){
   view=-1;expand=false
   F.save()
 }
 function reply(plan){
   if(chapter!==1||!['open','private'].includes(plan)||plan===channel)return
   channel=plan
   F.log('The Long Tide',plan==='open'?'You invited other crews to listen in.':'You set a private link to Nia Venn.','story')
   F.save()
 }
 function start(plan){
   if(chapter||!['open','private'].includes(plan))return
   chapter=1
   const {from,to,fee}=freight()
   F.log('The Long Tide · Job accepted','The clinic pilot missed check-in. Nia Venn hired you to take one tank of coolant from '+from.name+' to '+to.name+' for the vaccine fridge. Delivery fee · '+fee+' CR plus the sale.','story')
   reply(plan)
   if(showFilm(1))film(1,false)
   else{closeDialog();speak(script(1).at(-1))}
 }
 function begin(){
   if(M.developer?.playScene())return
   if(!chapter){start('open');return}
   if(M.developer?.active()){
     F.log('Temporary flight · Chapter '+pad(chapter),recap(chapter),'story')
     film(chapter,false)
   }
 }
 function next(fromFlight=false){
   if(!awake()||chapter===12||!goal(chapter)[1])return
   if(chapter===1)rescueAtCall=rescueProgress()
   if(chapter===2)ally=stat('rescue').lastPilot
   const award=pay[chapter]
   credits+=award
   F.log('The Long Tide · '+pad(chapter),sign[chapter]+' · '+money(award)+' CR. '+recap(chapter),'story')
   chapter++
   if(chapter===5)creditFreight()
   checkpoint()
   if(!fromFlight){F.open('story');panel.scrollTop=0}
   if(showFilm(chapter))film(chapter,!fromFlight)
   else if(fromFlight){
     F.dismiss()
     for(const line of script(chapter))speak(line)
   }else speak(script(chapter)[0])
 }
 function creditFreight(){
   if(!cargoPlan)for(const plan of ['cold','courier'])if(jobs(plan)){cargoPlan=plan;break}
 }
 // The mission strip and the log share a single, live next action. Steps
 // describe decisions and places, so a moving waypoint never retriggers one.
 const step=(id,goal,ready=false)=>({title:sign[chapter],goal,step:chapter+':'+id,ready})
 function depart(){
   if(pilot())return step('launch','Press F to launch from '+(dock.wild?'the landing site':dock.name))
   if(mode==='ship'&&walker.z<=2.2)return step('seat','Press E to take the pilot seat')
   if(mode==='wild')return step('board','Press F to face your ship, then walk up the ramp')
   if(mode==='field')return step('pad','Press F to face the ramp back to the pad')
   return step('return',mode==='ship'?'Walk to the pilot seat at the front':'Return through the airlock to your ship')
 }
 function encounterStep(relic){
   const i=junctions.indexOf(chapter)
   if(i>=3){
     const item=M.expeditions.readout()
     if(item){
       const key='find-'+item.label
       if(M.equipment.held()!==1)return step(key,'Press 1 to equip the scanner near '+item.label)
       if(item.action==='Move closer')return step(key+'-walk','Follow the amber marker to '+item.label)
       return step(key+'-scan','Aim at '+item.label+' and press G to scan')
     }
     if(M.expeditions.hint()){
       if(!dock)return step('land','Press L to land at the amber marker below 500 m')
       if(pilot())return step('exit','Press E to leave your seat and investigate')
       return step('walk','Walk to the amber marker outside the ship')
     }
     if(F.tracking('expeditions')&&target.name===encounters[i]){
       if(dock)return depart()
       return step('approach','Fly to '+target.name+' · Press L below 500 m')
     }
     return step('locate','Press Enter to plot '+relic.label)
   }
   const hint=M.relays.hint()
   if(hint){
     if(!hint.id.endsWith('-active'))return step('listen','Hold X to brake, then press I to scan '+['the Sleeper','the Mouth','the Loom'][i])
     if(i===1)return stat('relays').choice?step('escape','Hold W or S to outrun the wave'):
       step('shield','Press 1 to shield the city or press 2 to shield your ship')
     return i===0?step('lights','Follow the three lights · Press I to steady each one'):
       step('pulse','Press I to send a pulse inside each bright window')
   }
   const planet=[planets[1],planets.at(-1),planets[0]][i]
   if(target.planet===planet&&!target.orbit&&!target.ground){
     if(dock)return depart()
     return step('approach','Fly near '+target.name+' and press I to scan')
   }
   return step('locate','Press Enter to plot '+relic.label)
 }
 function rescueStep(){
   const r=M.rescue.receiver()
   if(!r)return step('answer','Press N to answer the pilot’s distress call')
   if(r.action==='Plot clinic'){
     if(dock||!pilot())return depart()
     if(target.name!==r.label)return step('clinic','Press N to plot the clinic at '+r.label)
     return step('transfer','Take the pilot to '+r.label+' · Press F to dock')
   }
   if(r.action==='Follow flare'){
     if(!dock)return step('land','Hold X to brake near the flare · Press L below 500 m')
     if(pilot())return step('exit','Press E to leave your seat and follow the flare')
     return step('evacuate','Walk to the pilot and press E to evacuate')
   }
   if(r.action==='Plot rescue'&&!F.tracking('rescue'))return step('plot','Press N to plot the search area')
   if(dock||!pilot())return depart()
   if(r.action==='Triangulate')return step('second','At the second mark, press N for a bearing')
   return r.action==='Take bearing'?step('first','Press N to take a bearing on the distress call'):
     step('search','Fly to the search area · Press N within 1.85 km')
 }
 function brief(){
   if(!awake())return null
   if(chapter===1){
     const phase=M.coolant.brief()
     return step(phase.step,phase.goal,M.coolant.state().delivered)
   }
   if(mode==='eva'&&chapter===3&&!signal()&&!hasRecorder()){
     const [key,label]=M.eva.prompt()
     if(key==='E'&&label!=='REBOARD')return step('eva-'+label,'Press E to '+label.toLowerCase())
     if(!key||key==='F')return step('reel',key?'Press F to reel back in to bring the recorder aboard':'Returning to the airlock')
     return step('eva','Press O to face the next marker · Hold W to thrust')
   }
   if(guidance||mode==='eva'||seatAction){
     const objective=signal()?.label||task(chapter)[0]
     return step('standby',objective)
   }
   const relic=signal()
   if(relic)return encounterStep(relic)
   if(chapter===12){
     if(finishing())return step('choice','Press Enter to choose the convoy’s homecoming',true)
     if(!F.tracking('story')&&pos.distanceToSquared(course().f.pos)>8800**2)return step('home','Press Enter to plot '+homeName())
     if(dock||!pilot())return depart()
     return gates===3?step('beacon','Return to the third ring above '+homeName()):
       step('gate-'+gates,'Fly through cyan ring '+(gates+1)+' of 3 above '+homeName())
   }
   if(task(chapter)[1]&&!seatAction&&!M.mystery.listening())
     return step('continue','Press Enter to answer the next transmission',true)
   switch(chapter){
     case 2:return rescueStep()
     case 3:{
       const id=stat('eva').selected,st=ports.find(s=>!s.ground&&!s.orbit&&s.planet===planets[id])
       if(id==null)return step('salvage','Press O to plot an orbital wreck for its recorder')
       if(mode==='ship'&&!dock)return step('hatch','Walk to the aft hatch and press E to exit')
       if(dock)return depart()
       if(st&&pos.distanceToSquared(st.pos)>6000**2)return step('approach','Fly to '+st.name+' · Press O to match drift')
       return M.eva.status()?.includes('E to stand')?step('suit','Press E to leave your seat and walk to the aft hatch'):
         step('drift','Hold X to brake, then press O to match drift')
     }
     case 4:{
       const samples=stat('survey').records?.length||0,n=channel==='open'?2:3
       if(samples>=n)return step('sky','Press B to open Sky atlas and use the telescope')
       const field=mode==='wild'||mode==='field'
       const action=field?(M.equipment.held()===1?'Press G to scan a new sample':'Press 1 to equip the scanner'):
         'Press I to survey a new world or altitude'
       return step('survey-'+samples,action+' · '+samples+'/'+n)
     }
     case 5:{
       const job=stat('jobs').active
       if(job){
         const plan=[1,10].includes(job.id)?'cold':[0,3].includes(job.id)?'courier':''
         if(!plan||cargoPlan&&plan!==cargoPlan)return step('other-job','Press Backquote to check which deliveries carry the signal')
         return step('freight-'+job.id+'-'+job.step,'Deliver the contract to '+ports[job.stops[job.step]].name)
       }
       if(!dock||dock.wild)return step('port','Press F to dock at a port to sign a contract')
       return step('sign-'+cargoPlan,'Press Enter to sign '+(cargoPlan==='cold'?'The cold chain':cargoPlan==='courier'?'The last post':'The last post or The cold chain'))
     }
     case 6:return step('hail-'+pilotCount(),'Press U to hail pilots near a port · '+pilotCount()+'/'+(channel==='open'?2:1))
     case 7:
       if(stat('races').staged==null)return step('race','Press Z to enter a time trial near a port')
       if(dock)return depart()
       return M.races.status()?.endsWith('F to dock')?step('finish','Press F to dock and finish the time trial'):
         step('gates','Fly through the amber gates to finish the trial')
     case 8:{
       const towns=stat('settlement').towns,site=M.settlement.beacon()
       if(site.point&&towns.some(t=>t.name===site.name&&t.stage))return step('select','Press Enter to choose '+site.name+' for the convoy')
       if(towns.some(t=>t.stage))return step('choose','Press Backquote to choose a settlement for the convoy')
       if(site.point&&!site.ready)return step('cargo','Bring '+site.need+' to '+site.name)
       if(!dock?.wild||site.reason)return step('land','Press L to land on dry ground 560 m from any site')
       if(pilot())return step('stand','Press E to leave the ship to build a habitat')
       if(mode==='ship')return step('outside','Walk down the ramp to deploy a beacon')
       if(M.equipment.held()!==3)return step('equip','Press 3 to equip the survey beacon')
       if(site.point)return step('supply','Press G to send cargo to '+site.name)
       return M.equipment.armed()?step('found','Press G again to found the settlement'):
         step('mark','Press G to mark the settlement site')
     }
     case 9:{
       const r=M.mystery.receiver()
       if(M.mystery.listening())return step('notes','Press 1–3 to play notes · Press K to listen again')
       if(M.mystery.prompt())return step('listen','Press K to listen to '+r.label)
       if(F.tracking('mystery')||r?.point.distanceToSquared(eye)<280**2)
         return step('find-'+r.label,'Approach '+r.label+' on foot · Press K within 12 m')
       return step('plot-'+r?.label,'Press K to plot '+(r?.label||'the next instrument'))
     }
     case 10:{
       const h=stat('hangar').active
       if(!h.name)return step('name','Press '+(dock?.yard?'Enter':'B')+' to name your ship in the hangar')
       return dock?.yard?step('fit','Press Enter to install a module in Outfitting'):step('yard','Press M to find a shipyard to fit a module')
     }
     case 11:return step('comfort','Press Enter to reassure Pip before the crossing')
   }
   return step('wait','Stand by for the next transmission')
 }
 // The sender follows the same eligibility rules as Enter. Plotting a
 // destination, buying a tank or visiting a shop is never an incoming call.
 function caller(){
   if(!awake()||seatAction||guidance||mode==='eva'||dialog==='cutscene'||M.mystery?.listening())return null
   const call=(name,subject)=>({name,role:role(name),subject})
   if(chapter===12)return finishing()?call('Pip','Choose the convoy’s homecoming'):null
   if(chapter===11&&!stat('pip').comforted)return call('Pip','A promise before the crossing')
   if(!goal(chapter)[1])return null
   switch(chapter){
     case 1:return call(nia,'Delivery fee and news of the missing pilot')
     case 2:return call(witness(),'What I saw before the crash')
     case 3:return call('Pip','Two recordings, one message')
     case 4:return call('Pip','A route through the storm')
     case 5:return call(father,'Live reply from Lightkeeper')
     case 6:return call('Pip','The pilots found the signal')
     case 7:return call(witness(),'News from the city')
     case 8:return call(nia,'The harbour lamp is answering')
     case 9:return call('The archivist','The last bell')
     case 10:return call('Pip','A volunteer for the crossing')
     case 11:return call(witness(),'The flight path is ready')
   }
   return null
 }
 function advance(){
   if(!awake()||seatAction||guidance||mode==='eva'||M.mystery?.listening())return false
   if(signal()){encounter(junctions.indexOf(chapter)).plot();return true}
   if(chapter<12&&goal(chapter)[1]){next(true);return true}
   if(chapter===1)return M.coolant.advance()
   if(chapter===5&&!stat('jobs').active&&dock&&!dock.wild){F.open('jobs');return true}
   if(chapter===10&&dock?.yard){F.open('hangar');return true}
   if(chapter===11){M.pip.action('comfort');return true}
   if(chapter===12){
     if(finishing()){F.open('story');return true}
     if(!F.tracking('story')&&pos.distanceToSquared(course().f.pos)>8800**2){jumpHome();return true}
   }
   if(chapter===8&&dock?.wild){
     const choice=stat('settlement').towns.findIndex(t=>t.stage&&t.planet===dock.planet.id&&V().fromArray(t.xyz).distanceTo(dock.offset)<250)
     if(choice>=0){home=choice;next(true);return true}
   }
   return false
 }
 function jumpHome(){
   if(!town()||guidance||mode==='eva')return
   const t=town(),p=planets[t.planet]
   F.travel('story',p,V().fromArray(t.xyz).add(p.pos),t.name)
 }

 // Chapter illustrations. The settlement lights appear as the harbour grows.
 function illustration(n){
   const rnd=F.rng('chapters'+n),h=n>8?50:n>4?74:61,c=n>8?'#96fdd6':n>4?'#ffc280':'#8de6ff'
   let a='<svg class="tide-art" viewBox="0 0 640 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>'+
     '<linearGradient id="t-night" x2="0" y2="1"><stop stop-color="#05142a"/><stop offset="1" stop-color="'+(n>8?'#477e81':n>4?'#894a47':'#497da0')+'"/></linearGradient>'+
     '<radialGradient id="t-star"><stop stop-color="#ffffff"/><stop offset=".09" stop-color="'+c+'"/><stop offset=".24" stop-color="'+c+'" stop-opacity=".37"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></radialGradient>'+
     '<linearGradient id="t-moon" x2=".28" y2=".88"><stop stop-color="'+c+'"/><stop offset=".15" stop-color="#244364"/><stop offset=".5" stop-color="#0e233a"/><stop offset="1" stop-color="#0e233a" stop-opacity=".1"/></linearGradient></defs>'+
     '<rect width="640" height="160" fill="url(#t-night)"/>'
   for(let j=0;j<133;j++)a+='<circle fill="#efffff" cx="'+Math.round(640*rnd())+'" cy="'+Math.round(112*rnd())+'" r="'+(j%11?.5:1.04)+'" opacity="'+(.26+.74*rnd()).toFixed(2)+'"/>'
   a+='<circle cx="169" cy="146" r="115" fill="url(#t-moon)"/><circle cx="445" cy="'+h+'" r="102" fill="url(#t-star)"/>'
   if(n>=4)for(let j=0;j<(n>8?3:1);j++)a+='<ellipse cx="445" cy="'+h+'" rx="'+(72-j*11)+'" ry="'+(43-j*6)+'" transform="rotate(-28 445 '+h+')" stroke="'+c+'" stroke-dasharray="'+(j===1?'17 6':'220 25 8 4')+'" fill="none" stroke-opacity=".69"/>'
   for(let j=0;j<(n===12?12:3);j++){
     const x=456-j*17-rnd()*67,y=h+7-rnd()*29,nx=x.toFixed(0),ny=y.toFixed(0)
     a+='<path d="M'+nx+' '+ny+'l68 -11" stroke="'+c+'" opacity=".44"/><path d="M'+nx+' '+ny+'l8 -4 9 2 -11 4Z" fill="#061a2c" stroke="'+c+'" stroke-width=".79"/>'
   }
   for(let i=0;i<3;i++){
     let d='M0 160'
     for(let j=0;j<=32;j++)d+=' L'+j*20+' '+Math.round(97+i*22-24*Math.pow(Math.sin(j*.24+i*.41),2)+27*rnd())
     a+='<path fill="'+['#254156','#12283a','#081625'][i]+'" d="'+d+'L640 160Z"/>'
   }
   for(let j=0;j<(n>=8?16:4);j++){
     const x=288+j*13,y=104+Math.round(rnd()*30)
     a+='<path fill="#081625" d="M'+x+' 160 V'+y+'h14V160Z"/><rect x="'+(x+2)+'" y="'+(y+3)+'" width="7" height="1" fill="#ffcf8b"/>'
   }
   return a+'<path d="M102 143L112 47l8 96m-19-78h25v7h-25z" fill="#081625"/><circle cx="112" cy="47" r="14" fill="url(#t-star)"/></svg>'
 }
 function recap(n){
   const city=ringWorld().hub.name,port=homeName(),pilot=witness()
   switch(n){
     case 0:return 'You fly freight between the planets. Pip, your survey drone, can put you through to the freight desk at '+exchange()+'.'
     case 1:{
       const {from,to,fee}=freight()
       if(M.coolant.state().delivered)return 'The clinic at '+to.name+' has its coolant. Nia called about your '+fee+' CR fee and the pilot whose route you covered.'
       return 'The regular pilot missed check-in. Nia Venn at freight dispatch hired you to take coolant from '+from.name+' to '+to.name+' so the clinic can keep its vaccines cold.'
     }
     case 2:return stat('rescue').rescued?
       'The vaccines are safe and so is the pilot you covered for. '+pilot+' wants to show you a picture from the flight camera.':
       'Nia paid you for the delivery. The missing clinic pilot sent a mayday. Pip can track the emergency beacon so you can bring the pilot to safety.'
     case 3:return unlocked(3)?
       'The coastguard found a window from Ivo’s ship. Their tape and a recording in orbit share three notes marked on towers older than human settlement. Pip can use the notes to restore Ivo’s message.':
       pilot+' photographed twelve ships in a storm. Nia recognised the convoy her father Ivo led into the Long Tide 43 years ago. She hired you to find the wreck of a coastguard search ship.'
     case 4:return unlocked(0)?
       'Alien sailors built the towers to guide ships with bells. Their archive kept the message Pip sent every night while searching for the convoy. Pip can read their charts.':
       'Pip restored Ivo’s distress call. All twelve ships lost time in the storm. We traced the bell notes to the Sleeper above '+planets[1].name+'. Its surface bears the same marks as the towers.'
     case 5:return 'Our observations match an old route through the storm. Pip can use the date on a delivery receipt to ask the towers for the convoy’s position today.'
     case 6:return 'Ivo answered. All 109 people are alive. Nia is 51 now, but for him it’s still her eighth birthday. Pilots nearby can help relay his fading signal.'
     case 7:return unlocked(1)?(stat('relays').choice==='city'?'You shielded '+city+' from the wave. The city kept its lights at the cost of your coils.':
       'You shielded your ship. '+city+' lost power.'+(M.markets.grid()==='restored'?' Your delivery restored the grid.':' The broker needs microchips for repairs.')):
       'The pilots found a gap in the storm near '+ringWorld().name+'. A wave is building inside. Race timing data can tell us where to intercept it before it hits '+city+'.'
     case 8:return unlocked(4)?
       'We recovered a lamp from an ancient seabed. A settlement with a working habitat can use its light to guide the families home.':
       'A rail yard stands where the families used to live. We need a new home and a beacon to guide them there. The harbour charts show a lamp at an old observatory on '+planets[2].name+'.'
     case 9:return 'The lamp at '+port+' woke three towers on different worlds. Ivo can hear their bells inside the storm. Each instrument holds a record that could explain why the convoy is trapped.'
     case 10:return unlocked(2)?
       'The Loom recognised your ship. It opened a path out of the storm, but someone has to go inside to lead the convoy back.':
       'The Long Tide is a harbour where time slows down. Its towers sheltered the convoy when Ivo called for help. The gate out, the Loom, needs the name of the ship that will meet them.'
     case 11:return 'Pip can go into the shelter to guide the ships out. After years alone in the ice, your little drone needs to know you’ll keep the channel open.'
     case 12:return 'Pip is leading the convoy home to '+port+'. Each ring you fly through lights another stretch of the crossing. All 109 people can make it through.'
     case 13:return 'Ivo and Nia are together at last. Twelve ships came home, and Pip came back to you.'
   }
 }
 function people(n){
   const known=[['You','Freight pilot','You carry cargo between ports.'],['Pip','Your survey drone',n>=3?'A former search buoy who looked for the convoy.':'Your partner on cargo runs.']]
   if(n>=1)known.push([nia,role(nia),n>=3?'Ivo’s daughter. She was eight when he left.':n>=2?'Asked you to help the missing clinic pilot.':'Hired you to cover the clinic run for '+pay[1]+' CR plus the coolant sale.'])
   if(n>=3)known.push([witness(),'Pilot you rescued',n>=7?'Their sister lives below the Mouth.':'Saw twelve ships inside the storm.'])
   if(n>=3)known.push([father,'Convoy captain',n>=6?'Nia’s father has lost 43 years.':'Nia’s dad. Flies the lead ship, Lightkeeper.'])
   if(n>4||n===4&&unlocked(0))known.push(['The archivist','Keeper of the alien harbour records',n>=10?'Told us how to bring the convoy back.':'Answered Pip through the Sleeper.'])
   return '<section class="tide-crew"><small>Who’s on the channel</small><dl>'+known.map(([name,job,note])=>
     '<div data-person="'+who(name)+'"><dt>'+F.esc(name)+'</dt><dd><strong>'+F.esc(job)+'</strong> '+F.esc(note)+'</dd></div>').join('')+'</dl></section>'
 }
 const who=name=>name==='You'?'pilot':name==='Pip'?'pip':name===nia?'nia':'other'
 function heard(n){
   const i=junctions.indexOf(n)
   const lines=n===0?[]:script(n)
   return unlocked(i)?lines.concat(script(i+14)):lines
 }
 function transcript(n){
   const list=heard(n)
   if(!list.length)return ''
   return '<details class="tide-comms"><summary>Radio transcript · '+list.length+' lines</summary>'+list.map(([name,words],i)=>
     '<button type="button" class="tide-message" data-person="'+who(name)+'" data-do="feature story voice '+i+'" title="Play transmission"><small>'+F.esc(name)+' · '+F.esc(role(name)||'Radio')+' <span aria-hidden="true"> ▷</span></small><span>'+F.esc(words)+'</span></button>').join('')+'</details>'
 }
 function choice(cmd,title,detail,selected=false,disabled=false){
   return '<button class="tide-choice'+(selected?' active':'')+'" data-do="feature story '+cmd+'"'+(disabled?' disabled':'')+'><strong>'+F.esc(title)+'</strong><span>'+F.esc(detail)+'</span></button>'
 }
 const routeDisabled=()=>!!guidance||mode==='eva'
 function actionList(n){
   let body=''
   const [label,done,details,links]=goal(n)
   if(signal())body+='<div class="toolbar">'+btn('relic','Plot encounter',true,routeDisabled())+'</div>'
   if(n===1){
     body+='<p>'+(channel==='open'?'Other pilots can help. Later you’ll need two samples and two contacts.':'Private call. Later you’ll need three samples and one trusted contact.')+'</p>'
     body+='<div class="toolbar">'+btn('reply open','Open channel',channel==='open')+btn('reply private','Private link',channel==='private')+'</div>'
     const go=M.coolant.nextPort()
     if(go&&!done)body+='<div class="toolbar">'+btn('coolant','Plot '+go.name,true,routeDisabled()||dock===go)+'</div>'
   }
   if(n===5)body+='<div class="tide-paths">'+choice('freight cold','Cryogenic','4 SCU · Keep the core cool.',cargoPlan==='cold')+
     choice('freight courier','Priority','1 SCU · Beat the clock.',cargoPlan==='courier')+'</div>'
   if(n===8&&!signal()){
     const claims=stat('settlement').towns||[]
     body+='<div class="tide-paths">'+claims.map((t,i)=>choice('base '+i,t.name,planets[t.planet].name+' · '+t.pop+' residents',home===i,!t.stage)).join('')+'</div>'
   }
   if(n===12){
     const local=finishing()
     if(!local)body+='<div class="toolbar">'+btn('plot','Plot '+homeName(),true,routeDisabled())+'</div>'
     if(done){
       body+='<div class="tide-paths">'+choice('finish bridge','Keep the bridge open','A permanent ring and 8 extra warehouse slots. Eight crew settle here.',false,!local)+
         choice('finish harbour','Give them their sky','The ring becomes a constellation. Twenty-four passengers settle here.',false,!local)+'</div>'+
         '<small>This choice is permanent. Both routes bring the entire convoy home.</small>'
     }
   }
   return '<div class="tide-objective"><small class="'+(done?'mint':'amber')+'">'+(done?'Objective met':'Current objective')+' · '+money(pay[n])+' CR</small><h2>'+F.esc(label)+'</h2><p>'+F.esc(details)+'</p>'+
     body+'<div class="toolbar">'+links.map(link).join('')+(done&&n<12?btn('next','Collect & continue',true):'')+'</div></div>'
 }
 function page(){
   const n=view<0?chapter:view,end=complete&&view<0
   let top=end?'Epilogue':n===0?'Optional campaign · 12 chapters':act(n)+' · '+pad(n)+' / 12'
   const first=end?sign[13]:sign[n],shown=end?13:n
   let controls=''
   if(chapter)controls='<div class="toolbar">'+btn('archive',expand?'Hide chapters':'Chapters')+
     (view>=0?btn('live','Return to story',true):!complete?btn('pause',paused?'Resume':'Pause',paused):'')+'</div>'
   if(showFilm(end?13:n)&&chapter)controls+=btn('film','Replay scene')
   const index=junctions.indexOf(n)
   if(unlocked(index)){
     controls+=btn('echo '+index,'Replay encounter')
     if(index>=3)controls+=btn('revisit '+index,'Plot return trip',false,routeDisabled())
   }
   let body='<div class="tide-header"><div class="grow"><small class="amber">'+top+'</small><h2>'+first+'</h2></div>'+controls+'</div>'
   if(expand)body+='<div class="tide-links">'+Array.from({length:chapter},(_,i)=>btn('past '+(i+1),pad(i+1)+' '+sign[i+1],n===i+1)).join('')+'</div>'
   body+='<div class="tide-grid"><div class="tide-recap">'+illustration(n)+'<small>'+(n?'Story so far':'Your first run')+'</small><p>'+F.esc(recap(shown))+'</p></div>'
   if(view>=0)body+='<div class="tide-objective"><small>Archive playback</small><h2>'+first+'</h2><p>Open the transcript to hear a line again. Replays keep your progress intact.</p><div class="toolbar">'+btn('live','Back to current chapter',true)+'</div></div>'
   else if(end){
     const p=homeName(),bridge=ending==='bridge'
     body+='<div class="tide-objective"><small class="mint">Convoy safe · 12 / 12</small><h2>'+F.esc(p)+'</h2>'+
       '<p>By morning there are fingerprints in the icing and a father asleep at the kitchen table. Nia hangs the little yellow coat next to his flight jacket.</p>'+
       '<p>'+F.esc(bridge?'The bridge is still shining. Eight crew stayed at '+p+' to keep it that way. Their warehouses add eight slots to your exchange.':'Twenty-four people have taken rooms in '+p+'. Above them is a sky no living person has seen here in forty-three years.')+'</p>'+
       '<p>Campaign earnings · '+money(total(12))+' CR</p><div class="toolbar">'+btn('plot','Visit '+p,true,routeDisabled())+link('settlement')+'</div></div>'
   }else if(!chapter)body+='<div class="tide-objective"><small class="cyan">Local delivery · '+pay[1]+' CR</small><h2>Call freight dispatch</h2><p>Choose who can hear your call. You can change channels during the first job.</p><div class="tide-paths">'+
     choice('start open','Open channel','Work with other pilots. Gather two field readings and meet two pilots.')+
     choice('start private','Private link','Gather three readings yourself and bring in just one trusted pilot.')+'</div><p>Play the opening scene here, wherever you are.</p></div>'
   else if(paused)body+='<div class="tide-objective"><small>Story on hold</small><h2>The channel is quiet</h2><p>No time limit. Prior discoveries and deliveries will still count when you return.</p><div class="toolbar">'+btn('pause','Resume story',true)+'</div></div>'
   else body+=actionList(chapter)
   return body+'</div>'+people(shown)+transcript(shown)
 }
 function command(cmd){
   const [op,arg]=cmd.split(' '),i=Number(arg)
   if(op==='film'){film(complete&&view<0?13:view<0?chapter:view);return}
   if(op==='echo'&&unlocked(i)){film(14+i);return}
   if(op==='revisit'&&i>=3&&unlocked(i)){M.expeditions.revisit(i-3);return}
   if(op==='relic'&&signal()&&!routeDisabled()){encounter(junctions.indexOf(chapter)).plot();return}
   if(op==='voice'){
     const list=heard(complete&&view<0?13:view<0?chapter:view)
     if(Number.isInteger(i)&&list[i]){F.dismiss();speak(list[i])}
     return
   }
   if(op==='start'){start(arg);return}
   if(op==='reply'){reply(arg);F.open('story');return}
   if(op==='archive')expand=!expand
   else if(op==='past'&&Number.isInteger(i)&&i>=0&&i<=chapter)view=i
   else if(op==='live'){view=-1;expand=false}
   else if(op==='pause'&&chapter&&!complete){
     paused=!paused
     if(paused){F.clearTarget('story');F.clearTarget('expeditions');F.dismiss()}
     checkpoint()
   }else if(op==='plot'&&town()){jumpHome();return}
   else if(!awake()||view>=0)return
   else if(op==='next'){next();return}
   else if(op==='coolant'&&chapter===1&&!routeDisabled()){
     M.coolant.plot();return
   }else if(op==='freight'&&chapter===5&&['cold','courier'].includes(arg)){
     cargoPlan=arg;checkpoint()
     F.say(ally||nia,cargoPlan==='cold'?'I’ll put your relay on the medical band. Keep the tanks cool.':'The postal service will carry the pulse. Get it there fast.','radio')
   }else if(op==='base'&&chapter===8&&Number.isInteger(i)&&stat('settlement').towns[i]?.stage){
     home=i;checkpoint();F.say(nia,homeName()+'. I like the sound of that. I’ll send them a list of names.','radio','happy')
   }else if(op==='finish'&&chapter===12){finish(arg);return}
   F.open('story')
 }

 // Three approach lights and a distant opening in the sky. Each threshold
 // is measured against terrain at its own position above the chosen colony.
 function course(){
   if(gateRun)return gateRun
   const t=town()
   if(!t)return
   const f=M.settlement.surface.decode(t.planet,t.xyz),p=f.planet
   const path=[],offsets=[[-112,352],[44,876],[186,1400],[206,2100]]
   let elevation=0
   for(const [j,[x,z]] of offsets.entries()){
     elevation=Math.max(elevation+93,groundAt(f,x,z)+238)
     path.push(world(f,x,elevation,z))
   }
   const frames=path.map((point,j)=>{
     const previous=path[j-1]||f.pos
     const direction=point.clone().sub(previous).normalize()
     const q=aim(direction,f.normal)
     return {pos:point,rot:q,inv:q.clone().invert(),planet:p,normal:f.normal}
   })
   gateRun={f,frames,model:null,last:null,gateIndex:-1}
   return gateRun
 }
 function finishing(){
   return chapter===12&&gates===3&&pilot()&&!dock&&!guidance&&course()?.frames[2].pos.distanceToSquared(pos)<1900**2
 }
 function portal(site,last,flight){
   const {box,light,oval,tube,flare,finish,flush,moving}=M.settlement.surface.kit(site)
   const colors=[0x86fdff,0xffc07b,0x8bf6bb],radius=last?245:103
   const orbits=[],flotilla=[],halos=[]
   for(let j=0;j<(last?3:2);j++){
     const r=radius*(1+j*.071)
     for(let i=0;i<96;i++){
       const a=i*TAU/96,x=r*Math.sin(a),y=r*Math.cos(a)
       if(i%8===0)box(x,y,0,r*.042,r*.113,2.38,colors[(i/8+j)%3],0,0,-a,1)
       else if(!j||i%4)box(x,y,0,r*.058,r*(j?.009:.016),1.31,colors[j],0,0,-a,1)
     }
     orbits.push(moving(0,0,0))
   }
   for(let j=0;j<6;j++){
     const a=j*PI/3
     halos.push(flare(radius*Math.sin(a),radius*Math.cos(a),0,colors[j%3],radius*.96))
   }
   const prng=F.rng('lightkeeper')
   let stars
   if(last){
     for(let j=0;j<137;j++){
       const r=radius*prng()**.68,a=prng()*TAU
       const s=.45+prng()**3*3
       light(r*Math.sin(a),r*Math.cos(a),-prng()*80,s,s,s,colors[j%3])
     }
     stars=moving(0,0,0)
   }
   if(flight){
     for(let j=0;j<12;j++){
       const paint=[0xbcdae1,0xc67341,0x67a0b7][j%3],skin=0xd7d8c8
       // Civilian liners, converted lighters and one tug with beacon struts.
       const len=26+(j%3)*7
       oval(0,0,0,9,7,len,skin)
       box(0,.61,-1,10,5,len*.57,paint)
       oval(0,.64,len*.36,6.51,3.8,7.44,0x174459)
       for(let k=0;k<6;k++)light(0,1.31,.16*len-k*1.63,10.05,.42,.49,0xffdb94)
       for(const side of [-1,1]){
         box(9*side,.36,-1,14,1.04,5.55,paint,0,.37*side)
         tube(13*side,.3,-3,1.62,13,skin,PI/2)
         tube(13*side,.3,-9.6,1.23,.37,colors[0],PI/2,0,1)
         light(13*side,.3,-15,1.11,1.11,10.64,colors[0])
         if(j===0)box(7*side,3.13,-9,.63,8.94,1.04,paint,.21,0,-side*.41)
       }
       const shiplet=moving(0,0,0)
       shiplet.scale.setScalar(j===0?1.63:.76+.34*prng())
       flotilla.push(shiplet)
     }
   }
   return finish(d=>{
     const age=sceneClock<0?100:time-sceneClock
     const vanish=complete&&ending==='harbour'?sat((age-10)/4):0
     for(const [j,r] of orbits.entries()){
       r.rotation.z=(j%2?-.11:.14)*time
       r.rotation.y=j*.058*Math.sin(time*.49)
       r.scale.setScalar(Math.max(.001,1-vanish))
       r.visible=vanish<1
     }
     for(const [j,v] of halos.entries()){
       v.material.opacity=(1-vanish)*(.72+.23*Math.sin(time*1.76+j))
       v.scale.setScalar(Math.max(radius*.84,d*.055))
     }
     if(stars){
       stars.rotation.z=time*.011
       stars.scale.setScalar(1+vanish*1.84)
     }
     for(const [j,v] of flotilla.entries()){
       const elapsed=age-j*.56,side=j%2===0?-1:1
       v.visible=elapsed>0&&elapsed<14
       if(!v.visible)continue
       const n=Math.floor(j/2)
       v.position.set(side*(38+n*11+elapsed**2*4.85),24*(n-2)+elapsed**2*2.7,elapsed*99)
       v.rotation.set(-elapsed*.039,side*Math.atan(.098*elapsed),side*(-.38+.078*Math.sin(elapsed)),'YXZ')
     }
   })
 }
 function unload(){
   if(!gateRun)return
   gateRun.model?.dispose()
   gateRun.model=null;gateRun.last=null
 }
 function draw(){
   if(chapter!==12||paused){unload();return}
   const g=course()
   if(!g||eye.distanceToSquared(g.f.pos)>10000**2){unload();return}
   const geometry=gates+(sceneClock>=0?1:0)
   if(!g.model||geometry!==g.gateIndex){
     unload();g.model=portal(g.frames[gates],gates===3,sceneClock>=0)
     g.gateIndex=geometry
   }
   g.model.draw(eye.distanceTo(g.frames[gates].pos))
 }
 function checkGates(){
   const g=course()
   if(!g||gates>=3||!pilot()||guidance||dock||pos.distanceToSquared(g.f.pos)>6200**2){
     if(g)g.last=null
     return
   }
   if(!proximity){
     proximity=true
     M.score.play('crossing')
     F.say('Pip','I can see the first light. Follow the cyan outline. I’ll count you through.','pip','curious')
   }
   const site=g.frames[gates],point=local(site,pos)
   const delta=g.last?g.last.z-point.z:0
   let hit=point.length()<24
   if(g.last&&Math.abs(delta)>.001&&point.z*g.last.z<=0){
     const through=g.last.clone().lerp(point,g.last.z/delta)
     hit=hit||Math.hypot(through.x,through.y)<103
   }
   g.last=point
   if(!hit)return
   ++gates;g.last=null
   F.clearTarget('story')
   bend(330+gates*88,660+gates*88,.52,.06)
   F.say('Pip',['','One. I have the lead ship on my scope.','Two. I can see the windows!','Three. All twelve ships are here. Open our channel and choose a sky for them.'][gates],'pip','happy')
   F.log('Threshold '+gates,'The Long Tide over '+homeName()+' · '+gates+' / 3 crossed.','story')
   F.save()
 }
 function finish(choice){
   if(!finishing()||complete||!['bridge','harbour'].includes(choice))return
   if(!M.settlement.homecoming(home,choice))return
   ending=choice;complete=true
   sceneClock=time
   credits+=pay[12]
   F.clearTarget('story')
   F.log('The Long Tide · Epilogue','All 109 passengers arrived at '+homeName()+'. '+(ending==='bridge'?'The bridge is open.':'Their old constellation lights the harbour.')+' +'+money(pay[12])+' CR.','story')
   F.save()
   closeDialog()
   F.dismiss()
   F.say('Pip','Lightkeeper, this is Pip. You are clear to come home.','pip','happy')
   F.say(father,'We see you, Pip. Nia, keep that lamp on another minute.','radio','happy')
   for(const [j,hz] of [247,330,494,659,740,988].entries())bend(hz,hz*1.004,2.26,.022,.11,j*.24)
 }
 function tick(){
   if(sceneClock>=0&&time-sceneClock>=17){
     sceneClock=-1
     unload()
     if(!guidance&&pilot()&&M.cinematics){
       film(13,false)
     }else speak(closing()[0])
     return
   }
   if(!awake())return
   if(chapter===5)creditFreight()
   if(chapter===12)checkGates()
 }
 function hud(){
   if(chapter!==12||paused||complete&&sceneClock<0||inJump())return
   const g=course()
   if(g&&pos.distanceToSquared(g.f.pos)<8800**2)F.mark('threshold',g.frames[gates].pos,gates<3?'Threshold '+(gates+1):'Lightkeeper',cyan)
 }
 const showFilm=n=>n>=0&&n<=18&&M.cinematics
 function interlude(n){
   if(!awake()||junctions[n-14]!==chapter)return
   F.log('The Long Tide · '+encounters[n-14],recap(chapter),'story')
   checkpoint()
   film(n,false)
 }
 function film(n,returnToLog=true){
   if(!showFilm(n))return
   F.dismiss()
   M.cinematics.play(n||1,()=>{
     if(returnToLog){F.open('story');return}
     if(M.developer?.active()&&n===devChapter&&awake())notify('Chapter '+pad(n)+' preview  /  '+brief().goal,5)
     else if(n===1&&awake())notify('The Long Tide  /  '+brief().goal,4)
     if(n===13)notify('The Long Tide  /  All 109 aboard. Welcome home.',5)
   })
 }
 F.add('story',{
   title:'The Long Tide',subtitle:'Enter to answer in flight · Backquote opens the story log',
   begin,reply,advance,interlude,brief,role,caller,freight,sceneTitle:n=>n>13?encounters[n-14]:sign[n],
   relayReady:n=>n===7?finishedRace():n!==10||rigged(),
   init,state,summary:announcement,html:page,action:command,tick,draw,hud,script,
   hidePort(){return chapter===12&&!paused&&(!complete||sceneClock>=0)&&course()?.f.pos.distanceToSquared(pos)<8800**2&&(target===nearPort||F.tracking('story'))},
   status(){
     if(!awake())return
     if(chapter===12&&gates<3)return 'Tide · '+homeName()+' / '+gates+' of 3 gates'
     return 'Tide '+pad(chapter)+' · '+brief().goal
   },
   key(code){if(code==='Backquote'){view=-1;expand=false;F.open('story');return true}},
   prompt(){return M.coolant.prompt()}
 })
})()

