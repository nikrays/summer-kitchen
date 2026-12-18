import {assetURL} from './paths.js?v=cfcf79076a56'
const bytes=encoded=>Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))

async function checkedImage(pic,signal){
 const response=await fetch(assetURL(pic.file),{signal})
 if(!response.ok)throw Error(pic.file)
 const blob=await response.blob()
 if(blob.size!==pic.bytes)throw Error('Размер '+pic.file)
 if(crypto.subtle){
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))
  const hash=Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')
  if(hash!==pic.sha)throw Error('Контрольная сумма '+pic.file)
 }
 return blob
}

// Only the headers and central directory are stored twice. The images are the same files as in the viewer.
async function pack(archive,pictures,signal,progress){
 const blocks=[...archive.parts,archive.tail]
 let next=0,received=0
 async function read(){
  while(next<archive.parts.length){
   const i=next++
   const [head,index]=archive.parts[i]
   const file=await checkedImage(pictures[index],signal)
   if(signal.aborted)return
   blocks[i]=new Blob([bytes(head),file])
   received+=file.size
   progress(Math.round(100*received/archive.bytes))
  }
 }
 await Promise.all([read(),read(),read()])
 if(signal.aborted)return
 blocks[archive.parts.length]=bytes(archive.tail)
 const zip=new Blob(blocks,{type:'application/zip'})
 if(zip.size!==archive.bytes)throw Error('Размер архива')
 return zip
}

export function archives(root,book,signal){
 const $=s=>root.querySelector(s)
 const menu=$('#zipMenu'),toggle=$('#albumZip'),state=$('#zipStatus')
 const text=state.querySelector('span'),cancel=state.querySelector('button')
 let controller
 const open=active=>{menu.hidden=!active;toggle.setAttribute('aria-expanded',String(active))}
 const stop=()=>{
  controller?.abort()
  controller=null
  state.hidden=true
  toggle.disabled=false
 }
 cancel.onclick=stop
 signal.addEventListener('abort',stop,{once:true})
 toggle.onclick=()=>open(menu.hidden)
 root.addEventListener('click',e=>{if(!e.target.closest('.album-actions'))open(false)},{signal})
 root.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopPropagation();open(false);toggle.focus()}
 },{signal})
 for(let b of root.querySelectorAll('#zipMenu [data-zip]')){
  const archive=book.downloads[b.dataset.zip]
  b.hidden=!archive
  if(!archive)continue
  if(b.dataset.zip==='tour')b.querySelector('small').textContent=archive.parts.length+' видов · '+Math.round(archive.bytes/1e6)+' МБ'
  b.onclick=async()=>{
   open(false)
   stop()
   controller=new AbortController()
   const current=controller.signal
   state.hidden=false;toggle.disabled=true
   cancel.textContent='Отменить'
   const progress=n=>text.textContent='Собираем ZIP · '+n+'%'
   progress(0)
   try{
    const blob=await pack(archive,archive.pictures||book.pictures,current,progress)
    if(current.aborted)return
    const a=document.createElement('a')
    const url=URL.createObjectURL(blob)
    a.download=archive.name;a.href=url;state.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(url),60000)
    stop()
   }catch(e){
    if(current.aborted)return
    controller.abort()
    toggle.disabled=false
    text.textContent='Не удалось собрать архив. Проверьте соединение и попробуйте ещё раз.'
    cancel.textContent='Закрыть'
    console.warn(e)
   }
  }
 }
}