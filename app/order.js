import {assetURL} from './paths.js?v=a4ed7b89d59d'
import { readEdits, saveEdits, setPriceEdit, priceRows, priceSummary, isEstimated, sceneTarget } from './prices.js?v=a4ed7b89d59d'

const format = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3})
const money = value => value == null ? 'По запросу' : format.format(value) + ' ₽'
const url = file => new URL(assetURL(file))
const textMatch = text => text.toLocaleLowerCase('ru').replaceAll('ё','е').replace(/\s+/g,' ').trim()
const groups = ['Гарнитур','Работы по гарнитуру','Техника','Столешница','Мойка и смеситель','Подсветка','Утварь']

function element(tag, text) {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  return node
}

async function getData(file, signal) {
  const response = await fetch(url(file),{ signal })
  if (!response.ok) throw Error(file)
  return response.json()
}

function renderLine(row, canFocus, checked) {
  const tr = element('tr')
  tr.dataset.key = row.key
  const [desc, source, qty, price, cost] = Array.from({length:5},()=>element('td'))
  const title = (row.guest ? 'Дополнительно · ' : '') + row.name
  const section = row.guest ? '12 мест' : row.kitchenGroup || row.zone
  desc.append(element('span',section+' · '+row.type),element('strong',title),element('p',row.spec),element('small',row.note))
  const target = canFocus && sceneTarget(row)
  if (target) {
    const focus = element('button','Показать в 3D')
    focus.dataset.target = target
    focus.setAttribute('aria-label','Показать в 3D · '+title)
    desc.append(focus)
  }
  const link = element('a',row.seller)
  link.href = row.url
  link.rel = 'noopener noreferrer'
  link.target = '_blank'
  source.append(link,element('small',row.delivery))
  for (const [name,node] of [['qty',qty],['price',price]]) {
    const field = element('input')
    field.type = 'number'
    field.dataset.field = name
    field.min = '0'
    field.max = '99999999'
    field.step = name === 'qty' ? '.001' : '.01'
    field.inputMode = 'decimal'
    field.value = row[name] ?? ''
    field.placeholder = name === 'qty' ? String(row.originalQty) : 'Запрос'
    field.setAttribute('aria-label',(name === 'qty' ? 'Количество · ' : 'Цена · ')+title)
    field.classList.toggle('custom',row[name] !== (name === 'qty' ? row.originalQty : row.originalPrice))
    node.append(field)
  }
  qty.append(element('small',row.unit))
  const note = element('small')
  note.className = 'price-note'
  price.append(note)
  const output = element('output')
  const pick = element('input')
  pick.type = 'checkbox'
  pick.checked = checked
  pick.setAttribute('aria-label','В запрос · '+title)
  const label = element('label')
  label.className = 'pick'
  label.append(pick,'В запрос')
  cost.append(output,label)
  tr.append(desc,source,qty,price,cost)
  updateLine(tr,row)
  return tr
}

function updateLine(tr,row) {
  const output = tr.querySelector('output')
  const estimate = isEstimated(row)
  tr.classList.toggle('estimate', estimate)
  const note = tr.querySelector('.price-note')
  note.textContent = estimate ? 'Ориентир' : row.price == null || !row.qty || row.price === row.originalPrice ? '' : 'Своя цена'
  note.hidden = !note.textContent
  output.textContent = row.total == null ? 'По запросу' : (estimate ? '≈ ' : '') + format.format(row.total)
  output.classList.toggle('open',row.total == null)
  tr.querySelector('.pick input').disabled = row.qty === 0
  tr.classList.toggle('excluded',row.qty === 0)
}

function quoteText(rows, seats, decor) {
  const material = decor === 'H3710' ? 'Орех Карини натуральный H3710 ST12' : 'Орех Линкольн H1714 ST19'
  const intro = ['Добрый день! Прошу рассчитать заказ для летней кухни в Анапе.']
  if (rows.some(row=>groups.slice(0,2).includes(row.kitchenGroup))) intro.push('Ряд 4800 мм, включая 650 мм под отдельный холодильник. Крыло 675 мм. Фасады EGGER '+material+', корпус из белого ЛДСП.')
  if (rows.some(row=>row.zone === 'Столовая' && /^(Стол |Доплата за раздвижной стол)/.test(row.baseName))) {
    intro.push('Столовая на '+seats+' мест.')
  }
  const lines = rows.map(row=>{
    const price = row.price == null ? 'Цена по запросу.' : 'Ориентир за единицу '+money(row.price)+'.'
    return [(row.guest ? 'Дополнительно · ' : '')+row.name+', '+format.format(row.qty)+' '+row.unit,
      row.spec, price].join('\n')
  })
  return [intro.join(' '),...lines,'Укажите, пожалуйста, цены, наличие, сроки и отдельно доставку в Анапу. Если нужны замер и монтаж, посчитайте их отдельно. Для замены приложите фото, артикул и размеры.'].join('\n\n')
}

export async function mountOrder(root, args = new URLSearchParams(), events = {}) {
  const $ = selector => root.querySelector(selector)
  const params = new URLSearchParams(args)
  const embedded = root !== document
  const {signal} = events
  const on = (node,type,listener) => node.addEventListener(type,listener,{signal})
  const home = $('.home')
  const orders = $('#orders'), status = $('#status'), draft = $('#draft')
  const zone = $('#zone'), seller = $('#seller'), search = $('#search'), unknown = $('#unknown'), body = $('#rows')
  const estimated = $('#estimated'), estimateLink = $('#estimateLink')
  const seats = '12'
  const kitchen = params.get('kitchen') === '38' ? '38' : '48'
  let decor = params.get('decor')?.toUpperCase() === 'H3710' ? 'H3710' : 'H1714'
  let group = params.get('group') || ''
  if (![...groups,'guests','kitchen','furniture'].includes(group) || group==='guests' && seats!=='12') group = ''
  const picked = new Set()
  const edits = readEdits()
  let storageOK = true, quoteVersion = 0
  let records, guests, all, filtered = [], index
  params.set('kitchen',kitchen)
  params.set('seats',seats)
  params.set('decor',decor)
  const fullURL = target => url(target).href + '?' + params.toString()
  $('#short').hidden = kitchen !== '38'
  $('#guest').hidden = seats !== '12'
  home.href = fullURL('./')
  if (embedded && events.close) on(home,'click',event=>{ event.preventDefault(); events.close() })
  if (embedded && events.show) on($('#cutting'),'click',event=>{
    event.preventDefault()
    events.show('cutting',new URLSearchParams(params))
  })
  $('#cutting').href = fullURL('cutting.html')
  const basis = $('#basis')
  basis.href = url('materials.html').href + '?file=budget&kitchen=' + kitchen
  if (embedded && events.show) on(basis,'click',event=>{
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    events.show('materials',{file:'budget',kitchen})
  })
  if (!embedded) on($('#print'),'click',event=>{ event.preventDefault(); window.print() })
  try {
    records=await getData('items.json',signal)
    if (!Array.isArray(records) || !records.length) throw Error('Нет данных')
  } catch {
    if (signal?.aborted) return
    $('#total').textContent = 'Нет данных'
    $('#failure').hidden = false
    $('#failure').textContent = 'Не удалось открыть смету. Повторите попытку через минуту или скачайте исходный Excel.'
    return
  }
  if (signal?.aborted) return
  const hasTarget = embedded && typeof events.focus === 'function'
  function stock() {
    all = priceRows(records,guests,params,edits)
    index = new Map(all.map(row=>[row.key,row]))
  }
  function menu(node,key,selected) {
    const names = [...new Set(all.map(row=>row[key]))].sort((a,b)=>a.localeCompare(b,'ru'))
    node.options.length = 1
    for (const name of names) node.add(new Option(name,name))
    if (names.includes(selected)) node.value = selected
  }
  function applyParams() {
    for (const [k,v] of Object.entries({zone:zone.value,seller:seller.value,q:search.value.trim(),unknown:unknown.checked?'1':'',estimated:estimated.checked?'1':'',group})) {
      if (v) params.set(k,v)
      else params.delete(k)
    }
    $('#cutting').href = fullURL('cutting.html')
    home.href = url('./').href+'?'+new URLSearchParams({kitchen,seats,decor})
    if (embedded) $('#print').href = fullURL('order.html')+'&print=1'
    else if (location.protocol.startsWith('http')) history.replaceState(history.state,'','?'+params.toString())
  }
  const matchesGroup = (row,mode) => mode==='guests' ? row.zone==='Столовая' :
    mode==='kitchen' ? !!row.kitchenGroup : mode==='furniture' ? groups.slice(0,2).includes(row.kitchenGroup) :
    mode ? row.kitchenGroup===mode : true
  const nameOf = mode => ({guests:'Столовая на 12 мест',kitchen:'Вся кухня',furniture:'Гарнитур с работами'})[mode] || mode
  const groupRows = (mode, source=all) => source.filter(row=>matchesGroup(row,mode))
  const totals = section => priceSummary(groupRows(section))
  const amount = stats => money(stats.total)
  const selected = () => filtered.filter(row=>row.qty>0 && (!picked.size || picked.has(row.key)))
  function resetMessage() {
    quoteVersion++
    draft.hidden = true
    draft.value = ''
    status.textContent = storageOK ? '' : 'Браузер не сохранил правки. Распечатайте результат до закрытия окна.'
  }
  function updateSelection() {
    const selectedRows = selected()
    const usable = selectedRows.length
    $('#quote').disabled = !usable
    $('#quote').textContent = 'Скопировать запрос' + (usable?' ('+usable+')':'')
    $('#unpick').hidden = !picked.size
    const target = priceSummary(picked.size ? selectedRows : filtered)
    const count = picked.size ? 'Отмечено '+usable+' из '+filtered.length : filtered.length+' из '+all.length
    $('#count').textContent = count + (target.count ? ' · '+amount(target) : '') +
      (target.missing>0 && target.total!=null ? ' · без цены '+target.missing : '')
  }
  function summary() {
    const stats = priceSummary(all)
    $('#caption').textContent = stats.missing ? 'По заполненным строкам' : 'Итого под ключ'
    $('#total').textContent = amount(stats)
    $('#missing').hidden = !stats.missing
    $('#missing').textContent = 'Без цены ' + stats.missing + ' из ' + stats.count
    $('#reserve').hidden = stats.withReserve == null
    $('#reserve').textContent = 'С запасом 10% · ' + money(stats.withReserve)
    unknown.parentElement.hidden = !stats.missing && !unknown.checked
    estimateLink.hidden = !stats.estimates
    estimateLink.textContent = 'Ориентировочно · ' + stats.estimates + ' из ' + stats.count + ' · ' + money(stats.estimatedTotal)
    estimateLink.setAttribute('aria-label','Показать все ориентировочные цены. ' + estimateLink.textContent)
    $('#configuration').textContent = 'Расчёт для ряда 4,8 м · '+seats+' мест · EGGER '+
      (decor==='H1714'?'H1714 ST19, Орех Линкольн':'H3710 ST12, Орех Карини натуральный')
    const cabinet = totals('furniture'), kitchenSum = totals('kitchen')
    $('#furniture').textContent = amount(cabinet)
    $('#kitchenTotal').textContent = amount(kitchenSum)
    const otherArgs = new URLSearchParams(params)
    const alternative = decor==='H1714' ? 'H3710' : 'H1714'
    otherArgs.set('decor',alternative)
    const other = priceRows(records,guests,otherArgs,edits)
    const currentMaterials = priceSummary(all.filter(row=>row.altName))
    const otherMaterials = priceSummary(other.filter(row=>row.altName))
    const otherTitle = alternative==='H3710'?'Карини':'Линкольн'
    const delta = Math.round((otherMaterials.total-currentMaterials.total)*100)/100
    $('#comparison').textContent = currentMaterials.missing || otherMaterials.missing
      ? 'Для сравнения нужны цены всех листов и кромок.'
      : delta===0 ? 'Цена листов и кромок одинакова.'
      : otherTitle + (delta>0?' дороже на ':' дешевле на ')+money(Math.abs(delta))+' по листам и кромкам.'
    for (const key of groups) {
      const item = totals(key)
      const line = [...$('#breakdown').children].find(child=>child.dataset.group===key)
      line.querySelector('output').textContent = amount(item)
      line.querySelector('small').textContent = item.missing ? 'Без цены '+item.missing : item.estimates ? '≈ '+item.estimates+' поз.' : ''
      line.setAttribute('aria-pressed',String(key===group))
    }
    if (seats==='12') {
      const extra = totals('guests')
      $('#guest').textContent = 'Столовая на 12 мест · '+amount(extra)+(extra.missing?' · уточнить '+extra.missing:'')
    }
    const filters = [nameOf(group),zone.value,seller.value,estimated.checked?'Ориентировочные цены':'',unknown.checked?'Без цены':''].filter(Boolean)
    $('#part').textContent = filters.join(' · ') || (search.value.trim() ? 'Результаты поиска' : 'Все позиции')
    $('#none').hidden = !!filtered.length
    $('#restore').disabled = !Object.keys(edits).length
    updateSelection()
  }
  function filter() {
    const words = textMatch(search.value).split(' ').filter(Boolean)
    filtered = all.filter(row=>{
      if (estimated.checked && !isEstimated(row)) return false
      if (!matchesGroup(row,group) || (zone.value && row.zone!==zone.value) ||
          (seller.value && row.seller!==seller.value) || (unknown.checked && row.total!=null)) return false
      if (!words.length) return true
      const haystack = textMatch([row.name,row.baseName,row.altName,row.seller,row.zone,row.spec,row.note,row.kitchenGroup,row.type,row.delivery].join(' '))
      return words.every(word=>haystack.includes(word))
    })
    const shown = new Set(filtered.map(row=>row.key))
    for (const key of picked) if (!shown.has(key)) picked.delete(key)
    body.replaceChildren(...filtered.map(row=>renderLine(row,hasTarget,picked.has(row.key))))
    for (const node of root.querySelectorAll('[data-zone]')) node.setAttribute('aria-pressed',String(node.dataset.zone===zone.value))
    for (const node of root.querySelectorAll('[data-decor]')) node.setAttribute('aria-pressed',String(node.dataset.decor===decor))
    $('#guest').setAttribute('aria-pressed',String(group==='guests'))
    applyParams()
    resetMessage()
    summary()
  }
  function choose(next='',section='',onlyEstimates=false) {
    group = next
    zone.value = section
    seller.value = search.value = ''
    unknown.checked = false
    estimated.checked = onlyEstimates
    picked.clear()
    filter()
  }
  function persist(key) {
    storageOK = saveEdits(edits)
    stock()
    filtered = filtered.map(row=>index.get(row.key))
    resetMessage()
    events.change?.({key,edits,rows:all})
  }
  for (const key of groups) {
    const button = element('button')
    button.dataset.group = key
    button.append(element('span',key),element('small'),element('output'))
    on(button,'click',()=>choose(group===key?'':key))
    $('#breakdown').append(button)
  }
  for (const node of root.querySelectorAll('[data-zone]')) {
    on(node,'click',()=>choose('',zone.value===node.dataset.zone?'':node.dataset.zone))
  }
  for (const node of root.querySelectorAll('[data-decor]')) {
    on(node,'click',()=>{
      if (node.dataset.decor===decor) return
      decor = node.dataset.decor
      params.set('decor',decor)
      stock()
      menu(seller,'seller',seller.value)
      filter()
    })
  }
  on($('#guest'),'click',()=>choose(group==='guests'?'':'guests'))
  on(zone,'change',()=>{ group='';filter() })
  on(seller,'change',filter)
  on(unknown,'change',()=>{ if (unknown.checked) estimated.checked=false; filter() })
  on(estimated,'change',()=>{ if (estimated.checked) unknown.checked=false; filter() })
  on(estimateLink,'click',()=>{
    choose('','',true)
    estimated.focus({preventScroll:true})
    $('.filter').scrollIntoView({block:'start'})
  })
  on(search,'input',filter)
  on($('#clear'),'click',()=>choose())
  on($('#unpick'),'click',()=>{picked.clear();filter()})
  on($('#top'),'click',()=>{zone.focus({preventScroll:true});$('.filter').scrollIntoView({block:'start'})})
  on(body,'click',event=>{
    const target = event.target.closest('[data-target]')
    if (target) events.focus?.(target.dataset.target)
  })
  on(body,'input',event=>{
    const field = event.target
    if (!field.matches('input')) return
    const tr = field.closest('tr'), row = index.get(tr.dataset.key)
    if (field.type==='checkbox') {
      if (field.checked) picked.add(row.key)
      else picked.delete(row.key)
      resetMessage()
      updateSelection()
      return
    }
    if (!field.validity.valid) return
    const name = field.dataset.field
    const value = field.value==='' ? (name==='qty'?row.originalQty:null) : field.valueAsNumber
    if (!setPriceEdit(edits,row,name,value)) return
    field.classList.toggle('custom',value !== (name==='qty'?row.originalQty:row.originalPrice))
    if (name==='qty' && value===0) {
      picked.delete(row.key)
      tr.querySelector('.pick input').checked=false
    }
    persist(row.key)
    updateLine(tr,index.get(row.key))
    summary()
  })
  on(body,'focusout',event=>{
    const field = event.target
    if (!field.matches('input[data-field]')) return
    const row = index.get(field.closest('tr').dataset.key)
    if (!field.validity.valid) status.textContent = 'Значение не принято. Укажите неотрицательное число, для цены допустимы копейки.'
    field.value = row[field.dataset.field] ?? ''
    if ((unknown.checked && row.total!=null) || (estimated.checked && !isEstimated(row))) filter()
  })
  on($('#restore'),'click',()=>{
    if (!confirm('Вернуть исходные цены и количество для всех разделов, обоих декоров и столовой?')) return
    for (const key of Object.keys(edits)) delete edits[key]
    persist(null)
    filter()
  })
  on($('#quote'),'click',async()=>{
    const rows = selected()
    if (!rows.length) return
    const msg = quoteText(rows,seats,decor)
    const request = ++quoteVersion
    try {
      await navigator.clipboard.writeText(msg)
      if (signal?.aborted || request!==quoteVersion) return
      draft.hidden = true
      status.textContent = 'Запрос скопирован. Вставьте его в сообщение продавцу.'
    } catch {
      if (signal?.aborted || request!==quoteVersion) return
      status.textContent = 'Выделенный текст можно скопировать вручную.'
      draft.value = msg
      draft.hidden = false
      draft.focus()
      draft.select()
    }
  })
  stock()
  menu(zone,'zone',params.get('zone'))
  menu(seller,'seller',params.get('seller'))
  search.value = params.get('q') || ''
  estimated.checked = params.get('estimated')==='1'
  unknown.checked = !estimated.checked && params.get('unknown')==='1'
  const print = params.get('print')==='1'
  params.delete('print')
  orders.hidden = false
  filter()
  if (!embedded && print) window.print()
}

if (typeof document!=='undefined' && document.querySelector('#rows')) {
  await mountOrder(document,new URLSearchParams(location.search))
}
