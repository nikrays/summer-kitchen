import {assetURL} from './paths.js?v=a4ed7b89d59d'
import {graphics} from './runtime.js?v=a4ed7b89d59d'
import {explore} from './explore.js?v=a4ed7b89d59d'
import {mountSheets} from './sheets.js?v=a4ed7b89d59d'
import {loadView,cameras as mainCameras,bathViews} from './view.js?v=a4ed7b89d59d'
import {initPlan} from './plan.js?v=a4ed7b89d59d'
import {extended,guests,prefix,inBath,clear,clamp,closest,step} from './navigation.mjs?v=a4ed7b89d59d'
import {zones,describe} from './details.js?v=a4ed7b89d59d'
import {Vector3} from '../vendor/three.module.min.js'

const cameras=[...mainCameras,...bathViews]
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const ui=document.body,canvas=$('#view'),panel=$('#panel'),floor=$('#floorplan'),hint=$('#hint')
const touch=matchMedia('(pointer: coarse)').matches,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const pressed=(el,bool)=>el.setAttribute('aria-pressed',String(bool))
const icon=id=>'<svg><use href="#'+id+'"/></svg>'
const activeKeys=new Set(),pointers=new Map()
const travel=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
let gallery={},preferPhoto=new URLSearchParams(location.search).get('quality')!=='live'
let visual,inspect,show,api,cam,mode='camera',selected=0,isNight=false,tvOn=false,markers=false,fromWalk=null,locked=false
let angle=-2.83,elevation=.91,distance=1,lastTime=0,queued=false,dirty=true,stick=[0,0]
let drag=false,zoomBase=0,wasPinch=false
const walkPoint=new Vector3(3.16,1.62,.46)
const plan=initPlan(floor,(x,z)=>{
 if(!api)return false
 if(inBath(x,z)){photo(7);return true}
 if(!clear(x,z))return false
 go('walk',[x,z])
 return true
})
function refresh(){
 dirty=true
 if(!queued){queued=true;requestAnimationFrame(frame)}
}
function frame(t){
 queued=false
 if(!api||mode==='plan'||document.hidden||$('#sheets').open)return
 if(mode==='camera'&&$('#quality').classList.contains('loading-photo'))return
 if(!visual.prepare()){refresh();return}
 const dt=clamp((t-lastTime)/1000,0,.075)
 lastTime=t
 const key=k=>Number(activeKeys.has(k))
 if(!inspect?.has()&&mode==='walk'&&(travel.some(k=>activeKeys.has(k))||stick[0]||stick[1])){
  const f=key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')-stick[1]
  const r=key('KeyD')-key('KeyA')+stick[0]
  const speed=dt*(key('ShiftLeft')?2.55:1.48)/Math.max(1,Math.hypot(f,r))
  cam.rotation.y+=(key('ArrowLeft')-key('ArrowRight'))*dt*1.75
  const c=Math.cos(cam.rotation.y),s=Math.sin(cam.rotation.y)
  step(cam.position,(-s*f+c*r)*speed,(-c*f-s*r)*speed)
  dirty=true;refresh()
 }
 if(dirty){
  const again=api.furniture.tick(t)
  if(inspect?.isOrbit()??mode==='orbit')orbit()
  visual.draw(inspect?.isOrbit()??mode==='orbit')
  finishLoad()
  if(markers)project()
  inspect?.project()
  dirty=false
  if(again)refresh()
 }
}
function orbit(){
 const d=Math.max(innerHeight<530?17:13.5,13.65/cam.aspect)*distance
 cam.position.set(3.9+Math.sin(angle)*Math.cos(elevation)*d,.89+Math.sin(elevation)*d,2.35+Math.cos(angle)*Math.cos(elevation)*d)
 cam.lookAt(3.9,.89,2.35)
}
function focal(fov){cam.fov=fov;cam.updateProjectionMatrix()}
function stop(){
 activeKeys.clear();pointers.clear();drag=false;stick=[0,0];$('#joystick b').style.transform=''
}
function release(){
 if(document.pointerLockElement)document.exitPointerLock()
 stop()
}
function go(next,point){
 if(!api)return
 release()
 inspect?.close(true)
 const prev=mode
 if(mode==='walk')fromWalk=[cam.position.x,cam.position.z,cam.rotation.y,cam.rotation.x]
 if(mode==='plan'){plan.hide();floor.hidden=true}
 ui.classList.remove('clean')
 ui.dataset.mode=mode=next
 if(mode!=='camera')quality()
 for(let b of $$('[data-to]'))pressed(b,b.dataset.to===mode)
 if(mode==='plan'){
  floor.hidden=false
  plan.show(...(prev==='walk'?fromWalk:prev==='camera'?[cam.position.x,cam.position.z,cam.rotation.y]:fromWalk||[]))
 }else if(mode==='walk'){
  let [x,z]=point||(prev==='camera'?closest(cam.position.x,cam.position.z):fromWalk||[walkPoint.x,walkPoint.z])
  const yaw=cam.rotation.y
  cam.position.set(x,1.62,z)
  if(point||prev==='orbit'||prev==='plan'){
   if(!point&&fromWalk)cam.rotation.set(fromWalk[3],fromWalk[2],0,'YXZ')
   else cam.lookAt(3.81,1.25,2.12)
  }else cam.rotation.set(clamp(cam.rotation.x,-.65,.65),yaw,0,'YXZ')
  focal(cam.aspect<.8?86:69)
 }else if(mode==='orbit'){
  angle=-2.83;elevation=.91;distance=1;focal(42)
 }else photo(selected)
 bathUI();help();refresh()
}
function photo(i){
 inspect?.close(true)
 selected=i
 if(mode!=='camera')return go('camera')
 api.shot(i)
 bathUI()
 quality()
 for(let [k,b] of $$('.shot').entries()){
  pressed(b,k===i)
  if(k===i)b.scrollIntoView({block:'nearest',inline:'nearest',behavior:reduced?'instant':'auto'})
 }
 refresh()
}
function inside(){
 return mode==='camera'?selected>=7:mode==='walk'&&inBath(cam.position.x,cam.position.z)
}
function bathUI(){
 const here=inside()
 $('#exitBath').hidden=!here
 $('#bath').setAttribute('aria-label',$('#bath').title=(here?'Вернуться в кухню':'В санузел')+' · B')
 $('#tv').hidden=here
}
function help(){
 const mouse=icon('mouse')
 hint.innerHTML=''
 if(mode==='walk'){
  hint.innerHTML=touch?'<span>Джойстик слева · Ведите пальцем для обзора</span>':
    '<span><b><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></b> Движение</span><i></i><span>'+mouse+(locked?'Оглядеться':'Нажмите в комнате для обзора')+'</span><i></i><span><kbd>R</kbd> Предмет</span>'+(inside()?'':'<i></i><span><kbd>E</kbd> Присесть</span>')+'<i></i>'+(locked?'<span><kbd>Esc</kbd> Курсор</span>':'<span><kbd>Shift</kbd> Быстрее</span>')
 }else if(mode==='orbit'){
  hint.innerHTML=touch?'Вращайте пальцем · Масштаб двумя пальцами':'<span>'+mouse+' Тяните, чтобы вращать · Колесо меняет масштаб</span>'
 }
}
function viewKey(i){
 return (i>=7?'bath-':prefix)+'pano'+((i>=7?i-7:i)+(isNight?7:0))
}
function thumb(i){
 const start=i>=7?'bath-':prefix
 return assetURL(start+'c'+((i>=7?i-7:i)+(isNight?7:0))+'.webp')
}
let interactive=false
function quality(){
 if(!interactive)return
 const key=viewKey(selected)
 const available=mode==='camera'&&!!gallery[key]
 const use=available&&preferPhoto&&!inspect?.isWire()
 $('#quality').hidden=!available
 $('#quality').classList.toggle('loading-photo',use)
 pressed($('#pano'),use);pressed($('#realtime'),!use)
 api.setPhoto(use?key:null,ok=>{
  $('#quality').classList.remove('loading-photo')
  if(!ok){$('#quality').hidden=true;delete gallery[key]}
  refresh()
 })
 refresh()
}
async function loadGallery(){
 try{
  const r=await fetch(assetURL('tour.json'),{cache:'no-cache'})
  if(r.ok)gallery=await r.json()
 }catch{}
}
function snapshot(){
 if(!api||mode==='plan'||$('#quality').classList.contains('loading-photo'))return
 const size=[canvas.clientWidth,canvas.clientHeight]
 const scale=clamp(2400/Math.max(...size),1,3)
 api.resize(...size,scale)
 api.draw(mode==='orbit',visual.compact(),0)
 canvas.toBlob(blob=>{
  if(!blob)return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download='Кухня '+(extended?'4,8':'3,8')+' м - '+(mode==='camera'?cameras[selected][0]:mode==='walk'?'Прогулка':'Модель')+' - '+(isNight?'Вечер':'День')+'.jpg'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 },'image/jpeg',.97)
 api.resize(...size)
 refresh()
}
function light(n){
 isNight=n;api.night(n?1:0)
 pressed($('#day'),!n);pressed($('#night'),n)
 for(let [i,b] of $$('.shot img').entries())b.src=thumb(i)
 quality()
}
function project(){
 const placed=[]
 for(let [i,btn] of $$('#points button').entries()){
  const vector=new Vector3(...zones[i].at).project(cam)
  let x=(vector.x+1)*innerWidth*.5,y=(1-vector.y)*innerHeight*.5
  btn.hidden=mode!=='orbit'&&(zones[i].camera>=7)!==inside()||vector.z>1||vector.z<0||x<35||x>innerWidth-40||y<60||y>innerHeight-55
  if(btn.hidden)continue
  x=clamp(x,65,innerWidth-72)
  y=clamp(y,100,innerHeight-(mode==='camera'?175:129))
  for(let [a,b] of placed)if(Math.abs(x-a)<113&&Math.abs(y-b)<46)y=b-46
  btn.hidden=y<73
  btn.style.left=x+'px';btn.style.top=y+'px'
  placed.push([x,y])
 }
}
function labels(value){
 markers=value
 if(value){cam.updateMatrixWorld();project();$('#inspectHelp').hidden=true}
 pressed($('#labels'),markers);$('#points').hidden=!markers
 refresh()
}
function graphicSettings(){
 release()
 $('#copy').innerHTML='<h2 id="heading">Графика</h2>'
 visual.panel($('#copy'))
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
}
function info(i){
 release()
 $('#copy').innerHTML=describe(i)
 if(i===undefined){
  const b=document.createElement('button')
  b.textContent='Графика и быстродействие'
  b.onclick=graphicSettings
  $('#copy h2').after(b)
 }
 panel.showModal();panel.scrollTop=0
}
function reset(){
 if(mode==='walk'){cam.position.copy(walkPoint);cam.lookAt(3.8,1.16,2.12);focal(cam.aspect<.8?86:69);refresh()}
 else if(mode==='camera')photo(selected)
 else go(mode)
}
async function fullscreen(){
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch{ui.classList.toggle('clean')}
}
function rotate(dx,dy){
 if(inspect?.isOrbit()??mode==='orbit'){
  angle-=dx*.008;elevation=clamp(elevation+dy*.006,.13,1.537)
 }else{
  const k=cam.fov*.000044
  cam.rotation.y-=dx*k
  cam.rotation.x=clamp(cam.rotation.x-dy*k,-1.49,1.49)
 }
 refresh()
}
function zoom(r){
 if(inspect?.isOrbit()??mode==='orbit')distance=clamp(distance*r,.36,1.72)
 else focal(clamp(cam.fov*r,28,104))
 refresh()
}
function span(){
 const [a,b]=pointers.values()
 return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
}
function viewState(button){
   const state=new URLSearchParams({kitchen:button?.dataset.length||(extended?48:38),seats:12,shot:selected,mode,light:+isNight,tv:+tvOn})
   if(!preferPhoto)state.set('quality','live')
   if(inspect.isWire()){
    state.set('wall',inspect.wall)
    if(inspect.active)state.set('point',inspect.active)
    if(inspect.filter)state.set('system',inspect.filter)
   }
   if(mode==='plan'){
    const {xy,chairs,dims}=plan.state()
    if(chairs!==null)state.set('chairs',chairs)
    if(!dims)state.set('dims',0)
    state.set('plan',xy.join(','))
   }
   if(mode==='camera'&&!inspect.isWire())state.set('p',[cam.rotation.y,cam.rotation.x,cam.fov].join(','))
   if(mode==='walk'&&!inspect.isWire())state.set('p',[cam.position.x,cam.position.z,cam.rotation.y,cam.rotation.x].join(','))
   if(mode==='orbit')state.set('p',[angle,elevation,distance].join(','))
   if(!button&&inspect.item)state.set('item',inspect.item)
   if(inspect.isWire()&&!inspect.active&&mode==='orbit')state.set('context','orbit')
   return state
}
async function share(){
 const url=new URL(location.pathname,location.href)
 url.search=viewState()
 const b=$('#shareView')
 try{
  await navigator.clipboard.writeText(url.href)
  b.title='Ссылка скопирована';b.innerHTML='<svg viewBox="0 0 24 24"><path d="m4 13 5 5L20 6"/></svg>'
  setTimeout(()=>{b.innerHTML=icon('link');b.title='Ссылка на этот вид'},2000)
 }catch{window.prompt('Скопируйте ссылку на этот вид',url.href)}
}
function actionMenu(){
 const side=$('#side'),more=$('#more'),actions=$('#actions')
 const expanded=()=>more.getAttribute('aria-expanded')==='true'
 const set=value=>more.setAttribute('aria-expanded',String(value))
 more.onclick=()=>set(!expanded())
 actions.addEventListener('click',e=>{if(e.target.closest('button'))set(false)})
 document.addEventListener('pointerdown',e=>{if(expanded()&&!actions.contains(e.target)&&!more.contains(e.target))set(false)},true)
 side.addEventListener('focusout',e=>{if(e.relatedTarget&&!side.contains(e.relatedTarget))set(false)})
 window.addEventListener('keydown',e=>{
  if(expanded()&&e.key==='Escape'){e.preventDefault();set(false);more.focus()}
 })
 matchMedia('(max-width:760px),(max-height:550px)').addEventListener('change',()=>set(false))
}
function events(){
 actionMenu()
 $('#shareView').onclick=share
 $('#bath').onclick=$('#exitBath').onclick=()=>photo(inside()?0:7)
 const selection='?kitchen='+(extended?48:38)+'&seats=12'
 for(const name of ['Gallery','Materials','Order']){
  const link=$('#show'+name),section=name.toLowerCase()
  link.href=assetURL(section+'.html')+selection
  link.onclick=e=>{
   if(e.metaKey||e.ctrlKey||e.shiftKey)return
   e.preventDefault();release()
   if(section==='gallery'&&mode==='camera'){
    api.setPhoto(null)
    $('#sheets').addEventListener('close',quality,{once:true})
   }
   show(section)
  }
 }
 $('#services').onclick=()=>{
  if(mode==='plan')go('orbit')
  inspect.toggle()
 }
 $('#inspectHelp').onclick=()=>{labels(!markers);$('#inspectHelp').hidden=true}
 $('#graphics').onclick=graphicSettings
 $('#saveShot').onclick=snapshot
 $('#pano').onclick=()=>{preferPhoto=true;quality()}
 $('#realtime').onclick=()=>{preferPhoto=false;quality()}
 for(const btn of $$('[data-length]')){
  const current=btn.dataset.length===(extended?'48':'38')
  pressed(btn,current)
  btn.onclick=()=>{
   if(current)return
   location.search=viewState(btn)
  }
 }
 for(let [i,c] of cameras.entries()){
  const btn=document.createElement('button');btn.className='shot'
  btn.innerHTML='<img draggable="false" alt="" src="'+thumb(i)+'"><span>'+c[0]+'</span>'
  btn.title=(i+1)+' · '+c[0];btn.onclick=()=>photo(i)
  $('#shots').append(btn)
 }
 for(let [i,z] of zones.entries()){
  const btn=document.createElement('button')
  btn.textContent=z.title;btn.onclick=()=>info(i);$('#points').append(btn)
 }
 labels(false)
 for(let b of $$('[data-to]'))b.onclick=()=>go(b.dataset.to)
 $('#tv').onclick=()=>{tvOn=!tvOn;api.tv(tvOn?1:0);pressed($('#tv'),tvOn);$('#tv').title=tvOn?'Выключить ТВ · T':'Включить ТВ · T';refresh()}
 $('#day').onclick=()=>light(false);$('#night').onclick=()=>light(true)
 $('#labels').onclick=()=>labels(!markers);$('#aboutMobile').onclick=$('#details').onclick=()=>info()
 $('#hide').onclick=$('#show').onclick=()=>ui.classList.toggle('clean')
 $('#full').onclick=fullscreen;$('#resetView').onclick=reset
 if(!document.fullscreenEnabled)$('#full').hidden=true
 document.addEventListener('fullscreenchange',()=>{
  let full=!!document.fullscreenElement
  $('#full').innerHTML=icon(full?'shrink':'expand')
  $('#full').setAttribute('aria-label',$('#full').title=full?'Свернуть':'Во весь экран')
 })
 $('#dismiss').onclick=()=>panel.close()
 panel.addEventListener('click',e=>{
  let btn=e.target.closest('button')
  if(btn?.dataset.buy){panel.close();show('order',{zone:btn.dataset.buy})}
  if(btn?.dataset.layout){panel.close();show('cutting')}
  if(btn?.dataset.net){panel.close();if(mode==='plan')go('orbit');inspect.net(btn.dataset.net,null,null,true)}
  if(btn?.dataset.shot){panel.close();labels(false);photo(Number(btn.dataset.shot))}
  if(btn?.id==='openZones'){panel.close();if(mode==='plan')go('orbit');labels(true)}
  if(e.target===panel){
   const b=panel.getBoundingClientRect()
   if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()
  }
 })
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||locked)return
  $('#inspectHelp').hidden=true
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY})
  canvas.setPointerCapture(e.pointerId)
  drag=false;wasPinch=pointers.size>1
  if(wasPinch)zoomBase=span()
 })
 canvas.addEventListener('pointermove',e=>{
  if(locked)return
  let p=pointers.get(e.pointerId)
  if(!p)return
  if(pointers.size===1&&!drag&&Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<4)return
  const dx=e.clientX-p.x,dy=e.clientY-p.y
  p.x=e.clientX;p.y=e.clientY
  if(pointers.size>1){let s=span();zoom(zoomBase/s);zoomBase=s;return}
  if(dx||dy){drag=true;rotate(dx,dy)}
 })
 canvas.addEventListener('pointerup',e=>{
  if(!pointers.delete(e.pointerId))return
  if(!drag&&!wasPinch&&!locked&&(mode!=='walk'||inspect.has()||e.pointerType!=='mouse')){
   inspect.pick(e.clientX,e.clientY);return
  }
  if(!drag&&!wasPinch&&mode==='walk'&&e.pointerType==='mouse'&&!locked){
   try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
  }
 })
 canvas.addEventListener('pointercancel',e=>pointers.delete(e.pointerId))
 document.addEventListener('pointerlockchange',()=>{
  locked=document.pointerLockElement===canvas;stop();help()
 })
 document.addEventListener('mousemove',e=>{if(locked&&mode==='walk')rotate(e.movementX,e.movementY)})
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.001,-.22,.22)))},{passive:false})
 const joy=$('#joystick')
 function motion(e){
  let b=joy.getBoundingClientRect()
  let x=e.clientX-b.x-b.width/2,z=e.clientY-b.y-b.height/2,k=Math.max(34,Math.hypot(x,z))
  stick=[x/k,z/k];$('#joystick b').style.transform='translate('+stick[0]*34+'px,'+stick[1]*34+'px)';refresh()
 }
 joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);motion(e)}
 joy.onpointermove=e=>{if(joy.hasPointerCapture(e.pointerId))motion(e)}
 joy.onlostpointercapture=()=>{stick=[0,0];$('#joystick b').style.transform=''}
 window.addEventListener('keydown',e=>{
  if(panel.open||$('#sheets').open||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return
  let k=e.code
  if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)&&k!=='Escape')return
  if(k==='Escape'){if(inspect.has())inspect.close();ui.classList.remove('clean');return}
  if(k==='KeyR'&&mode!=='plan'&&!e.repeat){inspect.pick(innerWidth/2,innerHeight/2);return}
  if(k==='KeyC'&&!e.repeat){$('#services').click();return}
  if(inspect.has()&&travel.includes(k))return
  if(k==='KeyB'&&!e.repeat)$('#bath').click()
  if(k==='KeyF'&&!e.repeat)fullscreen()
  if(mode==='plan'){
   if(k==='KeyM'&&!e.repeat)go(fromWalk?'walk':'camera')
   return
  }
  if(k==='KeyH'&&!e.repeat)ui.classList.toggle('clean')
  if(k==='KeyT'&&!e.repeat)$('#tv').click()
  if(k==='KeyL'&&!e.repeat)light(!isNight)
  if(k==='KeyE'&&!e.repeat&&!inside()){
   if(mode==='walk')photo(cam.position.x<2.05?6:3)
   else if(mode==='camera'&&(selected===6||selected===3))go('walk',selected===6?[1.37,2.12]:[1.68,2.12])
  }
  if(k==='KeyI'&&!e.repeat)info()
  if(k==='KeyM'&&!e.repeat)go('plan')
  if(/^Digit[1-9]$/.test(k)&&!e.repeat)photo(+k.at(-1)-1)
  if(mode==='camera'&&['ArrowLeft','ArrowRight'].includes(k)){
   e.preventDefault();return photo((selected+(k==='ArrowLeft'?cameras.length-1:1))%cameras.length)
  }
  if(mode==='orbit'&&k.startsWith('Arrow')){
   e.preventDefault();return rotate(k==='ArrowLeft'?-15:k==='ArrowRight'?15:0,k==='ArrowUp'?16:k==='ArrowDown'?-16:0)
  }
  if(mode==='camera'&&travel.includes(k))go('walk')
  if(mode==='walk'&&(travel.includes(k)||k==='ShiftLeft')){
   e.preventDefault();activeKeys.add(k);refresh()
  }
 })
 window.addEventListener('keyup',e=>activeKeys.delete(e.code))
 window.addEventListener('blur',stop)
 document.addEventListener('visibilitychange',()=>{stop();refresh()})
 window.addEventListener('resize',()=>{
  api.resize(innerWidth,innerHeight)
  if(inspect.isWire())inspect.resize()
  else if(mode==='camera')focal(Math.min(selected>6?112:100,cameras[selected][3]+Math.max(0,1.48-cam.aspect)*29))
  refresh()
 })
}
async function start(){
 const query=new URLSearchParams(location.search)
 const deferred=[]
 const run=fn=>api?fn():deferred.push(fn)
 show=mountSheets({
  focus:id=>run(()=>inspect.showItem(id)),change:()=>inspect?.fill(),
  photo:i=>run(()=>photo(i)),net:(...args)=>run(()=>inspect.net(...args)),
  refresh:()=>{if(api)refresh()},getMode:()=>mode
 })
 const sheet=query.get('sheet')
 if(['order','services','cutting','gallery','materials'].includes(sheet)){
  // A direct document link should not download the room, the garden or an 8K panorama.
  const closed=new Promise(done=>$('#sheets').addEventListener('close',done,{once:true}))
  show(sheet,query)
  $('#load').hidden=true
  await closed
  $('#load').hidden=false
 }
 isNight=query.get('light')==='1'
 ;[api]=await Promise.all([loadView(canvas,true),loadGallery()]);cam=api.cam
 visual=graphics(api,refresh)
 inspect=explore(api,{refresh,release,hideLabels:()=>{labels(false);$('#inspectHelp').hidden=true},inside,mode:()=>mode,shot:()=>selected,quality,show,photo})
 events()
 photo(clamp(parseInt(query.get('shot'))||0,0,cameras.length-1))
 if(query.get('light')==='1')light(true)
 if(query.get('tv')==='1')$('#tv').click()
 const startMode=query.get('mode')
 const values=(query.get('p')||'').split(',').map(Number)
 if(['orbit','plan','walk'].includes(startMode)){
  go(startMode)
  if(startMode==='plan')plan.restore(query)
  if(values.every(Number.isFinite)){
   if(startMode==='walk'&&values.length===4&&clear(values[0],values[1])){
    cam.position.set(values[0],1.62,values[1]);cam.rotation.set(clamp(values[3],-1.49,1.49),values[2],0,'YXZ')
   }
   if(startMode==='orbit'&&values.length===3){
    angle=values[0];elevation=clamp(values[1],.13,1.537);distance=clamp(values[2],.36,1.72);orbit()
   }
  }
 }
 if(startMode==='camera'&&values.length===3&&values.every(Number.isFinite)){
  cam.rotation.set(clamp(values[1],-1.49,1.49),values[0],0,'YXZ')
  focal(clamp(values[2],28,104))
 }
 bathUI()
 if(mode!=='plan')refresh()
 if(query.has('wall')||query.has('point')){
  if(mode==='plan')go('orbit')
  inspect.net(query.get('wall')||'kitchen',query.get('point'),null,query.get('context')!=='orbit',query.get('system'))
 }
 if(query.has('item'))inspect.showItem(query.get('item'))
 for(const action of deferred)action()
 interactive=true
 quality()
 setTimeout(()=>$('#inspectHelp').hidden=true,5000)
 if(mode==='plan')finishLoad()
}
let settled=false
function finishLoad(){
 if(settled)return
 settled=true
 $('#load').classList.add('fade')
 setTimeout(()=>$('#load').hidden=true,290)
}
start().catch(err=>{
 console.error(err)
 const box=$('.loading')
 box.innerHTML='<span>Не удалось открыть 3D. Проверьте подключение и поддержку WebGL 2 в браузере.</span><button>Повторить</button><button>Открыть план</button>'
 for(const id of ['showGallery','showMaterials','showOrder']){
  const link=document.createElement('a')
  link.textContent=$('#'+id+' span').textContent
  link.href=$('#'+id).href+location.search
  box.append(link)
 }
 const [reload,flat]=$$('.loading button')
 reload.onclick=()=>location.reload()
 flat.onclick=()=>{mode=ui.dataset.mode='plan';$('#load').hidden=true;floor.hidden=false;$('#bottom').hidden=true;$('#aboutMobile').hidden=$('#details').hidden=$('#full').hidden=true;$('.length').hidden=true;plan.show()}
})