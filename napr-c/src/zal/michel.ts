import lines from './repliques.json';
import {esc} from '../ui';
import {walkLimit} from './motion-layout.mjs';
type Situation=keyof typeof lines;
const faces={attente:'frown',vote:'tangled',majorite:'tangled',suite:'tangled',trouve:'stars',fin:'smile'} as const;

/** One bounded lane keeps both Michel and his speech away from the QR and votes. */
export class Michel {
 private state:Situation='attente';
 private timer:ReturnType<typeof setTimeout>|undefined;
 private finishSpeech:ReturnType<typeof setTimeout>|undefined;
 private bubble:HTMLElement;
 private actor:HTMLElement;
 private lane:HTMLElement;
 private motion:Animation|undefined;
 private observer:ResizeObserver;
 private preference=matchMedia('(prefers-reduced-motion: reduce)');
 private disposed=false;
 private sequence=0;
 private x=0;
 private direction=1;
 constructor(lane:HTMLElement) {
  this.lane=lane;
  lane.innerHTML=`<div class="michel-walker"><div class="michel-bubble"></div><div class="michel-hop"><div class="michel-figure"><img class="michel-costume" src="/michel/body.png" alt="" width="285" height="314">${['frown','tangled','stars','smile'].map(face=>`<img class="michel-face" data-face="${face}" src="/michel/${face}.png" alt="">`).join('')}<img class="michel-cap" src="/michel/body.png" alt="" width="285" height="314"></div></div></div>`;
  this.actor=lane.querySelector('.michel-walker')!;
  this.bubble=lane.querySelector('.michel-bubble')!;
  this.observer=new ResizeObserver(()=>this.walk());this.observer.observe(lane);
  const panel=lane.closest('.hall')?.querySelector('.audience-panel');if(panel)this.observer.observe(panel);
  this.preference.addEventListener('change',this.onPreference);
  this.setFace();this.timer=setTimeout(()=>this.say(),1800);
 }
 private onPreference=()=>this.walk();
 private walk() {
  if(this.motion) {
   this.x=new DOMMatrixReadOnly(getComputedStyle(this.actor).transform).m41;
   this.motion.cancel();this.motion=undefined;
  }
  if(this.disposed)return;
  const lane=this.lane.getBoundingClientRect();
  const body=this.actor.querySelector<HTMLElement>('.michel-hop')!;
  const height=body.offsetHeight,width=body.offsetWidth;
  const obstacles=[...this.lane.closest('.hall')!.querySelectorAll<HTMLElement>('.qr-panel,.live-status')].map(el=>{
   const r=el.getBoundingClientRect();return {left:r.left-lane.left,top:r.top-lane.top,bottom:r.bottom-lane.top};
  });
  const end=walkLimit(lane.width-8,width,lane.height-height,lane.height,obstacles);
  this.x=Math.min(Math.max(8,this.x),Math.max(8,end));
  this.actor.style.transform=`translateX(${this.x}px)`;
  this.positionBubble();
  if(this.preference.matches)return;
  if(this.x>=end-1)this.direction=-1;
  if(this.x<=9)this.direction=1;
  // Instant reflection, synchronized with the next leg; never interpolate through zero.
  this.actor.querySelector<HTMLElement>('.michel-figure')!.style.transform=`scaleX(${this.direction})`;
  this.actor.dataset.direction=String(this.direction);
  const target=this.direction===1?Math.max(8,end):8;
  this.motion=this.actor.animate([{transform:`translateX(${this.x}px)`},{transform:`translateX(${target}px)`}],{
   duration:Math.max(1200,Math.abs(target-this.x)*8),fill:'forwards',easing:'ease-in-out',
  });
  this.motion.onfinish=()=>{this.x=target;this.direction*=-1;this.walk();};
  if(this.bubble.classList.contains('visible'))this.motion.pause();
 }
 private positionBubble() {
  const lane=this.lane.getBoundingClientRect();
  const body=this.actor.querySelector<HTMLElement>('.michel-hop')!;
  const x=new DOMMatrixReadOnly(getComputedStyle(this.actor).transform).m41;
  const width=this.bubble.offsetWidth;
  const mobile=innerWidth<=760;
  let left=body.offsetWidth+18;
  if(mobile)left=Math.max(0,(lane.width-width)/2)-x;
  else if(x+left+width>lane.width-8)left=-width-18;
  left=Math.max(8-x,Math.min(left,lane.width-width-8-x));
  this.bubble.style.left=`${left}px`;
  this.bubble.dataset.side=mobile?'above':left<0?'left':'right';
  this.bubble.style.setProperty('--tail-x',`${Math.max(22,Math.min(width-22,x+body.offsetWidth/2-(x+left)))}px`);
 }
 private setFace() {
  for(const face of this.lane.querySelectorAll<HTMLElement>('.michel-face'))face.classList.toggle('active',face.dataset.face===faces[this.state]);
  this.lane.dataset.mood=this.state;
 }
 setState(state:Situation,speak=false) {
  if(state===this.state&&!speak)return;
  this.state=state;this.setFace();this.walk();
  if(speak)this.say();
 }
 transition() {this.say('suite');}
 private say(situation:Situation=this.state) {
  if(this.disposed)return;
  clearTimeout(this.timer);clearTimeout(this.finishSpeech);
  const pool=lines[situation];
  this.bubble.innerHTML=esc(pool[this.sequence++%pool.length]);
  this.motion?.pause();this.positionBubble();
  this.bubble.classList.add('visible');this.actor.classList.add('speaking');
  this.finishSpeech=setTimeout(()=>{
   this.bubble.classList.remove('visible');
   this.timer=setTimeout(()=>{
    this.actor.classList.remove('speaking');this.motion?.play();
    this.timer=setTimeout(()=>this.say(),4000+Math.random()*4000);
   },260);
  },3000);
 }
 destroy() {
  this.disposed=true;clearTimeout(this.timer);clearTimeout(this.finishSpeech);this.motion?.cancel();
  this.observer.disconnect();this.preference.removeEventListener('change',this.onPreference);
 }
}
