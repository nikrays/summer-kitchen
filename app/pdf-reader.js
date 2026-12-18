const files = { 'Anapa.pdf':'anapa', 'Anapa-budget-21.pdf':'anapa-budget-21', 'Services.pdf':'services', 'Services38.pdf':'services38' }
const icons = {
  prev:'M15 5l-7 7 7 7',
  next:'M9 5l7 7-7 7',
  minus:'M5 12h14',
  plus:'M5 12h14M12 5v14',
  width:'M3 4v16M21 4v16M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3',
  fit:'M7 3h10v18H7zM4 7V3h2M18 3h2v4M4 17v4h2M18 21h2v-4',
  find:'M17 17l4 4M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 1 0 0 15',
  links:'M10 14a4 4 0 0 0 6 0l4-4a4.24 4.24 0 0 0-6-6l-2 2M14 10a4 4 0 0 0-6 0l-4 4a4.24 4.24 0 0 0 6 6l2-2',
  close:'M6 6l12 12M6 18L18 6',
  arrow:'M5 19L19 5M7 5h12v12'
}
const icon = name => '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>'
const btn = (id,label,key=id) => '<button type="button" data-r="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(key)+'</button>'
const pct = n => (n/100)+'%'
const pad = n => String(n).padStart(2,'0')
const clamp = (v,min,max) => Math.max(min,Math.min(max,v))
const byRoot = new WeakMap()
const normalized = s => s.toLowerCase().replaceAll('ё','е')
  .replace(/[еа](?=\d)/g,c=>c==='е'?'e':'a').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const bounds = ([x,y,w,h]) => 'left:'+pct(x)+';top:'+pct(y)+';width:'+pct(w)+';height:'+pct(h)
function element(tag, cls, label) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (label) node.textContent = label
  return node
}

// Координаты в индексе хранятся в долях от ширины и высоты листа, от 0 до 10 000.
function matches(pages, value) {
  const query = normalized(value)
  const hits = []
  if (!query) return hits
  const code = /^[a-zа-я]{1,3}\d+$/.test(query)
  pages.forEach((p,i) => {
    const terms = p.words.map(w => normalized(w[4]))
    const starts = []
    let text = ''
    for (const term of terms) {
      if (term && text) text += ' '
      starts.push(text.length)
      text += term
    }
    for (let a=0,n=0; (a=text.indexOf(query,a))!==-1; a+=query.length) {
      if (code && ((a && text[a-1]!==' ') || /\d/.test(text[a+query.length]||''))) continue
      while (n+1<starts.length && starts[n+1]<=a) n++
      let end=n
      while (end+1<starts.length && starts[end+1]<a+query.length) end++
      hits.push({i, words:p.words.slice(n,end+1)})
    }
  })
  return hits
}

export async function mountPDF(root, filename, signal) {
  if (signal?.aborted) return
  byRoot.get(root)?.abort()
  const life = new AbortController()
  byRoot.set(root,life)
  const abort = () => life.abort()
  signal?.addEventListener('abort',abort,{once:true})
  const on = (node,name,fn,opts={}) => node.addEventListener(name,fn,{...opts,signal:life.signal})
  root.classList.add('reader')
  let resize, watch, raf=0
  life.signal.addEventListener('abort',()=>{
    signal?.removeEventListener('abort',abort)
    resize?.disconnect()
    watch?.disconnect()
    cancelAnimationFrame(raf)
    if (byRoot.get(root)===life) {
      byRoot.delete(root)
      root.replaceChildren()
      root.classList.remove('reader')
    }
  },{once:true})
  const status = element('div','rd-status','Открываем документ…')
  status.setAttribute('role','status')
  root.replaceChildren(status)
  const id = files[filename]
  let data
  try {
    if (!Object.hasOwn(files,filename)) throw Error('Документ не найден')
    const response = await fetch(new URL('../data/previews/doc-'+id+'.json?v=a4ed7b89d59d',import.meta.url),{signal:life.signal,cache:'no-cache'})
    if (!response.ok) throw Error('Нет индекса')
    data = await response.json()
    if (!data?.pages?.length || data.file!==filename) throw Error('Нет страниц')
  } catch {
    if (life.signal.aborted) return
    status.textContent = 'Не удалось открыть документ.'
    const retry = element('button','','Повторить')
    retry.type='button'
    on(retry,'click',()=>mountPDF(root,filename,signal))
    status.append(retry)
    return
  }
  if (life.signal.aborted) return
  const {pages,version} = data
  const last = pages.length
  root.innerHTML =
    '<div class="rd-tools" role="group" aria-label="Просмотр документа">'+
      '<div class="rd-pages">'+btn('prev','Предыдущая страница')+
        '<input data-r="page" inputmode="numeric" maxlength="3" aria-label="Номер страницы" value="1">'+
        '<span class="rd-total">/ '+last+'</span>'+btn('next','Следующая страница')+
      '</div>'+
      '<div class="rd-zoom">'+btn('minus','Уменьшить')+
        '<button type="button" data-r="scale" title="Масштаб 100%" aria-label="Установить масштаб 100%">100%</button>'+
        btn('plus','Увеличить')+btn('fit','Показать страницу целиком')+
      '</div>'+
      '<div class="rd-actions">'+btn('find','Поиск по документу')+btn('links','Ссылки в документе')+'</div>'+
    '</div>'+
    '<div class="rd-search" hidden>'+icon('find')+
      '<input data-r="query" type="search" placeholder="Найти в документе" aria-label="Найти в документе" autocomplete="off" spellcheck="false">'+
      '<span data-r="found" role="status" aria-live="polite"></span>'+
      btn('before','Предыдущее совпадение','prev')+btn('after','Следующее совпадение','next')+btn('clear','Закрыть поиск','close')+
    '</div>'+
    '<div class="rd-area">'+
      '<div class="rd-scroll" tabindex="0" aria-label="Страницы документа"><div class="rd-stack"></div></div>'+
      '<aside class="rd-drawer" aria-label="Ссылки документа" hidden>'+
        '<header><strong>Ссылки</strong>'+btn('hideLinks','Закрыть ссылки','close')+'</header>'+
        '<div class="rd-list"></div>'+
      '</aside>'+
    '</div>'
  const get = s => root.querySelector(s)
  const controls = Object.fromEntries([...root.querySelectorAll('[data-r]')].map(el=>[el.dataset.r,el]))
  const {prev,next,page,minus,plus,scale,fit,find,query,found,before,after,clear,links,hideLinks}=controls
  const scroll=get('.rd-scroll'), stack=get('.rd-stack'), drawer=get('.rd-drawer')
  const search = get('.rd-search'), list=get('.rd-list')
  find.setAttribute('aria-expanded','false')
  links.setAttribute('aria-expanded','false')
  let current=0, zoom=1, mode='width', width=0, panelWidth=0, panelHeight=0
  let hits=[], selected=-1
  const sheets=[], visible=new Set()
  const nominal = pages[0].ratio>1 ? 1122.56 : 793.7
  const byPage = pages.map(()=>[])
  const byLink = new Map()

  function showPage(i) {
    current = clamp(i,0,last-1)
    if (!page.matches(':focus')) page.value = current+1
    prev.disabled=current===0
    next.disabled=current===last-1
  }
  function jump(i,offset=0) {
    const n=clamp(i,0,last-1), sheet=sheets[n]
    showPage(n)
    page.value=n+1
    scroll.scrollTop=sheet.offsetTop-10+(offset/10000)*sheet.offsetHeight
    scroll.scrollLeft=Math.max(0,(scroll.scrollWidth-scroll.clientWidth)/2)
  }
  function linkNode([x,y,w,h,href,label,offset],compact) {
    const external = typeof href==='string'
    if (external && !/^https?:\/\//i.test(href)) return
    const text=label.replaceAll('↗','').trim()
    const el=element(external?'a':'button',compact?'rd-link':'rd-hot')
    if (external) {
      el.href=href
      el.target='_blank'
      el.rel='noopener noreferrer'
    } else {
      el.type='button'
      on(el,'click',()=>{
        setLinks(false)
        jump(href-1,offset)
        scroll.focus({preventScroll:true})
      })
    }
    const desc = external ? text+' · открыть в новой вкладке' : text+' · страница '+href
    el.setAttribute('aria-label',desc)
    el.title=desc
    if (compact) {
      el.append(element('span','',text))
      if (external) el.insertAdjacentHTML('beforeend',icon('arrow'))
      else el.append(element('small','','стр. '+href))
    } else el.style.cssText=bounds([x,y,w,h])
    return el
  }
  pages.forEach((p,i) => {
    const sheet=element('section','rd-sheet')
    sheet.style.aspectRatio=p.ratio
    sheet.dataset.n=i
    sheet.dataset.label='Страница '+(i+1)
    sheet.setAttribute('aria-label','Страница '+(i+1)+' из '+last)
    const img=element('img','rd-image')
    img.alt=''
    img.draggable=false
    img.decoding='async'
    const words=element('p','rd-access',p.words.map(w=>w[4]).join(' '))
    const markings=element('div','rd-matches')
    markings.setAttribute('aria-hidden','true')
    sheet.append(img,words,markings)
    const retry=element('button','rd-reload','Загрузить страницу ещё раз')
    retry.type='button'
    retry.hidden=true
    on(img,'error',()=>{ if (img.hasAttribute('src')) retry.hidden=false })
    on(img,'load',()=>{ retry.hidden=true })
    on(retry,'click',()=>{
      retry.hidden=true
      img.src=img.src
    })
    sheet.append(retry)
    const direct=p.links.filter(entry=>typeof entry[4]==='string')
    if (direct.length) {
      const section=element('details')
      section.append(element('summary','','Страница '+(i+1)+' · '+direct.length))
      for (const item of direct) {
        const a=linkNode(item,true)
        if (a) section.append(a)
      }
      list.append(section)
      byLink.set(i,section)
    }
    for (const item of p.links) {
      const a=linkNode(item,false)
      if (a) sheet.append(a)
    }
    sheets.push(sheet)
    stack.append(sheet)
  })
  links.disabled=byLink.size===0
  const reportScale = () => {
    scale.textContent = Math.round(zoom*100)+'%'
    minus.disabled=zoom<=.151
    plus.disabled=zoom>=3.99
    const whole=mode==='fit'
    fit.title=whole?'По ширине':'Показать страницу целиком'
    fit.setAttribute('aria-label',fit.title)
    fit.innerHTML=icon(whole?'width':'fit')
  }
  function size(kind,amount=zoom,point) {
    const client=scroll.clientWidth, high=scroll.clientHeight
    if (!client||!high) return
    const at=point||{x:client/2,y:high/2}
    const old=sheets[current]
    const x=width ? (scroll.scrollLeft+at.x-old.offsetLeft)/width : .5
    const y=width ? (scroll.scrollTop+at.y-old.offsetTop)/old.offsetHeight : 0
    mode=kind
    const fitW=(client-24)/nominal
    const fitH=(high-24)*pages[0].ratio/nominal
    zoom=clamp(kind==='fit'?Math.min(fitH,fitW):kind==='width'?Math.min(1.25,fitW):amount,.15,4)
    width=Math.round(zoom*nominal)
    stack.style.setProperty('--page-width',width+'px')
    stack.style.paddingBottom=Math.max(12,high-width/pages[last-1].ratio-10)+'px'
    scroll.classList.toggle('rd-pan',width>client-24)
    if (!panelWidth || kind==='fit') jump(current)
    else {
      scroll.scrollLeft=old.offsetLeft+x*width-at.x
      scroll.scrollTop=old.offsetTop+y*old.offsetHeight-at.y
    }
    panelWidth=client
    panelHeight=high
    reportScale()
  }
  function updatePage() {
    raf=0
    const top=scroll.scrollTop+scroll.clientHeight*.34
    let n=0
    while (n<last-1 && sheets[n+1].offsetTop<=top) n++
    if (scroll.scrollTop+scroll.clientHeight>=scroll.scrollHeight-2) n=last-1
    showPage(n)
  }
  function drawMarks(i) {
    const fragment=document.createDocumentFragment()
    for (const n of byPage[i]) {
      for (const word of hits[n].words) {
        const mark=element('mark',n===selected?'is-current':'')
        mark.style.cssText=bounds(word)
        fragment.append(mark)
      }
    }
    sheets[i].querySelector('.rd-matches').replaceChildren(fragment)
  }
  function load(i,needed) {
    const img=sheets[i].firstElementChild
    if (needed) {
      visible.add(i)
      if (!img.hasAttribute('src')) img.src=new URL('../data/previews/doc-'+id+'-'+pad(i+1)+'.webp?v='+version,import.meta.url).href
      drawMarks(i)
    } else if (visible.delete(i)) {
      img.removeAttribute('src')
      sheets[i].querySelector('.rd-matches').replaceChildren()
    }
  }
  watch=new IntersectionObserver(entries=>{
    if (life.signal.aborted) return
    for (const entry of entries) load(Number(entry.target.dataset.n),entry.isIntersecting)
  },{root:scroll,rootMargin:'80% 0px'})
  sheets.forEach(s=>watch.observe(s))
  resize=new ResizeObserver(()=>{
    if (scroll.clientWidth!==panelWidth||scroll.clientHeight!==panelHeight) size(mode)
  })
  resize.observe(scroll)
  on(scroll,'scroll',()=>{if (!raf) raf=requestAnimationFrame(updatePage)},{passive:true})
  function setLinks(open) {
    drawer.hidden=!open
    links.setAttribute('aria-expanded',String(open))
    if (!open) return
    const active=byLink.get(current)||[...byLink.values()][0]
    for (const block of byLink.values()) block.open=block===active
    list.scrollTop=active.offsetTop
    hideLinks.focus({preventScroll:true})
  }
  function result(n) {
    selected=hits.length ? (n+hits.length)%hits.length : -1
    before.disabled=after.disabled=!hits.length
    found.textContent=hits.length ? (selected+1)+' / '+hits.length : query.value.trim()?'Не найдено':''
    for (const i of visible) drawMarks(i)
    const hit=hits[selected]
    if (!hit) return
    const sheet=sheets[hit.i]
    const [x,y,w,h]=hit.words[0]
    showPage(hit.i)
    scroll.scrollTop=sheet.offsetTop+(y+h/2)/10000*sheet.offsetHeight-scroll.clientHeight*.38
    scroll.scrollLeft=sheet.offsetLeft+(x+w/2)/10000*sheet.offsetWidth-scroll.clientWidth*.5
  }
  function searchValue() {
    hits=matches(pages,query.value)
    byPage.forEach(row=>{row.length=0})
    hits.forEach((hit,n)=>byPage[hit.i].push(n))
    result(0)
  }
  function setSearch(open) {
    search.hidden=!open
    find.setAttribute('aria-expanded',String(open))
    if (open) {
      setLinks(false)
      query.focus()
      query.select()
    } else {
      query.value=''
      searchValue()
      find.focus()
    }
  }
  function changePage() {
    const n=Number(page.value)
    if (Number.isInteger(n)&&n>0) jump(n-1)
    else page.value=current+1
  }
  on(page,'focus',()=>page.select())
  on(page,'change',changePage)
  on(prev,'click',()=>jump(current-1))
  on(next,'click',()=>jump(current+1))
  on(minus,'click',()=>size('manual',zoom/1.25))
  on(plus,'click',()=>size('manual',zoom*1.25))
  on(scale,'click',()=>size('manual',1))
  on(fit,'click',()=>size(mode==='fit'?'width':'fit'))
  on(find,'click',()=>setSearch(search.hidden))
  on(query,'input',searchValue)
  on(before,'click',()=>result(selected-1))
  on(after,'click',()=>result(selected+1))
  on(clear,'click',()=>setSearch(false))
  on(links,'click',()=>setLinks(drawer.hidden))
  on(hideLinks,'click',()=>{setLinks(false);links.focus()})
  let drag
  on(scroll,'pointerdown',e=>{
    setLinks(false)
    if (e.pointerType!=='mouse'||e.button!==0||e.target.closest('a,button')||!scroll.classList.contains('rd-pan')) return
    drag={x:e.clientX,y:e.clientY,sx:scroll.scrollLeft,sy:scroll.scrollTop}
    scroll.setPointerCapture(e.pointerId)
    scroll.classList.add('rd-drag')
  })
  on(scroll,'pointermove',e=>{
    if (!drag || !scroll.hasPointerCapture(e.pointerId)) return
    scroll.scrollLeft=drag.sx+drag.x-e.clientX
    scroll.scrollTop=drag.sy+drag.y-e.clientY
  })
  on(scroll,'lostpointercapture',()=>{
    scroll.classList.remove('rd-drag')
    drag=null
  })
  on(root,'keydown',event=>{
    if (event.key==='Escape') {
      if (!drawer.hidden) {setLinks(false);links.focus()}
      else if (!search.hidden) setSearch(false)
      else if (event.target===page) {page.value=current+1;scroll.focus()}
      else return
      event.preventDefault()
      event.stopPropagation()
      return
    }
    event.stopPropagation()
    if (event.target===page && event.key==='Enter') {
      event.preventDefault()
      changePage()
      scroll.focus({preventScroll:true})
    }
    if (event.target===query && event.key==='Enter') {
      event.preventDefault()
      result(selected+(event.shiftKey?-1:1))
    }
    if (event.target.matches('input') || !drawer.hidden) return
    if (event.key==='PageDown'||event.key==='ArrowRight') jump(current+1)
    else if (event.key==='PageUp'||event.key==='ArrowLeft') jump(current-1)
    else if (event.key==='Home') jump(0)
    else if (event.key==='End') jump(last-1)
    else if (event.key==='+'||event.key==='=') size('manual',zoom*1.25)
    else if (event.key==='-') size('manual',zoom/1.25)
    else if (event.key==='0') size('width')
    else return
    event.preventDefault()
  })
  on(document,'keydown',e=>{
    const hot=(e.ctrlKey||e.metaKey)&&e.code==='KeyF'
    if ((!hot&&e.key!=='F3')||!root.getClientRects().length) return
    e.preventDefault()
    e.stopPropagation()
    if (hot || search.hidden) setSearch(true)
    else result(selected+(e.shiftKey?-1:1))
  },{capture:true})
  const coords=(x,y)=>{
    const b=scroll.getBoundingClientRect()
    return {x:x-b.left,y:y-b.top}
  }
  on(scroll,'wheel',e=>{
    if (!e.ctrlKey&&!e.metaKey) return
    e.preventDefault()
    size('manual',zoom*Math.exp(-e.deltaY*.005),coords(e.clientX,e.clientY))
  },{passive:false})
  on(scroll,'dblclick',e=>{
    if (e.target.closest('a,button')) return
    if (mode==='manual') size('width')
    else size('manual',zoom*2,coords(e.clientX,e.clientY))
  })
  let pinch
  const touches = e => {
    const [a,b]=e.touches
    return {span:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),at:coords((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2)}
  }
  on(scroll,'touchstart',e=>{
    if (e.touches.length===2) pinch={...touches(e),zoom}
  },{passive:true})
  on(scroll,'touchmove',e=>{
    if (!pinch||e.touches.length!==2) return
    e.preventDefault()
    size('manual',pinch.zoom*touches(e).span/pinch.span,pinch.at)
  },{passive:false})
  on(scroll,'touchend',()=>{pinch=null})
  on(scroll,'touchcancel',()=>{pinch=null})
  size('width')
  showPage(0)
  result(0)
  load(0,true)
}

