import * as T from '../vendor/three.module.min.js'

// The last block references the exact same baked vertex attributes as the detailed models.
export function movingIndex(data,offset,components){
 offset=Math.ceil(offset/4)*4
 if(offset+8>data.byteLength)return null
 const words=new Uint32Array(data,offset)
 if(words[0]!==0x31444f4c||words[1]!==components.length)return null
 const counts=words.subarray(2,components.length+2),list=words.subarray(components.length+2)
 const ranges=[]
 let start=0
 for(const count of counts){ranges.push({count,start});start+=count}
 if(start!==list.length)return null
 for(let i=1;i<list.length;i++)list[i]+=list[i-1]
 return {ranges,index:new T.BufferAttribute(list,1)}
}

export function subset(pool,index,start,count){
 const g=new T.BufferGeometry()
 for(let [name,a] of Object.entries(pool.attributes))g.setAttribute(name,a)
 g.setIndex(index);g.setDrawRange(start,count)
 return g
}

// With the TV on, only rays through the screen need a 3D overlay.
// Each bit describes one side of a conservative cone projected from the viewer through the box.
function planes(eye,lo,hi){
 const p=[]
 for(let i=0;i<8;i++)p.push(new T.Vector3(i&1?hi[0]:lo[0],i&2?hi[1]:lo[1],i&4?hi[2]:lo[2]).sub(eye))
 const result=[]
 for(let i=0;i<8;i++)for(const bit of [1,2,4]){
  if(i&bit)continue
  const n=p[i].clone().cross(p[i|bit]).normalize()
  const dots=p.map(v=>v.dot(n))
  if(Math.max(...dots)<1e-5)n.negate()
  else if(Math.min(...dots)<-1e-5)continue
  if(n.lengthSq()>.5&&!result.some(b=>b.dot(n)>.999999))result.push(n)
 }
 return result
}

export function panoramaWindow(scene,pool,shader){
 const uniforms=shader.uniforms
 const xyz=pool.attributes.position.array,idx=pool.index.array
 const count=xyz.length/3
 const layer=new T.Mesh(new T.BufferGeometry(),shader)
 layer.scale.setScalar(1/3500);layer.layers.set(1);layer.frustumCulled=false;layer.visible=false
 scene.add(layer)
 const last=new T.Vector3(99,99,99)
 const mask=new Uint16Array(count)
 return (eye,show)=>{
  layer.visible=show
  if(!show||last.equals(eye))return
  last.copy(eye)
  const tx=uniforms.tvX.value,ty=uniforms.tvY.value
  const tv=planes(eye,[tx-.728,ty-.412,4.535],[tx+.728,ty+.412,4.556])
  const normals=tv
  const ex=eye.x*3500,ey=eye.y*3500,ez=eye.z*3500
   for(let i=0;i<count;i++){
   const x=xyz[3*i]-ex,y=xyz[3*i+1]-ey,z=xyz[3*i+2]-ez
   let code=0
   for(let j=0;j<normals.length;j++){
    const v=normals[j]
    if(v.x*x+v.y*y+v.z*z<-.5)code|=1<<j
   }
   mask[i]=code
  }
  const output=[]
  for(let i=0;i<idx.length;i+=3){
   const a=idx[i],b=idx[i+1],c=idx[i+2]
   const bits=mask[a]&mask[b]&mask[c]
   if(!bits)output.push(a,b,c)
  }
  const old=layer.geometry
  layer.geometry=subset(pool,new T.BufferAttribute(new Uint32Array(output),1),0,output.length)
  if(old.index){
   for(const key of Object.keys(old.attributes))old.deleteAttribute(key)
   old.dispose()
  }
 }
}

// A block is skipped only if its full bounding box is outside the field of view.
// Adjacent spans stay in their original order, including both sides of thin surfaces.
export function cameraMesh(pool,index,ranges,material){
 const a=pool.attributes.position.array,src=index.array
 const blocks=[]
 const frustum=new T.Frustum(),pv=new T.Matrix4()
 const count=src.length
 const visible=new T.BufferAttribute(new Uint32Array(count),1).setUsage(T.DynamicDrawUsage)
 const geometry=subset(pool,visible,0,0)
 const mesh=new T.Mesh(geometry,material)
 mesh.scale.setScalar(1/3500)
 mesh.layers.set(2)
 mesh.frustumCulled=false
 for(const part of ranges){
  const end=part.start+part.count
  for(let i=part.start;i<end;i+=768){
   const stop=Math.min(end,i+768)
   let x0=32768,y0=32768,z0=32768,x1=-32768,y1=-32768,z1=-32768
   for(let j=i;j<stop;j++){
    const v=3*src[j],x=a[v],y=a[v+1],z=a[v+2]
    x0=Math.min(x,x0);x1=Math.max(x,x1)
    y0=Math.min(y,y0);y1=Math.max(y,y1)
    z0=Math.min(z,z0);z1=Math.max(z,z1)
   }
   const box=new T.Box3(new T.Vector3(x0,y0,z0).multiplyScalar(1/3500),new T.Vector3(x1,y1,z1).multiplyScalar(1/3500))
   blocks.push({i,box:box.expandByScalar(.001),use:false})
  }
 }
 function select(camera){
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  let changed=false
  for(const block of blocks){
   const use=frustum.intersectsBox(block.box)
   if(block.use!==use){changed=true;block.use=use}
  }
  if(!changed)return
  let size=0,start=-1
  for(const {i,use} of blocks){
   if(use){if(start<0)start=i;continue}
   if(start>=0){
    visible.array.set(src.subarray(start,i),size)
    size+=i-start;start=-1
   }
  }
  if(start>=0){
   visible.array.set(src.subarray(start),size)
   size+=count-start
  }
  visible.clearUpdateRanges()
  if(size)visible.addUpdateRange(0,size)
  visible.needsUpdate=true
  geometry.setDrawRange(0,size)
 }
 return {mesh,select}
}

// Single-sample target for the light profile, with the same ceiling for every frame.
export function fixedBuffer(renderer){
 const scene=new T.Scene(),cam=new T.Camera(),size=new T.Vector2()
 const mat=new T.ShaderMaterial({
  uniforms:{image:{value:null}},depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 tc;void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'varying vec2 tc;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,tc);}'
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 quad.frustumCulled=false;scene.add(quad)
 let target
 return (space,eye,limit)=>{
  renderer.getDrawingBufferSize(size)
  const s=Math.min(1,Math.sqrt(limit/(size.x*size.y)))
  const w=Math.max(1,Math.round(size.x*s)),h=Math.max(1,Math.round(size.y*s))
  if(!target)target=new T.WebGLRenderTarget(w,h)
  else if(w!==target.width||h!==target.height)target.setSize(w,h)
  renderer.setRenderTarget(target)
  renderer.render(space,eye)
  renderer.setRenderTarget(null)
  mat.uniforms.image.value=target.texture
  renderer.render(scene,cam)
 }
}
