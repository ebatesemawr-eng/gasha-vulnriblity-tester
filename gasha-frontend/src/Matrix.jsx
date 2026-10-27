import React,{useEffect,useRef} from 'react';
export default function Matrix({theme}){
 const ref=useRef(null);
 useEffect(()=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const c=ref.current,x=c.getContext('2d'),size=16,dark=theme==='dark';
  const chars='01ABCDEF23456789#$%&<>{}[]=+/*~'.split('');
  let w,h,cols,drops,id,last=0;
  const fit=()=>{w=c.width=innerWidth;h=c.height=innerHeight;cols=Math.ceil(w/size);drops=Array.from({length:cols},()=>Math.random()*h/size)};
  fit();addEventListener('resize',fit);
  const draw=now=>{
   id=requestAnimationFrame(draw);
   if(now-last<65)return;last=now;
   x.globalCompositeOperation='destination-out';x.fillStyle='rgba(0,0,0,.12)';x.fillRect(0,0,w,h);
   x.globalCompositeOperation='source-over';x.font=size+'px monospace';
   for(let i=0;i<cols;i++){
    x.fillStyle=dark&&Math.random()>.97?'#8fe3ff':'#3B82F6';
    x.fillText(chars[Math.floor(Math.random()*chars.length)],i*size,drops[i]*size);
    if(drops[i]*size>h&&Math.random()>.975)drops[i]=0;
    drops[i]++;
   }};
  id=requestAnimationFrame(draw);
  return()=>{cancelAnimationFrame(id);removeEventListener('resize',fit);x.clearRect(0,0,w,h)};
 },[theme]);
 return <canvas ref={ref} className="matrix" aria-hidden="true"/>;
}
