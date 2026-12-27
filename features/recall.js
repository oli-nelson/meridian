// The return link is local to the current ship. Reuse its standing point
// in the aisle without changing the berth, heading or navigation target.
;(()=>{
 const button=document.createElement('button'),veil=document.createElement('div'),status=document.createElement('span')
 button.type='button'
 button.id='ship-recall'
 button.hidden=veil.hidden=true
 button.setAttribute('aria-label','Return to ship. Hold T or this button for one second.')
 button.setAttribute('aria-keyshortcuts','T')
 button.innerHTML=`
  <svg viewBox="0 0 36 36" aria-hidden="true">
   <circle cx="18" cy="18" r="15"/>
   <circle class="charge" cx="18" cy="18" r="15" transform="rotate(-90 18 18)" pathLength="1"/>
   <text x="18" y="24" text-anchor="middle">T</text>
  </svg>
  <span>Return to ship<small>Hold 1 s</small></span>`
 const ring=button.querySelector('.charge'),caption=button.querySelector('small')
 veil.id='recall-fade'
 veil.setAttribute('aria-hidden','true')
 status.id='recall-status'
 status.setAttribute('role','status')
 document.body.append(button,veil,status)

 const duration=1000
 const now=()=>captureMode?MeridianCapture.elapsed*1000:performance.now()
 let input=null,start=0,phase='',elapsed=0
 const active=()=>!!phase
 const available=()=>!dialog&&!seatAction&&!cinematic&&!document.hidden&&
   (mode==='eva'||dock&&(mode==='wild'||mode==='deck'||mode==='field'))
 function resetHold(){
   input=null
   button.classList.remove('holding')
   ring.style.strokeDashoffset='1'
   caption.textContent='Hold 1 s'
 }
 function cancel(){
   if(input!==null||phase==='out')status.textContent='Return cancelled'
   resetHold()
   phase=''
   veil.hidden=true
 }
 function begin(source){
   if(!available())return false
   if(input!==null||phase)return true
   input=source
   start=now()
   button.classList.add('holding')
   status.textContent='Returning to ship. Release to cancel.'
   return true
 }
 function commit(){
   resetHold()
   phase='out';elapsed=0
   button.hidden=true
   veil.style.opacity='0'
   veil.hidden=false
   keys.clear()
   resetView()
   bend(340,825,.24,.036)
 }
 function release(source='KeyT'){
   if(input!==source)return
   // The release may arrive between the deadline and the next video frame.
   if(available()&&now()-start>=duration)commit()
   else cancel()
 }
 function transfer(){
   if(mode==='eva'){
     F.modules.eva.returnToShip()
     if(mode!=='ship')return
   }else{
     mode='ship'
     soundCue('lock')
     notify('Aboard '+current()+'  /  E to pilot',3)
     F.save()
   }
   swimming=false
   yaw=pitch=bob=0
   walker.set(0,1.65+ship.floor(0,1.35),1.35)
   keys.clear()
   resetView()
   status.textContent='Aboard '+current()+'. Press E to pilot.'
 }
 function frame(dt){
   if(!phase){
     const show=!!available()
     if(button.hidden===show)button.hidden=!show
     if(input===null)return
     if(!show){cancel();return}
     const t=(now()-start)/duration
     if(t>=1){commit();return}
     ring.style.strokeDashoffset=String(1-t)
     const remaining=(Math.ceil(10-t*10)/10).toFixed(1)+' s left'
     if(caption.textContent!==remaining)caption.textContent=remaining
     return
   }
   if(dialog||document.hidden||phase==='out'&&!available()){cancel();return}
   // Always draw at least one fully black frame, even at low frame rates.
   elapsed+=dt
   const out=phase==='out',t=sat(out?elapsed/(motion?.24:.12):(elapsed-.085)/(motion?.32:.15))
   const fade=t*t*(3-2*t)
   veil.style.opacity=String(out?fade:1-fade)
   if(t<1)return
   if(out){
     phase='in';elapsed=0
     transfer()
   }else{
     phase=''
     veil.hidden=true
   }
 }

 button.addEventListener('pointerdown',e=>{
   if(e.button!==0||input!==null)return
   e.preventDefault()
   if(!begin(e.pointerId))return
   button.setPointerCapture(e.pointerId)
   startAudio()
 })
 button.addEventListener('pointerup',e=>release(e.pointerId))
 for(const event of ['pointercancel','lostpointercapture']){
   button.addEventListener(event,e=>{if(input===e.pointerId)cancel()})
 }
 button.addEventListener('contextmenu',e=>e.preventDefault())
 // Space and Enter work when an assistive device focuses the button.
 for(const event of ['keydown','keyup']){
   button.addEventListener(event,e=>{
     if(e.code!=='Space'&&e.code!=='Enter')return
     e.preventDefault();e.stopPropagation()
     if(event==='keyup')release(e.code)
     else if(!e.repeat)begin(e.code)
   })
 }
 button.addEventListener('blur',()=>{if(input==='Space'||input==='Enter')cancel()})
 window.addEventListener('blur',cancel)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
 F.add('recall',{press:()=>begin('KeyT'),release,frame,active})
})()
