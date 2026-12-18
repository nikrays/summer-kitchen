import {extended} from './navigation.mjs?v=a4ed7b89d59d'
import {electric} from './electric.js?v=a4ed7b89d59d'
import {water} from './water.js?v=a4ed7b89d59d'
import {elevation} from './elevations.js?v=a4ed7b89d59d'
export const widths={kitchen:7800,grill:3380,lounge:4700,glass:6110,entry:1320,wc:1570,ceiling:7800}
export const height=wall=>wall==='ceiling'?4700:2800
export const walls={kitchen:'Кухня и ТВ',grill:'Очаг',lounge:'Диван',glass:'Витраж',entry:'Прихожая',wc:'Санузел',ceiling:'Потолок'}
export const origin={kitchen:'от угла с мангалом',grill:'от перегородки санузла',lounge:'от угла с ТВ',glass:'от стены с диваном',entry:'от стены с витражом',wc:'от стены с окном',ceiling:'от стены с диваном'}
export const kinds={power:['Розетки','#ab5021'],light:['Свет','#846213'],data:['Связь','#764f99'],cold:['ХВС','#1464aa'],hot:['ГВС','#ad2948'],drain:['Слив','#475262'],air:['Воздух','#147463']}
const el=electric(extended),wa=water(extended)
export const points=[...el.points,...wa.points]
export const paths=[...el.paths,...wa.paths]
export const find=id=>points.find(x=>x.id===id)
export const mm=x=>Math.round(x).toLocaleString('ru')
export const help='<h2>Как читать схему</h2><p>Смотрите на стену из комнаты. Первый размер отложен вправо от левого угла до центра точки, второй - вверх от чистого пола. На плане потолка указаны расстояния от стены дивана и от витража.</p><p>Нажмите на мебель, чтобы заглянуть за неё. Выберите номер точки для привязок и требований к оборудованию. Выбор системы оставляет на экране только её линии. В поиске можно найти точки сразу по всем стенам.</p><p>Это задание для обмера и проектирования. Линии показывают предполагаемые связи, общие участки нарисованы одной линией. Пересечение линий само по себе не означает соединения. Положение щита, вводов и скрытых трасс на участке не задано. По этим схемам нельзя сверлить стены, заказывать сечения кабелей или подключать приборы.</p>'
export const topics=[['Электрика и освещение',el],['Вода, канализация и вентиляция',wa]]
export const sourceList=(data)=>data.sources.map(s=>'<a href="'+s.url+'" target="_blank" rel="noopener">'+s.title+' ↗</a>').join('')
export const pieceFor=pt=>{
 if(!pt)return []
 const id=pt.id
 const dictionary={
  E2:['fridge'],E3:['oven'],E4:['oven'],E5:['drawers'],E6:['drawers'],E7:['upper','hood'],E8:['splash'],E9:['splash'],E10:['splash'],
  E11:['console','panel'],E12:['tv','panel'],N2:['console','panel'],N3:['tv','panel'],E13:['floor-lamp'],E14:['sofa'],E15:['bench'],E16:['light'],
  E17:['art'],L3:['splash'],L4:['upper','shelf'],L5:['shelf'],L6:['upper'],L7:['extra-upper'],L8:['light','mirror'],
  W1:['sink'],W2:['sink'],W3:['sink','washer'],W4:['sink'],W5:['sink','washer'],W6:['sink'],W7:['basin'],W8:['basin'],W9:['basin'],
  W10:['installation'],W11:['toilet','installation'],W12:['installation'],A1:['art'],A3:['upper','hood'],A6:['hood','chamber','ledge'],A7:['hood','cauldron','ledge']
 }
 const c=id.slice(1)*1
 if(pt.wall==='ceiling'&&id[0]==='L'&&c>=10)return ['ceiling-'+(c>=12&&c<=14?'pendant-'+(c-11):c===10||(c>=15&&c<=17)?'front':'back')]
 return (dictionary[id]||[]).map(p=>pt.wall+'-'+p)
}
export function routing(wall,filter){
 return {pts:points.filter(v=>v.wall===wall&&(!filter||filter===v.kind)),links:paths.filter(v=>v.wall===wall&&(!filter||filter===v.kind))}
}
export function positions(pts,project,w,h,selected=null,scale=1){
 const marks=[]
 const seq=pts.slice().sort((a,b)=>(b.id===selected)-(a.id===selected))
 for(const pt of seq){
  const [ax,ay]=project(pt.u,pt.h)
  if(ax< -8||ax>w+8||ay< -8||ay>h+8)continue
  const wide=pt.id.length>2?30:27
  const W=wide*scale,H=25*scale
  let best,score=Infinity
  for(let k=0;k<=12;k++){
   const count=k?Math.max(8,k*5):1
   for(let j=0;j<count;j++){
    const a=j*2*Math.PI/count
    const x=ax+Math.cos(a)*k*W*.565,y=ay+Math.sin(a)*k*H*.565
    if(x<W*.6||x>w-W*.6||y<H*.6||y>h-H*.6)continue
    if(marks.some(m=>Math.abs(x-m.x)<(W+m.W)*.5+4&&Math.abs(y-m.y)<H+3))continue
    const s=k+.12*Math.abs(Math.sin(2*a))
    if(s<score){best={pt,x,y,ax,ay,W};score=s}
   }
   if(best)break
  }
  if(best)marks.push(best)
 }
 return marks
}
export function cables(lines,pins,project,chosen,weight=1){
 const svgLine=(d,color,stroke,dash='')=>'<path d="'+d+'" stroke="'+color+'" fill="none" stroke-width="'+stroke*weight+'" stroke-linecap="round" stroke-linejoin="round" '+(dash?'stroke-dasharray="'+dash+'"':'')+'/>'
 const used=l=>l.ids.includes(chosen)
 const route=lines.slice().sort((a,b)=>used(a)-used(b))
 return route.map(l=>{
  const d='M'+l.via.map(v=>project(...v).map(v=>Math.round(v*10)/10).join(',')).join('L')
  return '<g opacity="'+(!chosen||used(l)?1:.45)+'">'+svgLine(d,'#fffef6',used(l)?6:4.9)+svgLine(d,kinds[l.kind][1],used(l)?3.6:2.25,l.kind==='data'||l.kind==='air'?'6 4':'')+'</g>'
 }).join('')+pins.map(({pt,x,y,ax,ay})=>{
  if(Math.hypot(x-ax,y-ay)<5)return ''
  const d='M'+x+','+y+' L'+ax+','+ay
  return svgLine(d,'#fff',3.5)+svgLine(d,kinds[pt.kind][1],1.6)+'<circle cx="'+ax+'" cy="'+ay+'" r="3" stroke="#fff" stroke-width="1.5" fill="'+kinds[pt.kind][1]+'"/>'
 }).join('')
}
const code=p=>'<b class="code" style="--pin:'+kinds[p.kind][1]+'">'+p.id+'</b>'
export {code}
export function wallDocument(){
 const length=extended?'4,8':'3,8'
 let n=0,html=''
 function page(title,meta,inner){
  html+='<article class="sheet"><div class="head"><h2>'+title+'</h2><strong>'+meta+'</strong></div>'+inner+
   '<footer><span>Анапа · Летняя кухня '+length+' м · Эскиз для обмера и согласования. До монтажа нужен проект.</span><span>'+String(++n).padStart(2,'0')+'</span></footer></article>'
 }
 for(const [id,label] of Object.entries(walls)){
  const w=widths[id],h=height(id),W=1400,H=714
  const g=elevation(id,extended),{pts,links}=routing(id)
  const s=Math.min(W/(w+1270),H/(h+1090))
  const project=(u,v)=>[W/2+s*(u-w/2),H/2+s*(h/2-v)]
  const pins=positions(pts,project,W,H)
  const matrix='translate('+(W-w*s)/2+','+(H-h*s)/2+') scale('+s+')'
  const legend=Object.keys(kinds).filter(k=>pts.some(p=>p.kind===k)).map(k=>'<strong style="color:'+kinds[k][1]+'">● '+kinds[k][0]+'</strong>').join('　 ')
  const main='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'"><g transform="'+matrix+'">'+g.base+'<g opacity=".42">'+g.furniture+'</g>'+g.dims+'</g>'+cables(links,pins,project,null)+pins.map(({x,y,pt})=>'<rect x="'+(x-15)+'" y="'+(y-12)+'" width="30" height="24" rx="10" fill="'+kinds[pt.kind][1]+'" stroke="white"/><text x="'+x+'" y="'+(y+4)+'" text-anchor="middle" font-size="13" font-weight="bold" fill="white">'+pt.id+'</text>').join('')+'</svg>'
  page(label,mm(w)+' × '+mm(h)+' мм · '+pts.length+' точек',main+'<p>'+legend+'　 Размеры в мм '+origin[id]+(id==='ceiling'?' и от витража.':' и от чистого пола.')+'</p>')
  for(let i=0;i<pts.length;i+=4){
   const rows=pts.slice(i,i+4)
   const rowsHtml=rows.map(p=>'<tr><td>'+code(p)+'</td><td><b>'+p.title+'</b><br>'+p.group+'</td><td>'+mm(p.u)+' / '+mm(id==='ceiling'?4700-p.h:p.h)+'</td><td>'+p.description+' '+(p.wire||'')+'</td><td>'+p.check+'</td></tr>').join('')
   page(label+' · Привязки',origin[id]+(id==='ceiling'?' / от витража':' / от чистого пола')+', мм','<table><thead><tr><th class="tcode">Код</th><th class="tname">Назначение</th><th class="tdim">Оси, мм</th><th class="ttask">Предусмотреть</th><th>Проверить</th></tr></thead><tbody>'+rowsHtml+'</tbody></table>')
  }
 }
 page('Как пользоваться развёртками','Перед началом работ',help+'<p>Выбранный вариант интерьера · '+length+' м. Габарит на плане включает холодильник. Положение точек в миллиметрах дано для обсуждения со специалистами. Условные выпуски по АР требуют обмера на месте. Огневые приборы в помещении не эксплуатировать до положительного заключения проектировщика и печника.</p>')
 for(const [title,d] of topics){
  page(title,'Памятка и источники',d.notes.map(x=>'<p>'+x+'</p>').join('')+'<div style="column-count:2">'+sourceList(d)+'</div>')
 }
 return html
}