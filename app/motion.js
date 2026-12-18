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

// Draw interaction frames into a smaller, single-sample buffer. The canvas stays full size.
export function motionBuffer(renderer){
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

// On software WebGL, reject triangles outside the viewing cone before sending the index buffer.
export function motionCulling(geometry,small,components){
 const source=geometry.index,full=source.array
 const coords=geometry.attributes.position.array
 const normal=geometry.attributes.nrm.array
 const count=coords.length/3
 const used=new Uint8Array(count),ids=new Uint32Array(count)
 let n=0
 for(let i=0;i<full.length;i++){
  const k=full[i]
  if(!used[k]){used[k]=1;ids[n++]=k}
 }
 const flags=new Uint8Array(count)
 const zones=new Uint8Array(count)
 for(let i=0;i<components.length;i++){
  const {id}=components[i]
  const solid=!['floor','roof','east','west','back','partition','facade','bath-skin','lounge-floor-lamp'].includes(id)&&!id.startsWith('ceiling')
  const code=id.startsWith('wc-')||id==='bath-skin'?1:['floor','roof','east','partition','facade'].includes(id)?0:2
  const range=small.ranges[i]
  for(let j=range.start;j<range.start+range.count;j++)zones[full[j]]=code|(solid?0:128)
 }
 const trimmed=new T.BufferAttribute(new Uint32Array(full.length),1).setUsage(T.DynamicDrawUsage)
 return (cam,active)=>{
  if(!active){
   geometry.setIndex(source);geometry.setDrawRange(0,full.length)
   return
  }
  cam.updateMatrixWorld()
  const e=cam.matrixWorldInverse.elements,rad=cam.projectionMatrix.elements
  const hx=1/rad[0],hy=1/rad[5]
  const eye=cam.position,px=eye.x*3500,py=eye.y*3500,pz=eye.z*3500
  const hide=eye.x>6.23&&eye.z<1.2?2:1
  for(let i=0;i<n;i++){
   const id=ids[i],k=3*id
   if((zones[id]&3)===hide){flags[id]=64;continue}
   const x=coords[k]-px,y=coords[k+1]-py,z=coords[k+2]-pz
   const s=x*e[0]+y*e[4]+z*e[8],t=x*e[1]+y*e[5]+z*e[9],d=-(x*e[2]+y*e[6]+z*e[10])
   const w=d*hx+8,h=d*hy+8
   flags[id]=(s < -w)|((s>w)<<1)|((t < -h)<<2)|((t>h)<<3)|((d<110)<<4)|
    ((zones[id]<128&&x*normal[4*id]+y*normal[4*id+1]+z*normal[4*id+2]>64000)<<5)
  }
  const dst=trimmed.array
  let size=0
  for(let i=0;i<full.length;i+=3){
   const a=full[i],b=full[i+1],c=full[i+2]
   if(flags[a]&flags[b]&flags[c])continue
   dst[size++]=a;dst[size++]=b;dst[size++]=c
  }
  trimmed.clearUpdateRanges()
  if(size)trimmed.addUpdateRange(0,size)
  trimmed.needsUpdate=true
  geometry.setIndex(trimmed);geometry.setDrawRange(0,size)
 }
}
