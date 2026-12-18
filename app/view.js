import {assetURL} from './paths.js'
import {motionCulling,movingIndex,panoramaWindow,motionBuffer,subset} from './motion.js'
import {attachFurniture,reflectRoom} from './fixture-layer.js'
import {extended,guests,prefix} from './navigation.mjs'
import * as T from '../vendor/three.module.min.js'
const vs=`
 attribute vec4 nrm, pigment, daylight, lamps;
 attribute vec2 coord;
 varying vec3 N,P,light,base;
 varying vec2 tex;
 varying float channel,gloss,emission;
 uniform float night;
 void main(){
   P=(modelMatrix * vec4(position,1.)).xyz;
   N=normalize(nrm.xyz);
   tex=coord/1800.;
   base=pigment.xyz/255.;
   channel=pigment.w;
   gloss=daylight.a/255.;
   emission=lamps.a/32.;
   light=mix(pow(daylight.rgb/92.,vec3(2)),pow(lamps.rgb/92.,vec3(2)),night);
   gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`
const fs=`
 varying vec3 N,P,light,base;
 varying vec2 tex;
 varying float channel,gloss,emission;
 uniform sampler2D wood,stone,wall,garden,floorLight;
 uniform float night,tv,tvX,tvY,usePhoto,cutRoof;
 uniform sampler2D photo360,roomReflect;
 uniform float markPart,fadePart,reflectionKind,baseX,diagram;
 vec3 exposure360(vec3 d) {
  vec2 uv=vec2(.5+atan(d.x,-d.z)/6.28318530718,.5+asin(clamp(d.y,-1.,1.))/3.1415926536);
  return texture2D(photo360,uv).rgb;
 }
 vec3 panorama(vec3 d){
  vec2 uv=vec2(.794+atan(d.x,-d.z)/6.2831853,.505+asin(clamp(d.y,-1.,1.))/3.14159);
  vec3 c=texture2D(garden,uv).rgb;
  return pow(c,vec3(2.2))*mix(vec3(1.65,1.58,1.45),vec3(.065,.105,.23),night);
 }
 vec3 tone(vec3 a){
  a=max(vec3(0),a);
  a=a*(1.+a*.12)/(1.+a*.78);
  return pow(clamp(a,0.,1.),vec3(.4545));
 }
 void main(){
  if(cutRoof>.5 && P.x>6.22 && P.z<1.21 && P.y>2.73)discard;
  vec3 n=normalize(N),v=normalize(cameraPosition-P);
  if(usePhoto>.5&&(channel<6.5||channel>7.5)){
    gl_FragColor=vec4(exposure360(-v),1.);return;
  }
  if(dot(n,v)<0.)n=-n;
  float grain=1.;
  if(channel>.5&&channel<1.5){
    grain=clamp(1.+(texture2D(wood,tex*vec2(.83,.54)).r-.439)*1.69,.46,1.75);
  }else if(channel>1.5&&channel<2.5){
    grain=clamp(1.+(texture2D(stone,tex*.65).r-.435)*.84,.73,1.32);
  }else if(channel>2.5&&channel<3.5){
    grain=clamp(1.+(texture2D(wall,tex*.68).r-.518)*.59,.8,1.2);
  }else if(channel>3.5&&channel<4.5){
    grain=.99+(texture2D(stone,tex*4.2).r-.43)*.85;
    grain+=.058*sin(tex.x*1640.)*cos(tex.y*1700.)*clamp(1.-length(fwidth(tex))*200.,0.,1.);
  }
  if(channel>5.5&&channel<6.5) {
    vec2 p=tex-.5;
    float noise=texture2D(wood,tex).r;
    grain=.8+noise*.45+.088*sin(length(p)*175.+noise*7.);
  }
  vec3 pigment=pow(max(base*grain,vec3(.001)),vec3(2.2));
  vec3 radiance=light;
  if(diagram>.5)radiance=max(radiance,vec3(.44,.406,.36));
  if(channel>1.5&&channel<2.5&&abs(P.y)<.002){
    vec2 uv=clamp(P.xz/vec2(7.8,9.4),vec2(.001),vec2(.999,.499));
    vec3 a=texture2D(floorLight,uv).rgb*2.77174,b=texture2D(floorLight,uv+vec2(0.,.5)).rgb*2.77174;
    radiance=mix(a*a,b*b,night);
  }
  vec3 c=pigment*(radiance+emission*mix(.95,1.48,night));
  vec3 r=reflect(-v,n);
  float fres=.085+.915*pow(1.-max(0.,dot(n,v)),4.);
  float zDist=-P.z/min(r.z,-.001);
  vec3 w=P+r*zDist;
  float windowMask=smoothstep(.58,.78,w.x)*(1.-smoothstep(5.55,5.76,w.x))*smoothstep(-.15,.1,w.y)*(1.-smoothstep(2.31,2.48,w.y))*step(r.z,0.);
  float frame=smoothstep(.014,.06,abs(fract((w.x-.63)/1.266+.5)-.5));
  float met=gloss*gloss;
  vec3 sky=mix(vec3(1.3,1.28,1.18),vec3(.059,.085,.17),night);
  c+=sky*gloss*fres*(.16+windowMask*frame)*.85;
  if(channel>4.5&&(channel<5.5||channel>6.5)){
    c+=panorama(r)*windowMask*frame*(.014+.092*fres);
  }
  c+=mix(vec3(1.,.84,.66),vec3(.04,.06,.11),night)*pow(max(dot(r,normalize(vec3(-.47,.63,-1.))),0.),40.)*gloss*.53*min(1.,light.r);
  for(int i=0;i<3;i++){
   vec3 d=vec3(2.98+float(i)*.82,1.82,2.12)-P;
   c+=vec3(1.,.66,.38)*pow(max(dot(r,normalize(d)),0.),46.+met*45.)*(gloss*.76+met*2.)/(.6+dot(d,d));
  }
  c+=met*mix(vec3(.69,.6,.48),vec3(.41,.26,.135),night)*(.5+.5*sin(12.*r.y));
  if(channel>7.5&&channel<8.5){
    vec2 q=(P.xy-vec2(6.61,1.545))/vec2(.494,.694)+.5;
    if(reflectionKind>1.5)c=mix(c,pow(texture2D(roomReflect,q).rgb,vec3(2.2)),.94);
    else c=mix(c,vec3(.41,.38,.32),.36);
  }
  if(channel>8.5)c=panorama(-v)*.2+mix(vec3(.83,.84,1.),vec3(.012,.018,.031),night);
  if(channel>6.5&&channel<7.5&&tv<.5&&reflectionKind>.5&&reflectionKind<1.5){
    vec2 q=(P.xy-vec2(tvX,tvY))/vec2(1.442,.811)+.5;
    vec3 reflection=pow(texture2D(roomReflect,q).rgb,vec3(2.2));
    c=c*.28+reflection*(.103+.206*fres);
  }
  if(channel>6.5&&channel<7.5&&tv>.5){
   vec2 pos=vec2((tvX-P.x)/1.442+.5,(P.y-tvY)/.811+.5);
   vec3 screen=mix(vec3(.97,.59,.29),vec3(.09,.305,.48),smoothstep(.27,1.,pos.y));
   vec2 q=(pos-vec2(.647,.57))*vec2(1.776,1.);
   screen+=vec3(1.,.65,.35)*(.24*exp(-dot(q,q)*35.)+1.3*(1.-smoothstep(.10,.104,length(q))));
   for(int j=0;j<5;j++){
     float z=float(j),x=pos.x*6.28+z*2.8;
     float h=.46-.086*z+.09*sin(x)+.032*sin(2.45*x)+.011*cos(x*5.)+.004*cos(x*11.);
     screen=mix(screen,mix(vec3(.24,.275,.26),vec3(.009,.044,.042),z*.25),1.-smoothstep(h,h+.006,pos.y));
   }
   c=screen*1.5+c*.4;
  }
  vec3 lit=tone(c*mix(1.37,1.71,night));
  lit=mix(lit,vec3(1.,.78,.44),markPart*(.12+.32*fres));
  gl_FragColor=vec4(lit,1.-fadePart);
 }`
export const cameras=[
 ['Общий вид',[1.02,1.66,.29],[4.25,1.0,2.68],68],
 ['У мангала',[5.19,1.52,3.19],[7.37,1.31,2.23],70],
 ['Кухня',[5.45,1.59,1.49],[5.4,1.23,4.4],69],
 ['За столом',[guests?1.95:2.11,1.24,2.12],[6.53,1.27,2.22],62],
 ['Зона отдыха',[4.98,1.63,.46],[1.63,1.07,3.24],63],
 ['Из кухни',[6.39,1.60,3.66],[2.68,1.13,1.9],67],
 ['С дивана',[.554,1.18,2.28],[3.15,1.20,3.91],70]
]
export const bathViews=[
 ['Санузел',[6.91,1.34,.014],[7.026,1.034,1.1],98],
 ['У зеркала',[7.586,1.474,.225],[6.569,1.345,1.0],82]
]
export async function loadView(canvas,room=false){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false})
 renderer.setClearColor(0xeee9df)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(65,1,.035,90)
 cam.rotation.order='YXZ'
 const loader=new T.TextureLoader()
 const fetchOk=async p=>{let r=await fetch(p);if(!r.ok)throw Error(p);return r}
 const unpack=async r=>{
  const raw=await r.arrayBuffer(),start=new Uint8Array(raw,0,2)
  if(start[0]!==31||start[1]!==139)return raw
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 }
 const [data,{nv,ni,meta,components},...maps]=await Promise.all([
  fetchOk(assetURL(prefix+'room.gz')).then(unpack),
  fetchOk(assetURL(prefix+'model.json')).then(r=>r.json()),
  ...['wood','stone','wall','garden'].map(k=>loader.loadAsync(assetURL(k+'.webp')))
 ])
 const uniforms={markPart:{value:0},fadePart:{value:0},diagram:{value:0},baseX:{value:extended?3:4},roomReflect:{value:null},reflectionKind:{value:0},cutRoof:{value:0},usePhoto:{value:0},photo360:{value:null},night:{value:0},tv:{value:0},tvX:{value:extended?2.16:2.92},tvY:{value:extended?1.417:1.327}}
 maps.forEach((t,i)=>{
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  uniforms[['wood','stone','wall','garden'][i]]={value:t}
 })
 const shader=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms,side:T.DoubleSide})
 let offset=0
 const attrs={}
 for(let [name,Type,n] of [['position',Int16Array,3],['nrm',Int8Array,4],['coord',Int16Array,2],['pigment',Uint8Array,4],['daylight',Uint8Array,4],['lamps',Uint8Array,4]]){
  attrs[name]=new T.BufferAttribute(new Type(data,offset,nv*n),n)
  offset+=nv*Type.BYTES_PER_ELEMENT*n
 }
 const indices=new Uint32Array(data.slice(offset,offset+4*ni))
 for(let i=1;i<ni;i++)indices[i]+=indices[i-1]
 const baked=new Uint8Array(data,offset+4*ni,780*470*6)
 const rgba=new Uint8Array(780*940*4)
 for(let j=0;j<780*940;j++){rgba[4*j]=baked[j*3];rgba[4*j+1]=baked[j*3+1];rgba[4*j+2]=baked[j*3+2];rgba[4*j+3]=255}
 const fl=new T.DataTexture(rgba,780,940,T.RGBAFormat)
 fl.magFilter=T.LinearFilter;fl.minFilter=T.LinearFilter;fl.needsUpdate=true
 uniforms.floorLight={value:fl}
 const index=new T.BufferAttribute(indices,1)
 const parts={}
 for(let {id,start,count} of meta){
  let g=new T.BufferGeometry()
  for(let [name,a] of Object.entries(attrs))g.setAttribute(name,a)
  g.setIndex(index);g.setDrawRange(start,count)
  let mesh=new T.Mesh(g,shader);mesh.scale.setScalar(1/3500);mesh.frustumCulled=false;mesh.renderOrder=id;parts[id]=mesh;scene.add(mesh)
 }
 const sky=new T.Mesh(new T.SphereGeometry(42,56,32),new T.ShaderMaterial({
  side:T.BackSide,uniforms,depthWrite:false,
  vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}',
  fragmentShader:'varying vec3 dir;'+fs.slice(fs.indexOf('uniform sampler'),fs.indexOf('void main'))+`
   void main(){
   if(usePhoto>.5){gl_FragColor=vec4(exposure360(normalize(dir)),1.);return;}
   vec3 p=panorama(normalize(dir));p=mix(p,vec3(dot(p,vec3(.28,.56,.16))),.22);
   gl_FragColor=vec4(tone(p*1.58),1.);}`
 }))
 sky.frustumCulled=false;sky.renderOrder=-1;scene.add(sky)
 // Two translucent flame fronts sit between the coals and the skewers.
 const heat={value:0},flames=[]
 for(let i=0;i<2;i++){
  const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
   uniforms:{phase:heat,seed:{value:i*7.35}},
   vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 st;uniform float phase,seed;
    float hash(vec2 p){return fract(sin(dot(p,vec2(17.371,93.1)))*12453.27);}
    float noise(vec2 p){
     vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
     float y=st.y,x=st.x,tm=phase*1.75+seed;
     float wave=noise(vec2(x*7.,y*4.-tm));
     vec2 p=vec2(10.*x+.64*wave+seed,2.*y-tm);
     float g=.54*noise(p)+.25*noise(p*2.4)+.15*noise(p*5.7)+.06*noise(p*13.);
     float shape=clamp((g-y*.57-.295)*5.4,0.,1.)*smoothstep(0.,.08,x)*smoothstep(0.,.08,1.-x)*smoothstep(0.,.075,y)*(1.-smoothstep(.68,.98,y));
     gl_FragColor=vec4(mix(vec3(1.,.14,.008),vec3(1.,.79,.18),shape*shape),shape*.83);
    }`
  })
  let fire=new T.Mesh(new T.PlaneGeometry(.85,.31-i*.047),mat)
  fire.position.set(7.18+i*.25,1.159-i*.023,1.946)
  fire.rotation.y=-Math.PI/2;scene.add(fire);flames.push(fire)
 }
 function resize(w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(1.6,devicePixelRatio)){
  renderer.setPixelRatio(Math.min(scale,Math.sqrt(4000000/(w*h))))
  renderer.setSize(w,h,false)
  cam.aspect=w/h;cam.updateProjectionMatrix()
 }
 function shot(i){
  const [,p,t,fov]=i<7?cameras[i]:bathViews[i-7];cam.position.fromArray(p);cam.lookAt(...t)
  cam.fov=Math.min(i>6?112:100,fov+Math.max(0,1.48-cam.aspect)*29);cam.updateProjectionMatrix()
 }
 const pool=parts[0].geometry
 const small=room?movingIndex(data,offset+4*ni+780*470*6,components):null
 const furniture=room?attachFurniture(scene,cam,parts,meta,components,shader,flames,small):null
 const windowFor=room?panoramaWindow(scene,pool,shader):null
 const preview=room?motionBuffer(renderer):null
 sky.layers.enable(1)
 let cull
 if(small){
  const quickFS=fs.slice(0,fs.indexOf('  if(cutRoof>'))+fs.slice(fs.indexOf('  vec3 n=normalize(N)'),fs.indexOf('  if(usePhoto>.5&&'))+
   fs.slice(fs.indexOf('  if(dot(n,v)<0.)'),fs.indexOf('  float zDist='))+
   '  c+=vec3(.18,.15,.12)*gloss*fres;\n'+fs.slice(fs.indexOf('  if(channel>7.5&&channel<8.5)'))
  const quick=new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:vs,fragmentShader:quickFS})
  const batch=new T.Mesh(subset(pool,small.index,0,small.index.count),quick)
  batch.layers.set(2);batch.scale.setScalar(1/3500)
  cull=motionCulling(batch.geometry,small,components)
  batch.frustumCulled=false
  scene.add(batch)
  sky.layers.enable(2)
  for(const f of flames)f.layers.enable(2)
 }
 const reflect=room?reflectRoom(renderer,scene,cam,uniforms):null
 let pending,current
 function setPhoto(key,notify){
  if(pending){
   pending.onload=pending.onerror=null
   pending.removeAttribute('src')
   pending=null
  }
  const photo=uniforms.photo360
  uniforms.usePhoto.value=0
  if(key&&current===key){
   uniforms.usePhoto.value=1
   notify(true)
   return
  }
  current=null
  photo.value?.dispose()
  photo.value=null
  if(!key)return
  const image=pending=new Image()
  image.decoding='async'
  image.onload=()=>{
   if(pending!==image)return
   pending=null
   image.onload=image.onerror=null
   const texture=new T.Texture(image)
   texture.wrapS=T.RepeatWrapping
   texture.magFilter=texture.minFilter=T.LinearFilter
   texture.generateMipmaps=false
   texture.needsUpdate=true
   photo.value=texture
   uniforms.usePhoto.value=1
   current=key
   notify(true)
  }
  image.onerror=()=>{
   if(pending!==image)return
   pending=null
   notify(false)
  }
  image.src=assetURL(key+'.webp')
 }
 function draw(orbit=false,budget=0){
  const p=cam.position
  const flat=uniforms.usePhoto.value===1
  const moving=!!budget&&room
  const fast=moving&&!flat
  const merge=fast&&small&&!orbit&&!uniforms.diagram.value&&furniture.canBatch()
  if(merge)cull(cam,budget<215000)
  cam.layers.set(flat&&room?1:merge?2:0)
  if(flat&&room)windowFor(p,uniforms.tv.value>.5&&!current?.startsWith('bath-'))
  if(fast&&!merge)furniture.detail(true)
  uniforms.cutRoof.value=Number(orbit)
  sky.visible=!orbit
  if(furniture)furniture.hearth(!flat)
  else for(let flame of flames)flame.visible=!flat
  for(let [id,o] of Object.entries(parts))o.visible=!orbit||({
    0:true,1:false,2:p.z>2.35,3:p.x<3.9,4:p.z<2.35,5:p.x>3.9,6:p.x<6.11||p.z>1.32,8:p.z<3.3,9:true
  })[id]
  reflect?.(!orbit&&!flat&&!uniforms.diagram.value,p.x>6.23&&p.z<1.2,moving)
  heat.value=matchMedia("(prefers-reduced-motion: reduce)").matches?0:performance.now()/1000
  if(moving)preview(scene,cam,budget)
  else renderer.render(scene,cam)
  if(fast&&!merge)furniture.detail(false)
 }
 resize();shot(0)
 return {cam,draw,shot,resize,renderer,furniture,scene,setPhoto,parts,shader,tv:v=>uniforms.tv.value=v,night:v=>uniforms.night.value=v}
}