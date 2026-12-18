import {assetURL} from './paths.js?v=a4ed7b89d59d'
import {Vector3} from '../vendor/three.module.min.js'
import {extended,guests,clamp} from './navigation.mjs?v=a4ed7b89d59d'
import {objects,partAt} from './objects.js?v=a4ed7b89d59d'
import {priceRows,isEstimated} from './prices.js?v=a4ed7b89d59d'
import {walls,origin,kinds,points,paths,find,pieceFor,mm} from './service-data.js?v=a4ed7b89d59d'
import {movable} from './fixture-layer.js?v=a4ed7b89d59d'
import {wiring,worldPoint,tones} from './routes.js?v=a4ed7b89d59d'

const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2})
const currency=n=>n==null?'По запросу':fmt.format(n)+' ₽'
const $=q=>document.querySelector(q)
const text=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const small=()=>matchMedia('(max-width:760px) and (orientation:portrait)').matches
const brief=objects(extended,guests)
const additional={
 'kitchen-microwave':'E4','kitchen-column':'E3 E4','kitchen-tap':'W1 W2 W4','kitchen-sink-unit':'W1 W2 W3 W4 W5 W6',
 'kitchen-oven':'E3 E4','kitchen-washer':'W3 E5 W5','kitchen-hob':'E6 A3','kitchen-extra':'E10 E9','kitchen-led':'L3 L4',
 'kitchen-e8':'E8','kitchen-e9':'E9','kitchen-e10':'E10','kitchen-l3':'L3','kitchen-worktop':'E8 E9 E10 W1 W2 W4',
 'kitchen-console':'E11 N2','kitchen-tv':'E12 N3','kitchen-soundbar':'E11 N2','wc-toilet':'W11 W10 W12','wc-basin':'W7 W8 W9',
 'wc-light':'L8 E16','wc-mirror':'L8','wc-installation':'W10 W11 W12','wc-window':'A4','wc-door':'L9 A5','wc-shelves':'W10',
 'lounge-sofa':'E14 E13','lounge-closet':'E13','entry-hooks':'E15','grill-chamber':'A6','grill-cauldron':'A7','grill-station':'A7',
 'dinner':'L12 L13 L14','facade':'L1 E1 L2','bath-skin':'L8 A4 W7','roof':'L10 L11 L12 N4'
}
function pointIds(key,part){
 const refs=[...(additional[key]||additional[part]||'').split(' '),...points.filter(pt=>pieceFor(pt).includes(part)).map(pt=>pt.id)]
 return [...new Set(refs)].filter(find)
}
function wallOf(id,geo=id){
 const name=geo.split('-')[0]
 return ({lounge:'lounge',kitchen:'kitchen',entry:'entry',grill:'grill',ceiling:'ceiling',bath:'wc',wc:'wc',east:'grill',west:'lounge',facade:'glass',partition:'entry',roof:'ceiling'})[name]||'kitchen'
}
const refs={
 kitchen:[[4.39,1.59,.31],[4.4,1.29,4.7],70],
 grill:[[3.55,1.65,2.84],[7.79,1.36,2.74],62],
 glass:[[3.18,1.55,4.03],[3.1,1.26,0],66],
 lounge:[[4.39,1.48,2.23],[0,1.38,2.25],63],
 entry:[[3.6,1.55,.73],[6.1,1.37,.66],74],
 wc:[[7,1.385,.019],[7,1.326,1.16],108],
 ceiling:[[3.76,.39,2.28],[3.76,3.9,2.30],98]
}
const pointTag=p=>'<span class="tag" style="--paint:'+tones[p.kind]+'">'+p.id+'</span>'
const button=(cmd,title,css='')=>'<button class="'+css+'" data-task="'+cmd+'">'+title+'</button>'
const openPrices=()=>Promise.all(['items'].map(async name=>(await fetch(assetURL(name+'.json'))).json()))
export function explore(api,controls){
 const {cam,furniture:f}=api
 const dock=$('#inspect'),pane=$('#inspectBody'),wire=$('#wire')
 const routes=wiring(api,wire,id=>select(id,false))
 const args={kitchen:extended?48:38,seats:12}
 let prices,instance=0,mode='',wall='',filter='',current=null,away=new Set(),chosen='',part='',trail=true
 let previous,visual='camera',timer
 const source=openPrices().then(rows=>prices=rows).catch(()=>{})
 const bands=()=>points.filter(p=>p.wall===wall&&(!filter||p.kind===filter))
 const isWire=()=>mode==='wires'
 const has=()=>!!mode
 const isOrbit=()=>isWire()?visual==='orbit':controls.mode()==='orbit'
 function signal(s){
  clearTimeout(timer)
  const t=$('#sceneNote');t.textContent=s;t.hidden=false
  timer=setTimeout(()=>t.hidden=true,2350)
 }
 function remember(){
  if(mode)return
  controls.release()
  previous={pos:cam.position.clone(),quat:cam.quaternion.clone(),fov:cam.fov}
  visual=controls.mode()
  controls.hideLabels()
  dock.classList.remove('large')
 }
 function restoreSight(){
  if(!previous)return
  cam.clearViewOffset()
  cam.position.copy(previous.pos);cam.quaternion.copy(previous.quat);cam.fov=previous.fov
  cam.updateProjectionMatrix()
 }
 function close(instant=false){
  if(!mode)return
  const wasWire=isWire()
  mode='';chosen=part='';current=null;instance++
  away.clear();f.highlight(null);f.reveal(away,instant)
  api.shader.uniforms.diagram.value=0
  dock.hidden=true;$('#sceneNote').hidden=true
  delete document.body.dataset.inspect;document.body.removeAttribute('data-drawing-room')
  $('#services').setAttribute('aria-pressed','false')
  routes.set(null)
  if(wasWire)restoreSight()
  previous=null
  controls.quality();controls.refresh()
 }
 function layout(){
  if(!isWire())return
  const size=dock.getBoundingClientRect(),w=innerWidth,h=innerHeight
  const x=small()?0:-size.right*.46,y=small()?Math.max(0,(h-size.top-66)*.52):0
  document.body.toggleAttribute('data-drawing-room',visual!=='orbit')
  cam.setViewOffset(w,h,x,y,w,h)
  cam.updateProjectionMatrix()
 }
 function resetScroll(){pane.scrollTop=0}
 function panel(kind){
  mode=kind;dock.hidden=false;document.body.dataset.inspect=mode
  $('#services').setAttribute('aria-pressed',String(isWire()))
  $('#drawerExpand').setAttribute('aria-expanded',String(dock.classList.contains('large')))
  $('#drawerExpand').textContent=dock.classList.contains('large')?'Свернуть':'Подробнее'
  $('#dockTitle').textContent=isWire()?'Коммуникации':(brief[chosen]?.zone||'Предмет')
 }
 function chooseView(point,auto=true){
  visual='camera'
  const [position,target,fov]=refs[wall]
  cam.position.fromArray(position)
  let aim=new Vector3(...target)
  cam.fov=Math.min(112,fov+Math.max(0,1.52-cam.aspect)*24)
  if(point&&auto){
   const p=worldPoint(point.wall,point.u,point.h)
   if(wall!=='ceiling'&&wall!=='wc'){
    if(['glass','kitchen'].includes(wall)){
     cam.position.x=clamp(p.x,1.16,6.82)
     if(wall==='kitchen')cam.position.z=cam.position.x>5.7?1.49:.94
     else cam.position.z=3.62
    }else if(wall==='lounge')cam.position.z=clamp(p.z,.44,4.1)
    else if(wall==='grill')cam.position.z=clamp(p.z,1.52,3.48)
    cam.position.y=p.y<.87?1.23:1.59
    aim.copy(p);aim.y=clamp(aim.y,.68,2.21)
    cam.fov=small()?83:58
   }else if(wall==='wc'){aim.y=clamp(p.y,.72,2.075);aim.x=p.x*.62+7*.38}
   else{cam.position.set(clamp(p.x,1.23,6.08),.75,clamp(p.z,.69,3.65));aim.copy(p);cam.fov=small()?110:83}
  }
  cam.lookAt(aim)
  layout();controls.refresh()
 }
 function moveSet(ids,extra){
  if(!extra)away.clear()
  for(let id of ids)if(movable(id)&&f.groups.has(id))away.add(id)
  f.reveal(away);controls.refresh()
 }
 function behind(pt){
  const group=pieceFor(pt)
  if(['E5','E6'].includes(pt.id))group.push('kitchen-hob')
  if(pt.id==='E5')group.push('kitchen-washer')
  if(pt.wall==='kitchen'&&pt.h<900)group.push('dinner')
  if(['W10','W12'].includes(pt.id))group.push('wc-toilet')
  if(pt.id==='L9'||pt.id==='A5')group.push('wc-light')
  return group
 }
 function select(id,focus=true){
  const p=find(id);if(!p)return
  const change=wall!==p.wall
  current=p;wall=p.wall;filter=p.kind;chosen=part=''
  moveSet(behind(p));f.highlight(null)
  if(change||focus)chooseView(p)
  renderNet()
 }
 function net(start,first,hidePart,fit=false,system){
  remember()
  if(mode==='item')previous={pos:cam.position.clone(),quat:cam.quaternion.clone(),fov:cam.fov}
  dock.classList.remove('large')
  current=null;away.clear();f.highlight(null);part=chosen=''
  wall=Object.hasOwn(walls,start)?start:'kitchen'
  filter=system&&points.some(p=>p.wall===wall&&p.kind===system)?system:({kitchen:'power',wc:'cold',ceiling:'light',grill:'air',glass:'light',entry:'power',lounge:'power'})[wall]
  api.shader.uniforms.diagram.value=1;trail=true
  panel('wires');controls.quality()
  if(first&&find(first))select(first,fit)
  else{
   moveSet([])
   if(fit)chooseView()
   renderNet()
  }
  if(hidePart&&movable(hidePart)){moveSet([hidePart],true);renderNet()}
 }
 function listButtons(pts){
  return pts.map(p=>'<button data-node="'+p.id+'" title="'+text(p.title)+'">'+pointTag(p)+'<span>'+text(p.title)+'</span></button>').join('')
 }
 function renderNet(reset=true){
  const all=points.filter(p=>p.wall===wall)
  const systems=Object.keys(kinds).filter(k=>all.some(p=>p.kind===k))
  const p=current
  const sel='<div class="surface"><select id="wallChoice" aria-label="Поверхность">'+Object.entries(walls).map(([key,label])=>'<option value="'+key+'" '+(key===wall?'selected':'')+'>'+label+'</option>').join('')+'</select>'+button('center','К стене','secondary')+'</div>'
  const opts='<div class="nets">'+['',...systems].map(k=>'<button data-system="'+k+'" aria-pressed="'+(filter===k&&!p)+'">'+(k?'<i style="--paint:'+tones[k]+'"></i>'+kinds[k][0]:'Все')+'</button>').join('')+'</div>'
  const tools='<div class="row-actions">'+button('all',away.size?'Вернуть всё · '+away.size:'Убрать мебель','strong')+button('elevation','Развёртка','secondary')+'</div>'
  let html=''
  if(p){
   const neighbours=points.filter(v=>v!==p&&(v.group===p.group||paths.some(t=>t.ids.length<=4&&t.ids.includes(p.id)&&t.ids.includes(v.id)))).slice(0,6)
   const vertical=p.wall==='ceiling'
   const hasPath=paths.some(l=>l.ids.includes(p.id)&&l.wall!==wall)
   const removable=behind(p).length>0
   html='<button class="back-points" data-task="back">← '+walls[wall]+' · '+kinds[p.kind][0]+'</button>'+
    '<h2>'+pointTag(p)+' '+text(p.title)+'</h2>'+
    '<div class="dimline"><span><b>'+mm(p.u)+' мм</b>'+origin[wall]+'</span><span><b>'+mm(vertical?4700-p.h:p.h)+' мм</b>'+(vertical?'от витража':'от чистого пола')+'</span></div>'+
    '<div class="row-actions">'+(removable||away.size?button('return',away.size?'Вернуть мебель':'Открыть доступ','strong'):button('elevation','Развёртка','strong'))+button('center','К точке','secondary')+'</div>'+
    '<p>'+text(p.description)+'</p>'+(p.wire?'<p class="cable">'+text(p.wire)+'</p>':'')+
    '<p class="verify"><b>До монтажа</b> '+text(p.check)+'</p>'+
    (hasPath?'<div class="row-actions">'+button('flow',trail?'Только эта стена':'Вся трасса','secondary')+'</div>':'')+
    '<div class="row-actions">'+(removable||away.size?button('elevation','Развёртка','secondary'):'')+button('procure','К смете','secondary')+'</div>'+
    (neighbours.length?'<h3>Связанные точки</h3><div class="point-list">'+listButtons(neighbours)+'</div>':'')
  }else{
   const section=bands()
   html=sel+opts+tools+
    '<p class="hintnet">Выберите точку на стене или нажмите на мебель, чтобы отодвинуть её.</p>'+
    (away.size?'<div class="moved">'+[...away].map(id=>'<button data-put="'+id+'">↩ '+text(brief[id]?.title||'Предмет')+'</button>').join('')+'</div>':'')+
    '<div class="point-list">'+listButtons(section)+'</div>'
  }
  pane.innerHTML=html+'<p class="fine">Эскиз для согласования. Привязки, сечения и защиту проверяет проектировщик.</p>'
  if(reset)resetScroll()
  if($('#wallChoice'))$('#wallChoice').onchange=e=>net(e.target.value,null,null,true)
  layout()
  routes.set(wall,filter,current,trail)
  controls.refresh()
 }
 function description(id,geo){
  const d=brief[id]||brief[geo]
  if(!d)return
  if(isWire())close(true)
  remember();part=geo;chosen=brief[id]?id:geo
  panel('item')
  const refs=pointIds(chosen,part)
  f.highlight(part);controls.refresh()
  const showSize=!!d.size
  const cabinetry=/^kitchen-(?!tv|soundbar|fridge|[el]\d)/.test(chosen)
  const actions='<div class="row-actions">'+(refs.length?button('access','Коммуникации','strong'):movable(geo)?button('access','За предметом','strong'):'')+button('prices','Смета','secondary')+'</div>'
  pane.innerHTML='<h2>'+text(d.title)+'</h2>'+(showSize?'<div class="obj-size">'+text(d.size)+'</div>':'')+
   '<p>'+text(d.info)+'</p>'+actions+
   (refs.length?'<div class="quick">'+refs.map(k=>'<button data-access="'+k+'" title="'+text(find(k).title)+'">'+pointTag(find(k))+text(find(k).title)+'</button>').join('')+'</div>':'')+
   '<div id="matches"></div><div class="row-actions">'+button('look','Камера','secondary')+(cabinetry?button('cut','Раскрой','secondary'):'')+'</div>'
  resetScroll()
  fill()
 }
 async function fill(){
  if(mode!=='item')return
  const n=++instance,d=brief[chosen]
  await source
  if(n!==instance||mode!=='item'||!d)return
  if(!prices){$('#matches').textContent='Откройте смету, чтобы посмотреть цены.';return}
  const rows=priceRows(prices[0],null,args)
  const idx=d.items||[]
  if(!idx.length)return
  const row=i=>{
   const r=rows[i];if(!r)return ''
   const unit=r.qty!==1?' · '+fmt.format(r.qty)+' '+r.unit:''
   const price=r.total==null?'По запросу':(isEstimated(r)?'≈ ':'')+currency(r.price)+(r.qty!==1?' / '+r.unit:'')
   return '<article><div>'+text(r.name)+'</div><strong>'+text(price)+'</strong><div class="supplier"><a href="'+text(r.url)+'" target="_blank" rel="noopener noreferrer">'+text(r.seller)+' ↗</a><button data-row="'+i+'">В смете'+text(unit)+'</button></div></article>'
  }
  $('#matches').innerHTML='<h3>Где заказать</h3>'+row(idx[0])+
   (idx.length>1?'<details><summary>Связанные позиции · '+(idx.length-1)+'</summary>'+idx.slice(1).map(row).join('')+'</details>':'')+
   '<p class="fine">Знаком ≈ отмечены ориентировочные цены. Проверьте наличие в Анапе. Общие материалы рассчитаны на гарнитур 4,8 м.</p>'
 }
 function showItem(id){
  if(!Object.hasOwn(brief,id))return
  const d=brief[id]
  close(true)
  controls.photo(d.shot)
  const box=f.groups.get(id)?.box
  if(box&&id!=='floor'&&id!=='dinner'&&id!=='roof'){
   const center=box.getCenter(new Vector3())
   if(cam.position.distanceTo(center)>.23)cam.lookAt(center)
  }
  description(id,id)
 }
 function access(code){
  const w=find(code)?.wall||wallOf(chosen,part)
  net(w,code,part,code&&find(code)?.wall!=='ceiling'?false:!!code)
 }
 function currentWall(){
  if(controls.inside())return 'wc'
  const {x,y,z}=cam.getWorldDirection(new Vector3())
  return y>.58?'ceiling':Math.abs(z)>Math.abs(x)?z>0?'kitchen':'glass':x>0?'grill':'lounge'
 }
 function toggle(){
  if(isWire()){close();return}
  if(mode==='item'){access(pointIds(chosen,part)[0]);return}
  const w=controls.inside()?'wc':controls.mode()==='camera'?['kitchen','grill','kitchen','grill','lounge','glass','kitchen'][controls.shot()]||'kitchen':controls.mode()==='orbit'?'kitchen':currentWall()
  net(w,null,null,false)
 }
 function move(hit){
  if(!hit)return false
  const {id,xyz}=hit,key=partAt(id,...xyz,extended,guests)
  if(isWire()){
   if(!movable(id)){
    const side=wallOf(key,id)
    if(side!==wall&&id!=='floor')net(side,null,null,false)
    else signal('Выберите предмет или номер точки')
    return true
   }
   const related=pointIds(key,id)
   const same=related.filter(i=>find(i).wall===wall&&(!filter||find(i).kind===filter))
   const pt=find(same[0]||related[0])
   if(pt&&pt.wall!==wall&&pt.wall!=='ceiling')wall=pt.wall
   if(pt&&pt.wall===wall)filter=pt.kind
   current=null
   moveSet([id],true)
   signal((brief[id]?.title||'Предмет')+' · доступ открыт')
   renderNet()
   return true
  }
  if(!brief[key]&&!brief[id])return false
  description(key,id);return true
 }
 function pick(x,y){
  return move(f.pick(x,y,$('#view'),isOrbit()))
 }
 function allHere(){
  let ar=[...f.groups.keys()].filter(k=>movable(k)&&wallOf(k)===wall)
  if(wall==='glass')ar.push('entry-bench','lounge-closet','lounge-floor-lamp')
  if(wall==='grill')ar.push('kitchen-corner','kitchen-worktop','kitchen-splash','kitchen-upper')
  if(wall!=='ceiling'&&wall!=='wc')ar.push('dinner')
  return ar
 }
 function invoke(cmd){
  const obj=brief[chosen]
  if(cmd==='all')moveSet(away.size?[]:allHere())
  else if(cmd==='back'){current=null;moveSet([])}
  else if(cmd==='center'){chooseView(current);return}
  else if(cmd==='flow')trail=!trail
  else if(cmd==='return')moveSet(away.size?[]:behind(current))
  else if(cmd==='access')return access(pointIds(chosen,part)[0])
  else if(cmd==='elevation')return controls.show('services',{wall,view:'flat',point:current?.id||'',system:filter})
  else if(cmd==='look'){close(true);controls.photo(obj.shot);return}
  else if(cmd==='cut')return controls.show('cutting',{item:part})
  else if(cmd==='prices'||cmd==='procure'){
   const zone=cmd==='prices'?prices?.[0][obj?.items?.[0]]?.zone||obj.zone:(current.kind==='light'?'Свет':wall==='wc'?'Санузел':'Инженерия')
   return controls.show('order',{zone})
  }else return
  renderNet()
 }
 dock.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  const {task,system,node,put,access:code,row}=b.dataset
  if(task)invoke(task)
  if(node){dock.classList.remove('large');panel('wires');select(node)}
  if(code)access(code)
  if(row&&prices){
   const line=priceRows(prices[0],null,args)[+row]
   controls.show('order',{zone:line.zone,q:line.name})
  }
  if(put){away.delete(put);f.reveal(away);renderNet()}
  if(system!==undefined){
   filter=system;current=null
   renderNet()
  }
 })
 $('#dockClose').onclick=()=>close()
 $('#drawerExpand').onclick=()=>{dock.classList.toggle('large');panel(mode);layout();controls.refresh()}
 const resize=new ResizeObserver(()=>{if(isWire()){layout();controls.refresh()}})
 resize.observe(dock)
 return {has,isWire,isOrbit,toggle,net,close,showItem,pick,fill,resize:layout,
  project:()=>{if(isWire())routes.project(dock)},
  get item(){return mode==='item'?chosen:''},
  get wall(){return wall},
  get active(){return current?.id||''},
  get filter(){return filter}
 }
}