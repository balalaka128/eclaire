import './vote.css';
import {portrait} from '../zal/portraits';
import {t,$,esc,brand,reduced} from '../ui';
import {voteQuestion} from '../questions';
import {getSummary,sendVote,ping,sessionName,type VoteSummary} from '../votes';
import {roomFilters,selectStudies,nearestWorld} from '../world-rules.mjs';
import type {Study} from '../game-types';

const session=sessionName();
const steps=[['diagnosis','voteStepDiagnostic'],['age','voteStepAge'],['city','voteStepCity'],['done','voteStepStudies']] as const;
let summary:VoteSummary|undefined,studies:Study[]|undefined;
let sending=false,stopped=false,transitioning=false;
let displayedCount=0,frame=0,revision=0,lifecycle=0;
let pollTimer:ReturnType<typeof setTimeout>,resultTimer:ReturnType<typeof setTimeout>;
let id='';
try{id=localStorage.getItem('eclaire-voter')||crypto.randomUUID();localStorage.setItem('eclaire-voter',id);}catch{id=crypto.randomUUID();}
// Heartbeats never feed the voting UI or its request revision.
let heartbeatTimer:ReturnType<typeof setInterval>|undefined,heartbeatPending=false;
async function heartbeat(){
 if(stopped||document.hidden||heartbeatPending)return;
 heartbeatPending=true;
 try{await ping(session,id);}catch{}finally{heartbeatPending=false;}
}
function startPresence(){
 clearInterval(heartbeatTimer);
 if(stopped||document.hidden)return;
 void heartbeat();heartbeatTimer=setInterval(heartbeat,5000);
}
document.addEventListener('visibilitychange',startPresence);
window.addEventListener('pagehide',()=>clearInterval(heartbeatTimer));
window.addEventListener('pageshow',()=>{if(!stopped)startPresence();});
document.title=t('title');
$('#app').innerHTML=`<main class="vote-page"><header>${brand()}<span class="vote-live" role="status">${t('connecting')}</span></header><ol class="vote-path">${steps.map(([stage,key],i)=>`<li data-step="${stage}"><span class="step-mark" aria-hidden="true">${i+1}</span><span>${t(key)}</span></li>`).join('')}</ol><section class="vote-studies"><div class="vote-studies-number" aria-hidden="true">–</div><p>${t('voteStudiesLabel')}</p></section><section class="vote-content" aria-live="polite" aria-atomic="true"></section><p class="vote-error" role="status"></p><footer>${t('privacy')}</footer></main>`;
const content=$('.vote-content'),counter=$('.vote-studies-number');
function connection(ok:boolean){
 const badge=$('.vote-live');badge.classList.toggle('connected',ok);
 badge.textContent=t(ok?'voteLive':'voteConnectionError');
}
function selected(state:VoteSummary):Study[]{
 return selectStudies(studies||[],roomFilters(state.room));
}
function setCount(n:number){displayedCount=n;counter.textContent=String(n);}
function updatePath(){
 if(!summary)return;
 for(const [stage] of steps){
  const item=$(`[data-step="${stage}"]`);
  const complete=stage==='done'?summary.room.stage==='done':Boolean(summary.room.answers[stage]);
  const current=summary.room.stage===stage||(summary.room.stage==='intro'&&stage==='diagnosis');
  item.classList.toggle('complete',complete);item.classList.toggle('current',current);
  if(current)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');
  $('.step-mark',item).textContent=complete?'✓':String(steps.findIndex(s=>s[0]===stage)+1);
 }
}
function votesText(){const n=summary?.total||0;return t(n===0?'voteRoomZero':n===1?'voteRoomOne':'voteRoomTotal').replace('{n}',String(n));}
function updateVotes(){const node=$('.vote-total',content);if(node&&node.textContent!==votesText())node.textContent=votesText();}
function intro(){return `<h1>${t('voteWaitingTitle')}</h1><p>${t('voteWaitingText')}</p><p class="vote-status">${t('voteBeforeStart')}</p>`;}
function render(){
 if(transitioning||!studies)return;
 updatePath();
 if(!summary||summary.room.stage==='intro'){content.innerHTML=intro();return;}
 const matches=selected(summary),count=matches.length,q=voteQuestion(summary.question);
 if(summary.room.stage==='done'){
  if(summary.room.answers.diagnosis!=='type2'){
   content.innerHTML=`<h1>${t('prepare_title')}</h1><p>${t('diagnosisCheck')}</p><p class="vote-status">${t('voteFinalText')}</p>`;
   return;
  }
  const filters=roomFilters(summary.room);
  content.innerHTML=`<h1>${t('voteFinalTitle').replace('{n}',String(count))}</h1><p class="vote-status">${t('voteFinalText')}</p><ul class="vote-study-list">${matches.map(study=>{
   const params=new URLSearchParams({study:study.id});
   if(filters.near)params.set('city','Lyon');
   if(filters.age)params.set('age',filters.age[0]===75?'75 et plus':`${filters.age[0]}–${filters.age[1]}`);
   const city=nearestWorld(study,filters.near?'Lyon':'')?.city||study.city;
   return `<li><a data-study="${esc(study.id)}" href="/?${esc(params.toString())}"><span>${esc(study.frenchTitle||study.title)}</span><small>${esc(city)}</small><i aria-hidden="true">↗</i></a></li>`;
  }).join('')}</ul>`;
  return;
 }
 if(!q){content.innerHTML=intro();return;}
 const label=q.choices.find(([choice])=>choice===summary?.choice)?.[1];
 const michel=`<aside class="vote-michel">${portrait('michel')}<p>${t('heroMichelMeta')}</p></aside>`;
 content.innerHTML=michel+(summary.voted
  ?`${label?`<h1>${t('voteChoice').replace('{choix}',esc(label))}</h1>`:''}<p class="vote-status">${t('voteReceived')}</p><p class="vote-total">${votesText()}</p>`
  :`<span class="vote-eyebrow">${t('voteOpen')}</span><h1>${q.title}</h1><div class="vote-options">${q.choices.map(([choice,label],i)=>`<button data-choice="${choice}"><span>${esc(label)}</span><i aria-hidden="true">${String(i+1).padStart(2,'0')}</i></button>`).join('')}</div><p class="vote-total">${votesText()}</p>`);
 for(const button of content.querySelectorAll<HTMLButtonElement>('[data-choice]'))button.onclick=()=>void vote(button.dataset.choice!);
}
function cancelResult(){cancelAnimationFrame(frame);clearTimeout(resultTimer);transitioning=false;}
function showResult(target:number){
 cancelResult();transitioning=true;updatePath();
 const from=displayedCount,start=performance.now();
 const stage=summary?.answeredStage;
 const answer=stage?summary?.room.answers[stage]:undefined;
 const label=stage? voteQuestion(stage)?.choices.find(([choice])=>choice===answer)?.[1]:undefined;
 const roomAnswer=label?`<p class="vote-room-answer">${t('voteRoomAnswer').replace('{choix}',esc(label))}</p>`:'';
 content.innerHTML=`<div class="vote-result"><h1>${t('voteStepResult').replace('{n}',String(target))}</h1>${roomAnswer}<p class="vote-status">${t('voteNext')}</p></div>`;
 const tick=(now:number)=>{
  const progress=Math.min((now-start)/1900,1);
  setCount(Math.round(from+(target-from)*(1-(1-progress)**3)));
  if(progress<1)frame=requestAnimationFrame(tick);
 };
 if(reduced()||from===target)setCount(target);else frame=requestAnimationFrame(tick);
 resultTimer=setTimeout(()=>{cancelResult();setCount(target);render();},2500);
}
function accept(next:VoteSummary){
 const previous=summary;
 if(previous?.question!==next.question||next.voted)$('.vote-error').textContent='';
 summary=next;
 const target=selected(next).length;
 $('.vote-studies').setAttribute('aria-label',`${target} ${t('voteStudiesLabel')}`);
 $('.vote-studies').dataset.value=String(target);
 const stageChanged=previous&&previous.room.stage!==next.room.stage;
 if(stageChanged&&next.room.stage!=='intro'&&!(previous.room.stage==='intro'&&next.room.stage==='diagnosis')){showResult(target);return;}
 if(next.room.stage==='intro'){cancelResult();}
 if(!transitioning)setCount(target);
 if(!previous||previous.question!==next.question||previous.voted!==next.voted||previous.choice!==next.choice)render();
 else updateVotes();
}
async function vote(choice:string){
 if(sending||!summary||summary.voted||transitioning)return;
 sending=true;revision++;const question=summary.question,epoch=lifecycle;
 for(const button of content.querySelectorAll<HTMLButtonElement>('[data-choice]'))button.disabled=true;
 try{
  const next=await sendVote(session,question,choice,id);
  if(!stopped&&epoch===lifecycle){$('.vote-error').textContent='';accept(next);connection(true);}
 }catch(error){
  if(stopped||epoch!==lifecycle)return;
  if(['duplicate_vote','stale_question'].includes((error as Error).message)){
   try{accept(await getSummary(session,id));connection(true);}catch{connection(false);}
  }else $('.vote-error').textContent=t('sendError');
 }finally{
  sending=false;
  for(const button of content.querySelectorAll<HTMLButtonElement>('[data-choice]'))button.disabled=false;
 }
}
async function poll(){
 if(stopped)return;
 const expected=revision,epoch=lifecycle;
 try{
  if(sending)return;
  const [next]=await Promise.all([
   getSummary(session,id),
   studies?Promise.resolve():fetch('/world.json',{signal:AbortSignal.timeout(5000)}).then(async response=>{
    if(!response.ok)throw Error('world');
    studies=(await response.json()).studies;
    if(!summary&&studies)setCount(studies.length);
   }),
  ]);
  if(stopped||expected!==revision||epoch!==lifecycle)return;
  connection(true);accept(next);
 }catch{if(!stopped&&expected===revision&&epoch===lifecycle)connection(false);}
 finally{if(!stopped&&epoch===lifecycle)pollTimer=setTimeout(poll,1000);}
}
// A pending request must not leave a disconnected phone displaying a live badge.
const onOffline=()=>connection(false);
window.addEventListener('offline',onOffline);
window.addEventListener('pagehide',()=>{stopped=true;revision++;lifecycle++;clearTimeout(pollTimer);cancelResult();});
window.addEventListener('pageshow',event=>{
 if(event.persisted){stopped=false;summary=undefined;startPresence();void poll();}
});
// Keep the introduction and progress visible even while the first request connects.
content.innerHTML=intro();
void poll();

startPresence();
