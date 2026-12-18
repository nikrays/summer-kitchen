import * as T from '../vendor/three.module.min.js'
import {cameras as main,bathViews} from './view.js'
const cameras=[...main,...bathViews]

const clamp=T.MathUtils.clamp
export function panorama(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'low-power'})
 const scene=new T.Scene()
 const camera=new T.PerspectiveCamera(67,1,.1,20)
 camera.rotation.order='YXZ'
 const material=new T.ShaderMaterial({
  uniforms:{panorama:{value:null}},
  side:T.BackSide,
  vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D panorama; varying vec3 dir;
   void main(){
    vec3 v=normalize(dir);
    vec2 st=vec2(.5+atan(v.x,-v.z)/6.28318530718,.5+asin(clamp(v.y,-1.,1.))/3.14159265359);
    gl_FragColor=texture2D(panorama,st);
   }`
 })
 const globe=new T.Mesh(new T.SphereGeometry(6,52,36),material)
 scene.add(globe)
 let entry,origin=new T.Euler(),zoom=1
 function disposeTexture(){
  material.uniforms.panorama.value?.dispose()
  material.uniforms.panorama.value=null
  entry=null
 }
 function draw(){
  if(!entry||!canvas.clientWidth||!canvas.clientHeight)return
  const w=canvas.clientWidth,h=canvas.clientHeight
  const dpr=Math.min(2,devicePixelRatio||1,3840/w,2560/h)
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr))renderer.setSize(Math.round(w*dpr),Math.round(h*dpr),false)
  camera.aspect=w/h
  camera.fov=clamp((cameras[entry.camera][3]+Math.max(0,1.45-camera.aspect)*27)/zoom,26,104)
  camera.updateProjectionMatrix()
  renderer.render(scene,camera)
 }
 function setImage(pic,img){
  disposeTexture()
  entry=pic
  const tex=new T.Texture(img)
  tex.wrapS=T.RepeatWrapping
  tex.needsUpdate=true
  material.uniforms.panorama.value=tex
  const [,pos,target]=cameras[pic.camera]
  const from=[...pos]
  const dir=new T.Vector3(...target).sub(new T.Vector3(...from))
  camera.lookAt(dir)
  origin=camera.rotation.clone()
  zoom=1;draw()
 }
 return {
  setImage,draw,clear:disposeTexture,
  rotate(dx,dy){
   const speed=camera.fov*Math.PI/180/Math.max(1,canvas.clientHeight)
   camera.rotation.y+=dx*speed
   camera.rotation.x=clamp(camera.rotation.x+dy*speed,-1.54,1.54)
   draw()
  },
  reset(){camera.rotation.copy(origin);zoom=1;draw()},
  zoom(value){zoom=clamp(zoom*value,.69,3.6);draw()},
  destroy(){disposeTexture();globe.geometry.dispose();material.dispose();renderer.dispose();renderer.forceContextLoss()}
 }
}