import {assetURL} from './paths.js?v=cfcf79076a56'
import {extended,guests,clamp} from './navigation.mjs?v=cfcf79076a56'
import {elevation} from './elevations.js?v=cfcf79076a56'
import {widths,height,walls,origin,kinds,points,paths,find,mm,help,topics,sourceList,pieceFor,routing,positions,cables,code,wallDocument} from './service-data.js?v=cfcf79076a56'
export function mountServices(root,args,events={}){
const embedded=root!==document
const $=s=>root.querySelector(s)
const $$=s=>[...root.querySelectorAll(s)]
const canvas=$('#volume'),paper=$('#paper'),studio=$('#studio'),info=$('#info'),guide=$('#help')
let wall=Object.hasOwn(walls,args.get('wall'))?args.get('wall'):'kitchen'
let current=find(args.get('point')),mode='flat',view,pending3d=args.get('view')!=='flat',net=args.get('net')!=='0'
let zoom=1,x=0,y=0,filter=Object.hasOwn(kinds,args.get('system'))?args.get('system'):'',items=new Map(),away=new Set(),frozen=false
let autoInfo=true,dragged=false,alertTimer,viewport,request,pointers=new Map(),spacing,down
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const seats=guests?12:8
const length=extended?48:38
const camera={kitchen:2,grill:1,glass:5,lounge:4,entry:0,wc:7,ceiling:0}
if(innerWidth<610&&!current&&!args.has('system')&&wall==='kitchen')filter='power'
if(current){wall=current.wall;if(filter&&filter!==current.kind)filter=''}
const press=(el,v)=>el.setAttribute('aria-pressed',v)
const flash=(text,duration=2200)=>{
 const m=$('#note');m.textContent=text;m.hidden=false;clearTimeout(alertTimer)
 alertTimer=setTimeout(()=>m.hidden=true,duration)
}
function interior(id){
 return (embedded?'./':assetURL('./'))+'?kitchen='+length+'&seats='+seats+'&shot='+camera[id]+'&mode='+(id==='ceiling'?'orbit':'camera')+(id==='wc'?'':'&quality=live')
}
function state(){
 const q=new URLSearchParams({kitchen:length,seats,wall,view:pending3d?'space':mode})
 if(current)q.set('point',current.id)
 if(filter)q.set('system',filter)
 if(!net)q.set('net',0)
 if(embedded){
  $('#return').href='./'
  $('#s48').parentElement.hidden=true
  return
 }
 history.replaceState(null,'','?'+q)
 for(const l of [38,48]){
  let a=$('#s'+l)
  a.setAttribute('aria-current',l===length?'true':'false')
  q.set('kitchen',l);a.href='?'+q
 }
 let back=sessionStorage.getItem('kitchen-return')
 if(back&&/^\?[^?#]*$/.test(back)){
  const r=new URLSearchParams(back);r.set('kitchen',length);r.set('seats',seats)
  $('#return').href=assetURL('./')+'?'+r
 }else $('#return').href=interior(wall)
}
function refresh(){
 if(!request)request=requestAnimationFrame(draw)
}
function draw(){
 request=0
 const w=studio.clientWidth,h=studio.clientHeight,ww=widths[wall],hh=height(wall)
 if(!w||!h)return
 const k=zoom*Math.min(w/(ww+1370),h/(hh+1170))
 let project
 if(mode==='space'){
  view.layout(w,h,zoom,x,y);project=view.project
 }else{
  paper.setAttribute('transform','translate('+(w/2+x-ww*k/2)+','+(h/2+y-hh*k/2)+') scale('+k+')')
  project=(u,v)=>[w/2+x+(u-ww*.5)*k,h/2+y+(hh*.5-v)*k]
 }
 viewport=project
 const dots=$('#dots')
 $('#lines').style.display=dots.style.display=net?'':'none'
 if(!net)return
 const {pts,links}=routing(wall,filter)
 const pins=positions(pts,project,w,h,current?.id)
 $('#lines').innerHTML=cables(links,pins,project,current?.id)
 let used=new Set()
 for(const {pt,x,y} of pins){
  let b=$('#pin-'+pt.id)
  if(!b){
   b=document.createElement('button')
   b.id='pin-'+pt.id;b.className='pin';b.dataset.pick=pt.id
   b.style.setProperty('--pin',kinds[pt.kind][1])
   b.textContent=pt.id;b.title=pt.title+' · '+mm(pt.u)+' / '+mm(pt.wall==='ceiling'?4700-pt.h:pt.h)+' мм'
   b.setAttribute('aria-label',pt.id+' · '+pt.title)
   dots.append(b)
  }
  used.add(pt.id)
  b.style.left=x+'px';b.style.top=y+'px';press(b,pt===current)
  b.classList.toggle('dim',!!current&&!filter&&pt.kind!==current.kind)
 }
 for(const b of [...dots.children])if(!used.has(b.dataset.pick))b.remove()
}
function parts(immediate=false){
 for(const [id,el] of items){
  const gone=away.has(id)
  el.classList.toggle('away',gone)
  el.setAttribute('aria-pressed',gone)
  el.setAttribute('tabindex',gone?-1:0)
 }
 if(view)view.hide(away,immediate)
 $('#reveal span').textContent=away.size?'Вернуть мебель':wall==='ceiling'?'Убрать светильники':'Отодвинуть всё'
 $('#reveal').title=away.size?'Вернуть на место все предметы':'Показать свободную стену'
}
function showReadout(){
 const pt=current
 const sel=routing(wall,filter).pts
 if(pt){
  const id=pt.id,k=pt.kind
  const itemsHere=pieceFor(pt).filter(i=>items.has(i))
  const related=points.filter(v=>v!==pt&&(v.group===pt.group||paths.some(t=>t.ids.includes(v.id)&&t.ids.includes(id))))
  info.innerHTML='<div class="kind" style="--pin:'+kinds[k][1]+'">'+code(pt)+kinds[k][0]+' · '+pt.group+'</div><h2>'+pt.title+'</h2>'+
  '<div class="coords"><div><b>'+mm(pt.u)+' мм</b><small>'+origin[wall]+'</small></div><div><b>'+mm(wall==='ceiling'?4700-pt.h:pt.h)+' мм</b><small>'+(wall==='ceiling'?'от витража':'от чистого пола')+'</small></div></div>'+
  '<p>'+pt.description+'</p>'+(pt.wire?'<h4>'+(k==='power'||k==='light'||k==='data'?'Кабель и подключение':'Что предусмотреть')+'</h4><p class="what">'+pt.wire+'</p>':'')+
  '<p class="check"><strong>До работ</strong><br>'+pt.check+'</p>'+
  '<div class="links">'+(itemsHere.length?'<button id="backPart">'+(itemsHere.some(id=>away.has(id))?'Вернуть на место':'Открыть доступ')+'</button>':'')+'<a href="'+interior(wall)+'">В интерьере ↗</a></div>'+
  (related.length?'<h4>Связанные точки</h4><div class="links">'+related.map(p=>'<button data-pick="'+p.id+'" title="'+walls[p.wall]+' · '+p.title+'">'+p.id+' · '+p.title+'</button>').join('')+'</div>':'')+
  '<p class="fine">Для обмера. Расчёт нагрузок, трассы и монтаж согласуйте со специалистом.</p>'
  if($('#backPart'))$('#backPart').onclick=()=>{
   const show=itemsHere.some(id=>away.has(id))
   for(const id of itemsHere)if(show)away.delete(id);else away.add(id)
   parts();showReadout()
  }
 }else{
  const moved=[...away].filter(id=>items.has(id))
  const names=moved.map(id=>items.get(id).getAttribute('aria-label'))
  info.innerHTML='<div class="kind" style="--pin:#426552">'+(moved.length?'Мебель отодвинута':'Осмотр стены')+'</div>'+
   '<h2>'+(moved.length===1?names[0]:walls[wall])+'</h2>'+
   '<p>'+(moved.length?'Нажмите на номер точки, чтобы увидеть её привязку, назначение и требования к доступу.':'Нажмите на предмет, чтобы отодвинуть его. Выберите номер точки на схеме или в списке.')+'</p>'+
   (moved.length?'<div class="links">'+moved.map((p,i)=>'<button data-restore="'+p+'">↩ '+names[i]+'</button>').join('')+'</div>':'')+
   (wall==='grill'?'<p class="check">В зоне нагрева нет розеток и кабелей. Очаг требует отдельного проекта. До проверки притока и отвода продуктов горения не топить.</p>':'')+
   '<div class="links"><a href="'+interior(wall)+'">В интерьере ↗</a></div>'
 }
 let group=''
 $('#list').innerHTML='<h3>Точки на схеме · '+sel.length+'</h3>'+sel.slice().sort((a,b)=>Object.keys(kinds).indexOf(a.kind)-Object.keys(kinds).indexOf(b.kind)).map(pt=>{
  const title=group===pt.kind?'':'<p class="grp">'+kinds[pt.kind][0]+'</p>'
  group=pt.kind
  return title+'<button aria-pressed="'+(pt===current)+'" data-pick="'+pt.id+'">'+code(pt)+pt.title+'</button>'
 }).join('')
}
function update(scroll=false){
 for(const b of $$('[data-wall]'))press(b,b.dataset.wall===wall)
 for(const b of $$('[data-filter]'))press(b,b.dataset.filter===filter)
 press($('#net'),net);press($('#space'),mode==='space');press($('#flat'),mode==='flat')
 canvas.hidden=mode!=='space';$('#plane').style.display=mode==='flat'?'':'none'
 $('#hint span').textContent=mode==='space'?'Нажмите на мебель · Тяните для поворота · Колесо для масштаба':'Нажмите на предмет или точку · Тяните чертёж, чтобы переместить'
 parts()
 showReadout()
 if(scroll)$('aside').scrollTop=0
 state();refresh()
}
function home(){
 zoom=1;x=y=0;view?.reset()
 refresh()
}
function setWall(id,pt){
 wall=id
 const {pts}=routing(wall)
 if(!pts.some(p=>p.kind===filter))filter=''
 current=pt
 const selected=$("#walls [data-wall="+wall+"]")
 selected?.scrollIntoView({block:'nearest',inline:'nearest',behavior:reduced?'instant':'auto'})
 $('#heading').textContent=walls[id]
 $('#scale').textContent=(id==='ceiling'?'Вид сверху · ':'')+mm(widths[wall])+' × '+mm(height(wall))+' мм'
 $('#filters').innerHTML='<button data-filter="">Все</button>'+Object.keys(kinds).filter(k=>pts.some(p=>p.kind===k)).map(k=>'<button data-filter="'+k+'"><b style="--pin:'+kinds[k][1]+'"></b>'+kinds[k][0]+'</button>').join('')
 const g=elevation(wall,extended)
 paper.innerHTML=g.base+g.furniture+g.dims
 items.clear()
 for(const el of $$('#paper [data-piece]')){
  const key=el.dataset.piece
  if(guests&&key==='lounge-coffee'){el.remove();continue}
  items.set(key,el);el.setAttribute('role','button')
 }
 away=new Set(pieceFor(pt).filter(i=>items.has(i)))
 view?.setWall(wall,widths[wall],height(wall));home()
 parts(true);update(true)
}
function select(id,fromList){
 const p=find(id)
 if(!p)return
 net=true
 if(p.kind!==filter)filter=''
 if(wall!==p.wall)setWall(p.wall,p)
 else{
  current=p
  away=new Set(pieceFor(p).filter(k=>items.has(k)))
  if(viewport){
   const [sx,sy]=viewport(p.u,p.h)
   if(sx<18||sx>studio.clientWidth-18||sy<18||sy>studio.clientHeight-18)home()
  }
  update(true)
 }
 if(innerWidth<=820){
  flash(p.id+' · '+p.title+' · '+mm(p.u)+' / '+mm(wall==='ceiling'?4700-p.h:p.h)+' мм')
  if(fromList)root.querySelector('main').scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'})
 }
}
function move(id){
 if(!items.has(id))return
 if(away.has(id))away.delete(id)
 else away.add(id)
 current=null;net=true
 const el=items.get(id)
 flash(el.getAttribute('aria-label')+(away.has(id)?' · доступ открыт':' · на месте'),1450)
 update(true)
}
function resize(z,at){
 const target=clamp(z,.7,5),ratio=target/zoom
 if(at){
  const dx=at[0]-studio.clientWidth/2,dy=at[1]-studio.clientHeight/2
  x=dx-(dx-x)*ratio;y=dy-(dy-y)*ratio
 }else{x*=ratio;y*=ratio}
 zoom=target
 constrain()
 refresh()
}
function constrain(){
 const limit=zoom*.48
 x=clamp(x,-studio.clientWidth*limit,studio.clientWidth*limit)
 y=clamp(y,-studio.clientHeight*limit,studio.clientHeight*limit)
}
function init(){
 $('#walls').innerHTML=Object.entries(walls).map(([id,title],i)=>'<button data-wall="'+id+'"><small>0'+(i+1)+'</small>'+title+'</button>').join('')
 $('#walls').onclick=e=>{
  const b=e.target.closest('[data-wall]')
  if(b){filter='';setWall(b.dataset.wall,null)}
 }
 $('#filters').onclick=e=>{
  const b=e.target.closest('[data-filter]')
  if(!b)return
  filter=filter===b.dataset.filter?'':b.dataset.filter;net=true
  if(current&&filter&&current.kind!==filter)current=null
  update(true)
 }
 $('#reveal').onclick=()=>{current=null;away=away.size?new Set():new Set(items.keys());net=true;update(true)}
 $('#net').onclick=()=>{net=!net;update()}
 $('#space').onclick=()=>{pending3d=true;if(view){mode='space';home();update()}else flash('Загружается модель')}
 $('#flat').onclick=()=>{pending3d=false;mode='flat';home();update()}
 $('#fit').onclick=home
 $('#larger').onclick=()=>resize(zoom*1.28)
 $('#smaller').onclick=()=>resize(zoom/1.28)
 if(embedded){
  $('#return').onclick=e=>{e.preventDefault();events.close()}
  $('#print').onclick=()=>{const a=document.createElement('a');a.href=assetURL(extended?'Services.pdf':'Services38.pdf');a.download=a.href.split('/').pop();a.click()}
  $('#print').title='Скачать схемы и ведомость в PDF'
  $('#print span').textContent='PDF'
 }else{
  $('#print').onclick=()=>window.print()
  window.addEventListener('beforeprint',()=>$('#printable').innerHTML=wallDocument())
  window.addEventListener('afterprint',()=>$('#printable').innerHTML='')
 }
 $('#guide').innerHTML=help+topics.map(([name,d])=>'<h3>'+name+'</h3>'+d.notes.map(v=>'<p>'+v+'</p>').join('')+sourceList(d)).join('')
 $('#specs').onclick=()=>guide.showModal();$('#close').onclick=()=>guide.close()
 guide.onclick=e=>{if(e.target===guide&&e.target!==document.elementFromPoint(e.clientX,e.clientY)?.closest('#guide')){const b=guide.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)guide.close()}}
 const search=$('#find'),result=$('#result')
 search.oninput=()=>{
  const query=search.value.toLowerCase().trim()
  result.hidden=!query
  if(!query)return
  const list=points.filter(pt=>[pt.id,pt.title,pt.group,walls[pt.wall],pt.description,pt.check].join(' ').toLowerCase().includes(query)).sort((a,b)=>Number(b.id.toLowerCase()===query)-Number(a.id.toLowerCase()===query))
  result.innerHTML=list.map(pt=>'<button data-pick="'+pt.id+'">'+code(pt)+'<span>'+pt.title+'<small>'+walls[pt.wall]+'</small></span></button>').join('')||'<p>Совпадений нет</p>'
 }
 search.onkeydown=e=>{if(e.key==='Enter')result.querySelector('button')?.click();if(e.key==='Escape'){search.value='';result.hidden=true;search.blur()}}
 root.addEventListener('click',e=>{
  if(embedded&&e.target.closest('a[href^="./?"]')){
   e.preventDefault();events.inRoom(wall,current?.id,filter);return
  }
  if(e.target!==search)result.hidden=true
  const p=e.target.closest('[data-pick]'),r=e.target.closest('[data-restore]')
  if(p){search.value='';select(p.dataset.pick,!!p.closest('aside'))}
  if(r)move(r.dataset.restore)
 })
 studio.onkeydown=e=>{
  if(e.target.closest('[data-piece]')&&['Enter',' '].includes(e.key)){move(e.target.closest('[data-piece]').dataset.piece);e.preventDefault();return}
  if(e.key==='0')home()
  if(e.key==='+')resize(zoom*1.2)
  if(e.key==='-')resize(zoom/1.2)
  if(e.key.startsWith('Arrow')){
   const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown')
   if(mode==='space')view.orient(dx*.075,dy*.08)
   else{x-=dx*32;y+=dy*32;constrain()}
   e.preventDefault();refresh()
  }
 }
 const loc=e=>{const r=studio.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
 const span=()=>{const [a,b]=pointers.values();return Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}
 studio.onpointerdown=e=>{
  if(e.target.closest('button')||e.button>1)return
  const pt=loc(e)
  studio.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,pt)
  down={pt,key:e.target.closest('[data-piece]')?.dataset.piece,pan:e.shiftKey||e.button===1}
  dragged=pointers.size>1
  if(dragged)spacing=span()
 }
 let hover
 studio.onpointermove=e=>{
  const prev=pointers.get(e.pointerId),pt=loc(e)
  if(!prev){
   if(mode==='space'&&e.pointerType==='mouse'){
    if(hover)cancelAnimationFrame(hover)
    hover=requestAnimationFrame(()=>{let id=view.hit(...pt);view.hover(id);studio.style.cursor=id?'pointer':''})
   }
   return
  }
  pointers.set(e.pointerId,pt)
  const dx=pt[0]-prev[0],dy=pt[1]-prev[1]
  if(pointers.size>1){
   const s=span();resize(zoom*s/spacing,pt);spacing=s;return
  }
  if(Math.hypot(pt[0]-down.pt[0],pt[1]-down.pt[1])>4)dragged=true
  if(!dragged)return
  if(mode==='space'&&!down.pan&&zoom<=1.1)view.orient(-dx*.007,dy*.006)
  else{x+=dx;y+=dy;constrain()}
  refresh()
 }
 studio.onpointerup=e=>{
  if(!pointers.delete(e.pointerId)||dragged)return
  const id=mode==='space'?view.hit(...loc(e)):down.key
  if(id)move(id)
 }
 studio.onlostpointercapture=studio.onpointercancel=e=>pointers.delete(e.pointerId)
 studio.onpointerleave=()=>view?.hover()
 studio.addEventListener('wheel',e=>{e.preventDefault();resize(zoom*Math.exp(clamp(-e.deltaY*.0012,-.3,.3)),loc(e))},{passive:false})
 const observer=new ResizeObserver(()=>{constrain();refresh()})
 observer.observe(studio)
 events.signal?.addEventListener('abort',()=>{observer.disconnect();cancelAnimationFrame(request);clearTimeout(alertTimer);view?.dispose()},{once:true})
 setWall(wall,current)
 import('./wall-space.js?v=cfcf79076a56').then(m=>m.wallSpace(canvas)).then(api=>{
  if(events.signal?.aborted){api.dispose();return}
  view=api
  view.setWall(wall,widths[wall],height(wall));view.hide(away,true)
  if(pending3d){mode='space';home();update()}
  ;(embedded?root.host:document.body).dataset.ready='true'
 }).catch(e=>{
  console.warn('3D недоступно',e)
  pending3d=false;$('#space').disabled=true;$('#space').title='Для 3D нужен WebGL 2';;(embedded?root.host:document.body).dataset.ready='flat'
  flash('Доступна развёртка. Для 3D нужен WebGL 2.');update()
 })
}
init()
}
if(document.querySelector('#studio'))mountServices(document,new URLSearchParams(location.search))