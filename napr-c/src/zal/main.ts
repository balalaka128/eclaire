import '../room-base.css';import './salle.css';
import qr from 'qrcode-generator';
import approvedCopy from '../copy.json';
import {t,$,brand,esc,fly,elementCenter,updateCounter,dialog,countText,playMotion,reduced} from '../ui';
import {LanternScene} from '../igra/scene';import {Pocket} from '../igra/pocket';import {selectStudies} from '../world-rules.mjs';import {renderProductCards} from '../product-bridge';
import {getSummary,advanceQuestion,reset,sessionName,type VoteSummary} from '../votes';import {voteQuestion,questionType} from '../questions';import {portrait} from './portraits';import type {Study,Filters} from '../game-types';

export async function mountSalle(app:HTMLElement=$('#app')){
document.title=t('title');document.body.classList.add('room-mode','presentation-mode');
const session=sessionName();let studies:Study[]=[],world:any,scene:LanternScene;let summary:VoteSummary={question:'',counts:{},total:0,room:{stage:'hero',hero:null,answers:{}}};let chosen='claire',hero='claire',kind='hero',filters:Filters={},busy=false,disposed=false,ready=false,pollTimer:ReturnType<typeof setTimeout>;let lastCounts:Record<string,number>={};
const url=new URL('/vote',location.origin);url.searchParams.set('session',session);
app.innerHTML=`<main class="hall"><section class="journey"><div class="lantern-scene" data-phase="0"><canvas aria-label="${t('canvasLabel')}"></canvas></div><header>${brand()}<span>${t('subtitle')}</span></header><section class="hall-intro" hidden><span class="eyebrow">${t('salleIntro')}</span><h1>${t('salleTitle')}</h1></section><section class="heroes" hidden>${['claire','daughter','doctor'].map((h,i)=>`<button class="hero" data-hero="${h}"><span class="hero-portrait">${portrait(h)}</span><span class="hero-number">0${i+1}</span><h2>${t(h==='claire'?'heroClaire':h==='daughter'?'heroDaughter':'heroDoctor')}</h2><p>${t(h==='claire'?'heroClaireMeta':h==='daughter'?'heroDaughterMeta':'heroDoctorMeta')}</p><span class="hero-votes"><b>0</b> ${t('vote')}</span></button>`).join('')}</section><div class="counter-wrap" hidden><div class="counter" aria-live="polite"><div class="digits"></div><p class="count-label"></p></div><div class="chapter"><span></span><b>${t('lightHint')}</b><span></span></div></div><div class="hall-question" hidden></div><aside class="qr-panel"><div class="qr-code"></div><div><h3>${t('join')}</h3><p>${t('qrHint')}</p><a href="${esc(url.href)}" target="_blank" rel="noopener" aria-label="${t('qrLink')}">${esc(url.href)}</a><span class="vote-total">${countText(0,'room_votes')}</span></div></aside><div class="host-controls"><button class="host-next primary">${t('hostContinue')} ↗</button><span>${t('hostHint')}</span></div><button class="host-reset" aria-label="${t('hostReset')}">↺</button><div class="pocket-host"></div><div class="connection" role="status"></div></section><section class="results" hidden></section></main>`;
const pocket=new Pocket($('.pocket-host'));pocket.button.hidden=true;$('.pocket-host').hidden=true;
$('.connection').textContent=t('connecting');
$<HTMLButtonElement>('.host-next').disabled=true;
const code=qr(0,'M');code.addData(url.href);code.make();$('.qr-code').innerHTML=code.createSvgTag({cellSize:4,margin:2,scalable:true});
for(const b of document.querySelectorAll<HTMLButtonElement>('[data-hero]'))b.onclick=()=>{if(!busy&&ready)choose(b.dataset.hero!);};
function choose(choice:string){chosen=choice;if(kind==='hero'){for(const h of document.querySelectorAll<HTMLElement>('.hero'))h.classList.toggle('selected',h.dataset.hero===choice);}else for(const b of document.querySelectorAll<HTMLElement>('[data-answer]'))b.classList.toggle('selected',b.dataset.answer===choice);}
function controlsDisabled(disabled:boolean){
 for(const button of app.querySelectorAll<HTMLButtonElement>('[data-answer],[data-hero],.host-next'))button.disabled=disabled||!ready||kind==='done';
}
function showVotes(next:VoteSummary,animate=false){
 if(animate&&next.question===summary.question){
  for(const [choice,count] of Object.entries(next.counts)){
   const target=kind==='hero'?$(`[data-hero="${choice}"] .hero-portrait`):$(`[data-answer="${choice}"]`);
   for(let i=0;target&&i<Math.min(count-(lastCounts[choice]||0),8);i++)setTimeout(()=>{if(!disposed&&target.isConnected)fly({x:innerWidth*(.35+Math.random()*.3),y:innerHeight-16},elementCenter(target));},i*180);
  }
 }
 if(next.total>summary.total){const winner=Object.entries(next.counts).sort((a,b)=>b[1]-a[1])[0]?.[0];if(winner)choose(winner);}
 summary=next;lastCounts={...next.counts};$('.vote-total').textContent=countText(next.total,'room_votes','voteSingular');
 if(kind==='hero')for(const node of app.querySelectorAll<HTMLElement>('.hero')){const count=next.counts[node.dataset.hero!]||0;$('.hero-votes',node).innerHTML=`<b>${count}</b> ${t(count===1?'vote':'votes')}`;}
}
async function poll(){
 if(disposed)return;
 try{
  if(busy)return;
  const expected=summary.question,next=await getSummary(session);
  if(disposed||busy||summary.question!==expected)return;
  $('.connection').textContent='';
  if(next.question!==summary.question){
   if(next.room.stage==='hero'&&kind!=='hero'){location.reload();return;}
   busy=true;controlsDisabled(true);
   try{await restore(next);await new Promise(resolve=>setTimeout(resolve,450));}finally{busy=false;controlsDisabled(false);}
  }else showVotes(next,true);
 }catch{if(!disposed)$('.connection').textContent=t('connectionError');}
 finally{if(!disposed)pollTimer=setTimeout(poll,1000);}
}
function renderQuestion(){const q=voteQuestion(summary.question);if(!q)return;const h=$('.hall-question');h.innerHTML=`<span class="eyebrow">${t(hero==='claire'?'heroClaire':hero==='daughter'?'heroDaughter':'heroDoctor')} · ${t('lyon')}</span><h1>${q.title}</h1><div class="hall-answers">${q.choices.map(([value,label])=>`<button class="answer" data-answer="${value}">${label}<span>↗</span></button>`).join('')}</div>`;for(const b of h.querySelectorAll<HTMLButtonElement>('[data-answer]'))b.onclick=()=>{if(!busy&&ready)choose(b.dataset.answer!);};chosen=q.choices[0][0];choose(chosen);}
function apply(){const selected:Study[]=selectStudies(studies,filters);const phase=filters.near?4:filters.age?3:filters.type2?2:filters.france?1:0;scene.setStudies(selected.map(s=>s.id),phase);updateCounter($('.counter'),selected.length,t(phase===4?'near':phase===3?'age':phase===2?'diagnosisCount':phase===1?'france':'world'));return selected;}
async function restore(next:VoteSummary,animateFinal=false){
 if(disposed)return;
 summary=next;kind=next.room.stage;hero=next.room.hero||'claire';filters={};pocket.keys.clear();
 $('.pocket-count',pocket.button).textContent='0';
 const answers=next.room.answers;
 if(kind!=='hero')filters.france=true;
 if(answers.diagnosis==='type2'){filters.type2=true;pocket.add('doctorClinical');}
 else if(answers.diagnosis==='unknown')pocket.add('doctorDiagnosis');
 if(answers.age==='unknown')pocket.add('doctorAge');
 else if(answers.age)filters.age=answers.age==='55'?[55,64]:answers.age==='18'?[18,39]:[75,140];
 if(answers.city==='lyon'){filters.near=true;filters.adult=true;}
 else if(answers.city==='unknown')pocket.add('doctorCity');
 if(kind==='done'&&filters.type2)pocket.add('doctorCriteria');
 const atStart=kind==='hero',atEnd=kind==='done';
 $('.hall').classList.toggle('playing',!atStart);if(!atEnd)$('.hall').classList.remove('complete');
 $('.heroes').hidden=!atStart;$('.hall-intro').hidden=!atStart;$('.counter-wrap').hidden=atStart;$('.hall-question').hidden=atStart||atEnd;
 $('.qr-panel').hidden=atEnd;$('.host-controls').hidden=atEnd;$('.pocket-host').hidden=atStart||atEnd;pocket.button.hidden=atStart||atEnd;
 $('.results').hidden=true;
 $('.host-next').textContent=t(atStart?'hostContinue':'hostSkip')+' ↗';
 if(atStart)choose(next.room.hero||'claire');else if(!atEnd)renderQuestion();
 const selected=atStart?studies:apply();
 if(atEnd){
  if(animateFinal&&!reduced())await new Promise(resolve=>setTimeout(resolve,1200));
  if(!disposed)await finish(filters.type2?selected:[],animateFinal);
 }
 const winner=Object.entries(next.counts).sort((a,b)=>b[1]-a[1])[0]?.[0];if(winner&&!atEnd)choose(winner);
 showVotes(next);controlsDisabled(busy);
}
async function advance(){
 if(busy||!ready||disposed||kind==='done')return;
 busy=true;controlsDisabled(true);
 try{
  const next=await advanceQuestion(session,summary.question,chosen);
  await restore(next,true);
 }catch(error){
  if(!disposed){
   if((error as Error).message==='stale_question')try{await restore(await getSummary(session));}catch{$('.connection').textContent=t('connectionError');}
   else $('.connection').textContent=t('connectionError');
  }
 }finally{
  // Keep the new question locked through its entrance: a physical double tap or
  // second Enter must never answer the newly rendered question by default.
  await new Promise(resolve=>setTimeout(resolve,450));busy=false;
  if(!disposed)controlsDisabled(false);
 }
}
$('.host-next').addEventListener('click',advance);
async function restart(){try{await reset(session);location.reload();}catch{if(!disposed)$('.connection').textContent=t('connectionError');}}
$('.host-reset').addEventListener('click',restart);
const onKey=(e:KeyboardEvent)=>{if(disposed||!ready)return;if(document.querySelector('dialog[open]'))return;if(e.key==='Enter'){e.preventDefault();if(!e.repeat)void advance();}if(busy)return;if(/^[1-4]$/.test(e.key)){const options=kind==='hero'?['claire','daughter','doctor']:voteQuestion(summary.question)?.choices.map(c=>c[0])||[];if(options[Number(e.key)-1])choose(options[Number(e.key)-1]);}};
document.addEventListener('keydown',onKey);
async function finish(selected:Study[],animate=true){
 const results=$<HTMLElement>('.results');
 const points=new Map(selected.map(study=>[study.id,scene.point(study.id)]));
 const heading=!filters.type2?`<div class="results-heading"><h2>${t('prepare_title')}</h2><p>${t('diagnosisCheck')}</p></div>`:`<div class="results-heading"><span class="eyebrow">${t(filters.near?'within':'studiesLabel')}</span><h2>${countText(selected.length,filters.near?'finalTitle':'finalGeneric',filters.near?'finalTitleSingular':'finalGenericSingular')}</h2><p>${countText(selected.length,'salleFinal')}</p></div>`;
 results.innerHTML=`${heading}<div class="product-cards"></div><footer><span>${t('source')}</span><button class="restart">${t('startAgain')} ↗</button></footer>`;
 await renderProductCards($('.product-cards',results),selected.map(study=>study.id),{
  who:hero==='daughter'?'close':'me',diagnosis:filters.type2?'type2':undefined,
  age:filters.age?(filters.age[0]===75?'75 et plus':`${filters.age[0]}–${filters.age[1]}`):undefined,
  city:filters.near?'Lyon':undefined,
  questions:filters.type2?[...pocket.keys].map(key=>t(key)):hero==='daughter'?[approvedCopy.copy.unknownCloseQ1,approvedCopy.copy.unknownCloseQ2,approvedCopy.copy.unknownCloseQ3]:[approvedCopy.copy.unknownQ1,approvedCopy.copy.unknownQ2,approvedCopy.copy.unknownQ3],
 });
 if(disposed)return;
 results.hidden=false;$('.hall').classList.add('complete');
 for(const selector of ['.counter-wrap','.pocket-host','.hall-question','.qr-panel','.host-controls'])$(selector).hidden=true;
 $('.restart',results).addEventListener('click',restart);
 const cards=[...results.querySelectorAll<HTMLElement>('.study-card[data-study]')];
 const layouts=cards.map(card=>({card,bounds:card.getBoundingClientRect()}));
 scene.hideMany((selected.length?selected:studies).map(study=>study.id));
 for(const [index,{card,bounds}] of layouts.entries()){
  const from=points.get(card.dataset.study!);
  if(animate&&from&&!reduced()&&bounds.top<innerHeight)void playMotion(card,[{transform:`translate(${from.x-bounds.x-bounds.width/2}px,${from.y-bounds.y-bounds.height/2}px) scale(.035)`,opacity:.6},{transform:'none',opacity:1}],{duration:1000,delay:index*95},bounds);
 }
}
function dispose(){if(disposed)return;disposed=true;clearTimeout(pollTimer);scene?.destroy();document.removeEventListener('keydown',onKey);document.body.classList.remove('room-mode');window.removeEventListener('eclaire:open-product',dispose);window.removeEventListener('pagehide',onPageHide);}
window.addEventListener('eclaire:open-product',dispose);
const onPageHide=(event:PageTransitionEvent)=>{if(!event.persisted)dispose();};
window.addEventListener('pagehide',onPageHide);
try{
 const response=await fetch('/world.json');if(!response.ok)throw Error('world');world=await response.json();studies=world.studies;
 if(disposed)return dispose;
 scene=new LanternScene($('.lantern-scene'),studies);
 scene.onPick=study=>dialog(`<span class="eyebrow">${study.id}</span><h2>${esc(study.frenchTitle||study.title)}</h2><p>${esc(study.city)}</p>`);
 (window as any).__lantern=scene;
 await restore(await getSummary(session));if(disposed)return dispose;
 $('.connection').textContent='';ready=true;controlsDisabled(false);void poll();
}catch{if(!disposed)$('.connection').textContent=t('loadError');}
return dispose;
}
void mountSalle();
