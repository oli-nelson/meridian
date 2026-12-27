// Read the live objective from the owning system. Save snapshots can contain
// whole journals, inventories and ghost tracks, none needed by the HUD.
;(()=>{
 const systems=['rescue','pilots','jobs','races','eva','mystery','settlement','markets','skies']
 function list(){
   const active=[]
   for(const id of systems){
     const brief=F.modules[id]?.assignment?.()
     if(brief)active.push({id,title:brief.title,goal:brief.goal,step:brief.step,ready:!!brief.ready,matches:!!brief.matches})
   }
   return active
 }
 // A port alone doesn't imply a trade, consignment or race. Its route can
 // carry a purpose, whereas a surface fix already names its originating tool.
 function related(origin='',active=list()){
   const id=target.custom||origin
   if(!id||active.some(a=>a.id===id&&a.matches)||['story','relays','expeditions'].includes(id))return []
   if(!target.custom&&['jobs','rescue','races','eva'].includes(id))return []
   const title=id==='equipment'?'Survey stake':F.modules[id]?.title
   return title?[{id,title}]:[]
 }
 F.add('assignments',{list,related})
})()
