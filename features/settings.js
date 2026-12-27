// Settings shares the flight menu's pause, keyboard shortcuts and backdrop.
// Switching tabs keeps the existing controls and any preview selections alive.
;(()=>{
 const tabs=[
  ['general','General','M3 6h4m4 0h10M3 17h10m4 0h4M7 3v6h4V3zM13 14v6h4v-6z'],
  ['shortcuts','Shortcuts','M2 5h20v14H2zM6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M9 15h6'],
  ['developer','Developer tools','M4 5l7 7-7 7m9-1h7']
 ].filter(([id])=>!raceMode||id!=='developer')
 const icon=path=>'<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'
 const toggleRow=(action,label,caption=label)=>'<button role="switch" aria-label="'+label+'" data-do="'+action+'">'+caption+'<span></span></button>'
 const volumeControl=(id,label,level,step)=>`<div class="range-control">
  <input type="range" aria-label="${label} volume" min="0" max="100" step="${step}" id="${id}Gain" value="${Math.round(level*100)}">
  <output for="${id}Gain" id="${id}Value"></output>
 </div>`
 function general(){
  return `<section class="display-prefs">
   <h2>Display</h2>
   <div class="setting-row">
    <label for="renderScale">Resolution<small id="renderPixels"></small></label>
    <div class="range-control">
     ${button('Auto','resolution 0')}
     <input type="range" min="25" max="150" step="1" id="renderScale" aria-describedby="renderPixels" title="Auto adjusts to your frame rate. Drag for a fixed resolution.">
     <output id="renderValue" for="renderScale"></output>
     ${button('Native','resolution 100')}
    </div>
    ${button('Graphics '+icon('M6 18 18 6M6 6h12v12'),'graphics')}
   </div>
  </section>
  <section><h2>Audio</h2>
   <div class="setting-row music-level">
    <label for="musicGain">Music</label>
    ${volumeControl('music','Music',musicLevel,1)}
    ${toggleRow('music','Music','')}
   </div>
   ${toggleRow('audio','Sound effects')}
   ${toggleRow('voice','Ship voice')}
   ${F.modules.commentary.available?`<div class="setting-row music-level">
    <label for="commentaryGain">Race commentary</label>
    ${volumeControl('commentary','Race commentary',commentaryLevel,1)}
    ${toggleRow('commentary','Race commentary','')}
   </div>`:''}
  </section>
  <section><h2>Gameplay</h2>
   ${raceMode?'':toggleRow('hints','Context tips')+toggleRow('instant','Instant dialogue text')}
   ${toggleRow('motion','Reduced motion')}
   ${F.modules.commentary.available?`<div class="setting-row player-name">
    <label for="playerName">Player Name</label>
    <input id="playerName" type="text" maxlength="32" autocomplete="off" spellcheck="false"
     placeholder="The Player" aria-describedby="nameHint">
   </div><small id="nameHint">Optional · Spoken by David and Kinesh</small>`:''}
  </section>
  <div class="setting-row character-tones" ${raceMode?'hidden':''}>
   ${toggleRow('chatter','Character chatter')}
   ${volumeControl('chirp','Character chatter',speechLevel,5)}
   ${button(icon('M6 4v16l13-8z')+'Test Pip','testpip')}
  </div>`
 }
 function syncVolume(id,enabled){
  const slider=panel.querySelector('#'+id+'Gain')
  slider.disabled=!enabled
  const value=slider.value+'%'
  slider.setAttribute('aria-valuetext',value)
  panel.querySelector('#'+id+'Value').value=value
 }
 function sync(){
  const values={music,audio:sound,voice,commentary:F.modules.commentary.enabled(),chatter:sound&&chatter,hints:flightHints,instant:instantText||!motion,motion:!motion}
  for(const control of panel.querySelectorAll('[role=switch]')){
   const action=control.dataset.do,on=values[action]
   control.setAttribute('aria-checked',String(on))
   control.disabled=action==='instant'&&!motion||action==='chatter'&&!sound
   control.querySelector('span').textContent=on?(control.disabled?'Always on':'On'):'Off'
   control.title=!control.disabled?'':action==='chatter'?'Enable sound effects to hear character chatter.':
    'Reduced motion shows the full line immediately.'
  }
  syncVolume('music',music)
  if(F.modules.commentary.available)syncVolume('commentary',F.modules.commentary.enabled())
  syncVolume('chirp',sound&&chatter)
  panel.querySelector('[data-do=testpip]').disabled=!F.modules.speech.audible()
 }
 function toggle(action){
  switch(action){
   case 'music':music=!music;break
   case 'audio':sound=!sound;break
   case 'voice':voice=!voice;break
   case 'commentary':F.modules.commentary.toggle();break
   case 'chatter':F.modules.speech.setChatter(!chatter);break
   case 'hints':flightHints=!flightHints;break
   case 'instant':instantText=!instantText;break
   case 'motion':motion=!motion;break
  }
  if(['music','audio','voice'].includes(action))soundPrefs()
  else savePreferences()
  if(action==='voice'&&voice)report('ready',1,0)
  sync()
 }
 function open(){
  const pages={general:general(),shortcuts:F.modules.shortcuts.reference(),developer:raceMode?'':F.modules.developer.help()}
  panel.innerHTML=`<div id="settings" ${raceMode?'class="race-settings"':''} role="dialog" aria-modal="true" aria-labelledby="settings-title">
   <header>
    <svg viewBox="0 0 39 30" width="32" height="26" aria-hidden="true"><path fill="var(--c)" d="M0 30 17 0H23L6 30Z"/><path fill="#fff" d="M11 30 25 5 39 30H31L25 18 18 30Z"/></svg>
    <h1 class="grow" id="settings-title">Settings</h1>
    <button data-do="close" aria-label="Close settings" aria-keyshortcuts="Escape">Esc ${icon('M6 6l12 12M18 6 6 18')}</button>
   </header>
   <nav role="tablist" aria-label="Settings">${tabs.map(([id,label,path])=>
    '<button role="tab" id="tab-'+id+'" aria-controls="prefs-'+id+'">'+icon(path)+label+'</button>').join('')}</nav>
   ${tabs.map(([id])=>'<div role="tabpanel" hidden id="prefs-'+id+'" aria-labelledby="tab-'+id+'">'+pages[id]+'</div>').join('')}
   <footer>
    ${rehearsal||raceMode?'':button(icon('M12 4v16M4 12h16')+'New game','reset')}
    ${raceMode?'<small>Racing &nbsp; / &nbsp; Z to pause</small>':button(icon('M3 5h13v14H3zM16 10l5-3v10l-5-3')+'Cinematic tour','cinematic')}
    <small>Seed ${worldCode(seed)}</small>
   </footer>
  </div>`
  const bar=panel.querySelector('[role=tablist]'),buttons=[...bar.children]
  panel.querySelector('#prefs-shortcuts').tabIndex=0
  function select(index){
   buttons.forEach((tab,i)=>{
    const selected=i===index
    tab.tabIndex=selected?0:-1
    tab.setAttribute('aria-selected',String(selected))
    document.getElementById(tab.getAttribute('aria-controls')).hidden=!selected
   })
   buttons[index].focus({preventScroll:true})
  }
  bar.onclick=e=>{
   const tab=e.target.closest('button')
   if(tab)select(buttons.indexOf(tab))
  }
  bar.onkeydown=e=>{
   const i=buttons.indexOf(e.target),n=buttons.length
   const index={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key]
   if(index!=null){e.preventDefault();select(index)}
  }
  // Update dimensions while dragging. Allocate the new buffers on release.
  const scale=panel.querySelector('#renderScale'),tones=panel.querySelector('#chirpGain')
  if(F.modules.commentary.available){
   const name=panel.querySelector('#playerName')
   name.value=playerName
   name.oninput=()=>{playerName=name.value.trim();savePreferences()}
   name.onblur=()=>{name.value=playerName}
   panel.querySelector('#commentaryGain').oninput=e=>{
    commentaryLevel=e.target.valueAsNumber/100
    syncVolume('commentary',true)
    savePreferences()
   }
  }
  scale.oninput=()=>syncResolution(scale.valueAsNumber)
  scale.onchange=()=>setResolution(scale.valueAsNumber)
  panel.querySelector('#musicGain').oninput=e=>{
   musicLevel=e.target.valueAsNumber/100
   syncVolume('music',music)
   F.modules.score.update()
   savePreferences()
  }
  tones.oninput=()=>{
   speechLevel=tones.valueAsNumber/100
   if(!speechLevel)F.modules.speech?.mute()
   sync()
   savePreferences()
  }
  syncResolution();sync()
  select(F.modules.developer.active()?tabs.findIndex(([id])=>id==='developer'):0)
 }
 F.add('settings',{open,toggle})
})()
