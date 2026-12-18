import {assetURL} from './paths.js?v=a4ed7b89d59d'
import * as T from '../vendor/three.module.min.js'
import {loadView} from './view.js?v=a4ed7b89d59d'
import {prefix,guests} from './navigation.mjs?v=a4ed7b89d59d'

const vector=(...xyz)=>new T.Vector3(...xyz)
const planes={
 kitchen:[[7.8,0,4.7],[-1,0,0],[0,1,0]],
 grill:[[7.8,0,1.32],[0,0,1],[0,1,0]],
 lounge:[[0,0,4.7],[0,0,-1],[0,1,0]],
 entry:[[6.11,0,0],[0,0,1],[0,1,0]],
 glass:[[0,0,0],[1,0,0],[0,1,0]],
 wc:[[7.8,0,1.2],[-1,0,0],[0,1,0]],
 ceiling:[[0,2.8,4.7],[1,0,0],[0,0,-1]]
}
function visiblePieces(wall,id) {
 if(id.startsWith(wall+'-'))return id
 if(wall==='kitchen'&&id==='lounge-sofa')return 'kitchen-sofa'
 if(wall==='grill'&&['kitchen-corner','kitchen-worktop','kitchen-upper','kitchen-splash'].includes(id))return 'grill-return'
 if(wall==='glass')return ({'lounge-closet':'glass-closet','lounge-floor-lamp':'glass-floor-lamp','entry-bench':'glass-bench','facade':'fixed'})[id]
 if(wall==='ceiling'&&id==='grill-hood')return 'ceiling-chimney'
}
export async function wallSpace(canvas){
 const [engine,{components}]=await Promise.all([loadView(canvas),fetch(assetURL(prefix+'model.json')).then(r=>r.json())])
 const {renderer,shader,parts}=engine
 const source=parts[0].geometry
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.05,100)
 const ray=new T.Raycaster()
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let width=0,height=0,origin,horizontal,vertical,normal,pivot,wall,items=[],bkg=[]
 let yaw=.22,pitch=.17,dist=0,handle=0,last=0,sceneWidth,sceneHeight
 const raw=source.index.array
 const makeShader=()=>new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{...shader.uniforms,ghost:{value:0},halo:{value:0}},
  vertexShader:shader.vertexShader,
  fragmentShader:'uniform float ghost,halo;\n'+shader.fragmentShader
   .replace('vec3 radiance=light;','vec3 radiance=max(light,vec3(.5,.46,.39));')
   .replace('gl_FragColor=vec4(lit,1.-fadePart);',
      'vec3 paint=tone(c*mix(1.46,1.71,night));gl_FragColor=vec4(mix(paint,vec3(1.,.80,.48),halo*.20),1.-ghost*.93);'),
  transparent:true
 })
 const buildPiece=(id,indices)=>{
  const g=new T.BufferGeometry()
  for(const [key,val] of Object.entries(source.attributes))g.setAttribute(key,val)
  g.setIndex(new T.BufferAttribute(new Uint32Array(indices),1))
  let box=new T.Box3()
  const v=vector()
  for(let i of indices)box.expandByPoint(v.fromBufferAttribute(source.attributes.position,i))
  g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere())
  const mesh=new T.Mesh(g,makeShader())
  mesh.scale.setScalar(1/3500);mesh.frustumCulled=false
  mesh.name=id;mesh.userData={state:0,away:false}
  scene.add(mesh);items.push(mesh)
 }
 const pos=(u,h,out=0)=>origin.clone().addScaledVector(horizontal,u*.001).addScaledVector(vertical,h*.001).addScaledVector(normal,out)
 function base(x,y,w,h,z,d,color){
  const mat=new T.MeshBasicMaterial({color})
  const obj=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
  obj.position.copy(pos(x*1000,y*1000,z))
  obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(horizontal,vertical,normal))
  scene.add(obj);bkg.push(obj)
 }
 function setWall(id,w,h){
  wall=id
  sceneWidth=w/1000;sceneHeight=h/1000
  for(const it of [...items,...bkg]){
   if(it.geometry.attributes.nrm){
    // The model shares vertex buffers across all objects.
    for(const name of Object.keys(it.geometry.attributes))it.geometry.deleteAttribute(name)
   }
   it.geometry.dispose();it.material.dispose()
  }
  items=[];bkg=[];scene.clear()
  ;[origin,horizontal,vertical]=planes[id].map(p=>vector(...p))
  normal=horizontal.clone().cross(vertical)
  pivot=pos(w/2,h/2,wall==='ceiling'?0:.23)
  const mid=sceneWidth/2
  base(mid,sceneHeight*.5,sceneWidth,sceneHeight,-.042,.08,wall==='glass'?0xc6d2d1:0xe4dacb)
  base(mid,sceneHeight*.5,sceneWidth+.012,sceneHeight+.012,-.095,.03,0xa19481)
  if(wall!=='ceiling'){
   base(mid,-.043,sceneWidth,.086,.389,.91,0x9c927f)
   base(mid,.003,sceneWidth,.007,.389,.91,0x716c63)
   base(mid,.041,sceneWidth,.082,.01,.015,0xab9f8c)
  }
  const ids={}
  for(const part of components){
   const id=visiblePieces(wall,part.id)
   if(!id)continue
   let group=ids[id]??=[]
   const loc=source.attributes.position
   for(let j=part.start;j<part.start+part.count;j+=3){
    const idx=raw[j]
    if(id==='grill-return'&&loc.getX(idx)<7.14*3500)continue
    if(id==='fixed'&&(loc.getX(idx)>6.36*3500||loc.getZ(idx)<-.205*3500))continue
    if(id==='ceiling-chimney'&&loc.getY(idx)<2.52*3500)continue
    group.push(raw[j],raw[j+1],raw[j+2])
   }
  }
  for(const [id,ids0] of Object.entries(ids))if(ids0.length)buildPiece(id,ids0)
  reset()
 }
 function reset(){
  yaw=wall==='ceiling'?0:wall==='grill'?-.22:wall==='wc'?-.18:.235
  pitch=wall==='ceiling'?0:wall==='kitchen'?.15:.19
 }
 function orient(angle,tilt){
  yaw=T.MathUtils.clamp(yaw+angle,-.98,.98)
  pitch=T.MathUtils.clamp(pitch+tilt,-.14,.73)
 }
 function layout(w,h,zoom,panX,panY){
  if(w<=0||h<=0||!origin)return
  if(w!==width||h!==height){
   engine.resize(w,h)
   width=w;height=h
  }
  dist=Math.max((sceneWidth+.78)/w,(sceneHeight+1.1)/h)/zoom
  const side=w*dist*.5,rise=h*dist*.5
  cam.left=-side-panX*dist;cam.right=side-panX*dist
  cam.bottom=-rise+panY*dist;cam.top=rise+panY*dist
  cam.up.copy(vertical)
  cam.position.copy(pivot).addScaledVector(normal,18*Math.cos(yaw)*Math.cos(pitch))
   .addScaledVector(horizontal,18*Math.sin(yaw)*Math.cos(pitch)).addScaledVector(vertical,18*Math.sin(pitch))
  cam.lookAt(pivot);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  renderer.setClearColor(0xf5f2ea)
  draw()
 }
 function project(u,h){
  const v=pos(u,h).project(cam)
  return [(1+v.x)*width/2,(1-v.y)*height/2]
 }
 function animate(t){
  handle=0
  const dt=Math.min(50,t-last)
  last=t
  let active=false
  for(const item of items){
   const data=item.userData
   const diff=Number(data.away)-data.state
   if(Math.abs(diff)>.002&&!reduced){
    active=true
    data.state=T.MathUtils.clamp(data.state+Math.sign(diff)*dt/415,0,1)
   }else data.state=Number(data.away)
   const p=1-Math.pow(1-data.state,3)
   item.position.copy(normal).multiplyScalar(p*(wall==='ceiling'?.32:.8))
   if(wall!=='ceiling')item.position.addScaledVector(vertical,-.18*p)
   item.material.uniforms.ghost.value=Math.pow(p,1.8)
   item.material.depthWrite=data.state<.02
   item.renderOrder=data.state>.02?2:0
   item.visible=data.state<1
  }
  draw()
  if(active)handle=requestAnimationFrame(animate)
 }
 function draw(){if(!canvas.hidden&&width>0)renderer.render(scene,cam)}
 function hide(set,immediate=false){
  for(const item of items){
   item.userData.away=set.has(item.name)
   if(immediate)item.userData.state=Number(item.userData.away)
  }
  if(!handle){last=performance.now();handle=requestAnimationFrame(animate)}
 }
 function hit(x,y){
  if(!cam||!width)return
  ray.setFromCamera({x:x*2/width-1,y:1-y*2/height},cam)
  return ray.intersectObjects(items.filter(m=>m.name!=='fixed'&&!m.userData.away),false)[0]?.object.name
 }
 function hover(id){
  let changed=false
  for(const item of items){
   const u=item.material.uniforms.halo,v=Number(item.name===id)
   if(v!==u.value){u.value=v;changed=true}
  }
  if(changed)draw()
 }
 function dispose(){
  if(handle)cancelAnimationFrame(handle)
  const used=new Set()
  for(const part of [...items,...bkg,...Object.values(parts)]){
   if(part.geometry&&!used.has(part.geometry)){part.geometry.dispose();used.add(part.geometry)}
   part.material?.dispose()
  }
  for(let u of Object.values(shader.uniforms))if(u.value?.isTexture)u.value.dispose()
  renderer.dispose()
 }
 return {setWall,layout,reset,orient,project,hide,hit,hover,dispose}
}