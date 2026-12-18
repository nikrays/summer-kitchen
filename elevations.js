// Проекции в миллиметрах. Положение мебели отсчитывается от левого края стены и чистого пола.
const W = { kitchen:7800, grill:3380, lounge:4700, glass:6110, entry:1320, wc:1570, ceiling:7800 }
const ink='#463e34', shade='#302d28', dark='#312f2b', brass='#c29c61', milk='#f7f1e6', line='#665b4d'
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const r=(x,y,w,h,fill,stroke=ink,s=6,rad=0)=>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="${fill}" stroke="${stroke}" stroke-width="${s}"/>`
const c=(x,y,radius,fill,stroke=ink,s=6)=>
  `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${s}"/>`
const p=(d,stroke=ink,s=6,fill='none')=>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${s}" stroke-linejoin="round" stroke-linecap="round"/>`
const at=(x,y,items,deg=0)=>`<g transform="translate(${x} ${y}) rotate(${deg})">${items}</g>`
const tone=(opacity,items)=>`<g opacity="${opacity}">${items}</g>`
const solid=(x,y,w,h,fill,rad=0)=>r(x,y,w,h,fill,'none',0,rad)
const mm=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2,useGrouping:'always'})
const format=n=>mm.format(n).replaceAll('\u00a0','\u202f')

function dim(start,end,cross,projection,vertical=false) {
  const span=end-start
  const size=span<205?67:span<270?74:91
  const a=vertical?cross:start, b=vertical?end:cross
  const ext=projection-cross
  const shift=Math.sign(ext)*39
  return at(a,b,
    p(`M0 ${ext-shift}V${-shift} M${span} ${ext-shift}V${-shift}`,'#9e9384',4)
    + p(`M-24 0H${span+24}M-24 24l48 -48M${span-24} 24l48 -48`,'#554c40',5)
    + `<text x="${span/2}" y="-33" text-anchor="middle" fill="#463e32" font-family="Arial,sans-serif" font-size="${size}" font-weight="500" stroke="none">${format(span)}</text>`,
    vertical?-90:0)
}
const chain=(values,cross,projection,vertical=false)=>
  values.slice(1).map((v,i)=>dim(values[i],v,cross,projection,vertical)).join('')

function materialSet(prefix) {
  const a={},defs=[]
  function fill(key,shape) {
    const id=prefix+'-'+key
    a[key]=`url(#${id})`
    defs.push(shape(id))
  }
  function grad(key,colors,axis='y') {
    fill(key,id=>`<linearGradient id="${id}" x2="${axis==='y'?0:1}" y2="${axis==='x'?0:1}">`
      +colors.map((color,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${color}"/>`).join('')+'</linearGradient>')
  }
  function pattern(key,w,h,items) {
    fill(key,id=>`<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}">${items}</pattern>`)
  }
  grad('wall',['#ede7db','#faf6eb','#e9e2d4'])
  grad('veneer',['#a77b55','#b9875f','#a37450','#ae7f58','#a5744e'],'x')
  grad('dusk',['#555750','#454640','#5d5c53','#45443e'],'x')
  grad('steel',['#686961','#a09e92','#72766f','#898777'],'x')
  grad('screen',['#222624','#3d4240','#252a28'],'xy')
  grad('mirror',['#b5beb6','#edf1e6','#cdd3c8'],'xy')
  grad('marble',['#e2d8c4','#f6edda','#e5d8c3'],'xy')
  grad('hearth',['#9b7354','#b48c64','#d69c60'])
  grad('glass',['#e6eee8','#f6f7ee','#d8e4dc'])
  grad('cushion',['#65816c','#506b59','#3b5649'])
  grad('ceramic',['#fffef6','#ece8dc','#cfcabf'])
  grad('plank',['#dab897','#c69b70','#d3ab82'])
  pattern('cloth',16,16,solid(0,0,16,16,'#dbbf92')+p('M0 3H16M3 0V16','#d3b685',2))
  pattern('wood',226,740,
    solid(0,0,226,740,a.veneer)
    + tone(.31,many(17,i=>{
      const x=i*13+8, d=(i%4+1)*1.7
      return p(`M${x} 0q${d} 135 0 245t0 248t0 247`,i%2?'#e3bc8b':'#794d35',i%3+1)
    })))
  pattern('brick',253,150,solid(0,0,253,150,'#ddc8a7')
    +p('M0 0H253M0 75H253M0 150H253M0 0V75M253 0V75M126.5 75V150','#ac9376',5))
  pattern('hatch',46,46,p('M-4 4L4 -4M0 46L46 0M42 50L50 42','#887564',4))
  a.defs=`<defs>${defs.join('')}</defs>`
  return a
}

function cabinetry(s) {
  const {a,piece,w}=s
  const full=s.extended, shift=full?1000:0
  const start=2550+shift, run=3800+shift
  const screen=full?5640:4880, panel=full?4845:3925
  const tvH=full?1415:1325, consoleW=full?1000:1640, consoleMid=full?5413:4880
  const door=(x,y,width,height)=>r(x+3,y+3,width-6,height-6,a.wood,'#5b402d',6,4)
  const plinth=(x,width)=>solid(x+4,2694,width-8,106,dark)
  const tray=(x,width)=>plinth(x,width)+solid(x,1940,width,754,shade)
    + [[1984.5,175],[2184.5,239],[2448.5,239]].map(([y,h])=>
      at(x+width-3,y,r(0,0,h,width-6,a.wood,ink,6,4),90)+solid(x+8,y,width-16,7,brass)).join('')
  piece('splash','Каменный фартук',r(0,1214,start,686,a.marble,'#b9aa91',4)
    +tone(.20,p('M25 1551q144 -128 340 -76t356 12l118 -44 243 -34M631 1539l204 -93 35 -55M1781 1850l122 -112 310 -104 206 -139 400 26','#a18d78',5)))
  piece('panel','Рейки за телевизором',
    r(panel,13,full?1750:1910,2786,'#574133')
    +many(full?35:38,i=>solid(5787.5+(full?760:0)-50*i,13,35,2786,['#966b4b','#a17451','#b18158','#aa7951'][i%4])))
  piece('tv','Телевизор',at(screen,2800-tvH,
    r(-729.5,-416,1459,832,'#222420',ink,6,11)
    +solid(-721,-407.5,1442,811,a.screen,5)
    +tone(.10,p('M-675 403L45 -407h113l-717 810zM-515 403L202 -407h32l-717 810z','none',0,'#dbdfd7'))
    +solid(-52,411,104,8,'#181918')+c(-34,414,3.1,'#d47459','none')))
  piece('console','Тумба под телевизором',at(consoleMid,2245.5,
    r(-consoleW/2,19,consoleW,323,'#583e2a',ink,6,6)
    +many(full?2:3,i=>{const n=full?2:3,width=(consoleW-12)/n;return door(-consoleW/2+6+i*width,42,width,295)})
    +r(-consoleW/2,0,consoleW,19,a.marble,ink,4)
    +r(-407.5,-71,815,72,'#353532',ink,5,16)
    +p('M-365 -20h730','#666354',3)
    +(full?'':r(-740,-34,239,34,'#c6bd9d',ink,4)+r(-735,-60,254,26,'#6d7b68',ink,4)
      +at(661,0,p('M-50 0Q-115 -60 -30 -165V-210H30V-165Q115 -60 50 0Z','#a69b89',6,a.marble)
      +many(4,i=>at(0,-210,p('M0 0q-10 -110 24 -291','#6c7556',4)+p('M16 -248q0 -75 46 -88t-46 88M0 -124q-56 -20 -63 -65q41 0 63 65','none',0,'#7b865d'),(i-1.5)*17))))))
  piece('sofa','Диван со стороны телевизора',at(5942,0,
    solid(67,2674,1616,126,'#493627')
    +r(0,2057,1818,612,'#3e5548',ink,6,59)
    +r(26,1925,867,496,a.cushion,ink,6,83)+r(893,1925,574,496,a.cushion,ink,6,83)
    +r(1467,1912,316,484,a.cushion,ink,6,67)
    +r(0,2361,898,182,a.cushion,ink,6,55)+r(898,2361,792,182,a.cushion,ink,6,55)
    +at(370,2167,r(-209,-204,418,408,'#ded1b8',line,6,83),-7)))

  piece('fridge','Отдельный холодильник Weissgauff WRK 1800',at(run-545,1006,
    r(1,5,543,1764,'#252725',ink,5,14)
    +r(0,6,545,1061,a.dusk,ink,4,12)
    +r(0,1092,545,631,a.dusk,ink,4,12)
    +solid(44,124,108,16,'#bcbeb9',4)
    +solid(5,1063,535,33,'#222321')
    +solid(28,1054,302,10,'#b6b7b4',3)+solid(28,1094,302,10,'#b6b7b4',3)
    +many(6,i=>solid(42,1724+i*6,461,3,'#515451'))
    +solid(34,1762,48,32,'#232422')+solid(463,1762,48,32,'#232422')))
  function appliance(y,height,oven) {
    return at(300,y,
      r(-296,4,592,height-8,'#302f2b',ink,6,5)
      +r(-292,12,584,98,a.dusk,dark,5)
      +solid(-79,31,158,61,'#222420',5)
      +solid(-292,114,584,height-128,a.screen)
      +r(-236.5,177.5,473,height-239,'#191d1a','#52564d',4)
      +many(2,i=>at(i===0?-208:208,61,oven?
        c(0,0,26,a.steel,dark,6)+p('M0 -7V-18',milk,4)
        :many(3,j=>c((j-1)*33,0,5,milk,'none'))))
      +many(6,i=>solid(-34+i*12,54,6,15,'#f7ca76'))
      +r(-245.5,146.5,491,17,'#beb7a6',line,4,5)+solid(-287.5,height-25,575,13,'#69675d'))
  }
  piece('oven','Колонна с духовкой и СВЧ',at(start,0,
    r(0,480,600,2216,shade)+plinth(0,600)
    +door(0,480,600,608)+appliance(1092,384,false)+appliance(1482,595,true)
    +at(596,2082,r(0,0,124,592,a.wood,ink,6,4),90)+door(0,2211,600,481)
    +[1041,2117,2252].map(y=>r(197,y-8.5,207,17,brass,line,4,4)).join('')))
  if (full) {
    piece('extra','Дополнительная рабочая тумба',tray(2550,1000))
    piece('extra-upper','Шкаф над дополнительной столешницей',
      r(2550,482,1000,810,shade)+door(2550,481,500,810)+door(3050,481,500,810)
      +solid(2565,1300,970,8,'#fed794'))
  }
  piece('corner','Угловой модуль',plinth(0,650)+r(0,1940,650,754,shade)+door(0,1965,650,726))
  piece('drawers','Сервисная дверца под варочной панелью',
    plinth(650,500)+solid(650,1940,500,754,shade)
    +r(654,1984.5,492,175,a.wood,ink,6,4)
    +r(654,2184.5,492,503,a.wood,ink,6,4)+solid(658,2183,484,7,brass))
  piece('washer','Посудомоечная машина',plinth(1150,600)
    +r(1150,1940,600,754,shade)+door(1150,1981,600,709)+solid(1157,1980,586,6,brass))
  piece('sink','Шкаф под мойкой',plinth(1750,800)+r(1750,1940,800,754,shade)
    +door(1750,1981,400,709)+door(2150,1981,400,709)+solid(1756,1980,788,6,brass))
  piece('worktop','Столешница с мойкой и смесителем',
    r(0,1900,start,40,a.marble,line,5)+solid(1865,1896,450,7,'#766f60')
    +r(2068,1750,44,150,brass,ink,5,5)
    +p('M2090 1750V1507',dark,24)+r(2074,1620,32,58,brass,ink,4,3)
    +p('M2090 1821h-46v-84',ink,13)+p('M2090 1821h-46v-84',brass,8)
    +r(2324,1776,72,124,'#865632',ink,5,12)+solid(2323,1778,74,54,milk)
    +p('M2360 1776v-31h-51',dark,12)
    +cuttingBoard(474,1900,332,a.wood)+cuttingBoard(572,1900,244,'#d0a575')
    +at(236,1900,p('M-60 0L-74 -140H74L60 0Z',ink,5,'#b37552')
      +many(7,i=>at(0,-135,p('M0 0q-38 -32 0 -154Q40 -68 0 0','none',0,['#6b8353','#53673f','#89975a'][i%3]),(i-3)*17))))
  piece('hob','Варочная панель',r(755,1886,290,14,dark,ink,4,5))
  piece('upper','Шкафы над мойкой и в углу',
    r(0,482,2550,510,shade)+door(0,480,605,810)+door(1205,480,672,496)+door(1877,480,673,496)
    +solid(35,1300,549,8,'#fdd893'))
  piece('hood','Вытяжка и фасад',r(605,482,600,718,shade)+door(605,480,600,718)
    +r(644,1208,520,11,a.steel,line,4))
  piece('shelf','Открытая полка с посудой',
    r(1205,974,1345,326,'#876044')
    +solid(1214,1000,1328,45,'#714f36')
    +r(1205,974,1345,29,'#c2976a',ink,4)
    +r(1205,1270,1345,30,'#c2976a',ink,4)+solid(1226,1300,1301,8,'#fdd893')
    +many(5,i=>at(2306,1270-i*17,p('M-118 -26Q-97 4 0 0Q97 4 118 -26Z',line,4,milk)))
    +many(3,i=>at(2070-i*124,1270,p('M-42 -80h84l-10 80h-64z',ink,4,['#4e554e',milk,'#c9aa76'][i])
      +p('M40 -72q47 8 -3 41',ink,7)))
    +many(3,i=>{const h=[139,196,170][i];return at(1656-i*164,1270,
      r(-69,-h,138,h,i?milk:'#424741',line,4,6)+r(-70,-h-18,140,18,'#c99966',ink,4,4)
      +solid(-18,-h-31,36,16,brass))}))
  s.width([0,600,1205,2550,...(full?[3550]:[]),start+600,run],-190)
  s.width([panel,panel+(full?1750:1910)],-190)
  s.width([0,650,1150,1750,2550,...(full?[3550]:[]),start+600,run],s.h+190)
  s.width([consoleMid-consoleW/2,consoleMid+consoleW/2],s.h+190)
  s.width([0,run,w],s.h+432)
  s.height([0,480,974,1300,1900,2800],-205)
  s.height([0,2800-tvH-416,2800-tvH+416,2245.5,2800],w+273)
}

function cuttingBoard(x,y,h,material) {
  return at(x,y,p(`M-107 0V${-h+20}q0 -20 20 -20h61v-66q0 -14 14 -14h24q14 0 14 14v66h61q20 0 20 20V0Z`,ink,5,material)
    +c(0,-h-54,9,'#64452e','none'))
}

function hearth(s) {
  const {a,piece,w}=s
  const masonry=(x,y,width,height,offset=0)=>at(x,y,r(0,0,width,height,'#dcc8a9',line,6)
    +many(Math.floor((height-.1)/75),i=>{
      const j=i+1
      const joints=many(Math.ceil(width/253),k=>{
        const u=253*k+((i+offset)%2===0?126.5:253)
        return u<width-5?p(`M${u} ${i*75}v75`,'#b19a7e',4):''
      })
      return joints+p(`M0 ${j*75}h${width}`,'#b19a7e',5)
    }))
  function log(row,col) {
    const radius=61+((row*3+7*col)%12)
    const color=['#ba8959','#c79b66','#b6895f','#af7a4b','#bb8851'][(col+row*2)%5]
    return at(240+150*col+(row%2)*75,2625-row*134,
      c(0,0,radius,'#664b35',ink,5)+c(0,0,radius*.86,color,'none')
      +c(0,0,radius*.56,'none','#945e3a',3)
      +p('M-51 0l38 4M23 -43L6 -8M31 39L18 18','#79502f',4),
      (row+1)*(col+1)*27)
  }
  piece('chamber','Кирпичный мангал и дровница',
    r(0,1975,1250,825,dark)
    +masonry(0,1975,160,825)+masonry(1090,1975,160,825)
    +many(5,i=>many(6-i%2,j=>log(i,j)))
    +r(153,1075,944,825,a.hearth)
    +tone(.27,solid(153,1075,944,825,a.brick))
    +masonry(0,1075,153,825)+masonry(1097,1075,153,825)
    +r(176,1820,897,80,'#37352e',ink,6)
    +r(180,1708,890,142,'#3e3933',ink,5,5)
    +many(10,i=>c(245+i*84,1779,17,'#1e1d19','none'))
    +p('M158 1689H1096',dark,21)
    +many(6,i=>c(275+i*143,1669,19,'#946344',ink,5)))
  piece('cauldron','Печь и казан',
    masonry(1250,1975,775,825)
    +masonry(1250,1075,642,825)
    +tone(.43,solid(1250,1075,642,825,'#a7794f'))
    +masonry(1892,1075,133,825)
    +r(1447,2163.5,380,345,'#282620',ink,7,16)
    +r(1472,2193,330,286,'#584f42',ink,7,12)
    +r(1494,2213.5,286,245,'#302a24',ink,6,9)
    +many(8,i=>solid(1517+i*32,2232,14,188,'#554437',4))
    +r(1769,2285,22,95,brass,dark,5,6)
    +r(1474.5,2570,325,116,dark,ink,6,7)+solid(1585,2615,104,18,brass,4)
    +r(1304,1874,534,26,'#292722',ink,5,5)
    +p('M1371 1752Q1389 1876 1464 1876H1678Q1753 1876 1771 1752Z',ink,6,a.dusk)
    +p('M1371 1755H1771',dark,12)
    +r(1517,1741,107,19,'#272520',ink,5,7))
  piece('ledge','Каменная плита очага',r(0,1900,2025,75,'#5b584d',ink,6,8)
    +p('M15 1913H2010','#8d856f',5))
  piece('hood','Дымосборник и труба',
    masonry(686,0,653,236)
    +many(10,j=>{
      const i=9-j,width=2025-148*i
      return r(74*i,236+j*75,width,75,a.brick,'#aa9274',5)
    })
    +r(0,986,2025,89,dark,ink,6,5)+solid(5,1028,2015,11,brass))
  piece('station','Рабочая тумба у очага',
    r(2025,1334,675,566,a.marble,'#ae9b80',5)
    +r(2027,1936,671,858,'#613f29')
    +many(3,i=>at(2694,1944+i*250,r(0,0,236,662,a.wood,ink,6,5),90))
    +r(2025,1900,675,40,a.marble,ink,5)
    +cuttingBoard(2290,1900,422,'#ae7747')+cuttingBoard(2437,1900,422,'#bd8b5e')
    +many(2,i=>at(2210+103*i,1900,p('M-40 0Q-46 -32 -29 -112L-37 -180Q-39 -207 0 -207Q39 -207 37 -180L29 -112Q46 -32 40 0Z',ink,5,i?dark:brass))))
  piece('return','Кухня со стороны очага',
    r(2700,1900,680,40,a.marble,line,5)
    +r(2760,1940,620,753,a.wood)+solid(2820,2693,560,107,shade)
    +r(3354,1214,26,686,a.marble,line,4)
    +r(3018,480,362,812,a.wood)+p('M3042 488v790',line,4))
  s.width([0,686,1339,w],-190)
  s.width([0,1250,2025,2700,w],2990)
  s.width([0,2025,w],3232)
  s.height([0,236,986,1900,2800],-205)
  s.height([0,480,1292,1900,2800],w+273)
}

function standardLamp(a,x) {
  return at(x,2800,
    r(-154,-26,308,26,dark,line,5,6)
    +r(-45,-49,90,23,brass,line,5,5)
    +solid(-11,-1290,22,1242,dark)+solid(-18,-1343,36,82,brass)
    +p('M-212 -1334L-138 -1666H138L212 -1334Z',line,6,a.cloth)
    +p('M-212 -1334H212M-138 -1666H138',brass,9))
}

function painting() {
  const hills=[
    ['#aa9c80', z=>.005+.125*Math.sin(3.33*z+.11)+.034*Math.sin(11.8*z)],
    ['#7d8168', z=>-.108+.1*Math.cos(4.57*z+2.4)+.013*Math.cos(17*z)],
    ['#4c6356', z=>-.192+.112*Math.cos(3.16*z-1.58)-.018*Math.cos(11*z)],
    ['#273e37', z=>-.341+.069*Math.cos(5.33*z+.8)]
  ]
  return at(1750,1060,
    r(-958.5,-523,1917,1046,'#8e6242')
    +r(-937,-502,1874,1004,'#f3e7d1',line,4)
    +solid(-860,-425,1720,850,'#d9c7a8')
    +c(419,-157,158,'#b35d37','none')
    +hills.map(([color,fn])=>{
      const ridge=many(65,i=>{
        const z=.86-i*1.72/64
        return `L${Math.round(-1000*z)} ${Math.round(-fn(z)*1000)}`
      })
      return p('M-860 425'+ridge+'L860 425Z','none',0,color)
    }).join(''))
}

function lounge(s) {
  const {a,piece,w}=s
  piece('art','Картина над диваном',painting())
  const pillow=(x,y,width,height,deg,color)=>at(x,y,
    r(-width/2,-height/2,width,height,color,line,5,57)
    +p(`M${-width/2+37} ${-height/2+30}l28 30M${width/2-31} ${height/2-25}l-29 -26`,'#a97c57',3),deg)
  piece('sofa','Угловой диван',
    [190,1130,3280].map(x=>solid(x-26,2684,52,116,'#60422f')+solid(x-23,2776,46,24,brass)).join('')
    +solid(150,2649,3163,56,'#573d2a')
    +r(80,2525.5,3292,143,'#3d5747',ink,6,38)
    +r(81,2057,3298,494,'#3a5749',line,6,46)
    +many(4,i=>{
      const x=2800-i*720
      return r(x-359,1921,718,490,a.cushion,'#293f35',6,87)
        +r(x-351,1930,702,474,'none','#81907c',3,82)
        +r(x-359.5,2361,719,182,a.cushion,'#2e483c',6,61)
        +p(`M${x-346} 2415h692`,'#84937e',4)
    })
    +r(80,1925,282,489,a.cushion,ink,6,78)
    +r(98,2361,738,182,a.cushion,'#2e483c',6,58)
    +r(580,2525,390,143,'#314e42','#324a3e',6,42)
    +pillow(880,2164,387,406,-12,'#bcb291')
    +pillow(558,2167,431,397,10,'#e7dcc8')
    +pillow(2905,2158,388,441,-8,'#e8d8bc')
    +pillow(2828,2245,341,256,5,'#ad6344')
    +r(3160.5,2188.5,219,457,a.cushion,ink,6,59))
  piece('closet','Двухстворчатый шкаф',
    solid(3728.5,2689,917,111,shade)+r(3700,529,980,2172,'#503a2e')
    +many(2,i=>r(3704+i*488,534,484,2166,a.wood,ink,6,5)
      +r(4137+i*94,1507,12,432,brass,shade,4,5)))
  piece('floor-lamp','Торшер у шкафа',standardLamp(a,3580))
  piece('coffee','Журнальный столик',at(1700,2800,
    p('M-150 -2Q-93 -218 -113 -354H113Q93 -218 150 -2Z',ink,6,a.wood)
    +solid(-142,-369,284,19,brass)+r(-300,-410,600,41,a.marble,ink,5,12)
    +r(-40,-438,229,28,'#4d5545',ink,4)+r(-21,-460,190,22,'#ad8156',ink,4)
    +p('M-203 -467Q-183 -403 -117 -410Q-51 -403 -31 -467Z',ink,5,'#864c39')))
  s.width([0,791.5,2708.5,3700,w],-190)
  s.width([80,3380,3700,4680],2990)
  s.height([0,537,1583,1921,2361,2800],-205)
  s.height([0,529,1134,1466,2800],w+273)
}

function glassWall(s) {
  const {a,piece,w}=s
  const side=5065/4
  s.base+=r(630,400,5065,2400,a.glass,ink,7)
    +many(4,i=>at(630+i*side,400,
      tone(.58,p('M80 1128L1030 78H1175L80 1310ZM350 1328L1186 385V469L350 1420Z','none',0,'#ffffff'))
      +solid(0,0,46,2400,dark)+solid(side-46,0,46,2400,dark)
      +solid(0,0,side,70,dark)+solid(0,2330,side,70,dark)
      +p(`M53 2321V78H${side-53}V2321Z`,'#a39c8e',6)))
    +p('M633 409H5692M633 2790H5692','#736f64',16)
    +[3120,3205].map(x=>r(x-12,1530,24,420,'#6f7066',shade,6,10)).join('')
  s.piece('closet','Торец шкафа у витража',
    solid(36,2690,430,110,dark)+r(0,529,510,2172,a.wood,ink,6,4)
    +r(504,534,33,2166,'#8e6445',ink,4)
    +p('M531 1537h31v372h-31M562 1507v432',brass,10))
  piece('bench','Обувница и крючки у витража',
    r(5810,2334,300,466,a.wood,ink,6,4)
    +r(5812,2271,296,84,'#c7a986',ink,6,27)
    +solid(6084,1066.5,24,117,'#865635')
    +p('M6090 1139l-71 -29',brass,20)+c(6022,1111,24,brass,ink,4))
  piece('floor-lamp','Торшер у витража',standardLamp(a,580))
  s.width([0,630,5695,w],-190)
  s.width([630,630+side,3162.5,5695-side,5695],2990)
  s.height([0,400,2800],-205)
  s.height([400,1530,1950,2800],w+273)
}

function entrance(s) {
  const {a,piece,w}=s
  piece('hooks','Рейка с вешалками',
    r(39,1066.5,1260,117,a.wood,ink,6,7)
    +many(5,i=>c(161+253*i,1125,24,'#65452d','none')+c(161+253*i,1107,24,brass,ink,4)))
  piece('bench','Банкетка с полками',
    r(35,2329,1270,416,'#684732',ink,6)
    +[59,256,438].map(y=>r(40,2788-y,1260,24,'#ac7955',ink,4,3)).join('')
    +[46,670,1294].map(x=>r(x-15.5,2334,31,466,'#a47653',ink,5)).join('')
    +r(34.5,2271,1271,84,'#c8a984',ink,5,31)
    +p('M55 2300H1285','#e1c59e',4)
    +[204,352].map(x=>at(x,2711,c(0,-19,48,'#f0e0c9',ink,4)
      +r(-50,-9,100,28,'#886044',ink,5,11))).join(''))
  s.width([161,414,667,920,1173],-190)
  s.width([34.5,1305.5],2990)
  s.height([0,1125,2271,2800],-205)
  s.height([0,1066.5,2355,2800],w+273)
}

function washroom(s) {
  const {a,piece,w}=s
  for(const [x,width] of [[0,790],[790,780]]) {
    for(let i=0;i<5;i++) {
      const y=i===0?0:i*600-200, h=i===0?400:600
      s.base+=r(x,y,width,h,a.marble,'#bcb09a',4)
        +tone(.18,p(`M${x+39} ${y+h*.71}q116 -88 218 -65t208 -26l218 -90`,'#b5a688',5))
    }
  }
  piece('shelves','Ореховые полки над инсталляцией',
    [1570,1890].map(level=>r(140,2800-level-12.5,540,25,a.wood,ink,5,3)).join(''))
  piece('installation','Короб инсталляции с клавишей смыва',
    r(140,1660,540,1140,a.marble,line,6,5)
    +p('M142 2200H678','#b9ae99',4)
    +r(294,1730,232,140,a.steel,line,4,6)
    +c(358,1800,33,milk,line,4)+c(462,1800,46,milk,line,4))
  piece('toilet','Подвесной унитаз',
    p('M214 2365H606Q584 2670 535 2694H285Q236 2670 214 2365Z',line,6,a.ceramic)
    +r(220,2338,380,58,milk,line,5,24)+p('M237 2369H583','#afa698',4))
  piece('basin','Тумба с раковиной и смесителем',
    r(890,1980,600,540,a.ceramic,line,6,11)
    +r(894,1994,592,245,milk,'#968a7a',4,4)
    +r(894,2254,592,261,milk,'#968a7a',4,4)
    +r(1174,1760,32,160,a.steel,ink,5,7)
    +c(1190,1760,16,a.steel,ink,5)
    +r(875,1920,630,70,a.ceramic,line,5,18)
    +p('M953 1920Q995 1868 1190 1894Q1385 1868 1427 1920Z','#91897b',4,'#f4f1e6'))
  piece('mirror','Зеркальный шкаф',
    r(940,915,500,690,milk,line,6,6)+r(945,920,490,680,a.mirror,'#b2aea4',4)
    +tone(.43,p('M956 1391L1333 929H1418L955 1489ZM974 1543L1424 993V1025L974 1578Z','none',0,'#fffdf6')))
  piece('light','Светильник над зеркалом',c(1190,684,90,dark,shade,5)+c(1190,684,81,'#fff4d7','#907c56',4))
  s.width([0,790,w],-190)
  s.width([140,680,875,1505],2990)
  s.width([0,410,1190,w],3232)
  s.height([0,1660,2338,2800],-205)
  s.height([0,684,915,1605,1920,2520,2800],w+273)
}

function ceiling(s) {
  const {a,piece,w,h}=s
  const step=2350/19
  s.base+=solid(0,0,w,h,'#ddc7af')
  // Проекция одного пояса на все четыре ската.
  for(let i=0;i<19;i++) {
    const d=i*step
    const color=['#dfc5a8','#dcc0a1','#e6cdae','#e3c9ab','#ddc2a6'][i%5]
    s.base+=r(d,d,w-2*d,h-2*d,color,'#a5896b',4)
  }
  const ribs='M0 0L2350 2350L0 4700M7800 0L5450 2350L7800 4700M2350 2350H5450'
  s.base+=p(ribs,'#765c47',59)+p(ribs,'#b99574',39)
    +`<g stroke-dasharray="48 32">${p('M6110 0V1320H7800M6230 0V1200H7800','#82674f',6)}</g>`
  piece('chimney','Дымоход',r(7380,2006,420,653,'#eadac7',ink,6)
    +solid(7380,2006,420,653,a.hatch)+r(7455,2081,270,503,'#6b5849',ink,6))
  for(const [id,name,z,lamps] of [
    ['front','Трек у витража',660,[1350,3750,5550]],
    ['back','Трек над кухней',3730,[1150,3250,5560,6560]]
  ]) {
    piece(id,name,r(800,z-17,6200,34,dark,ink,6,5)
      +lamps.map(x=>c(x,z,44.5,dark,ink,6)+c(x,z,34,'#fbecc1',line,4)).join(''))
  }
  for(const [i,x] of [2980,3800,4620].entries()) {
    piece('pendant-'+(i+1),`Подвес над столом ${i+1}`,
      c(x,2120,175,'#45443d',dark,7)+c(x,2120,151,'#5b574c','#777060',5)
      +c(x,2120,74,'#393832',dark,6)+c(x,2120,26,brass,ink,5))
  }
  s.width([0,1350,3750,5550,w],-190)
  s.width([0,1150,3250,5560,6560,w],h+190)
  s.width([0,800,7000,w],h+432)
  s.height([0,660,2120,3730,h],-205)
  s.height([0,2350,h],w+273)
}

const walls={kitchen:cabinetry,grill:hearth,lounge,glass:glassWall,entry:entrance,wc:washroom,ceiling}
export function elevation(wall,extended=true) {
  const w=W[wall], h=wall==='ceiling'?4700:2800
  if (!Number.isFinite(w)) throw new RangeError('Неизвестная стена')
  const a=materialSet('el-'+wall+(extended?'-long':'-short'))
  let furniture='', dims=''
  const s={
    w,h,extended,a,
    base:a.defs+solid(0,0,w,h,a.wall),
    piece:(id,name,items)=>{
      furniture+=`<g data-piece="${wall}-${id}" aria-label="${name}">${items}</g>`
    },
    width:(values,y)=>{dims+=chain(values,y,y<0?0:h)},
    height:(values,x)=>{dims+=chain(values,x,x<0?0:w,true)}
  }
  if (['kitchen','lounge','glass'].includes(wall)) {
    s.base+=solid(0,h-60,w,60,'#554f46')
  }
  walls[wall](s)
  if (wall!=='ceiling') {
    s.base+=tone(.055,p(`M8 ${h}V8H${w-8}V${h}`,shade,16))
  }
  s.base+=r(0,0,w,h,'none',ink,8)
  s.width([0,w],-433)
  s.height([0,h],-469)
  return {base:s.base, furniture,dims}
}
