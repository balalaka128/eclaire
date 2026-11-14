import '../room-base.css';
import './salle.css';
import qr from 'qrcode-generator';
import {t,$,brand,esc,countText,reduced} from '../ui';
import {selectStudies,roomFilters} from '../world-rules.mjs';
import {getSummary,advanceQuestion,reset,sessionName,type VoteSummary} from '../votes';
import {voteQuestion} from '../questions';
import {leadingChoice} from './status.mjs';
import {Michel} from './michel';
import type {Study} from '../game-types';

export async function mountSalle(app:HTMLElement=$('#app')) {
 document.title=t('title');
 document.body.classList.add('room-mode','presentation-mode');
 const session=sessionName();
 const url=new URL('/vote',location.origin);url.searchParams.set('session',session);
 let studies:Study[]=[],summary:VoteSummary|undefined,disposed=false,busy=false;
 let pollTimer:ReturnType<typeof setTimeout>|undefined,finalTimer:ReturnType<typeof setTimeout>|undefined;
 let resultTimer:ReturnType<typeof setInterval>|undefined;
 app.innerHTML=`<main class="hall"><section class="journey"><header>${brand()}<span>${t('subtitle')}</span></header><div class="hall-layout"><section class="hall-content"><div class="hall-intro" hidden><h1>${t('salleTitle')}</h1><p>${t('salleIntro')}</p></div><div class="hall-question" hidden></div><section class="results" hidden></section></section><aside class="audience-panel"><div class="qr-panel"><div class="qr-code"></div><div class="qr-copy"><h3>${t('join')}</h3><p>${t('qrHint')}</p><a href="${esc(url.href)}" target="_blank" rel="noopener" aria-label="${t('qrLink')}">${esc(url.href)}</a></div></div><div class="live-status" role="status" aria-live="polite" aria-atomic="true"><div class="session-counts"><div><strong data-connected>0</strong><small>${t('roomConnected')}</small></div><div><strong data-chosen>0</strong><small>${t('roomChosen')}</small></div></div></div></aside><div class="michel-lane" aria-hidden="true"></div></div><div class="connection" role="status">${t('connecting')}</div></section></main>`;
 const michel=new Michel($('.michel-lane',app));
 const code=qr(0,'M');code.addData(url.href);code.make();
 $('.qr-code',app).innerHTML=code.createSvgTag({cellSize:4,margin:3,scalable:true});
 const el=(selector:string)=>$(selector,app);
 function showVotes(next:VoteSummary) {
  const choices=voteQuestion(next.question)?.choices||[];
  const winner=leadingChoice(choices,next.counts);
  const max=Math.max(0,...choices.map(([value])=>next.counts[value]||0));
  const unique=choices.filter(([value])=>(next.counts[value]||0)===max).length===1;
  for(const row of app.querySelectorAll<HTMLElement>('[data-answer]')) {
   const value=row.dataset.answer!,count=next.counts[value]||0;
   row.classList.toggle('leading',count>0&&value===winner);
   $('.answer-count',row).textContent=String(count);
   $('.answer-fill',row).style.transform=`scaleX(${next.total?count/next.total:0})`;
   $('.answer-crown',row).hidden=!(count>0&&value===winner);
  }
  el('[data-connected]').textContent=String(next.connected);
  el('[data-chosen]').textContent=String(next.chosen);
  if(next.room.stage!=='done')michel.setState(next.room.stage==='intro'?'attente':unique&&max>next.total/2?'majorite':'vote');
 }
 function render(next:VoteSummary,transition=false) {
  const stage=next.room.stage;
  const initial=stage==='intro',done=stage==='done';
  clearTimeout(finalTimer);clearInterval(resultTimer);
  el('.hall').dataset.stage=stage;
  el('.hall-intro').hidden=!initial;el('.hall-question').hidden=initial||done;el('.results').hidden=!done;
  const filters=roomFilters(next.room),selected:Study[]=selectStudies(studies,filters);
  if(!initial&&!done) {
   const q=voteQuestion(next.question)!;
   const phase=filters.near?'near':filters.age?'age':filters.type2?'diagnosisCount':filters.france?'france':'world';
   el('.hall-question').innerHTML=`<div class="study-count"><strong>${selected.length}</strong><span>${t(phase)}</span></div><span class="eyebrow">${t('heroMichelMeta')}</span><h1>${q.title}</h1><div class="hall-answers">${q.choices.map(([value,label])=>`<div class="answer" data-answer="${value}"><div class="answer-top"><span class="answer-label">${esc(label)}</span><span class="answer-crown" hidden aria-hidden="true">♛</span><strong class="answer-count">0</strong></div><div class="answer-track"><div class="answer-fill"></div></div></div>`).join('')}</div>`;
  }
  if(done) {
   // All result copy comes from the approved catalog or the existing study data.
   const heading=filters.type2?countText(selected.length,filters.near?'finalTitle':'finalGeneric',filters.near?'finalTitleSingular':'finalGenericSingular'):t('prepare_title');
   const detail=filters.type2?t('finalNote'):t('diagnosisCheck');
   const cards=filters.type2?selected:[];
   const pages=Array.from({length:Math.ceil(cards.length/3)},(_,index)=>`<div class="hall-studies" data-active="${index===0}">${cards.slice(index*3,index*3+3).map(study=>`<article class="hall-study"><span>${esc(study.id)}</span><h2>${esc(study.frenchTitle||study.title)}</h2><p>${esc(study.city)}</p></article>`).join('')}</div>`);
   el('.results').innerHTML=`<div class="results-heading"><span class="eyebrow">${t('studiesLabel')}</span><h1>${heading}</h1><p>${detail}</p></div><div class="study-pages">${pages.join('')}</div><div class="study-page-dots" aria-hidden="true">${pages.length>1?pages.map((_,i)=>`<i class="${i===0?'active':''}"></i>`).join(''):''}</div><footer>${t('source')}</footer>`;
   // Cycle every result on the projector; the phone keeps the entire single column.
   if(pages.length>1) {
    let index=0;
    resultTimer=setInterval(()=>{
     if(innerWidth<=760||document.hidden)return;
     index=(index+1)%pages.length;
     for(const [i,page] of [...app.querySelectorAll<HTMLElement>('.hall-studies')].entries()) {
      page.dataset.active=String(i===index);
      if(i===index&&!reduced())page.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:600});
     }
     for(const [i,dot] of [...app.querySelectorAll('.study-page-dots i')].entries())dot.classList.toggle('active',i===index);
    },8000);
   }
   michel.setState(filters.type2&&selected.length?'trouve':'fin',true);
   finalTimer=setTimeout(()=>{if(!disposed)michel.setState('fin',true);},10000);
  }
  summary=next;showVotes(next);
  if(transition) {
   if(!done)michel.transition();
   if(!reduced())el('.hall-content').animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],{duration:650,easing:'cubic-bezier(.2,.7,.2,1)'});
  }
 }
 async function poll() {
  if(disposed)return;
  try {
   if(busy)return;
   const expected=summary?.question,next=await getSummary(session);
   if(disposed||busy||summary?.question!==expected)return;
   el('.connection').textContent='';
   if(next.question!==summary?.question||next.room.stage!==summary?.room.stage)render(next,true);
   else {summary=next;showVotes(next);}
  }catch {if(!disposed)el('.connection').textContent=t('connectionError');}
  finally {if(!disposed)pollTimer=setTimeout(poll,1000);}
 }
 async function advance() {
  if(busy||disposed||!summary||summary.room.stage==='done')return;
  busy=true;
  try {
   // Read fresh counts: the keyboard fallback must not use a stale polled winner.
   const fresh=await getSummary(session);
   if(disposed)return;
   if(fresh.question!==summary.question){render(fresh,true);return;}
   const choice=leadingChoice(voteQuestion(fresh.question)?.choices||[],fresh.counts);
   const next=await advanceQuestion(session,fresh.question,choice);
   if(!disposed){render(next,true);el('.connection').textContent='';}
  }catch(error) {
   if(!disposed) {
    if((error as Error).message==='stale_question') {
     try {const next=await getSummary(session);if(!disposed)render(next,true);}catch {if(!disposed)el('.connection').textContent=t('connectionError');}
    }else el('.connection').textContent=t('connectionError');
   }
  }finally {await new Promise(resolve=>setTimeout(resolve,650));busy=false;}
 }
 const onKey=(event:KeyboardEvent)=>{
  if(event.key!=='Enter'||event.repeat||event.altKey||event.ctrlKey||event.metaKey)return;
  if((event.target as Element)?.closest('a,button,input,textarea,select,[contenteditable]'))return;
  event.preventDefault();void advance();
 };
 document.addEventListener('keydown',onKey);
 function dispose() {
  if(disposed)return;disposed=true;clearTimeout(pollTimer);clearTimeout(finalTimer);clearInterval(resultTimer);michel.destroy();
  document.removeEventListener('keydown',onKey);window.removeEventListener('pagehide',onPageHide);
  window.removeEventListener('eclaire:open-product',dispose);document.body.classList.remove('room-mode');
 }
 const onPageHide=(event:PageTransitionEvent)=>{if(!event.persisted)dispose();};
 window.addEventListener('pagehide',onPageHide);window.addEventListener('eclaire:open-product',dispose);
 try {
  const entryUrl=new URL(location.href);
  if(entryUrl.searchParams.get('restart')==='1') {
   await reset(session);entryUrl.searchParams.delete('restart');history.replaceState(history.state,'',entryUrl.pathname+entryUrl.search+entryUrl.hash);
  }
  const response=await fetch('/world.json');if(!response.ok)throw Error('world');
  studies=(await response.json()).studies;
  const next=await getSummary(session);if(disposed)return dispose;
  render(next);el('.connection').textContent='';el('.hall').dataset.ready='true';void poll();
 }catch {if(!disposed)el('.connection').textContent=t('loadError');}
 return dispose;
}
void mountSalle();
