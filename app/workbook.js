import {assetURL} from './paths.js?v=a4ed7b89d59d'
const node = (tag, cls, text) => {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text != null) el.textContent = text
  return el
}

const fold = text => text.toLocaleLowerCase('ru').replaceAll('ё','е').replace(/(\d)\s+(?=\d)/g,'$1').replace(/\s+/g,' ').trim()
const letter = i => String.fromCharCode(65+i)

function renderSheet(sheet, viewport) {
  const cells = new Map()
  const detailed = sheet.widths.length >= 14
  const widths = detailed ? [38,235,123,76,82,106,119,131,312,236,330,153,15,195,...(sheet.widths.length>14?[140]:[])] :
    sheet.widths.length === 8 ? [38,194,66,86,117,87,117,184] : [38,182,89,104,92,146]
  let table
  viewport.replaceChildren()
  viewport.setAttribute('aria-label',sheet.name)
  function register(el,row,col) {
    const ref = letter(col)+row.n
    el.dataset.cell = ref
    cells.set(ref,el)
  }
  for (const row of sheet.rows) {
    const {kind,values} = row
    if (kind==='head') {
      table = node('table',detailed ? 'bk-long' : '')
      table.setAttribute('aria-label',sheet.name+' · '+values[1])
      table.style.minWidth = widths.reduce((sum,w)=>sum+w,0)+'px'
      const columns = node('colgroup')
      widths.forEach((w,i)=>{
        const col = node('col')
        if (i!==1) col.style.width = w+'px'
        columns.append(col)
      })
      table.append(columns)
      viewport.append(table)
    } else if (kind!=='row' && kind!=='total') {
      const block = node(kind==='title'?'h2':kind==='section'?'h3':'p','bk-line bk-'+kind)
      values.forEach((text,i)=>{
        if (!text) return
        const part = node('span',i===0?'bk-marker':'',text)
        if (i===0) part.setAttribute('aria-hidden','true')
        register(part,row,i)
        block.append(part)
      })
      viewport.append(block)
      continue
    }
    const head = kind==='head'
    const line = node('tr','bk-'+kind)
    if (head) table.createTHead().append(line)
    else (table.tBodies[0] || table.createTBody()).append(line)
    values.forEach((text,i)=>{
      const cell = node(head || !i ? 'th' : 'td')
      if (head) cell.scope = 'col'
      else if (!i) cell.scope = 'row'
      register(cell,row,i)
      if (head) cell.append(node('span','bk-letter',letter(i)))
      if (!i) {
        cell.append(node('span','bk-index',row.n))
        if (text) cell.append(node('span','bk-marker',text))
      } else if (row.links?.[i]?.startsWith('https://')) {
        const link = node('a','',text)
        link.href = row.links[i]
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        cell.append(link)
      } else {
        cell.append(document.createTextNode(text))
      }
      if (text==='Ориентир') cell.classList.add('bk-estimated')
      if (row.numbers?.includes(i)) cell.classList.add('bk-num')
      if (!head && (text==='Уточнить' || text==='Нет цен')) cell.classList.add('bk-pending')
      if (detailed && !head && kind==='row' && (i===4 || i===5)) cell.classList.add('bk-input')
      line.append(cell)
    })
  }
  viewport.scrollTo(0,0)
  return cells
}

export async function mountBook(root,signal) {
  if (signal?.aborted) return
  root.classList.add('book')
  root.replaceChildren(node('p','bk-message','Открываем книгу…'))
  const on = (el,type,fn)=>el.addEventListener(type,fn,{signal})
  function button(text,label,action) {
    const btn = node('button','',text)
    btn.type = 'button'
    btn.setAttribute('aria-label',label)
    on(btn,'click',action)
    return btn
  }
  let sheets
  try {
    const response = await fetch(assetURL('workbook.json'),{signal})
    if (!response.ok) throw Error('workbook.json')
    sheets = (await response.json()).sheets
    if (!Array.isArray(sheets) || !sheets.length) throw Error('sheets')
  } catch {
    if (!signal?.aborted) {
      const message = node('p','bk-message','Не удалось открыть листы. Скачайте Excel или попробуйте ещё раз.')
      message.setAttribute('role','alert')
      root.replaceChildren(message)
    }
    return
  }
  if (signal?.aborted) return
  const tabs = node('nav','bk-tabs')
  tabs.setAttribute('aria-label','Листы книги')
  const tools = node('div','bk-tools')
  const search = node('input')
  search.type = 'search'
  search.placeholder = 'Поиск по всем листам'
  search.setAttribute('aria-label',search.placeholder)
  const count = node('span','bk-count')
  count.setAttribute('role','status')
  const prev = button('‹','Предыдущее совпадение',()=>move(-1))
  const next = button('›','Следующее совпадение',()=>move(1))
  const jumps = node('div','bk-jumps')
  const hint = node('p','bk-hint','Исходный Excel. Правки из сметы в браузере здесь не отображаются.')
  const viewport = node('div','bk-grid')
  viewport.tabIndex = 0
  viewport.setAttribute('role','region')
  const lookup = []
  let active = -1, cells, hits = [], pos = 0
  const offsets = new Map()
  sheets.forEach((sheet,id)=>{
    const tab = button(sheet.name,sheet.name,()=>{
      search.value = ''
      find()
      show(id)
    })
    tabs.append(tab)
    for (const row of sheet.rows) {
      row.values.forEach((value,i)=>{
        if (i && value) lookup.push({id,ref:letter(i)+row.n,text:fold(value)})
      })
    }
  })
  function reveal(cell,vertical) {
    if (!cell) return
    const frame = viewport.getBoundingClientRect()
    const box = cell.getBoundingClientRect()
    const x = viewport.scrollLeft+box.left-frame.left
    const y = viewport.scrollTop+box.top-frame.top
    const pinned = viewport.clientWidth > 660 ? 282 : 40
    const left = cell.closest('.bk-line') || cell.cellIndex===1 ? 0 : Math.max(0,x-pinned)
    const top = vertical ? y-Math.max(86,(viewport.clientHeight-box.height)/2) : viewport.scrollTop
    viewport.scrollTo(left,top)
  }
  function show(id) {
    if (active===id) return
    if (active!==-1) offsets.set(active,[viewport.scrollLeft,viewport.scrollTop])
    active = id
    const sheet = sheets[id]
    for (const [i,tab] of [...tabs.children].entries()) {
      tab.setAttribute('aria-pressed',String(i===id))
      if (i===id) tabs.scrollLeft = tab.offsetLeft-(tabs.clientWidth-tab.offsetWidth)/2
    }
    cells = renderSheet(sheet,viewport)
    jumps.replaceChildren()
    if (sheet.widths.length>6) {
      const long = sheet.widths.length>=14
      const header = sheet.rows.find(row=>row.kind==='head')
      const positions = long ? [['Позиции','B'],['Цены','F'],['Параметры','I'],['Продавцы','N']] :
        [['Состав','B'],['Сравнение','E'],['Ссылки','H']]
      for (const [title,col] of positions) {
        jumps.append(button(title,'К столбцу '+col+' · '+title,()=>{
          if (col==='B') viewport.scrollLeft=0
          else reveal(cells.get(col+header.n),false)
        }))
      }
    }
    viewport.scrollTo(...(offsets.get(id) || [0,0]))
  }
  function move(step) {
    cells?.get(hits[pos]?.ref)?.classList.remove('bk-hit')
    if (!hits.length) return
    pos = (pos+hits.length+step)%hits.length
    const target = hits[pos]
    show(target.id)
    const cell = cells.get(target.ref)
    cell.classList.add('bk-hit')
    count.textContent = (pos+1)+' / '+hits.length
    reveal(cell,true)
  }
  function find() {
    cells?.get(hits[pos]?.ref)?.classList.remove('bk-hit')
    const query = fold(search.value)
    hits = query ? lookup.filter(entry=>entry.text.includes(query)) : []
    prev.disabled = next.disabled = hits.length<2
    pos = Math.max(0,hits.findIndex(entry=>entry.id===active))
    count.textContent = query ? '0 / 0' : ''
    if (hits.length) move(0)
  }
  on(search,'input',find)
  on(search,'keydown',event=>{
    if (event.key==='Enter') {
      event.preventDefault()
      move(event.shiftKey?-1:1)
    }
  })
  tools.append(search,count,prev,next,jumps)
  root.replaceChildren(tabs,tools,viewport,hint)
  show(0)
  find()
}
