import {assetURL} from './paths.js?v=a4ed7b89d59d'
import {extended,guests} from './navigation.mjs?v=a4ed7b89d59d'

const views={
 gallery:()=>import('./gallery.js?v=a4ed7b89d59d').then(m=>m.mountGallery),
 materials:()=>import('./materials.js?v=a4ed7b89d59d').then(m=>m.mountMaterials),
 order:()=>import('./order.js?v=a4ed7b89d59d').then(m=>m.mountOrder),
 services:()=>import('./services.js?v=a4ed7b89d59d').then(m=>m.mountServices),
 cutting:()=>import('./cutting.js?v=a4ed7b89d59d').then(m=>m.mountCutting)
}
const labels={gallery:'Галерея',materials:'Материалы проекта',order:'Смета и магазины',services:'Развёртки стен',cutting:'Карта раскроя'}
export function mountSheets(actions){
 const panel=document.querySelector('#sheets')
 const host=document.querySelector('#sheetContent')
 const root=host.attachShadow({mode:'open'})
 let current
 const close=()=>panel.close()
 const clear=()=>{
  if(!current)return
  current.abort()
  current=null
  root.replaceChildren()
  delete host.dataset.ready
  actions.change();actions.refresh()
 }
 panel.addEventListener('close',clear)
 panel.addEventListener('click',e=>{if(e.target===panel)close()})
 document.querySelector('#closeSheets').onclick=close
 const photo=i=>{close();actions.photo(i)}
 const focus=id=>{close();actions.focus(id)}
 const inRoom=(wall,point,system)=>{
  close()
  if(actions.getMode()==='plan')actions.photo(wall==='wc'?7:2)
  actions.net(wall,point,null,true,system)
 }
 return async function show(name,opts){
  if(!Object.hasOwn(views,name))return
  const args=new URLSearchParams(opts)
  args.set('seats','12')
  if(!args.has('kitchen'))args.set('kitchen',extended?'48':'38')
  clear()
  current=new AbortController()
  const signal=current.signal
  host.dataset.sheet=name
  panel.setAttribute('aria-label',labels[name])
  if(!panel.open)panel.showModal()
  const wait=document.createElement('p')
  wait.style.cssText='padding:28px;font:22px Georgia,sans-serif;color:#36352f'
  wait.textContent=labels[name]
  root.append(wait)
  try{
   const [mount,html]=await Promise.all([views[name](),fetch(assetURL(name+'.html')+'?v=a4ed7b89d59d',{signal}).then(r=>{if(!r.ok)throw Error(r.status);return r.text()})])
   if(signal.aborted)return
   const tpl=new DOMParser().parseFromString(html,'text/html')
   const body=document.createElement('div')
   body.className=name+'-root'
   tpl.querySelectorAll('script').forEach(s=>s.remove())
   for(const el of tpl.body.querySelectorAll('[src],[href]')){
    for(const attr of ['src','href']){
     const val=el.getAttribute(attr)
     if(val&&!val.startsWith('#'))el.setAttribute(attr,new URL(val,assetURL(name+'.html')).href)
    }
   }
   body.append(...tpl.body.childNodes)
   const link=document.createElement('link')
   link.rel='stylesheet';link.href=assetURL(name+'.css')
   const styled=new Promise(resolve=>{link.onload=link.onerror=resolve})
   root.append(link);await styled;if(signal.aborted)return
   wait.remove();root.append(body);host.scrollTop=0
   await mount(root,args,{close,photo,focus,show,inRoom,signal,change:actions.change})
   if(!signal.aborted&&name!=='services')host.dataset.ready='true'
  }catch(e){
   if(signal.aborted)return
   console.error(e)
   wait.textContent='Не удалось открыть раздел. '
   const back=document.createElement('button');back.textContent='Вернуться в интерьер';back.onclick=close
   wait.append(back);root.replaceChildren(wait)
  }
 }
}