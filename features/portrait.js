// Portrait lighting for isolated Grand Prix models. Borrow the exact racing
// meshes, never their transforms or live materials. Only a capture page can
// use the separate studio scene.
;(()=>{
 if(!captureMode)return
 function create(dolly){
  const grid=F.modules.grid,id=grid.roster.findIndex(p=>p.name===dolly.subject)
  const meshes=grid.captureHull(id)
  if(!meshes?.length)throw Error('Missing race model for studio')
  const stage=new T.Scene(),lens=new T.PerspectiveCamera(42,1,.02,1000)
  const white=dolly.studio==='pearl'
  stage.background=new T.Color(white?0xf5f6f3:0x020303)
  const sweep={value:0}
  const enamel=new T.ShaderMaterial({
   vertexColors:true,side:T.DoubleSide,
   uniforms:{phase:sweep,pearl:{value:white?1:0}},
   vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec3 N,P,C;
    void main(){
     N=normalMatrix*normal;
     C=color;
     vec4 p=modelViewMatrix*vec4(position,1.);
     P=p.xyz;
     gl_Position=projectionMatrix*p;
     #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    #include <logdepthbuf_pars_fragment>
    varying vec3 N,P,C;
    uniform float phase,pearl;
    float strip(float v,float width,float penumbra){
     return 1.-smoothstep(width,width+penumbra,abs(v));
    }
    void main(){
     #include <logdepthbuf_fragment>
     vec3 V=normalize(-P),n=normalize(N);
     if(dot(n,V)<0.)n=-n;
     vec3 r=reflect(-V,n);
     float fres=pow(1.-max(0.,dot(n,V)),3.);
     float x=r.x*.95+r.y*.32, y=r.y*.95-r.x*.32;
     float shift=phase*.58-.29;
     float soft=strip(y-.66-shift,.11,.21);
     float A=strip(y-.67-shift,.044,.043)*smoothstep(-.85,-.16,x);
     float B=strip(x+.57+shift,.082,.08)*smoothstep(.7,.95,1.-abs(y-.1)*.43);
     float D=strip(x-.83-shift*.3,.013,.024);
     float rim=strip(y+.73+shift*.6,.05,.058);
     float fill=dot(n,normalize(vec3(-.2,.92,.6)))*.5+.5;
     vec3 paint=max(C,vec3(.002));
     if(C.g>C.r*1.5&&C.g>C.b)paint*=vec3(.12,.48,.29);
     else if(C.r>C.g*1.9)paint*=vec3(.64,.22,.38);
     vec3 diffuse=paint*(.006+.033*fill+pearl*(.15+.62*fill)+soft*.16);
     vec3 gloss=(.19+paint*.62+fres*.48)*(A*1.97+B*1.17+D*2.7+rim*.79);
     vec3 c=diffuse+gloss+fres*(.035+.31*pearl)+vec3(.66,.93,1.)*soft*.044;
     c+=vec3(.9,.95,1.)*pow(max(0.,dot(r,normalize(vec3(-.6,.6,.3)))),19.)*.24;
     gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.4545)),1.);
    }`
  })
  for(const m of meshes)stage.add(new T.Mesh(m.geometry,m.material.isMeshStandardMaterial?enamel:m.material))
  return (pose,u)=>{
   const inv=pose.rot.clone().invert()
   lens.position.copy(eye).sub(pose.pos).applyQuaternion(inv)
   lens.quaternion.copy(inv).multiply(camera.quaternion)
   lens.aspect=camera.aspect;lens.fov=camera.fov;lens.updateProjectionMatrix()
   sweep.value=u
   renderer.render(stage,lens)
  }
 }
 F.add('portrait',{create})
})()
