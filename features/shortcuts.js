// Group bindings by context so a key can have distinct cockpit and suit actions.
;(()=>{
 const powerGroup=['Ship power',[
  ['Engines','1'],
  ['Warp drive','2'],
  ['Cooling','3'],
  ['Balanced','4'],
  ['Cycle presets','P']
 ]]
 const groups=[
  ['Flight',[
   ['Throttle','W','S'],
   ['Strafe','A','D'],
   ['Rise / descend','Space','C'],
   ['Roll','Q','R'],
   ['Boost','Left Shift'],
   ['Brake / cancel guidance','X'],
   ['Leave or take the seat','E']
  ]],
  powerGroup,
  ['Navigation & landing',[
   ['Star map','M'],
   ['Next beacon','T'],
   ['Arm drive above 82 km','J'],
   ['Travel in warp','Hold W'],
   ['Dock / launch','F'],
   ['Landing gear','G'],
   ['Land below 500 m','L'],
   ['Shield freight','Y']
  ]],
  ['Mouse & camera',[
   ['Steer or look','Drag','Arrows'],
   ['Capture mouse','Click'],
   ['Release mouse','Esc'],
   ['Centre locked steering','Click'],
   ['Cockpit free look','Alt / Option'],
   ['Toggle orbit camera','V'],
   ['Zoom / centre orbit','Wheel','Home']
  ]],
  ['On foot & at ports',[
   ['Walk','W A S D'],
   ['Run','Left Shift'],
   ['Turn around','R'],
   ['Face the ramp outside','F'],
   ['Interact / trade','E'],
   ['Talk to vendor','F'],
   ['Return to ship (also EVA)','Hold T · 1 s']
  ]],
  ['Field tools',[
   ['Scan from ship or surface','I'],
   ['Toggle scanner','1'],
   ['Toggle direction finder','2'],
   ['Toggle survey beacon','3'],
   ['Use tool','G','Click if locked'],
   ['Stow tool','0'],
   ['Retrieve / locate stake','Shift + 3']
  ]],
  ['Spacewalk',[
   ['Match wreck drift in flight','O'],
   ['Thrust','W A S D'],
   ['Brake','X'],
   ['Interact / reboard','E'],
   ['Face objective','O'],
   ['Suit light','L'],
   ['Reel in','F']
  ]],
  ['Radio & encounters',[
   ['Call Pip','='],
   ['Hail pilot','U'],
   ['Answer distress signal','N'],
   ['Dismiss dialogue','Backspace'],
   ['Grand Prix','Shift + Z'],
   ['Time trial / race details','Z'],
   ['Restart from race details','R'],
   ['Listen to the Choir','K'],
   ['Play notes','1','2','3']
  ]],
  ['Missions & cutscenes',[
   ['Operations','B'],
   ['Story log','`'],
   ['Answer call / story action','Enter'],
   ['Cycle mission focus','Tab'],
   ['Show current tip','?'],
   ['Pause / resume scene','P'],
   ['Previous / next shot','←','→'],
   ['Skip scene','Esc']
  ]]
 ]
 function reference(){
  const pages=raceMode?[
   ['Flight',groups[0][1].slice(0,-1)],powerGroup,groups[3],
   ['Racing',[
    ['Throttle / warp power','Hold W'],['Steer','Arrows','Mouse'],
    ['Finish orbital trial','F'],['Pause / resume','Z'],['Restart while paused','R'],['Settings','H']
   ]]
  ]:groups
  return pages.map(([title,rows])=>'<section><h2>'+F.esc(title)+'</h2><dl>'+
   rows.map(([action,...keys])=>'<div><dt>'+F.esc(action)+'</dt><dd>'+
    keys.map(key=>'<kbd>'+F.esc(key)+'</kbd>').join(' ')+'</dd></div>').join('')+
   '</dl></section>').join('')
 }
 F.add('shortcuts',{reference})
})()
