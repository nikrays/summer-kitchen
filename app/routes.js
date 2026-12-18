import * as T from '../vendor/three.module.min.js'
import {kinds,paths,points,positions,cables} from './service-data.js?v=22244791b2e4'

const V=(x,y,z)=>new T.Vector3(x,y,z)
const up=V(0,1,0)
export const tones={power:'#c35c22',light:'#94600d',data:'#8155b1',cold:'#096cbb',hot:'#bb2852',drain:'#465261',air:'#157661'}
const normals={kitchen:V(0,0,-1),glass:V(0,0,1),grill:V(-1,0,0),lounge:V(1,0,0),entry:V(-1,0,0),wc:V(0,0,-1),ceiling:V(0,-1,0)}
export function worldPoint(id,U,H,gap=.037){
 const u=U/1000,h=H/1000
 switch(id){
  case 'kitchen':return V(7.8-u,h,4.7-gap)
  case 'glass':return V(u,h,gap)
  case 'grill':return V(7.8-gap,h,u+1.32)
  case 'lounge':return V(gap,h,4.7-u)
  case 'entry':return V(6.11-gap,h,u)
  case 'wc':return V(7.8-u,h,1.2-gap)
  case 'ceiling':{
   const z=4.7-h
   return V(u,(u>=6.18&&z<=1.22?2.765:2.8+Math.min(7.8-u,u,4.7-z,z)*1.14/2.35)-gap,z)
  }
 }
}
function span(wall,via){
 const chain=[]
 for(let j=0;j<via.length;j++){
  const [u,h]=via[j]
  if(j&&wall==='ceiling'){
   const [a,b]=via[j-1],n=Math.ceil(Math.hypot(u-a,h-b)/110)
   for(let i=1;i<n;i++)chain.push(worldPoint(wall,a+(u-a)*i/n,b+(h-b)*i/n))
  }
  chain.push(worldPoint(wall,u,h))
 }
 return chain
}
const stations=points.map(pt=>({pt,pos:worldPoint(pt.wall,pt.u,pt.h)}))
const lines=paths.map(l=>({...l,poly:span(l.wall,l.via)}))
const neutral=new T.Color(0xf6f4ec)
function fitting(p,shapes){
 const {pt,pos}=p
 const g=new T.Group(),color=tones[pt.kind]
 g.position.copy(pos)
 g.quaternion.setFromUnitVectors(V(0,0,1),normals[pt.wall])
 const cube=(x,y,z,w,h,d,c)=>{
  const o=new T.Mesh(shapes.box,shapes.mat(c));o.position.set(x,y,z);o.scale.set(w,h,d);g.add(o)
 }
 const disk=(x,y,z,r,d,c)=>{
  const o=new T.Mesh(shapes.disk,shapes.mat(c));o.rotation.x=Math.PI/2;o.position.set(x,y,z);o.scale.set(r,d,r);g.add(o)
 }
 if(['cold','hot','drain','air'].includes(pt.kind)){
  const rad=pt.kind==='air'?.074:pt.kind==='drain'?.03:.023
  disk(0,0,.001,rad*1.24,.025,neutral)
  disk(0,0,.023,rad,.06,color)
  disk(0,0,.054,rad*.77,.004,0x24262a)
  if(pt.kind==='air')for(let y=-.05;y<=.06;y+=.02)cube(0,y,.06,.12,.006,.006,neutral)
 }else if(pt.symbol==='socket'){
  const dbl=['E8','E9','E10'].includes(pt.id)
  cube(0,0,0,dbl?.145:.081,.081,.023,0x282521)
  for(const x of dbl?[-.034,.034]:[0]){
   disk(x,0,.012,.028,.002,color);disk(x,0,.014,.023,.002,0x282521)
   for(let dx of [-.009,.009])disk(x+dx,0,.016,.0035,.003,0xede3cf)
  }
 }else{
  const base=pt.symbol==='box'?.119:.079
  cube(0,0,0,base,base,.047,neutral)
  cube(0,0,.021,base*.82,base*.82,.01,color)
  cube(0,0,.028,base*.52,.007,.004,neutral)
 }
 return g
}
// Clip each segment before dividing by W, including routes crossing behind the camera.
const projection=new T.Matrix4()
function clip(A,B,width,height){
 let lo=0,hi=1
 for(let k of ['x','y','z']){
  for(let sign of [-1,1]){
   const a=A.w+sign*A[k],b=B.w+sign*B[k]
   if(a<0&&b<0)return
   if(a<0)lo=Math.max(lo,a/(a-b))
   if(b<0)hi=Math.min(hi,a/(a-b))
  }
 }
 if(hi<=lo)return
 function at(f){
  const w=A.w+(B.w-A.w)*f
  return [(1+(A.x+(B.x-A.x)*f)/w)*width/2,(1-(A.y+(B.y-A.y)*f)/w)*height/2]
 }
 return [at(lo),at(hi)]
}
function homogeneous(vec){return new T.Vector4(vec.x,vec.y,vec.z,1).applyMatrix4(projection)}
export function wiring(api,host,choose){
 const group=new T.Group(),materials=new Map(),shapes={box:new T.BoxGeometry(),disk:new T.CylinderGeometry(1,1,1,24),mat(c){
  if(!materials.has(c))materials.set(c,new T.MeshBasicMaterial({color:c}))
  return materials.get(c)
 }}
 const cam=api.cam
 const svg=host.querySelector('svg'),pins=host.querySelector('div')
 const pipe=new T.CylinderGeometry(1,1,1,10)
 const hardware=stations.map(p=>{const obj=fitting(p,shapes);group.add(obj);return {pt:p.pt,obj}})
 api.scene.add(group)
 const tubing=lines.map(line=>{
  const obj=new T.Group()
  const radius=line.kind==='air'?.034:line.kind==='drain'?.025:.008
  for(let i=1;i<line.poly.length;i++){
   const a=line.poly[i-1],b=line.poly[i],dir=b.clone().sub(a),len=dir.length()
   if(len<.0001)continue
   const o=new T.Mesh(pipe,shapes.mat(tones[line.kind]))
   o.position.lerpVectors(a,b,.5)
   o.scale.set(radius,len+.004,radius)
   o.quaternion.setFromUnitVectors(up,dir.normalize())
   obj.add(o)
  }
  group.add(obj)
  return {obj,line}
 })
 group.visible=false
 pins.addEventListener('click',e=>{
  const el=e.target.closest('[data-point]');if(el)choose(el.dataset.point)
 })
 let dots=[],links=[],current,wall
 function set(id,filter,point,full){
  wall=id;current=point
  group.visible=!!id;host.hidden=!id
  if(!id){pins.replaceChildren();svg.innerHTML='';return}
  const within=p=>p.wall===wall&&(!filter||filter===p.kind)
  dots=[]
  for(const {pt,obj} of hardware){
   obj.visible=within(pt)
   if(obj.visible&&(!current||current.kind===pt.kind))dots.push(pt)
  }
  links=[]
  for(const {line,obj} of tubing){
   const connected=!!point&&line.ids.includes(point.id)
   obj.visible=point?connected&&(full||wall===line.wall):within(line)
   if(obj.visible)links.push(line)
  }
 }
 function project(dock){
  if(!group.visible)return
  const w=innerWidth,h=innerHeight,b=dock.getBoundingClientRect()
  const compact=matchMedia('(max-width:760px) and (orientation:portrait)').matches
  const left=compact?6:b.right+10,top=compact?72:85,right=w-10,bottom=compact?b.top-8:h-(h<550?61:79)
  const width=right-left,height=bottom-top
  const paths=[]
  projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  for(const l of links){
   const chain=l.poly.map(homogeneous)
   let d='',last=''
   for(let i=1;i<chain.length;i++){
    const segment=clip(chain[i-1],chain[i],w,h)
    if(!segment)continue
    const [a,b]=segment.map(p=>p.map(n=>Math.round(n*10)/10).join(','))
    d+=(last!==a?'M'+a:'')+'L'+b;last=b
   }
   if(!d)continue
   const weight=current?3.6:2.4
   paths.push('<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#fffaf0" opacity=".88" stroke-width="'+(weight+2.3)+'" d="'+d+'"/><path stroke="'+tones[l.kind]+'" stroke-width="'+weight+'" '+(['air','data'].includes(l.kind)?'stroke-dasharray="6 5"':'')+' d="'+d+'"/></g>')
  }
  const xy=(u,y)=>{
   const pos=worldPoint(wall,u,y,.055).project(cam)
   return pos.z<1&&pos.z>=-1?[(pos.x+1)*w/2-left,(1-pos.y)*h/2-top]:[-100,-100]
  }
  const locs=positions(dots,xy,width,height,current?.id,compact?1.06:1.17)
  const marked=locs.map(p=>({...p,x:p.x+left,y:p.y+top,ax:p.ax+left,ay:p.ay+top}))
  if(current){
   const target=marked.find(a=>a.pt.id===current.id)
   if(target){
    const {ax,ay}=target
    for(const [dx,dy] of [[41,-26],[-41,-26],[46,16],[-46,16],[0,-52],[0,52]]){
     const x=ax+dx,y=ay+dy
     if(x<=left+17||x>=right-17||y<=top+17||y>=bottom-17)continue
     if(marked.some(m=>m!==target&&Math.abs(x-m.x)<44&&Math.abs(y-m.y)<35))continue
     target.x=x;target.y=y;break
    }
   }
  }
  paths.push(cables([],marked,xy,current?.id))
  svg.innerHTML=paths.join('')
  const used=new Set()
  for(const {pt,x,y} of marked){
   let button=pins.querySelector('[data-point="'+pt.id+'"]')
   if(!button){
    button=document.createElement('button')
    button.dataset.point=pt.id;button.style.setProperty('--paint',tones[pt.kind])
    button.textContent=pt.id;button.title=pt.title+' · '+kinds[pt.kind][0]
    button.setAttribute('aria-label',pt.id+' · '+pt.title);pins.append(button)
   }
   used.add(button)
   button.style.transform='translate(-50%,-50%) translate('+Math.round(x)+'px,'+Math.round(y)+'px)'
   button.setAttribute('aria-pressed',String(pt===current))
  }
  for(const el of [...pins.children])if(!used.has(el))el.remove()
 }
 return {set,project}
}