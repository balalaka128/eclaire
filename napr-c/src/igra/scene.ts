import {reduced} from '../ui';
import type {Study} from '../game-types';
type Point={x:number;y:number;a:number;r:number};
type Light={study:Study;seed:number;base:Point;from:Point;to:Point;now:Point};
const rand=(s:number)=>{const n=Math.sin(s*127.1+311.7)*43758.5453;return n-Math.floor(n);};
const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
/** One low-resolution pixel buffer, all 886 registry lights, one upload per frame.
 * Fog is precomputed from three differently scaled layers of A's 128² texture.
 * DOM text retains native device resolution. No per-light canvas draw calls. */
export class LanternScene {
 canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D;w=1;h=1;scale=.5;
 particles:Light[];active:Set<string>;hidden=new Set<string>();phase=0;previousPhase=0;start=0;duration=1250;
 frameIntervals:number[]=[];frameCosts:number[]=[];onPick?:(s:Study,p:{x:number;y:number})=>void;
 private media=matchMedia('(prefers-reduced-motion: reduce)');private revealed=false;private pending=false;private transitionToken=0;private raf=0;private last=0;private visible=true;private disposed=false;private backgrounds:Uint8ClampedArray[]=[];private buffer!:ImageData;
 private textureVersion=0;private paintedVersion=-1;private mist:Uint8Array|null=null;private ro:ResizeObserver;private io:IntersectionObserver;private masks=new Map<number,{r:number;values:Float32Array}>();
 constructor(public host:HTMLElement,studies:Study[],private focusY=.425){
  this.canvas=host.querySelector('canvas')!;this.ctx=this.canvas.getContext('2d',{alpha:false})!;
  this.particles=studies.map((study,seed)=>{const depth=seed%4;const point={x:rand(seed+4),y:rand(seed+190),a:[.16,.26,.45,.7][depth],r:[.6,.95,1.4,2][depth]};return {study,seed,base:{...point},from:{...point},to:{...point},now:{...point}};});
  this.active=new Set(studies.map(s=>s.id));this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(host);
  this.io=new IntersectionObserver(([e])=>{this.visible=e.isIntersecting;this.resume();});this.io.observe(host);
  document.addEventListener('visibilitychange',this.visibility);this.canvas.addEventListener('click',this.pick);
  this.media.addEventListener('change',this.motion);this.resize();fetch('/textures/mist.bin').then(r=>r.arrayBuffer()).then(b=>{if(this.disposed)return;this.mist=new Uint8Array(b);this.textureVersion++;this.resize();});
 }
 private noise(x:number,y:number){return this.mist?this.mist[((Math.floor(y)%128+128)%128)*128+(Math.floor(x)%128+128)%128]/255:(Math.sin(x*.04+y*.015)+1)*.5;}
 resize(){const box=this.host.getBoundingClientRect();this.w=box.width;this.h=box.height;this.scale=Math.min(.5,Math.sqrt(100000/(this.w*this.h)));const w=Math.round(this.w*this.scale),h=Math.round(this.h*this.scale);if(!w||!h)return;
  if(this.canvas.width===w&&this.canvas.height===h&&this.paintedVersion===this.textureVersion)return;
  this.paintedVersion=this.textureVersion;this.canvas.width=w;this.canvas.height=h;this.buffer=this.ctx.createImageData(w,h);this.masks.clear();
  const fogLevels=[1,.77,.52,.27,.04];this.backgrounds=fogLevels.map(()=>new Uint8ClampedArray(w*h*4));
  const radius=this.w>700?this.w*.19:125;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const nx=x/w,ny=y/h;
   const cloud=this.noise(nx*165,ny*160)*.5+this.noise(nx*300+35,ny*240+56)*.32+this.noise(nx*85+66,ny*120+93)*.18;
   const dx=(nx-.5)*this.w/radius,dy=(ny-this.focusY)*this.h/radius;
   const light=Math.exp(-(dx*dx+dy*dy)*1.8),shade=Math.max(0,1-Math.hypot(nx-.5,ny-.42)*.7),grain=(rand(x+y*w)-.5)*2.8;
   const index=(y*w+x)*4;
   for(let phase=0;phase<5;phase++){
    const pixels=this.backgrounds[phase],haze=fogLevels[phase]*Math.min(.64,cloud*1.7);
    pixels[index]=30+shade*9+light*(28+phase*4)+haze*120+grain;
    pixels[index+1]=48+shade*9+light*(20+phase*2)+haze*111+grain;
    pixels[index+2]=43+shade*6+light*6+haze*76+grain;pixels[index+3]=255;
   }
  }
  this.draw(performance.now());this.resume();
 }
 motion=()=>{if(reduced())this.start=0;this.draw(performance.now());this.resume();};
 visibility=()=>{this.last=0;this.resume();};
 resume(){cancelAnimationFrame(this.raf);if(!this.disposed&&!document.hidden&&this.visible&&!reduced()&&!(this.revealed&&performance.now()-this.start>=this.duration))this.raf=requestAnimationFrame(this.tick);}
 tick=()=>{const now=performance.now(),begin=now;this.draw(now);if(this.last&&this.start&&now-this.start<this.duration+50){this.frameIntervals.push(now-this.last);this.frameCosts.push(performance.now()-begin);}this.last=now;this.resume();};
 setStudies(ids:string[],phase:number){
  const next=new Set(ids);if(phase===this.phase&&ids.length===this.active.size&&ids.every(id=>this.active.has(id)))return;
  this.revealed=false;this.active=next;this.previousPhase=this.phase;this.phase=phase;this.pending=!reduced();this.start=0;const token=++this.transitionToken;let rank=0;
  for(const p of this.particles){p.from={...p.now};if(next.has(p.study.id)){
   const i=rank++,theta=rand(p.seed+42)*Math.PI*2,r=Math.sqrt((i+.5)/ids.length);
   p.to=phase===0?{...p.base}:{x:.5+Math.cos(theta)*r*(this.w>700?.25:.32),y:this.focusY+Math.sin(theta)*r*(this.focusY<.4?.07:this.w>700?.19:.115),a:.76+rand(p.seed+7)*.24,r:phase===4?4.7:2+phase*.35+rand(p.seed+8)};
  }else p.to={x:p.now.x+(p.now.x-.5)*.1,y:p.now.y+.025,a:0,r:.35};}
  this.host.dataset.phase=String(phase);if(reduced())this.draw(performance.now());else requestAnimationFrame(()=>requestAnimationFrame(()=>{if(token!==this.transitionToken)return;this.pending=false;this.start=performance.now();this.last=this.start;this.resume();}));
 }
 private mask(radius:number){const key=Math.max(1,Math.round(radius*4));let mask=this.masks.get(key);if(mask)return mask;const r=Math.max(2,Math.ceil(key/4*3)),values=new Float32Array((r*2+1)**2);for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){const d=(x*x+y*y)/(key/4)**2;values[(y+r)*(2*r+1)+x+r]=Math.exp(-d*1.6)*.78+Math.exp(-d*.25)*.22;}mask={r,values};this.masks.set(key,mask);return mask;}
 draw(now:number){if(!this.buffer)return;const p=this.pending?0:!this.start?1:Math.min(1,(now-this.start)/this.duration),ease=1-(1-p)**3;
  const pixels=this.buffer.data,w=this.canvas.width,h=this.canvas.height,from=this.backgrounds[this.previousPhase],to=this.backgrounds[this.phase];
  if(p<1&&this.phase!==this.previousPhase){const k=Math.round(ease*256),inverse=256-k;for(let i=0;i<pixels.length;i+=4){pixels[i]=(from[i]*inverse+to[i]*k)>>8;pixels[i+1]=(from[i+1]*inverse+to[i+1]*k)>>8;pixels[i+2]=(from[i+2]*inverse+to[i+2]*k)>>8;pixels[i+3]=255;}}else pixels.set(to);
  const drift=reduced()?0:Math.sin(now*.00035)*.7;
  for(const light of this.particles){const a=mix(light.from.a,light.to.a,ease);light.now.x=mix(light.from.x,light.to.x,ease);light.now.y=mix(light.from.y,light.to.y,ease);light.now.r=mix(light.from.r,light.to.r,ease);light.now.a=a;
   if(a<.005||this.hidden.has(light.study.id))continue;
   const {x,y,r}=light.now;const focus=Math.exp(-(((x-.5)*this.w/135)**2+((y-this.focusY)*this.h/135)**2)*1.5);
   const alpha=a*(this.phase?1:.2+focus*.65)*(reduced()?1:.94+.06*Math.sin(now*.0008+light.seed));
   const mask=this.mask(r*this.scale),cx=Math.round(x*w+drift),cy=Math.round(y*h),diameter=mask.r*2+1;
   for(let my=-mask.r;my<=mask.r;my++){const yy=cy+my;if(yy<0||yy>=h)continue;for(let mx=-mask.r;mx<=mask.r;mx++){const xx=cx+mx;if(xx<0||xx>=w)continue;const opacity=mask.values[(my+mask.r)*diameter+mx+mask.r]*alpha;if(opacity<.008)continue;const index=(yy*w+xx)*4;pixels[index]+= (255-pixels[index])*opacity;pixels[index+1]+=(225-pixels[index+1])*opacity;pixels[index+2]+=(158-pixels[index+2])*opacity;}}
  }
  this.ctx.putImageData(this.buffer,0,0);
 }
 hideMany(ids:string[]){this.revealed=true;for(const id of ids)this.hidden.add(id);this.draw(performance.now());}
 hide(id:string){this.hidden.add(id);this.draw(performance.now());}
 point(id:string){const p=this.particles.find(p=>p.study.id===id);const box=this.host.getBoundingClientRect();return {x:box.x+(p?.now.x??.5)*this.w,y:box.y+(p?.now.y??this.focusY)*this.h};}
 pick=(e:MouseEvent)=>{const box=this.canvas.getBoundingClientRect(),x=e.clientX-box.x,y=e.clientY-box.y;let best:Light|undefined,d=25;for(const p of this.particles){if(p.now.a<.05||this.hidden.has(p.study.id))continue;const delta=Math.hypot(p.now.x*this.w-x,p.now.y*this.h-y);if(delta<d){best=p;d=delta;}}if(best)this.onPick?.(best.study,this.point(best.study.id));};
 destroy(){this.disposed=true;cancelAnimationFrame(this.raf);this.ro.disconnect();this.io.disconnect();document.removeEventListener('visibilitychange',this.visibility);this.canvas.removeEventListener('click',this.pick);this.media.removeEventListener('change',this.motion);}
}
