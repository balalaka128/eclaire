import text from './copy.json';
const copy=text.game;
export const french=(text:string)=>text.replace(/ ([?!:;])/g,"\u00a0$1");
export const t=(key:keyof typeof copy)=>french(copy[key]);
export const countText=(n:number,key:keyof typeof copy,singular?:keyof typeof copy)=>t(n===1&&singular?singular:key).replace("{n}",String(n)).replace("{votes}",String(n));
export const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
export const reduced=()=>motionPreference.matches;
export const $=<T extends Element=HTMLElement>(sel:string,root:ParentNode=document)=>root.querySelector<T>(sel)!;
export function brand(){return `<a class="brand" href="/" aria-label="${t('brand')}"><svg viewBox="0 0 36 36" aria-hidden="true"><path d="M18 2v7m0 18v7M2 18h7m18 0h7M6.7 6.7l5 5m12.6 12.6 5 5m-22.6 0 5-5M24.3 11.7l5-5"/><circle cx="18" cy="18" r="5"/></svg>${t('brand')}</a>`;}
export const arrow='<span aria-hidden="true">↗</span>';
export function updateCounter(node:HTMLElement,n:number,label:string) {
 if(n===1)label=label.replaceAll(t('studyPlural'),t('studySingular'));
 const old=node.dataset.value||'';node.dataset.value=String(n);node.setAttribute('aria-label',`${n} ${label}`);
 const num=$('.digits',node);num.setAttribute('aria-hidden','true');
 if(!num.children.length)num.innerHTML=Array.from({length:4},()=>`<span class="digit"><span class="digit-strip">${Array.from({length:10},(_,digit)=>`<span class="digit-row">${digit}</span>`).join('')}</span></span>`).join('');
 const padded=String(n).padStart(4,' '),previous=old.padStart(4,' ');
 for(const [index,slot] of [...num.children].entries()){
  const digit=slot as HTMLElement,value=padded[index];digit.hidden=value===' ';if(value===' ')continue;
  const strip=$<HTMLElement>('.digit-strip',digit);
  const from=getComputedStyle(strip).transform,to=`translateY(-${Number(value)}em)`;
  for(const animation of strip.getAnimations())animation.cancel();
  strip.style.transform=to;
  if(!reduced()&&old&&previous[index]!==' '&&previous[index]!==value){
   const animation=strip.animate([{transform:from},{transform:to}],{duration:400,delay:index*40,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'});
   strip.dataset.motion='true';animation.finished.then(()=>{delete strip.dataset.motion;},()=>{delete strip.dataset.motion;});
  }
 }
 $('.count-label',node).textContent=label;
}
export function fly(from:{x:number;y:number},to:{x:number;y:number},done?:()=>void) {
 if(reduced()){done?.();return;}
 const el=document.createElement('span');el.className='flying-light';document.body.append(el);
 const dx=to.x-from.x,dy=to.y-from.y;
 const frames=Array.from({length:25},(_,i)=>{const p=i/24;return {transform:`translate(${from.x+dx*p+Math.sin(p*Math.PI)*36}px,${from.y+dy*p-Math.sin(p*Math.PI)*100}px) scale(${1+.4*Math.sin(p*Math.PI)})`,opacity:p<.92?1:0};});
 playMotion(el,frames,{duration:1000,easing:'cubic-bezier(.2,.7,.2,1)'}).then(()=>{el.remove();done?.();}).catch(()=>el.remove());
}
export function elementCenter(el:Element){const b=el.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};}
export function dialog(content:string,origin?:HTMLElement){
 const d=document.createElement('dialog');d.className='paper-dialog';d.innerHTML=`<button class="close" aria-label="${t('close')}">×</button>${content}`;document.body.append(d);
 $('.close',d).addEventListener('click',()=>d.close());d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.x||e.clientX>b.right||e.clientY<b.y||e.clientY>b.bottom)d.close();}});d.addEventListener('close',()=>{d.remove();origin?.focus();});d.showModal();const heading=d.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}return d;
}

// Direct transform/opacity sampling also works in WPE's software renderer.
// No layout reads are performed inside the frame loop.
export function playMotion(el:Element,frames:Keyframe[],options:KeyframeAnimationOptions,bounds?:DOMRect):Promise<void>{
 if(reduced())return Promise.resolve();
 const target=el as HTMLElement,rect=bounds||el.getBoundingClientRect();
 const saved={transform:target.style.transform,opacity:target.style.opacity};
 const points=frames.map(frame=>{
  const transform=String(frame.transform||'none');
  const xy=transform.match(/translate\(([-.\d]+)px,\s*([-.\d]+)px\)/);
  const yy=transform.match(/translateY\(([-.\d]+)(%|px)?\)/);
  const scale=transform.match(/scale\(([-.\d]+)\)/);
  const rotate=transform.match(/rotate\(([-.\d]+)(?:deg)?\)/);
  return {x:xy?Number(xy[1]):0,y:xy?Number(xy[2]):yy?Number(yy[1])*(yy[2]==='%'?rect.height/100:1):0,scale:scale?Number(scale[1]):1,rotate:rotate?Number(rotate[1]):0,opacity:frame.opacity===undefined?1:Number(frame.opacity)};
 });
 const duration=Number(options.duration||0),delay=Number(options.delay||0),begin=performance.now();
 target.dataset.motion='true';
 return new Promise(resolve=>{
  let raf=0,done=false,lastFrame=performance.now();
  const finish=()=>{if(done)return;done=true;cancelAnimationFrame(raf);clearTimeout(timer);clearInterval(fallback);target.style.transform=saved.transform;target.style.opacity=saved.opacity;delete target.dataset.motion;resolve();};
  const sample=(p:number)=>{const eased=1-Math.pow(1-p,3),f=eased*(points.length-1),index=Math.min(points.length-2,Math.floor(f)),a=points[index],b=points[index+1],q=f-index;const lerp=(x:number,y:number)=>x+(y-x)*q;target.style.transform=`translate(${lerp(a.x,b.x)}px,${lerp(a.y,b.y)}px) rotate(${lerp(a.rotate,b.rotate)}deg) scale(${lerp(a.scale,b.scale)})`;target.style.opacity=String(lerp(a.opacity,b.opacity));};
  const tick=()=>{if(done)return;lastFrame=performance.now();const elapsed=performance.now()-begin-delay;sample(Math.max(0,Math.min(1,elapsed/duration)));if(elapsed>=duration)finish();else raf=requestAnimationFrame(tick);};
  // WPE can suspend rAF after the canvas is detached. Keep transform-only motion progressing.
  const fallback=setInterval(()=>{if(!done&&performance.now()-lastFrame>50){cancelAnimationFrame(raf);tick();}},32);
  const timer=setTimeout(finish,duration+delay+80);sample(0);raf=requestAnimationFrame(tick);
 });
}
