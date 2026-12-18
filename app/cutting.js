import {assetURL} from './paths.js?v=22244791b2e4'
const colors={body:['#d7dfd1','#c2cdbe'],face:['#dcb692','#cda17a'],back:['#dedcd3','#d0cec3']}
const names={body:'Корпуса',face:'Фасады',back:'Задние стенки'}
const byPart={'kitchen-fridge':'F','kitchen-oven':'O','kitchen-extra':'D','kitchen-sink':'S','kitchen-washer':'P','kitchen-drawers':'I','kitchen-corner':'C','grill-station':'R','kitchen-extra-upper':'U1','kitchen-upper':'U3','kitchen-hood':'UH','kitchen-shelf':'N','kitchen-worktop':'D'}
const byModule=Object.fromEntries(Object.entries(byPart).map(([k,v])=>[v,k]))
Object.assign(byModule,{D:'kitchen-extra',R:'kitchen-worktop',U2:'kitchen-extra-upper',U4:'kitchen-upper',U5:'kitchen-upper'})
const fmt=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2})
export async function mountCutting(root,args,events={}){
 const $=s=>root.querySelector(s)
 const data=await fetch(assetURL('cutlist.json'),{signal:events.signal}).then(r=>r.json())
 let length=args.get('kitchen')==='38'?'38':'48',design,mod,part,material='face',sheet=1
 const seats=12
 const update=()=>{
  const q=new URLSearchParams(args)
  q.set('kitchen',length);q.set('seats',seats);q.delete('sheet');q.delete('item')
  $('#cutOrder').href=assetURL('order.html')+'?'+q;$('#cutHome').href=assetURL('./')+'?kitchen='+length+'&seats='+seats+'&shot=2'
  if(events.close)$('#cutHome').onclick=e=>{e.preventDefault();events.close()}
  if(events.show)$('#cutOrder').onclick=e=>{e.preventDefault();events.show('order',q)}
 }
 function change(value,start){
  length=value;design=length==='48'?data.long:data.short
  for(const b of root.querySelectorAll('[data-run]'))b.setAttribute('aria-pressed',b.dataset.run===length)
  $('#cutNote').textContent=Object.values(design.materials).reduce((n,m)=>n+m.pieces,0)+' деталей · '+design.modules.length+' модулей с местом под холодильник. Эскиз для запроса цены. Перед распилом нужны обмер и проверка чертежей в цехе.'
  $('#cabinet').innerHTML=design.modules.map(m=>'<option value="'+m.id+'">'+m.id+' · '+m.name+'</option>').join('')
  update()
  selectModule(design.modules.find(m=>m.id===start)||design.modules[1])
 }
 function selectModule(m,piece,plate){
  mod=m
  $('#cabinet').value=m.id
  const size=[m.w,m.d,m.h].map(fmt).join(' × ')
  const isCurrent=length===(args.get('kitchen')==='38'?'38':'48')
  $('#node').innerHTML='<h2>'+m.name+'</h2><strong>'+size+' мм</strong><p>'+m.note+'</p>'+
    (byModule[m.id]&&events.focus&&isCurrent?'<button id="see">Показать в комнате ↗</button>':'')
  if($('#see'))$('#see').onclick=()=>events.focus(byModule[m.id])
  $('#pcs').innerHTML=m.parts.map(p=>'<button data-piece="'+p.id+'" title="'+p.name+'">'+p.id+'</button>').join('')
  part=piece||m.parts.find(p=>p.material==='face')||m.parts[0]||null
  if(part){
   material=part.material
   const base=design.materials[material]
   sheet=plate||base.layouts.find(s=>s.rectangles.some(r=>r.partId===part.id)).number
  }else{material='face';sheet=1}
  present()
 }
 function present(){
  const mat=design.materials[material],layout=mat.layouts[sheet-1]
  $('#boards').innerHTML=Object.entries(design.materials).map(([k,v])=>'<button data-mat="'+k+'" aria-pressed="'+(material===k)+'">'+names[k]+' · '+v.sheets+'</button>').join('')
  $('#sheetsNav').innerHTML=mat.layouts.map(s=>'<button data-sheet="'+s.number+'" aria-pressed="'+(sheet===s.number)+'">Лист '+s.number+'</button>').join('')
  $('#stock').innerHTML='<b>'+mat.title+' · '+mat.thickness+' мм</b><br>'+fmt(layout.width)+' × '+fmt(layout.height)+' мм · '+fmt(layout.areaM2)+' м² деталей на листе. Пропил 4 мм, подрезка 10 мм.'
  $('#board').innerHTML='<rect x="0" y="0" width="'+layout.width+'" height="'+layout.height+'" fill="#f9f7ef" stroke="#836852" stroke-width="5"/>'+
   layout.rectangles.map((r,i)=>{
    const {x,y,w,h}=r,selected=r.partId===part?.id
    const caption=r.id+' · '+fmt(w)+' × '+fmt(h)
    const rotate=h>w*1.15
    const size=Math.min((rotate?h:w)/caption.length*1.58,Math.min(w,h)*.46,47)
    return '<g data-part="'+r.partId+'" tabindex="0" role="button" aria-label="'+caption+'" aria-pressed="'+selected+'"><title>'+caption+'</title><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+(selected?'#325743':colors[material][i%2])+'" stroke="#fffefb" stroke-width="3"/>'+
      (size>=13?'<text text-anchor="middle" fill="'+(selected?'white':'#302b21')+'" transform="translate('+(x+w/2)+' '+(y+h/2)+') rotate('+(rotate?-90:0)+')" font-size="'+size+'" dy=".34em">'+caption+'</text>':'')+'</g>'
   }).join('')
  for(const b of root.querySelectorAll('[data-piece]'))b.setAttribute('aria-pressed',b.dataset.piece===part?.id)
  if(!part){$('#piece').innerHTML='<p>Место под холодильник оставлено открытым. Деталей корпуса и фасадов нет.</p>';return}
  const p=part
  const loc=mat.layouts.filter(s=>s.rectangles.some(r=>r.partId===p.id)).map(s=>s.number).join(', ')
  const stats=[['Количество',p.qty+' шт.'],['Размер с кромкой',fmt(p.length)+' × '+fmt(p.width)+' мм'],['Заготовка',fmt(p.cutLength)+' × '+fmt(p.cutWidth)+' мм'],['Кромка',p.band?fmt(p.band)+' мм · торцы '+p.edges:'Без кромки'],['Листы',loc]]
  $('#piece').innerHTML='<h3>'+p.id+' · '+p.name+'</h3><dl>'+stats.map(([l,r])=>'<dt>'+l+'</dt><dd>'+r+'</dd>').join('')+'</dl>'
 }
 const pick=e=>{
  const el=e.target.closest('[data-part],[data-piece],[data-sheet],[data-mat],[data-run]')
  if(!el)return
  const d=el.dataset
  if(d.run){change(d.run,mod.id);return}
  if(d.mat||d.sheet){
   if(d.mat)material=d.mat
   sheet=Number(d.sheet||1)
   const r=design.materials[material].layouts[sheet-1].rectangles[0]
   const m=design.modules.find(m=>m.id===r.moduleId)
   selectModule(m,m.parts.find(p=>p.id===r.partId),sheet)
  }else if(d.part||d.piece){
   const id=d.part||d.piece
   const m=design.modules.find(m=>m.parts.some(p=>p.id===id))
   selectModule(m,m.parts.find(p=>p.id===id),d.part?sheet:null)
   if(d.part){const target=root.querySelector('[data-part="'+d.part+'"]');if(e.type==='keydown')target?.focus()}
  }
 }
 $('main').onclick=pick
 $('#board').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(e)}}
 $('#cabinet').onchange=e=>selectModule(design.modules.find(m=>m.id===e.target.value))
 $('#terms').innerHTML=data.basis.notes.map(p=>'<p>'+p+'</p>').join('')
 change(length,byPart[args.get('item')]||'O')
}
if(document.querySelector('#cutHome'))mountCutting(document,new URLSearchParams(location.search))