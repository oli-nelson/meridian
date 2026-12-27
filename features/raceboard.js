// Grand Prix briefing and finish sheet. Only the selected circuit has a
// surveyed route. Browsing the calendar must not generate the other passes.
;(()=>{
 const {esc}=F
 const place=n=>n+(['','st','nd','rd'][n]||'th')
 function poster(c){
  // The planet's palette and a seeded skyline distinguish each race poster.
  const rng=F.rng('gp-art-'+c.destination.id),tint=c.destination.tint
  const stars=Array.from({length:67},(_,i)=>
   `<circle cx="${Math.floor(rng()*480)}" cy="${Math.floor(rng()*111)}" r="${i%7?.5:1.1}"/>`).join('')
  function ridge(y,color,opacity){
   let path='M0 164'
   for(let x=0;x<=495;x+=11){
    const peak=Math.sin(x*.057+y)*13+Math.abs(x-302)*.15
    path+='L'+x+' '+Math.round(y-peak-19*rng())
   }
   return `<path d="${path}V164Z" fill="${color}" opacity="${opacity}"/>`
  }
  return `<svg viewBox="0 0 480 160" aria-hidden="true">
   <defs>
    <linearGradient id="gp-atmos" x2="0" y2="1">
     <stop stop-color="#051523"/><stop offset=".48" stop-color="#193957"/><stop offset=".84" stop-color="${tint}"/><stop offset="1" stop-color="#f9deaa"/>
    </linearGradient>
    <linearGradient id="gp-orb" x1="0" y1="0" x2=".95" y2=".38">
     <stop stop-color="${tint}"/><stop offset=".14" stop-color="#38608a"/><stop offset="1" stop-color="#0e233a"/>
    </linearGradient>
    <linearGradient id="gp-trail"><stop stop-color="#96fcff" stop-opacity="0"/><stop offset=".85" stop-color="#87ebff"/><stop offset="1" stop-color="white"/></linearGradient>
   </defs>
   <path fill="url(#gp-atmos)" d="M0 0h480v160H0z"/>
   <g fill="#e1fbff">${stars}</g>
   <g transform="translate(422 35) rotate(19)">
    <path d="M-111 0A111 18 0 0 1 111 0M-99 0A99 15 0 0 1 99 0" fill="none" stroke="#ffe0bd" stroke-width="2" opacity=".5"/>
    <circle r="66" fill="url(#gp-orb)" stroke="#ffedd9" stroke-width="1.1"/>
    <path d="M-65 -27A71 71 0 0 0 -21 67" stroke="${tint}" fill="none" opacity=".8"/>
    <path d="M-111 0A111 18 0 0 0 111 0M-99 0A99 15 0 0 0 99 0" fill="none" stroke="#ffe0bd" stroke-width="2" opacity=".82"/>
   </g>
   ${ridge(139,tint,.86)}${ridge(155,'#14283d',.87)}${ridge(176,'#051827',1)}
   <g transform="translate(285 80) rotate(-15)">
    <g fill="none" stroke="#ffb355">
     <ellipse rx="39" ry="70" stroke-width="5" opacity=".3"/>
     <ellipse rx="39" ry="70" stroke-width="2"/>
     <ellipse rx="45" ry="76" stroke-dasharray="16 3 2 3" stroke-width="3"/>
     <ellipse rx="32" ry="58" stroke-dasharray="1 9"/>
    </g>
    <path d="M-285 3H38M-285 14H35" stroke="url(#gp-trail)" stroke-width="3"/>
    <path d="M-280 -2H44M-272 9H32M-260 20H39" stroke="url(#gp-trail)" opacity=".55"/>
    <g fill="#0b1c2a" stroke="#baeaff" stroke-width="1.2" stroke-linejoin="round">
     <path d="M50 0L9 -28l13 22L5 -4v14l33 4 54 -11 -17 -7z"/>
     <path d="M12 5l72 -5 19 6 -42 6 -58 22 17 -20 -10 -3z" fill="#c2e8ef"/>
     <path d="M57 5l-11 -7h22l14 5z"/>
    </g>
    <path d="M20 14l36 -3 -46 17zM17 -19L34 -5h-9zM82 6h15L74 9z" fill="#f46a46"/>
    <path d="M10 3H-4M13 14H0" stroke="#77fcff" stroke-width="4"/>
    <path d="M-6 3H8M-5 14H12" stroke="white" stroke-width="1.6"/>
   </g>
  </svg>`
 }
 function calendar({c,courses,records,run,btn,clock}){
  const events=courses.filter(v=>!!v.circuit===!!c.circuit)
  return `<nav class="gp-calendar" aria-label="${c.circuit?'Grand Prix':'Time trial'} courses">
    <small>Courses <span>${pad(events.length)}</span></small>
    ${events.map((v,i)=>{
     const selected=v.id===c.id,record=records[v.id]
     const label=c.circuit?v.p.name+' · '+v.worlds.length+' worlds':
      (v.orbit?'Orbital':'Surface')+(record?' · '+clock(record.time):'')
     return `<div class="gp-event" style="--planet:${(v.destination||v.p).tint}">
      ${btn('view '+v.id,v.title,selected,selected||!!run)}
      <span class="gp-index">${pad(i+1)}</span>
      <span class="gp-worlds">${esc(label)}</span>
      ${record&&c.circuit?`<span class="gp-rank">${place(record.place)}</span>`:''}
     </div>`
    }).join('')}
   </nav>`
 }
 function route(c,run){
  const stops=[...c.worlds,c.p]
  let active=0
  if(run){
   // The next world is the destination as soon as its warp gate is crossed.
   for(let i=0;i<run.splits.length%c.lapSize;i++)if(c.gates[i].phase==='warp')active++
  }
  return `<p class="gp-route"><span>${esc(c.st.name)} ·</span>
   ${stops.map((p,i)=>`<span${run&&i===active?' aria-current="location"':''}>${i?'<b>→</b> ':''}${esc(p.name)}</span>`).join('')}
  </p>`
 }
 function controls(){
  return `<section class="gp-guide">
   <small>Flight plan</small>
   <p>Steer with the arrow keys or mouse. Hold <kbd>W</kbd> for throttle and <kbd>Left Shift</kbd> to boost.</p>
   <p>Turn early in orbit. Your ship drifts farther in space than in air. The <strong class="mint">mint reticle</strong> shows your path. Tap <kbd>X</kbd> to brake.</p>
   <p><strong class="cyan">Blue gates</strong> start warp. Ride the current for up to <strong class="cyan">45% more speed</strong>. A gravity slingshot around a passing planet adds up to <strong class="amber">30%</strong> on top.</p>
   <p class="gp-assist">Pink marks the gate after your target. Laps end at the station. The finish turns green. Miss a gate and you’ll return to its approach.</p>
  </section>`
 }
 function field(finish,clock){
  const pilots=finish?finish.standings:F.modules.grid.roster
  return `<section class="gp-field"><small>${finish?'Standings at the line':'Your rivals'}</small>
   ${pilots.map((p,i)=>`<div class="gp-pilot${p.name==='You'?' gp-you':''}" style="--paint:${p.color}">
    ${finish?`<span class="mono">${pad(i+1)}</span>`:''}
    <svg viewBox="0 0 28 24" fill="currentColor" aria-hidden="true"><path d="M1 21 5 11 10 8 14 1 18 8 23 11 27 21 16 17 14 21 12 17ZM14 6 12 11H16Z" fill-rule="evenodd"/></svg>
    <strong>${esc(p.name)}</strong>
    <span class="mono">${finish?p.time==null?'Behind':clock(p.time):esc(p.skill)}</span>
   </div>`).join('')}
  </section>`
 }
 function splits(times,clock){
  if(!times?.length)return ''
  const best=times.indexOf(Math.min(...times))
  return `<ol class="gp-splits" aria-label="Lap times">${times.map((t,i)=>
   `<li${i===best&&times.length>1?' class="gp-fastest"':''}>Lap ${i+1}${i===best&&times.length>1?' · Best':''}<span>${clock(t)}</span></li>`
  ).join('')}</ol>`
 }
 function results(r,record,clock){
  return `<section class="gp-results">
    <small>Race result${r.personal?' &nbsp; / &nbsp; New personal best':''}</small>
    <div><strong>${place(r.place)}</strong><span>${clock(r.time)}</span>${r.prize?`<b>+${money(r.prize)} CR</b>`:''}</div>
    ${splits(r.lapTimes,clock)}
    <p>${r.resets?r.resets+' reset'+(r.resets===1?'':'s'):'No resets'}${r.place>1?' &nbsp; · &nbsp; '+(r.time-r.standings[0].time).toFixed(2)+' s behind the winner':''}</p>
    ${record?.time!=null?`<p>Course best &nbsp; <strong>${place(record.place)}</strong> &nbsp; · &nbsp; Fastest time <strong>${clock(record.time)}</strong> in the ${esc(fleet[record.ship].name)}</p>`:''}
   </section>`
 }
 function actions({c,run,course,near,btn,clock,records,result}){
  if(run)return `<div class="gp-start">${btn('resume','Resume race',true)}${btn('restart','Restart race · R')}${btn('abort','Withdraw')}
    <small>Paused · ${clock(run.elapsed)} · Lap ${1+Math.floor(run.splits.length/c.lapSize)} / ${c.laps} · Gate ${1+run.splits.length%c.lapSize} / ${c.lapSize}</small></div>`
  if(result?.id===c.id)return `<div class="gp-start">${btn('restart','Restart race · R',true)}
    <p>Return to the grid at ${esc(c.st.name)} for another run.</p></div>`
  if(raceMode)return `<div class="gp-start">${btn('stage','Start race',true,!c.timed)}
    <p>${c.timed?'Hold <kbd>W</kbd> through the countdown. Press <kbd>Z</kbd> to pause.':'No safe warp route. Choose another course.'}</p></div>`
  const disabled=!!guidance||!pilot()||!c.timed
  const message=!c.timed?'No safe warp route. Choose another course.':!pilot()?'Take the pilot’s seat to enter.':
   guidance?'Finish or cancel guidance before entering.':!near?'Fly to '+esc(c.st.name)+', then press <kbd>Z</kbd> and choose <strong>Join grid</strong>.':
   records[c.id]?.place===1?'You won the full <strong>5,000 CR</strong> purse. Race again to beat your best time.':
   'Your first finish and each higher place earn credits, up to <strong>5,000 CR</strong> per course.'
  return `<div class="gp-start">${btn('stage',near?'Join grid':'Plot start',true,disabled)}
    ${course===c?btn('abort','Withdraw'):''}<p>${message}</p></div>`
 }
 function replay({run,btn,clock}){
  const {recorder}=F.modules,file=recorder.info(),previous=run&&recorder.info(true)
  if(!file)return '<p class="gp-retention">Replays record automatically. Download yours from the pause menu or the results screen.</p>'
  const notice=file.truncated?'Recording stopped after 72,000 samples.':
   run?'Save before restarting, withdrawing or reloading.':raceMode?'Save before finishing another race or leaving Racing.':'Save before your next finish or reload.'
  return `<section class="gp-replay">
   <div><small>${run?'Replay so far':'Last replay'} · ${esc(file.title)} · ${clock(file.duration)} incl. countdown</small>
    <p${file.truncated?' class="amber"':''}>${notice}</p></div>
   ${btn('replay','Download replay',false,!file.ready)}
   ${previous?btn('last','Download last race'):''}
  </section>`
 }
 function briefing(data){
  const {c,records,result,clock,run}=data
  const finish=!run&&result?.id===c.id?result:null,record=records[c.id]
  return `<div class="gp-board">
   ${calendar(data)}
   <div class="gp-main">
    <section class="gp-poster">
     ${poster(c)}
     <div>
      <small>${c.laps} laps &nbsp;/&nbsp; ${c.lapSize} gates per lap &nbsp;/&nbsp; ${range(c.length)}</small>
      <h2>${esc(c.title)}</h2>
      ${route(c,run)}
      ${record&&!finish&&!run?`<small class="mint">Best ${place(record.place)}${record.time==null?'':` · Fastest ${clock(record.time)} · ${esc(fleet[record.ship].name)}`}</small>`:''}
     </div>
    </section>
    ${actions(data)}
    ${replay(data)}
    <div class="gp-details">${finish?results(finish,record,clock):controls()}${field(finish,clock)}</div>
   </div>
  </div>`
 }
 F.add('raceboard',{briefing,calendar})
})()
