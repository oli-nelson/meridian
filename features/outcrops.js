// The regional geology consists of two rings of 512 m and 1536 m
// squares. Each square has 441 possible ledges, most of them buried.
// Classify a site once per chart shift, before submitting the rock's
// vertices to either the camera or the wide sun cascade.
function makeOutcropSurvey(gridShader,groundTiles,baseXY,screenCam,spacing){
 const across=17,blocks=across*across,sites=21*21
 const drift=new T.Vector4()
 const uniforms={groundTiles,baseXY:{value:baseXY},formationMap:{value:null},formationOrigin:{value:drift}}
 const source=`
   uniform highp sampler2D formationMap;
   uniform vec4 formationOrigin;
   vec2 blockCorner(int block,float scale){
     vec2 grid=vec2(block%17,block/17)-8.;
     return (scale>1.?formationOrigin.zw:formationOrigin.xy)+grid*512.*scale;
   }`
 const scene=new T.Scene()
 const pass=new T.ShaderMaterial({
  depthTest:false,depthWrite:false,uniforms,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:gridShader+source+`
    float possible(vec2 point){
      vec2 uv=footing(point);
      vec4 tile=textureLod(groundTiles,uv,0.);
      float height=dot(tile.rg,vec2(256.,1.))*(255./8.);
      if(tile.b<.13||height<48.)return 0.;
      // The unprojected gradient bounds every tangent projection.
      // Leave room for filtering and round-off across a chart shift.
      vec2 X=vec2(1./float(textureSize(groundTiles,0).x),0.);
      vec2 slope=vec2(groundLevel(uv-X)-groundLevel(uv+X),
                      groundLevel(uv-X.yx)-groundLevel(uv+X.yx));
      return step(.375*${2*spacing}.,length(slope));
    }
    void main(){
      ivec2 pixel=ivec2(gl_FragCoord.xy);
      vec2 site=texelFetch(formationMap,ivec2(23,pixel.x),0).xy;
      gl_FragColor=vec4(possible(blockCorner(pixel.y,1.)+site),
                        possible(blockCorner(pixel.y,3.)+3.*site),0.,1.);
    }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),pass)
 quad.frustumCulled=false;scene.add(quad)
 const survey=new T.WebGLRenderTarget(sites,blocks,{depthBuffer:false})
 const pixels=new Uint8Array(sites*blocks*4)
 // While waiting for a strip on approach, draw from the complete set.
 // The final slope and elevation tests still run in the vertex shader.
 const full=Array.from({length:blocks*2},(_,id)=>{
  const data=new Uint16Array(2*sites)
  for(let k=0;k<sites;k++){data[2*k]=id;data[2*k+1]=k}
  return data
 })
 // A planned flight can survey the terrain ahead of playback. Keep
 // only the compact lists, using the same overlap rule as live flight.
 const prepared=[],storage=new Uint16Array(blocks*2*sites*2)
 let lists=new Array(blocks*2)
 let chart,surveyed,pending=false
 function compact(key){
  // Keep the last complete survey, even if a fast descent has already
  // crossed the next block boundary by the time the fence signals.
  let end=0
  for(let id=0;id<2*blocks;id++){
   const offset=(id%blocks)*sites*4+(id>=blocks?1:0)
   const first=end
   for(let j=0;j<sites;j++)if(pixels[offset+j*4]){
    storage[end++]=id;storage[end++]=j
   }
   lists[id]=storage.subarray(first,end)
  }
  surveyed=key
 }
 function draw(renderer){
  const dst=renderer.getRenderTarget()
  renderer.setRenderTarget(survey)
  try{renderer.render(scene,screenCam)}
  finally{renderer.setRenderTarget(dst)}
 }
 return {
  uniforms,source,warm:draw,
  // Store the original irregular profiles once. Both views index the
  // same 23 vertices and the same footprint and weathering seed.
  profiles(corners,footings){
   const data=new Float32Array(24*sites*4)
   for(let i=0;i<sites;i++){
    const row=96*i
    for(let k=0;k<23;k++){
     const j=(23*i+k)*3
     data[row+4*k]=corners[j]
     data[row+4*k+1]=corners[j+1]
     data[row+4*k+2]=corners[j+2]
    }
    data.set(footings.slice(4*i,4*i+4),row+92)
   }
   const map=new T.DataTexture(data,24,sites,T.RGBAFormat,T.FloatType)
   map.needsUpdate=true
   uniforms.formationMap.value=map
  },
  attribute(){
   return new T.InstancedBufferAttribute(new Uint16Array(blocks*2*sites*2),2).setUsage(T.DynamicDrawUsage)
  },
  begin(area,x,z){
   drift.set(-x%512,-z%512,-x%1536,-z%1536)
   const i=Math.trunc(x/512),j=Math.trunc(z/512)
   if(chart?.area===area&&chart.i===i&&chart.j===j)return
   chart={area,i,j,u:Math.trunc(x/1536),v:Math.trunc(z/1536)}
   if(prepared.length){
    let best=Infinity
    surveyed=null
    for(const entry of prepared)if(entry.key.area===area){
     const d=(entry.key.i-i)**2+(entry.key.j-j)**2
     if(d<best){best=d;surveyed=entry.key;lists=entry.lists}
    }
   }
  },
  append(attr,count,i,j,coarse){
   const layer=coarse?blocks:0,id=layer+(j+8)*across+i+8
   let batch=full[id]
   if(surveyed===chart)batch=lists[id]
   else if(surveyed&&surveyed.area===chart.area){
    // The survey describes geographic sites. Re-index the overlap
    // between adjacent charts while the leading strip loads. Submit
    // all candidates only on the newly exposed edge.
    const col=i+(coarse?chart.u-surveyed.u:chart.i-surveyed.i)
    const row=j+(coarse?chart.v-surveyed.v:chart.j-surveyed.j)
    if(Math.abs(col)<=8&&Math.abs(row)<=8){
     const old=layer+(row+8)*across+col+8
     batch=lists[old]
     if(old!==id){
      for(let k=1;k<batch.length;k+=2){
       attr.array[2*count]=id
       attr.array[2*count+1]=batch[k]
       count++
      }
      return count
     }
    }
   }
   attr.array.set(batch,count*2)
   return count+batch.length/2
  },
  bake(renderer,groundDistance,prepare=false){
   if(prepared.length&&!prepare)return
   if(pending||!chart||surveyed===chart||!groundTiles.value)return
   const key=chart
   draw(renderer)
   // A direct surface start needs its complete first chart immediately.
   // On descent, issue the read in advance without stalling the camera.
   if(prepare||!surveyed&&groundDistance<400){
    renderer.readRenderTargetPixels(survey,0,0,sites,blocks,pixels)
    if(prepare)lists=new Array(blocks*2)
    compact(key)
    if(prepare){
     lists=lists.map(batch=>batch.slice())
     prepared.push({key,lists})
    }
    return
   }
   pending=true
   const read=renderer.readRenderTargetPixelsAsync(survey,0,0,sites,blocks,pixels)
   // Three rebinds its private transfer buffer when the fence signals.
   // Leave ordinary frame readback usable while that fence is pending.
   const gl=renderer.getContext()
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
   read.then(()=>compact(key)).catch(()=>{surveyed=null}).finally(()=>{pending=false})
  }
 }
}
