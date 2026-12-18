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
 let done=null
 const compact=()=>preference==='lite'||(preference==='auto'&&cpu)
 const updateLabel=()=>{
  const b=document.querySelector('#graphics')
  b.title='Графика · '+choices.find(([k])=>k===preference)[1]+' · '+backend
  b.setAttribute('aria-label',b.title)
  document.body.dataset.render=preference
  document.body.dataset.device=cpu?'cpu':'webgl'
 }
 updateLabel()
 function prepare(){
  if(!done)return true
  const state=gl.clientWaitSync(done,0,0)
  if(state===gl.TIMEOUT_EXPIRED&&!gl.isContextLost())return false
  gl.deleteSync(done);done=null
  return true
 }
 function draw(orbit){
  api.draw(orbit,compact(),preference==='lite'?380000:600000)
  done=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 }
 function panel(container){
  const group=document.createElement('section')
  group.className='graphics'
  group.innerHTML='<div role="group" aria-label="Качество 3D">'+choices.map(([id,title])=>'<button data-draw="'+id+'">'+title+'</button>').join('')+'</div><p></p><dl><dt>Отрисовка</dt><dd></dd><dt>Размер кадра</dt><dd></dd></dl>'
  const descriptions={
   auto:cpu?'Браузер рисует на процессоре. В 3D используется облегчённая модель. Свет и чёткость сохраняются при движении и остановке.':'В 3D видны все детали. При повороте камера отсекает участки за границами кадра. Качество остаётся постоянным.',
   lite:'Облегчённая модель и фиксированная чёткость для слабых устройств. При остановке свет и детали не меняются.',
   full:'Полная геометрия и отражения в каждом кадре. На слабых устройствах прогулка может замедлиться.'
  }
  const update=()=>{
   for(const b of group.querySelectorAll('[data-draw]'))b.setAttribute('aria-pressed',String(preference===b.dataset.draw))
   group.querySelector('p').textContent=descriptions[preference]
  }
  const [title,pixels]=group.querySelectorAll('dd')
  title.textContent=backend
  function sizeLabel(){
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
   const light=compact()&&api.shader.uniforms.usePhoto.value!==1
   const scale=light?Math.min(1,Math.sqrt((preference==='lite'?380000:600000)/(w*h))):1
   pixels.textContent=Math.round(w*scale)+' × '+Math.round(h*scale)
  }
  sizeLabel()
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
   updateLabel();update();sizeLabel();refresh()
  }
  update()
  container.append(group)
 }
 return {prepare,draw,panel,cpu,compact}
}