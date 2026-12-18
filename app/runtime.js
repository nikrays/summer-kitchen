const choices=[['auto','Авто'],['lite','Легче'],['full','Максимум']]
const storage='anapa-drawing-quality-v1'
export function graphics(api,refresh){
 const gl=api.renderer.getContext()
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 const device=info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):''
 const cpu=/swiftshader|llvmpipe|softpipe|software|microsoft basic|warp renderer|mesa offscreen/i.test(device)
 let backend=cpu?'Программный рендеринг':device?'WebGL 2':'Драйвер скрыт браузером'
 if(/swiftshader/i.test(device))backend='SwiftShader · CPU'
 let preference='auto'
 try{preference=localStorage.getItem(storage)||'auto'}catch{}
 const desired=new URLSearchParams(location.search).get('render')
 if(desired)preference=desired
 if(!choices.some(([key])=>key===preference))preference='auto'
 let last=0,timer=0,until=0,done,slow=0,average=0,frames=0
 const updateLabel=()=>{
  const b=document.querySelector('#graphics')
  b.title='Графика · '+choices.find(([k])=>k===preference)[1]+' · '+backend
  b.setAttribute('aria-label',b.title)
  document.body.dataset.render=preference
  document.body.dataset.device=cpu?'cpu':'webgl'
 }
 updateLabel()
 function moving(t=performance.now(),entering=false){
  const hold=cpu?(entering?720:300):165
  until=t+hold
  if(timer)clearTimeout(timer)
  timer=setTimeout(()=>{timer=0;until=0;refresh()},hold+20)
 }
 function prepare(t){
  if(!done)return true
  const state=gl.clientWaitSync(done,0,0)
  if(state===gl.TIMEOUT_EXPIRED&&!gl.isContextLost())return false
  gl.deleteSync(done);done=null
  return true
 }
 function draw(orbit,t,waiting=false){
  const active=waiting||t<until
  const gap=t-last
  if(active&&last&&gap>0&&gap<550){
   average=frames?average*.8+gap*.2:gap
   if(++frames>4&&average>41)slow=Math.min(slow+1,20)
   if(average<22)slow=Math.max(slow-1,0)
  }
  last=active?t:0
  const pano=api.shader.uniforms.usePhoto.value===1
  let limit=0
  if(active&&preference!=='full'){
   const lite=preference==='lite'||cpu
   if(lite)limit=pano?500000:slow>3?116000:195000
   else if(slow>3||!pano)limit=slow>3?510000:1400000
  }
  document.body.toggleAttribute('data-moving',!!limit)
  api.draw(orbit,limit)
  if(active||cpu)done=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 }
 function panel(container){
  const group=document.createElement('section')
  group.className='graphics'
  group.innerHTML='<div role="group" aria-label="Детализация при движении">'+choices.map(([id,title])=>'<button data-draw="'+id+'">'+title+'</button>').join('')+'</div><p></p><dl><dt>Отрисовка</dt><dd></dd><dt>Кадр в покое</dt><dd></dd></dl>'
  const descriptions={
   auto:cpu?'Chrome использует процессор. При движении включается лёгкий режим. После остановки возвращаются все детали.':'При движении детализация подстраивается под скорость устройства. В покое видны все детали.',
   lite:'Ускоряет повороты и прогулку на слабых устройствах. После остановки возвращаются исходная чёткость, отражения и тени.',
   full:'Полная детализация даже при движении. На слабом компьютере повороты могут замедляться.'
  }
  const update=()=>{
   for(const b of group.querySelectorAll('[data-draw]'))b.setAttribute('aria-pressed',String(preference===b.dataset.draw))
   group.querySelector('p').textContent=descriptions[preference]
  }
  const [title,pixels]=group.querySelectorAll('dd')
  title.textContent=backend
  pixels.textContent=gl.drawingBufferWidth+' × '+gl.drawingBufferHeight
  if(device){
   const note=document.createElement('small')
   note.textContent=device;group.append(note)
  }
  if(cpu){
   const hint=document.createElement('small')
   hint.textContent='Для плавной прогулки проверьте аппаратное ускорение графики в системных настройках браузера.'
   group.append(hint)
  }
  for(const b of group.querySelectorAll('[data-draw]'))b.onclick=()=>{
   preference=b.dataset.draw
   try{localStorage.setItem(storage,preference)}catch{}
   updateLabel();update()
  }
  update()
  container.append(group)
 }
 return {moving,prepare,draw,panel,cpu}
}