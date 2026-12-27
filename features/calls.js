// The story channel stays available even if a side mission is in focus,
// automatic tips are off, or a spoken line has already been dismissed.
;(()=>{
 const M=F.modules
 const card=document.createElement('aside')
 card.id='incoming-call'
 card.hidden=true
 card.setAttribute('aria-live','polite')
 card.innerHTML=`
 <div class="band"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5a10 10 0 0 0 0 14M8 8a6 6 0 0 0 0 8M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/><circle cx="12" cy="12" r="2"/></svg> Incoming call <span>Main story</span></div>
 <strong></strong><small></small>
 <p></p>
 <button type="button" aria-keyshortcuts="Enter">Press <kbd>Enter ↵</kbd> to answer</button>`
 document.body.appendChild(card)
 const title=card.querySelector('strong'),role=card.querySelector('small'),subject=card.querySelector('p')
 const button=card.querySelector('button')
 let signature='',check=-1
 button.onclick=()=>{
  if(dialog||seatAction||M.recall.active()||!M.story.caller())return
  startAudio();command('Enter')
  card.hidden=true;check=-1
 }
 function display(){
  if(dialog||seatAction||guidance||mode==='eva'||M.recall.active()||M.races.engine()){
   card.hidden=true;check=-1;return
  }
  if(time<check)return
  check=time+.12
  const caller=M.story.caller()
  card.hidden=!caller
  if(!caller)return
  const key=caller.name+'/'+caller.subject
  card.classList.toggle('race',M.races.hidePort())
  card.classList.toggle('quiet',!motion)
  if(key===signature)return
  signature=key
  title.textContent=caller.name;role.textContent=caller.role||'Radio'
  subject.textContent=caller.subject
  card.dataset.source=caller.name==='Pip'?'pip':caller.name==='Nia Venn'?'nia':'other'
  for(const [i,f] of [494,740,988].entries())bend(f,f*1.003,.39,.043,.018,i*.135)
 }
 F.add('calls',{display,waiting:()=>!card.hidden})
})()
