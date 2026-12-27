// Exercise the real race clock and window encoder without spending voice credits.
const {chromium,executablePath}=require('./browser.cjs')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')

async function test(){
 const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  const html=readFileSync(resolve(__dirname,'../meridian.html'),'utf8').replace(
   '\nprepareFlight()\n','\npreflight.remove();startFlight()\n')
  await page.route('http://127.0.0.1:8765/live*',route=>route.fulfill({contentType:'text/html',body:html}))
  await page.goto('http://127.0.0.1:8765/live?racing=1')
  console.log(await page.evaluate(()=>{
   const sockets=[]
   window.WebSocket=class {
    static OPEN=1
    static CLOSING=2
    constructor(url){this.url=url;this.readyState=1;this.sends=[];sockets.push(this)}
    send(data){this.sends.push(JSON.parse(data))}
    close(){this.readyState=3}
   }
   function check(ok,why){if(!ok)throw Error(why)}
   const click=cmd=>panel.querySelector('[data-do="feature races '+cmd+'"]').click()
   const step=(frames,dt=1/60)=>{
    for(let i=0;i<frames;i++){
     if(dialog)advanceFrame(dt)
     else{time+=dt;advanceOrbitals(dt);simulate(dt);telemetry();F.call('tick',dt)}
    }
   }
   click('settings')
   const setField=(selector,value)=>{
    const el=panel.querySelector(selector)
    el.value=value
    el.dispatchEvent(new Event('input',{bubbles:true}))
   }
   setField('#playerName','  Zoë O’Neil  ')
   setField('#commentaryGain','92')
   const prefs=JSON.parse(localStorage.getItem(prefKey))
   check(prefs.playerName==='Zoë O’Neil'&&prefs.commentaryLevel===.92,'Commentary preferences')
   command('Escape');click('stage')
   const first=sockets[0],windows=first.sends
   check(first.url==='ws://127.0.0.1:8765/commentary','Wrong local endpoint')
   step(90)
   command('KeyZ')
   step(240)
   check(!windows.length,'Sent while paused')
   click('resume')
   step(30)
   check(windows.length===1&&windows[0].rows[0].event==='grid','Lost partial interval')
   check(windows[0].playerName==='Zoë O’Neil'&&windows[0].playback.remaining===0,'Announcer name or playback')
   check(windows[0].race.sections.some(s=>s.phase==='warp'&&s.from!==s.destination),'Route context')
   command('KeyZ');click('settings')
   setField('#playerName','   ')
   command('Escape');click('resume')
   keys.add('KeyW');step(360)
   check(windows[1].playerName==='The Player','Mid-race name fallback')
   check(windows.length===4&&sockets.length===1,'Cadence or connection changed')
   for(const [i,w] of windows.entries()){
    const end=2*(i+1),start=Math.max(0,end-4)
    check(w.rows[0].t===start&&w.rows.at(-1).t===end,'Window bounds '+i)
    if(i){
     const old=windows[i-1].rows.filter(row=>row.t>=start)
     check(JSON.stringify(old)===JSON.stringify(w.rows.slice(0,old.length)),'Overlap changed')
    }
   }
   check(windows[3].rows.some(row=>row.event==='go')&&windows[3].rows.at(-1).gaps.length===4,'Missing grid data')
   check(!windows[3].rows.at(-1).weather,'Reported ground weather in orbit')
   command('KeyZ');click('restart');step(120)
   check(first.readyState===3&&sockets[1].sends[0].rows[0].seq===1,'Retry inherited earlier data')
   command('KeyZ');click('abort')
   check(sockets[1].readyState===3,'Withdrawal left the connection open')
   click('trials');click('view 0');click('stage')
   keys.add('KeyW');keys.add('KeyA');keys.add('Space')
   step(96);keys.delete('Space');step(258);keys.delete('KeyA');keys.add('KeyD');step(156)
   keys.clear();command('KeyF')
   for(let i=0;guidance&&i<1200;i++)step(1,.05)
   const trial=sockets[2].sends
   check(trial[0].race.mode==='time trial'&&trial.at(-1).done,'Missing trial finish')
   check(trial.at(-1).rows.at(-1).phase==='finish','Incorrect final sample')
   const booth=F.modules.commentary
   const c={p:nearWorld,title:'Cloud test',gates:[{}]},r={splits:[],elapsed:0}
   dock=null;alt=1700;speed=950
   Object.assign(scene.userData.weather,{label:'IN CLOUD',wind:21.765,storm:.92,cloud:.97,rain:.6})
   booth.sample(c,r,0)
   r.elapsed=2;booth.sample(c,r,2)
   const row=sockets.at(-1).sends[0].rows.at(-1)
   check(row.altitudeM===1700&&row.weather.label==='IN CLOUD'&&row.weather.turbulenceWarning&&
     row.weather.windMps===21.765&&row.weather.storm===.92,'Atmospheric conditions missing')
   booth.cancel()
   const lap={p:nearWorld,title:'Splits',lapSize:2,laps:3,gates:[]}
   const lapRun={elapsed:0,splits:[],grid:{rivals:[],place:1}}
   booth.sample(lap,lapRun,0)
   lapRun.splits=[10,20,29,39,50]
   booth.sample(lap,lapRun,2,[{type:'gate',gate:3},{type:'gate',gate:5}])
   const times=sockets.at(-1).sends[0].rows.filter(row=>row.event==='gate')
   check(times[0].vsLastLapS===-1&&times[1].vsLastLapS===2,'Cumulative lap comparison')
   booth.cancel()
   click('restart');command('KeyZ');click('settings')
   const control=panel.querySelector('[data-do=commentary]')
   control.click()
   check(control.getAttribute('aria-checked')==='false'&&!F.modules.commentary.enabled(),'Could not turn off commentary')
   return 'Commentary windows, pause/resume, grid, restart, withdrawal, trial finish and mute passed'
  }))
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
