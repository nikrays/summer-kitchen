import {extended,guests,center,chairs as seatX,left,right} from './navigation.mjs?v=cfcf79076a56'
const xl=Math.round(left*1000),xr=Math.round(right*1000),xc=Math.round(center*1000),row=seatX.map(v=>Math.round(v*1000))
const delta=extended?1000:0
// Plan geometry uses millimetres. Conversion to the 3D scene happens at the boundary.
const paths = {
  space: 'M3 4v16M21 4v16M5 12h14M8 8l-4 4 4 4M16 8l4 4-4 4M9 3h6v2H9zM9 19h6v2H9z',
  dims: 'M3 4v16M21 4v16M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4',
  ruler: 'M2 15.5 15.5 2 22 8.5 8.5 22ZM6 11.5l3 3M9.5 8l2 2M13 4.5l3 3',
  minus: 'M5 12h14', plus: 'M5 12h14M12 5v14',
  fit: 'M3 9V4h5M16 4h5v5M3 15v5h5M16 20h5v-5'
}
function button(tool, name, label = false) {
  return `<button type="button" data-tool="${tool}" aria-label="${name}" title="${name}">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[tool]}"/></svg>${label ? `<span>${name}</span>` : ''}</button>`
}
const clamp = (n, min, max) => Math.max(min, Math.min(n, max))
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const mid = (a, b) => ({x:(a.x+b.x)/2, y:(a.y+b.y)/2})
const mm = n => String(Math.round(n)).replace(/(\d)(?=(\d{3})+$)/g, '$1\u202f')
const range = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('')
const ink = '#393932', oat = '#f9f5e9', timber = '#be9771', sofa = '#66816c'
const rect = (x,y,w,h,fill,r=0,stroke=ink,line=10) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" stroke="${stroke}" stroke-width="${line}" fill="${fill}"/>`
const circle = (cx,cy,r,fill,stroke=ink,line=10) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${line}"/>`
const path = (d,stroke=ink,line=10,fill='none') => `<path d="${d}" stroke="${stroke}" stroke-width="${line}" fill="${fill}"/>`
const label = (x,y,text,cls='',angle=0) =>
  `<text class="${cls}" transform="translate(${x} ${y}) rotate(${angle})" dy=".33em">${text}</text>`

function dimension(x, y, span, vertical=false, pass=false, cls='') {
  const color = pass ? '#a45e39' : '#544f44'
  return `<g class="${pass?'kp-pass':''} ${cls}" transform="translate(${x} ${y}) rotate(${vertical?-90:0})">
    ${path(`M0 -62v124M${span} -62v124M-36 0H${span+36}M-33 33l66 -66M${span-33} 33l66 -66`,color,9)}
    ${label(span/2,0,mm(span),pass?'kp-bold':'')}
  </g>`
}

function chairs(offset) {
  function chair(x, y, angle) {
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      ${rect(-222,-213,444,513,'#dbccb2',68)}
      ${rect(-192,-185,384,462,'none',53,'#aa987a',7)}
      ${path('M-240 -136Q-240 -250 -151 -260H151Q240 -250 240 -136L195 -133Q195 -208 142 -208H-142Q-195 -208 -195 -133Z',ink,10,'#946944')}
    </g>`
  }
  return range(row.length,i=>chair(row[i],1380-offset,0)+chair(row[i],2860+offset,180))
   +chair(xl-260-offset,2120,-90)+chair(xr+260+offset,2120,90)
}
function passages(offset) {
  return dimension(xr+520+offset,2120,6380-xr-offset,false,true)
    +dimension(row.at(-1),4020,900-offset,true,true)
    +dimension(row.at(-1)+240,1244-offset,5810-row.at(-1)-240,false,true,'kp-bench')
    +dimension(2080,1120-offset,1120-offset,true,true)
    +dimension(960,2120,xl-1480-offset,false,true)
}
function drawing() {
  const side = 5065/4
  return `<defs>
    <pattern id="kp-wall" width="54" height="54" patternUnits="userSpaceOnUse">
      ${rect(0,0,54,54,'#53564f',0,'none')}
      ${path('M-2 2l4 -4M0 54L54 0M52 56l4 -4','#75776c',8)}
    </pattern>
    <pattern id="kp-stone" width="1200" height="600" patternUnits="userSpaceOnUse">
      ${rect(0,0,1200,600,'#fbf9f2',0,'#e6e1d6',8)}
    </pattern>
    <pattern id="kp-wood" width="450" height="95" patternUnits="userSpaceOnUse">
      ${rect(0,0,450,95,'#966746',0,'none')}
      ${path('M0 0h450 M0 30q75 0 150 8t150 0t150 -8','#ad7950',5)}
    </pattern>
  </defs>
  ${rect(0,0,7800,4700,'url(#kp-stone)')}
  <g fill="url(#kp-wall)" stroke="${ink}" stroke-width="12">
    <path d="M630 0H0V4700H7800V570H8000V4900H-200V-200H630Z"/>
    <path d="M5695 -200H6370V0H6230V1200H7800V1320H6110V0H5695Z"/>
    <path d="M7170 0V-200H8000V70H7800V0Z"/>
  </g>
  ${rect(630,-170,5065,140,'#e3eeea')}
  ${range(4,i=>rect(630+side*i,-146+(i===1||i===2?50:0),side,43,'#fefdf9',0,ink,13))}
  ${path('M7800 70h200v500h-200zM7880 70v500m40 0V70')}
  ${path('M6370 -100V-900h42v800zM6370 -900A800 800 0 0 1 7170 -100','#635e54',10)}
  ${rect(6230,0,1570,1200,'#e8e8dd')}
  ${rect(6310,743,600,448,oat,55)}
  ${rect(6390,849,460,252,'#e5e1d7',110)}
  ${path('M6620 1155v-111',ink,33)}
  ${rect(7206,490,368,490,oat,184)}
  ${rect(7237,548,306,364,'#e5e1d7',150)}
  ${rect(7120,980,540,220,oat,26)}
  ${label(7015,241,'Санузел','kp-mid kp-bold')}
  ${label(7015,422,'1,88 м²','kp-mid kp-fine')}
  ${rect(5810,30,300,1280,timber,10)}
  ${path('M5810 665h300')}
  ${rect(0,20,540,980,timber,10)}
  ${path('M0 510h540M509 341v139m0 65v139')}
  ${label(260,510,'Шкаф','kp-detail',-90)}
  ${label(5955,670,'Обувница','kp-detail',-90)}
  ${circle(580,1120,96,'#daba79')}
  ${circle(580,1120,44,'#f5e6c8')}
  ${rect(40,1320,920,3300,'#526c58',66)}
  ${rect(815,3700,1045,920,'#526c58',68)}
  ${range(3,i=>rect(198,1472+i*741,747,730,sofa,62))}
  ${rect(198,3699,1647,758,sofa,62)}
  ${range(4,i=>rect(63,1465+i*749,207,746,'#829881',55))}
  ${path('M274 1330v120h655M274 4612v-130h652','#91a18c',20)}
  ${guests?'':` ${circle(1660,3000,300,'#cbac85')}
  ${circle(1660,3000,269,'none','#987855',8)}
  ${circle(1734,2904,83,oat)}
  ${path('M1464 2930l168 -26 23 181 -167 26Z',ink,8,'#f6f1e6')}`}
  ${extended?rect(1887,4340,1000,360,timber,16):rect(2100,4340,1640,360,timber,16)}
  ${path(extended?'M2387 4340v360':'M2645 4340v360m545 0v-360')}
  ${rect(extended?1430:2220,extended?4545:4627,1400,66,ink,17)}
  ${label(extended?2387:2920,4485,'ТВ','kp-bold')}
  <g id="kp-chairs">${chairs(0)}</g>
  ${rect(xl,1640,xr-xl,960,'url(#kp-wood)',56)}
  ${label(xc,1990,'Стол на 12 мест','kp-bold kp-reverse')}
  ${label(xc,2250,'3 100 × 960','kp-reverse')}
  ${rect(4000-delta,4060,3800+delta,640,'#dbccb2')}
  ${rect(5250-delta,4020,2550+delta,680,'#dbccb2')}
  ${rect(4000-delta,4050,545,545,'#646460',12)}
  ${path(extended?'M3013 4102h520M3320 4136h125M4250 4060v640':'M4013 4102h520M4320 4136h125')}
  ${rect(4650-delta,4060,600,640,'#ac8866')}
  ${rect(4688-delta,4100,524,88,ink,10)}
  ${path('M5250 4060v640M6050 4060v640M6650 4060v640M7150 4060v640')}
  ${rect(5460,4125,500,450,'#aaa99f',39)}
  ${rect(5485,4150,450,400,'#e3e5dd',31)}
  ${circle(5710,4410,33,'#929589')}
  ${path('M5710 4650v-170',ink,32)}
  ${rect(6755,4090,290,520,'#42443d',16)}
  ${circle(6897,4258,112,'none','#bbb7ac',10)}
  ${circle(6897,4495,89,'none','#bbb7ac',10)}
  ${label(4273-delta,4380,'Холод.','kp-detail kp-reverse')}
  ${label(4950-delta,4408,'Духовка','kp-detail kp-fine')}
  ${extended?label(4750,4408,'+1 000','kp-bold kp-detail'):''}
  ${label(6350,4380,'ПММ','kp-detail')}
  ${rect(7160,3345,640,675,'#dbccb2')}
  ${rect(6900,2570,900,775,'#d7b895')}
  ${circle(7296,2891,267,'#b99068')}
  ${circle(7296,2891,200,'#474740')}
  ${path('M7044 2891h52m400 0h52','#252624',44)}
  ${label(7296,2891,'Казан','kp-detail kp-reverse')}
  ${rect(6900,1320,900,1250,'#d7b895')}
  ${rect(7005,1435,660,1020,'#50483b')}
  ${range(12,i=>path(`M7015 ${1485+i*83}h637`,'#91816a',17))}
  ${rect(7202,1535,268,820,'#50483b',22,'none')}
  ${label(7335,1945,'Мангал','kp-bold kp-reverse',-90)}
  ${label(3660,310,'Общая комната · 34,43 м²','kp-mid kp-halo kp-area')}
  <g class="kp-dims">
    ${path('M0 4930v415M7800 4930v415M-240 0h-482M-240 4700h-482M630 -270v-416M5695 -270v-416','#999487',7)}
    ${dimension(0,5260,7800)}
    ${dimension(-642,4700,4700,true)}
    ${dimension(630,-586,5065)}
    <g id="kp-gaps">${passages(0)}</g>
    ${dimension(7160,3690,640,false,false,'kp-detail')}
    ${label(8445,5260,'мм','kp-mid kp-fine')}
  </g>`
}

const boundaries = [
  [0,0,7800,4700], [6110,0,7800,1320], [6230,0,7800,1200],
  [5810,30,6110,1310], [0,20,540,1000], [40,1320,960,4620],
  [960,3700,1860,4620], extended?[1887,4340,2887,4700]:[2100,4340,3740,4700], [xl,1640,xr,2600],
  [xl-520,1880,xl,2360], [xr,1880,xr+520,2360],
  [6900,1320,7800,2570], [6900,2570,7800,3345], [7160,3345,7800,4020],
  ...row.flatMap(x=>[[x-240,1120,x+240,1640],[x-240,2600,x+240,3120]]),
  ...[4000-delta,4650-delta,...(extended?[4250]:[]),5250,6050,6650,7150].map(x=>[x,x>=5250-delta?4020:4060,7800,4700])
]
function snap(p, origin, scale) {
  const threshold = Math.min(80, 10/scale)
  let x = p.x, y = p.y, dx = threshold, dy = threshold
  for(const [x1,y1,x2,y2] of boundaries) {
    if (p.y >= y1-threshold && p.y <= y2+threshold) {
      for (const side of [x1,x2]) {
        if (Math.abs(side-p.x)<dx) { x = side; dx = Math.abs(side-p.x) }
      }
    }
    if (p.x >= x1-threshold && p.x <= x2+threshold) {
      for (const side of [y1,y2]) {
        if (Math.abs(side-p.y)<dy) { y = side; dy = Math.abs(side-p.y) }
      }
    }
  }
  if (origin && distance(origin,p) > threshold*2) {
    if (Math.abs(p.x-origin.x)<threshold) x = origin.x
    if (Math.abs(p.y-origin.y)<threshold) y = origin.y
  }
  const v = {x:p.x-1660,y:p.y-3000}, r = Math.hypot(v.x,v.y)
  if (!guests&&Math.abs(r-300)<Math.min(dx,dy)) return {x:1660+300*v.x/r, y:3000+300*v.y/r}
  return {x,y}
}

export function initPlan(container, onWalk) {
  container.classList.add('k-plan')
  container.innerHTML = `<div class="k-plan__sheet" tabindex="0" role="group"
    aria-label="План летней кухни. Стрелки перемещают указатель, Enter выбирает точку.">
    <svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="План комнаты, 7,8 на 4,7 метра. За столом 12 мест, кухня, мангал, диван и санузел.">
      ${drawing()}
      <g id="kp-pos"></g><g id="kp-measure"></g><g id="kp-cross"></g>
    </svg></div>
    <div class="k-plan__toolbar">
      <div class="k-plan__cluster">${button('dims','Размеры',true)}${button('ruler','Линейка',true)}${button('space','Проходы',true)}</div>
      <div class="k-plan__cluster">${button('minus','Уменьшить')}${button('fit','Весь план')}${button('plus','Увеличить')}</div>
    </div>
    <div class="k-plan__space" hidden>
      <label for="chair-offset">Сдвиг стульев <output id="chair-distance" for="chair-offset"></output></label>
      <input type="range" id="chair-offset" aria-label="Отодвинуть стулья от стола, мм" min="0" max="600" step="50" value="400">
      <span id="chair-gaps" aria-live="polite"></span>
    </div>
    <div class="k-plan__hint" role="status" aria-live="polite"></div>`
  const get = selector => container.querySelector(selector)
  const sheet = get('.k-plan__sheet'), svg = sheet.firstElementChild
  const hint = get('.k-plan__hint'), measure = get('#kp-measure'), cursor = get('#kp-cross')
  const controls = Object.fromEntries([...container.querySelectorAll('[data-tool]')].map(b=>[b.dataset.tool,b]))
  const home = {x:3900, y:2220}
  let center = {...home}, zoom = 1, scale = 1, dims = true, ruler = false
  const capacity=get('.k-plan__space'), offset=get('#chair-offset')
  let comparing=false
  let first, last, keyPoint, marker, active = false
  const pointers = new Map()
  let start, dragged = false
  function status(error) {
    hint.toggleAttribute('data-warn', !!error)
    hint.textContent = error || (!ruler
      ? 'Нажмите на свободное место, чтобы встать там в 3D'
      : last ? `${mm(distance(first,last))} мм · Нажмите для нового замера`
      : first ? 'Укажите вторую точку' : 'Укажите начало отрезка')
  }
  function drawLine(end=last) {
    if (!first) { measure.innerHTML=''; return }
    const dot = p=>circle(p.x,p.y,5.5/scale,'#ae471f','#fffaf3',2/scale)
    if (!end) { measure.innerHTML=dot(first); return }
    const half = mid(first,end)
    const value = `${mm(distance(first,end))} мм`
    const width = value.length*8+22
    measure.innerHTML = path(`M${first.x} ${first.y}L${end.x} ${end.y}`,'#ae471f',2.4/scale)
      +dot(first)+dot(end)+`<g transform="translate(${half.x} ${half.y}) scale(${1/scale})">
      ${rect(-width/2,-44,width,28,'#8b381c',8,'none')}
      <text dy="-25" style="font-size:14px;font-weight:700;fill:white">${value}</text></g>`
  }
  function cross() {
    cursor.innerHTML = keyPoint ? `<g transform="translate(${keyPoint.x} ${keyPoint.y}) scale(${1/scale})">
        ${circle(0,0,7,'none','#a34522',2)}${path('M-12 0H12M0 -12V12','#a34522',1.5)}</g>` : ''
  }
  function render() {
    const w = sheet.clientWidth, h = sheet.clientHeight
    if (!active || !w || !h) return
    scale = Math.min(w/9640,h/6520)*zoom
    const viewW = w/scale, viewH = h/scale
    const shiftX = Math.max(0,4820-viewW/2), shiftY = Math.max(0,3260-viewH/2)
    center.x = clamp(center.x,home.x-shiftX,home.x+shiftX)
    center.y = clamp(center.y,home.y-shiftY,home.y+shiftY)
    svg.setAttribute('viewBox', `${center.x-viewW/2} ${center.y-viewH/2} ${viewW} ${viewH}`)
    sheet.toggleAttribute('data-small',scale<.079)
    sheet.toggleAttribute('data-tiny',scale<.056)
    controls.minus.disabled=zoom<=1
    controls.plus.disabled=zoom>=8
    if (marker) {
      const size = clamp(10/scale,56,168)
      get('#kp-pos').innerHTML=`<g transform="translate(${marker.x} ${marker.y}) rotate(${marker.angle}) scale(${size})">
        ${path('M0 0L-2.1 -3.6Q0 -4.6 2.1 -3.6Z','none',0,'#2c719438')}
        ${circle(0,0,1.08,'#206f8d','#fff',.23)}
        ${path('M0 -.72L-.52 .45 0 .21 .52 .45Z','none',0,'#fff')}</g>`
    }
    cross()
    drawLine()
  }
  function seating() {
    const d = comparing ? Number(offset.value) : 0
    get('#kp-chairs').innerHTML = chairs(d)
    get('#kp-gaps').innerHTML = passages(d)
    get('#chair-distance').textContent = mm(d)+' мм'
    offset.setAttribute('aria-valuetext',mm(d)+' мм')
    get('#chair-gaps').textContent = 'Кухня, диван и мангал '+mm(900-d)+' мм · до витража '+mm(1120-d)+' мм · сбоку до обувницы '+mm(5810-row.at(-1)-240)+' мм'
  }
  offset.oninput=seating
  function toggleTools() {
    controls.space.setAttribute('aria-pressed',comparing)
    capacity.hidden=!comparing
    hint.hidden=comparing
    sheet.toggleAttribute('data-check',comparing)
    seating()
    get('.kp-dims').classList.toggle('kp-no-dims',!dims)
    controls.dims.setAttribute('aria-pressed',dims)
    controls.ruler.setAttribute('aria-pressed',ruler)
    get('#kp-pos').style.visibility = ruler || comparing ? 'hidden' : 'visible'
    status()
    render()
  }
  function changeRuler() {
    comparing=false
    ruler=!ruler
    first=last=null
    toggleTools()
  }
  function reset() {
    zoom = 1
    center = {...home}
    render()
  }
  function world(point) {
    const b = sheet.getBoundingClientRect()
    return {x:center.x+(point.x-b.left-b.width/2)/scale,y:center.y+(point.y-b.top-b.height/2)/scale}
  }
  function changeZoom(multiplier, at, destination=at) {
    const before = at && world(at)
    zoom = clamp(zoom*multiplier,1,8)
    if (at) {
      const rect = sheet.getBoundingClientRect()
      const nextScale = Math.min(sheet.clientWidth/9640,sheet.clientHeight/6520)*zoom
      center = {x:before.x-(destination.x-rect.left-rect.width/2)/nextScale,
        y:before.y-(destination.y-rect.top-rect.height/2)/nextScale}
    }
    render()
  }
  function changeSpace(enabled) {
    first=last=null
    ruler=false
    comparing=enabled
    if(enabled)dims=true
    toggleTools()
  }
  controls.space.onclick=()=>changeSpace(!comparing)
  controls.dims.onclick=()=>{ dims=!dims; comparing=false; toggleTools() }
  controls.ruler.onclick=changeRuler
  controls.fit.onclick=reset
  controls.minus.onclick=()=>changeZoom(1/1.35)
  controls.plus.onclick=()=>changeZoom(1.35)

  function choose(point, raw) {
    if (comparing) return
    if (ruler) {
      if (last) first=last=null
      const p = raw ? point : snap(point,first,scale)
      if (first && distance(first,p)<1) return status('Выберите другую точку')
      if (first) last=p
      else first=p
      status()
      drawLine()
    } else {
      const {x,y} = point
      if (x<0 || x>7800 || y<0 || y>4700 || !onWalk(x/1000,y/1000))
        status('Тут не встать. Выберите свободное место в комнате')
    }
  }

  const client = e=>({x:e.clientX,y:e.clientY})
  sheet.addEventListener('wheel',e=>{
    e.preventDefault()
    changeZoom(Math.exp(clamp(-e.deltaY*(e.deltaMode===1 ? .035 : .0016),-.45,.45)),client(e))
  },{passive:false})
  sheet.addEventListener('pointerdown',e=>{
    if (e.button!==0 || pointers.size>=2) return
    keyPoint=null
    cross()
    sheet.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,client(e))
    start=client(e)
    dragged=pointers.size>1
    if (dragged) sheet.toggleAttribute('data-pan',true)
  })
  sheet.addEventListener('pointermove', e=>{
    const current=client(e), prev=pointers.get(e.pointerId)
    if (!prev) {
      if (ruler && first && !last && !pointers.size && e.pointerType==='mouse') {
        const p = world(current)
        drawLine(e.shiftKey?p:snap(p,first,scale))
      }
      return
    }
    if (!dragged && distance(current,start)<5) return
    dragged=true
    sheet.toggleAttribute('data-pan',true)
    if (pointers.size===2) {
      const other = [...pointers.values()].find(p=>p!==prev)
      changeZoom(Math.max(1,distance(current,other))/Math.max(1,distance(prev,other)),
        mid(prev,other),mid(current,other))
    } else {
      center.x-=(current.x-prev.x)/scale
      center.y-=(current.y-prev.y)/scale
      render()
    }
    pointers.set(e.pointerId,current)
  })
  function end(e) {
    if (!pointers.delete(e.pointerId)) return
    if (!pointers.size) {
      sheet.removeAttribute('data-pan')
      if (!dragged && e.type==='pointerup') choose(world(client(e)),e.shiftKey)
    }
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) sheet.addEventListener(type,end)
  sheet.addEventListener('pointerleave',()=>drawLine())
  sheet.addEventListener('blur',()=>{keyPoint=null;cross()})
  sheet.addEventListener('keydown',e=>{
    const step = e.shiftKey ? 10 : 100
    const arrows = {ArrowUp:[0,-step],ArrowDown:[0,step],ArrowLeft:[-step,0],ArrowRight:[step,0]}
    if (arrows[e.key]) {
      if (!keyPoint) keyPoint={x:3200,y:700}
      const [dx,dy] = arrows[e.key]
      keyPoint.x = clamp(keyPoint.x+dx,0,7800)
      keyPoint.y = clamp(keyPoint.y+dy,0,4700)
      if (zoom>1) center={...keyPoint}
      render()
      if (first && !last) drawLine(keyPoint)
    } else if (e.key==='Enter') choose(keyPoint || {x:3200,y:700},true)
    else if (e.key==='Escape' && ruler) changeRuler()
    else if (e.key==='Escape' && comparing) changeSpace(false)
    else if (e.key==='+' || e.key==='=') changeZoom(1.35)
    else if (e.key==='-') changeZoom(1/1.35)
    else return
    e.preventDefault()
    e.stopPropagation()
  })
  new ResizeObserver(render).observe(sheet)
  return {
    state() {
      return {xy:[center.x,center.y,zoom],chairs:comparing?Number(offset.value):null,dims}
    },
    restore(params) {
      const values=(params.get('plan')||'').split(',').map(Number)
      if(values.length===3&&values.every(Number.isFinite)){
        center={x:values[0],y:values[1]}
        zoom=clamp(values[2],1,8)
      }
      dims=params.get('dims')!=='0'
      if(params.has('chairs'))offset.value=params.get('chairs')
      changeSpace(params.has('chairs'))
    },
    show(x,z,yaw) {
      marker = [x,z,yaw].every(Number.isFinite) ? {x:x*1000,y:z*1000,angle:-yaw*180/Math.PI} : null
      active=true
      comparing=ruler=false
      first=last=null
      reset()
      toggleTools()
    },
    hide() {
      active=false
      pointers.clear()
      sheet.removeAttribute('data-pan')
      keyPoint=null
    }
  }
}
