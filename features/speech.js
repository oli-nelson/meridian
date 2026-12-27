// Synthetic character voices. Each keystroke excites a short, pitched pulse
// and a pair of resonances. No words are synthesized or sampled.
;(()=>{
 const contour={
  // Semitones above the character's centre, inflection at the end of
  // the sentence, pitch range, vowel length and breathiness.
  calm:    [ 0,-3,1,1,.02],
  happy:   [ 3, 1,1.3,.91,.01],
  curious: [ 1, 5,1.15,1.04,.02],
  worried: [-2, 2,.8,1.10,.09],
  urgent:  [ 3,-2,1.2,.82,.055]
 }
 const vowels=[[680,1340],[470,1770],[360,1980],[550,930],[410,1100]]
 const notes=[0,2,-1,0,3,1,-2,0]
 let live
 function mute(){
  if(!live)return
  const {node,gain,context}=live,t=context.currentTime
  gain.gain.setTargetAtTime(0,t,.002)
  node.stop(t+.012)
  live=undefined
 }
 function setChatter(on){
  chatter=on
  if(!on)mute()
 }
 const audible=()=>sound&&chatter&&speechLevel>0
 function syllable(name,kind,emotion,index,char,progress){
  if(!audible()||!audio||!captureMode&&audio.state!=='running'||document.hidden)return
  const robot=kind==='pip',radio=kind==='radio'
  let id=2166136261
  for(const ch of name)id=Math.imul(id^ch.charCodeAt(0),16777619)
  const voice=mixSeed(id),letter=(String(char||'o').toLowerCase()).charCodeAt(0)
  const shape=mixSeed(voice+index*71+letter),vowel='aeiou'.indexOf(String.fromCharCode(letter))
  const [offset,tail,span,length,air]=contour[emotion]||contour.calm
  const stress=index%3===0?1:.8+(shape&7)*.021
  const finish=sat((progress-.7)/.3)
  const note=notes[(index+(voice>>8))&7]+((shape>>8)&3)-1
  const root=robot?439:(154+(voice%128))
  const hz=root*2**((offset+note*span+tail*finish)/12)
  const [low,high]=vowels[vowel<0?shape%5:vowel]
  const form=.89+.23*((voice>>>15)&255)/255
  const seconds=(.054+.013*stress+(shape%13)*.001+finish*.016)*length
  // A short mono buffer is cheaper than an oscillator/filter graph per partial.
  // The synthesis rate leaves room above the highest intentional harmonic.
  const rate=Math.min(24000,audio.sampleRate),n=Math.ceil(rate*seconds)
  const buffer=audio.createBuffer(1,n,rate),out=buffer.getChannelData(0)
  const phases=robot?0:Math.min(14,Math.floor(3700/hz))
  const weights=[]
  let energy=0
  for(let h=1;h<=phases;h++){
   const f=h*hz
   const focus=(f0,width)=>1/(1+((f-f0*form)/width)**2)
   const w=(h===1?(radio?.29:.65):.09/h)+focus(low,151)+.55*focus(high,206)
   weights.push(w);energy+=w*w
  }
  const level=stress*(radio?.145:.136/Math.sqrt(energy||1))
  let angle=0,random=shape,last=0
  const bend=emotion==='curious'?.23:emotion==='happy'?.17:emotion==='worried'?-.16:-.075
  for(let j=0;j<n;j++){
   const x=j/(n-1)
   const inflection=bend*(x-.35)+(robot?.092:.037)*Math.sin(PI*x)+(emotion==='worried'?.041*Math.sin(5*PI*x):0)
   angle+=TAU*hz/rate*(1+inflection)
   const envelope=sat(x*8)**2*sat((1-x)*3.3)**2
   random=Math.imul(random,1664525)+1013904223|0
   const hiss=random/2147483648
   let signal=0
   if(robot){
    // Pip's rounded two-note chime opens into a brighter metallic overtone.
    const mod=Math.sin(angle*(1.5+(shape&1)*.5))
    signal=Math.sin(angle+mod*(.24+.56*x))+.21*Math.sin(angle*2.013)+.13*mod
   }else{
    for(let h=1;h<=phases;h++)signal+=Math.sin(h*angle)*weights[h-1]
    signal+=air*(hiss-last)
    if(radio)signal=.86*Math.tanh(signal*1.35)+.052*(hiss-last)+.065*Math.sin(angle*2.53)
   }
   out[j]=signal*envelope*level
   last=hiss
  }
  mute()
  const node=audio.createBufferSource(),gain=gainTo(sfx,speechLevel)
  live={node,gain,context:audio}
  node.buffer=buffer;node.connect(gain)
  node.onended=()=>{
   if(live?.node===node)live=undefined
   node.disconnect();gain.disconnect()
  }
  node.start()
 }
 F.add('speech',{syllable,mute,setChatter,audible})
})()
