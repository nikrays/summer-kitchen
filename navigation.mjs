// Horizontal coordinates are measured from the inside corner by the wardrobe.
export const extended=typeof location==='undefined'?process.env.SHORT!=='1':new URLSearchParams(location.search).get('kitchen')!=='38'
export const guests=typeof location==='undefined'?process.env.GUESTS==='1':new URLSearchParams(location.search).get('seats')==='12'
export const center=guests?3.93:3.8
export const left=guests?2.38:2.6,right=guests?5.48:5
export const chairs=guests?[2.69,3.31,3.93,4.55,5.17]:[3,3.8,4.6]
export const prefix=(guests?'guests-':'')+(extended?'':'short-')
export const obstacles=[
 [0,0,.54,1],[.04,1.32,.96,4.62],[.96,3.7,1.86,4.62],
 ...(extended?[[1.887,4.34,2.887,4.7],[3,4.05,3.545,4.595],[3.65,4.0235,4.25,4.7],[4.25,4.02,5.25,4.7]]:[[2.1,4.34,3.74,4.7],[4,4.05,4.545,4.595],[4.65,4.024,5.25,4.7]]),[5.25,4.02,7.8,4.7],
 [7.16,3.345,7.8,4.02],[6.9,1.32,7.8,2.57],[6.82,2.57,7.8,3.345],
 [5.81,0,7.8,1.32],[left,1.64,right,2.6],
 [left-.52,1.88,left,2.36],[right,1.88,right+.52,2.36],
 ...chairs.flatMap(x=>[[x-.24,1.12,x+.24,1.64],[x-.24,2.60,x+.24,3.12]])
]
export const radius=.206
export const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
export const inBath=(x,z)=>x>6.23&&x<7.8&&z>0&&z<1.2
export function clear(x,z){
 if(inBath(x,z)){
  if(x<6.423||x>7.607||z<.178||z>.994)return false
  const d=(left,right,front)=>Math.hypot(x-clamp(x,left,right),Math.min(0,z-front))
  return d(6.31,6.91,.742)>.18&&d(7.2,7.58,.49)>.18&&d(6.949,7.105,.64)>.18
 }
 if(!Number.isFinite(x+z)||x<radius||x>7.8-radius||z<radius||z>4.7-radius)return false
 if((!guests&&Math.hypot(x-1.66,z-3.0)<.3+radius)||Math.hypot(x-.58,z-1.12)<.19+radius)return false
 return !obstacles.some(([l,t,r,b])=>(x-clamp(x,l,r))**2+(z-clamp(z,t,b))**2<radius**2)
}
export function step(p,dx,dz){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.045))
 for(let i=0;i<n;i++){
  if(clear(p.x+dx/n,p.z))p.x+=dx/n
  if(clear(p.x,p.z+dz/n))p.z+=dz/n
 }
}
export function closest(x,z){
 if(clear(x,z))return [x,z]
 for(let d=.04;d<3;d+=.04)for(let i=0;i<36;i++){
  let a=x+d*Math.cos(i*Math.PI/18),b=z+d*Math.sin(i*Math.PI/18)
  if(clear(a,b))return [a,b]
 }
 return [3.16,.5]
}