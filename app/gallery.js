import {assetURL} from './paths.js?v=cfcf79076a56'
import {archives} from './archive.js?v=cfcf79076a56'

const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))
const pad=n=>String(n).padStart(2,'0')
const label=pic=>pic.title+' · '+(pic.night?'Ночь':'День')

export async function mountGallery(root,args,events={}){
 const $=s=>root.querySelector(s), $$=s=>[...root.querySelectorAll(s)]
 const stage=$('#albumImage'),mini=$('#albumMini'),full=$('#albumPhoto'),canvas=$('#albumSphere')
 const strip=$('#albumStrip'),status=$('#albumWait'),save=$('#albumSave')
 const signal=events.signal||new AbortController().signal
 let series='',run=args.get('kitchen')==='38'?'38':'48'
 const back=$('#albumHome')
 back.href=assetURL('./')+'?'+new URLSearchParams({kitchen:run,seats:'12'})
 if(events.close)back.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();events.close()}
 const response=await fetch(assetURL('album.json'),{signal})
 if(!response.ok)throw Error(response.status)
 const book=await response.json()
 if(signal.aborted)return
 archives(root,book,signal)
 const maps=await fetch(assetURL('tour.json'),{signal}).then(r=>r.json())
 const titles=['Общий вид','У мангала','Кухня','За столом','Зона отдыха','Из кухни','С дивана','Санузел','У зеркала']
 const views=[]
 for(const length of ['48','38'])for(const camera of [0,1,2,3,4,5,6,7,8])for(const night of [false,true]){
  const prefix=camera>=7?'bath-':length==='38'?'guests-short-':'guests-'
  const k=camera%7+(night?7:0),key=prefix+'pano'+k
  if(!maps[key])continue
  views.push({title:titles[camera],camera,length,night,tag:'360',thumb:prefix+'c'+k+'.webp',file:key+'.webp',w:maps[key].width,h:maps[key].width/2})
 }
 const available=length=>views.some(pic=>pic.length===length)
 if(!available(run))run=available('48')?'48':'38'
 for(const b of $$('#albumRun button'))b.disabled=!available(b.dataset.run)
 $('[data-tag="360"]').disabled=!views.length
 $('#panoCount').textContent=Object.keys(maps).length
 let selection=[],index=0,current,sphere=null,serial=0,scale=1,x=0,y=0
 const pointers=new Map()
 let swipe=null,pinch=0,pendingImage
 const is360=()=>series==='360'&&!canvas.hidden
 function zoomBy(mult,px=0,py=0){
  if(is360()){sphere.zoom(mult);return}
  const old=scale
  scale=clamp(scale*mult,1,6)
  x=px+(x-px)*scale/old
  y=py+(y-py)*scale/old
  update()
 }
 function update(){
  if(!current)return
  if(is360()){sphere.draw();return}
  const w=stage.clientWidth,h=stage.clientHeight,f=Math.min(w/current.w,h/current.h)
  const maxX=Math.max(0,(current.w*f*scale-w)/2),maxY=Math.max(0,(current.h*f*scale-h)/2)
  x=clamp(x,-maxX,maxX);y=clamp(y,-maxY,maxY)
  stage.classList.toggle('can-pan',scale>1)
  mini.style.transform=full.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'
 }
 function reset(){
  x=0;y=0;scale=1
  if(is360())sphere.reset()
  else update()
 }
 const resize=new ResizeObserver(update)
 resize.observe(stage)
 signal.addEventListener('abort',()=>{
  serial++;resize.disconnect();sphere?.destroy()
  pendingImage?.removeAttribute('src')
  full.removeAttribute('src');mini.removeAttribute('src')
 },{once:true})
 async function display(i){
  const token=++serial
  pendingImage?.removeAttribute("src");pendingImage=null
  const n=selection.length
  index=(i+n)%n
  const pic=current=selection[index]
  stage.removeAttribute('data-ready')
  stage.classList.remove('panorama')
  status.hidden=false;status.textContent=series==='360'?'Открываем панораму…':'Открываем оригинал…'
  full.hidden=canvas.hidden=true;mini.hidden=false
  full.removeAttribute('src');sphere?.clear()
  mini.src=assetURL(pic.thumb);mini.alt=label(pic)
  reset()
  const active=strip.children[index]
  for(const b of strip.children)b.setAttribute('aria-pressed',String(active===b))
  strip.scrollLeft=active.offsetLeft-(strip.clientWidth-active.offsetWidth)*.5
  $('#albumTitle').textContent=pic.title
  $('#albumCount').textContent=pad(index+1)+' / '+pad(n)
  $('#albumSize').textContent=pic.w+' × '+pic.h+' · '+pic.file.split('.').pop().toUpperCase()
  save.href=assetURL(pic.file)
  save.download='Анапа - '+(pic.length?(pic.length==='48'?'4,8':'3,8')+' м - ':'')+label(pic)+'.'+pic.file.split('.').pop()
  for(const b of $$('#albumDay button')){
   const night=b.dataset.light==='night'
   const match=selection.findIndex(q=>q.title===pic.title&&q.night===night)
   b.disabled=match<0
   b.setAttribute('aria-pressed',String(night===pic.night))
   b.onclick=()=>{if(index!==match)display(match)}
  }
  if(!events.close){
   const url=new URL(location.href)
   url.searchParams.set('tab',series);url.searchParams.set('n',String(index+1))
   if(pic.length)url.searchParams.set('kitchen',run)
   history.replaceState(null,'',url)
  }
  try{
   if(series==='360'){
    const [image,mod]=await Promise.all([readImage(assetURL(pic.file)),import('./gallery-pano.js?v=cfcf79076a56')])
    if(token!==serial||signal.aborted)return
    sphere??=mod.panorama(canvas)
    canvas.hidden=false;sphere.setImage(pic,image);stage.classList.add('panorama')
   }else{
    full.src=assetURL(pic.file);full.alt=label(pic)
    await full.decode()
    if(token!==serial||signal.aborted)return
    full.hidden=false
   }
   mini.hidden=status.hidden=true
   stage.dataset.ready=pic.file
  }catch(e){
   if(token!==serial||signal.aborted)return
   canvas.hidden=true
   status.textContent=series==='360'?'Панорама недоступна. Оригинал можно скачать.':'Оригинал не загрузился. Показано превью.'
   console.warn(e)
  }
 }
 function readImage(src){
  const image=pendingImage=new Image()
  image.src=src
  return image.decode().then(()=>image).finally(()=>{if(pendingImage===image)pendingImage=null})
 }
 function choose(tag,i=0){
  series=tag
  selection=(series==='360'?views:book.pictures).filter(p=>p.tag===series&&(!p.length||p.length===run))
  for(const b of $$('#albumTabs button'))b.setAttribute('aria-pressed',String(b.dataset.tag===tag))
  $('#albumRun').hidden=!selection[0].length
  for(const b of $$('#albumRun button'))b.setAttribute('aria-pressed',String(b.dataset.run===run))
  $('#albumNote').textContent={
   '4k':'Ранние рендеры 4K. Для актуальной расстановки на 12 мест откройте 360°.',
   art:'Художественные варианты. Мебель и отделка могут отличаться от 3D.',
   
   '360':'Тяните в сторону, чтобы осмотреться. На телефоне меняйте масштаб двумя пальцами.'
  }[tag]
  strip.replaceChildren()
  for(const [k,pic] of selection.entries()){
   const b=document.createElement('button')
   b.title=label(pic);b.setAttribute('aria-label',label(pic))
   const img=new Image();img.src=assetURL(pic.thumb);img.alt='';img.draggable=false
   b.append(img);b.onclick=()=>display(k)
   strip.append(b)
  }
  display(i)
 }
 for(const b of $$('#albumTabs button')){
  b.onclick=()=>{
   const tag=b.dataset.tag
   if(tag===series)return
   choose(tag)
  }
 }
 for(const b of $$('#albumRun button'))b.onclick=()=>{
  if(b.dataset.run!==run){run=b.dataset.run;choose(series,index)}
 }
 const advance=d=>display(index+d)
 $('#albumPrev').onclick=()=>advance(-1)
 $('#albumNext').onclick=()=>advance(1)
 $('#albumIn').onclick=()=>zoomBy(1.33)
 $('#albumOut').onclick=()=>zoomBy(1/1.33)
 $('#albumReset').onclick=reset
 document.addEventListener('keydown',e=>{
  if(signal.aborted||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented)return
  const next=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
  if(next){e.preventDefault();advance(next)}
  if(['+','=','-','0'].includes(e.key)){
   e.preventDefault()
   if(e.key==='0')reset()
   else zoomBy(e.key==='-'?1/1.33:1.33)
  }
 },{signal})
 const around=(mult,cx,cy)=>{
  const box=stage.getBoundingClientRect()
  zoomBy(mult,cx-box.x-box.width/2,cy-box.y-box.height/2)
 }
 stage.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey)return
  e.preventDefault()
  around(Math.exp(-clamp(e.deltaY,-200,200)*.0018),e.clientX,e.clientY)
 },{passive:false,signal})
 stage.ondblclick=e=>{if(scale>1||is360())reset();else around(2,e.clientX,e.clientY)}
 const span=()=>{
  const [a,b]=pointers.values()
  return Math.hypot(a.x-b.x,a.y-b.y)
 }
 stage.onpointerdown=e=>{
  if(e.button!==0)return
  stage.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  swipe=pointers.size===1&&!is360()&&scale===1?{x:e.clientX,y:e.clientY}:null
  if(pointers.size===2)pinch=span()
 }
 stage.onpointermove=e=>{
  const prev=pointers.get(e.pointerId)
  if(!prev)return
  const dx=e.clientX-prev.x,dy=e.clientY-prev.y
  prev.x=e.clientX;prev.y=e.clientY
  if(pointers.size===2){
   const d=span()
   if(pinch>0)zoomBy(d/pinch)
   pinch=d
  }else if(is360())sphere.rotate(dx,dy)
  else if(scale!==1){x+=dx;y+=dy;update()}
 }
 stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{
  if(!pointers.delete(e.pointerId))return
  if(e.type==='pointerup'&&swipe&&Math.abs(e.clientX-swipe.x)>Math.max(45,Math.abs(e.clientY-swipe.y)*1.5))advance(e.clientX>swipe.x?-1:1)
  swipe=null
 }
 const tag=args.get('tab')
 choose(['4k','art'].includes(tag)?tag:views.length?'360':'4k',Math.max(0,(parseInt(args.get('n'))||1)-1))
}
if(document.body.classList.contains('gallery-root')){
 mountGallery(document,new URLSearchParams(location.search)).catch(()=>{
  document.querySelector('#albumWait').textContent='Не удалось открыть галерею. Обновите страницу.'
 })
}