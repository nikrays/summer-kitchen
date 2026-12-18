import * as T from './three.module.min.js'

const v=()=>new T.Vector3()
const reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches
const fixed=new Set(['floor','facade','east','west','back','partition','bath-skin','roof'])
export const movable=id=>id&&!fixed.has(id)
function offset(id){
 if(id.startsWith('ceiling'))return [0,-.48,0]
 if(id.startsWith('grill')||id.startsWith('entry'))return [-.66,0,0]
 if(id.startsWith('lounge'))return [.59,0,0]
 if(id.startsWith('wc'))return [0,0,-.29]
 return [0,0,-.68]
}
// The file stores a single vertex/index pool. Only the ranges are split for selection.
export function attachFurniture(scene,cam,parts,meta,components,shader,flames){
 const pool=parts[0].geometry
 const xyz=pool.attributes.position,idx=pool.index.array
 const hitRay=new T.Raycaster(),meshes=[],groups=new Map()
 const point=v()
 for(const layer of meta){
  const o=parts[layer.id],node=new T.Group()
  node.geometry=o.geometry
  node.name='layer-'+layer.id
  scene.remove(o);scene.add(node);parts[layer.id]=node
 }
 for(const {id,start,count} of components){
  const layer=meta.find(m=>start>=m.start&&start+count<=m.start+m.count)
  if(!layer)throw Error('Объект за пределами слоя '+id)
  let group=groups.get(id)
  if(!group){
   const surface=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{...shader.uniforms,fadePart:{value:0},markPart:{value:0}},
    vertexShader:shader.vertexShader,fragmentShader:shader.fragmentShader
   })
   group={id,meshes:[],surface,offset:offset(id),level:0,target:0,box:new T.Box3()}
   groups.set(id,group)
  }
  const g=new T.BufferGeometry(),box=new T.Box3()
  for(const [name,a] of Object.entries(pool.attributes))g.setAttribute(name,a)
  g.setIndex(pool.index);g.setDrawRange(start,count)
  for(let i=start;i<start+count;i++)box.expandByPoint(point.fromBufferAttribute(xyz,idx[i]))
  g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere())
  group.box.expandByPoint(box.min.clone().multiplyScalar(1/3500))
  group.box.expandByPoint(box.max.clone().multiplyScalar(1/3500))
  const mesh=new T.Mesh(g,group.surface)
  mesh.name=id;mesh.scale.setScalar(1/3500)
  parts[layer.id].add(mesh);meshes.push(mesh);group.meshes.push(mesh)
 }
 function pick(x,y,canvas,orbit=false){
  const b=canvas.getBoundingClientRect()
  hitRay.setFromCamera({x:(x-b.left)/b.width*2-1,y:1-(y-b.top)/b.height*2},cam)
  hitRay.near=cam.near
  const candidates=meshes.filter(o=>o.visible&&o.parent.visible&&!groups.get(o.name).target)
  const h=hitRay.intersectObjects(candidates,false).find(h=>!(orbit&&h.point.x>6.22&&h.point.z<1.21&&h.point.y>2.73))
  if(h)return {id:h.object.name,xyz:h.point.toArray()}
 }
 let dirty=false,last=0
 function reveal(away,immediate=false){
  let changed=false
  for(const g of groups.values()){
   const target=Number(away.has(g.id)&&movable(g.id))
   if(g.target!==target){g.target=target;changed=true}
  }
  if(!changed&&!dirty)return
  if(!dirty)last=performance.now()
  dirty=true
  if(immediate||reduced)tick(last+500,true)
 }
 function tick(now,immediate=false){
  if(!dirty)return false
  let elapsed=immediate?1:Math.max(0,Math.min(100,now-last))/415
  last=now;dirty=false
  for(let g of groups.values()){
   if(g.level===g.target)continue
   const delta=g.target-g.level
   g.level+=Math.sign(delta)*Math.min(elapsed,Math.abs(delta))
   if(g.level!==g.target)dirty=true
   const f=1-(1-g.level)**3
   for(const mesh of g.meshes){
    mesh.position.fromArray(g.offset).multiplyScalar(f)
    mesh.visible=g.level<1
    mesh.renderOrder=g.level>0?5:0
   }
   g.surface.uniforms.fadePart.value=f*f
   g.surface.transparent=g.level>0
   g.surface.depthWrite=g.level===0
  }
  return dirty
 }
 function highlight(id){
  for(let g of groups.values())g.surface.uniforms.markPart.value=Number(g.id===id)
 }
 function hearth(show){
  for(const f of flames)f.visible=show&&groups.get('grill-chamber').level===0
 }
 return {groups,pick,highlight,reveal,tick,hearth}
}

// An off-axis frustum renders only the rectangular reflective surface, from behind its plane.
export function reflectRoom(renderer,scene,cam,uniforms){
 const eye=new T.PerspectiveCamera(),matrix=new T.Matrix4()
 const frustum=new T.Frustum(),screen=new T.Box3()
 const targets=new Map()
 const update=(bath,x,y,z,w,h)=>{
  uniforms.reflectionKind.value=0
  const p=cam.position
  if(p.z>=z-.04)return
  screen.min.set(x-w/2,y-h/2,z-.01)
  screen.max.set(x+w/2,y+h/2,z+.01)
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  if(!frustum.intersectsBox(screen))return
  let rt=targets.get(bath)
  if(!rt){
   const W=bath?360:512
   rt=new T.WebGLRenderTarget(W,Math.round(W*h/w))
   targets.set(bath,rt)
  }
  eye.position.set(p.x,p.y,2*z-p.z)
  eye.near=z-p.z+.002;eye.far=87
  const rx=x-p.x,ry=y-p.y
  eye.projectionMatrix.makePerspective(rx-w/2,rx+w/2,ry+h/2,ry-h/2,eye.near,eye.far)
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
  uniforms.roomReflect.value=null
  const prev=renderer.getRenderTarget()
  renderer.setRenderTarget(rt)
  renderer.render(scene,eye)
  renderer.setRenderTarget(prev)
  uniforms.roomReflect.value=rt.texture
  uniforms.reflectionKind.value=bath?2:1
 }
 return (enabled,bath)=>{
  uniforms.reflectionKind.value=0
  if(!enabled)return
  cam.updateMatrixWorld()
  if(bath)update(true,6.61,1.545,1.0335,.494,.694)
  else if(uniforms.tv.value<.5)update(false,uniforms.tvX.value,uniforms.tvY.value,4.542,1.442,.811)
 }
}