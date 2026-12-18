import {assetURL} from './paths.js?v=a4ed7b89d59d'
let projectText
const files={excel:'Anapa.xlsx',guide:'Anapa.pdf',budget:'Anapa-budget-21.pdf',long:'Services.pdf',short:'Services38.pdf',prompt:'Master-prompt.txt'}

export async function mountMaterials(root,args,events={}){
 const $=s=>root.querySelector(s)
 const page=$('#docPage'), select=$('#docSelect'), download=$('#docDownload')
 const state={kitchen:args.get('kitchen')==='38'?'38':'48',seats:'12'}
 const buttons=[...root.querySelectorAll('#docTabs button')]
 const link=(selector,href,action)=>{
  const a=$(selector)
  a.href=assetURL(href)+'?'+new URLSearchParams(state)
  if(action)a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();action()}
 }
 link('#docHome','./',events.close)
 link('#docCut','cutting.html',events.show&&(()=>events.show('cutting',state)))
 let controller
 events.signal?.addEventListener('abort',()=>controller?.abort(),{once:true})
 for(const b of buttons){
  select.add(new Option(b.textContent,b.dataset.file))
  b.onclick=()=>choose(b.dataset.file)
 }
 select.onchange=()=>choose(select.value)
 const start=args.get('file')
 return choose(Object.hasOwn(files,start)?start:Object.keys(files).find(key=>files[key]===start)||'excel')
 async function choose(key){
  controller?.abort()
  controller=new AbortController()
  const {signal}=controller
  const filename=files[key]
  if(!filename)return
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.file===key))
  select.value=key
  download.href=assetURL(filename)
  download.download=filename
  download.querySelector('span').textContent='Скачать '+(key==='excel'?'Excel':key==='prompt'?'TXT':'PDF')
  download.setAttribute('aria-label',download.querySelector('span').textContent)
  if(!events.close){
   const url=new URL(location.href)
   url.searchParams.set('file',key)
   history.replaceState(null,'',url)
  }
  delete page.dataset.ready
  const panel=document.createElement('div')
  panel.className='doc-pane'
  page.replaceChildren(panel)
  const msg=document.createElement('div')
  msg.className='doc-note'
  msg.setAttribute('role','status')
  msg.textContent='Открываем документ…'
  page.append(msg)
  try{
   if(key==='prompt'){
    const file=await fetch(download.href,{signal})
    if(!file.ok)throw Error(file.status)
    const text=await file.text()
    if(signal.aborted)return
    panel.innerHTML='<article class="doc-template"><div><h2>Следующий проект</h2><button>Скопировать</button></div><p>Заполните вводные здесь, скачайте TXT и приложите его к планам и фото. Правки хранятся до перезагрузки страницы.</p><textarea aria-label="Мастер-промпт" spellcheck="false"></textarea></article>'
    const input=panel.querySelector('textarea'),copy=panel.querySelector('button')
    input.value=projectText??text
    copy.onclick=async()=>{
     try{
      await navigator.clipboard.writeText(input.value)
      copy.textContent='Скопировано'
     }catch{
      input.focus();input.select()
      copy.textContent=document.execCommand('copy')?'Скопировано':'Текст выделен'
     }
     setTimeout(()=>{if(!signal.aborted)copy.textContent='Скопировать'},2500)
    }
    input.oninput=()=>{
     projectText=input.value
     download.href=URL.createObjectURL(new Blob([input.value],{type:'text/plain;charset=utf-8'}))
     if(input.dataset.object)URL.revokeObjectURL(input.dataset.object)
     input.dataset.object=download.href
    }
    if(projectText!=null)input.oninput()
    signal.addEventListener('abort',()=>{if(input.dataset.object)URL.revokeObjectURL(input.dataset.object)},{once:true})
   }else if(key==='excel'){
    const {mountBook}=await import('./workbook.js?v=a4ed7b89d59d')
    if(!signal.aborted)await mountBook(panel,signal)
   }else{
    const {mountPDF}=await import('./pdf-reader.js?v=a4ed7b89d59d')
    if(!signal.aborted)await mountPDF(panel,filename,signal)
   }
   if(signal.aborted)return
   msg.remove()
   page.dataset.ready=key
  }catch(error){
   if(signal.aborted)return
   console.error(error)
   panel.remove()
   msg.textContent='Документ не загрузился. Можно скачать исходный файл или '
   const again=document.createElement('button')
   again.textContent='открыть ещё раз'
   again.onclick=()=>choose(key)
   msg.append(again)
  }
 }
}

if(document.body.classList.contains('materials-root')){
 mountMaterials(document,new URLSearchParams(location.search))
}