import './animateur.css';
import {brand,esc,t,$} from '../ui';
import {voteQuestion} from '../questions';
import {advanceQuestion,getSummary,reset,sessionName,type VoteSummary} from '../votes';

const session=sessionName();
const stages=['intro','diagnosis','age','city','done'];
let state:VoteSummary|undefined,tieChoice='',busy=false,connected=false,stopped=false,revision=0;
let pollTimer:ReturnType<typeof setTimeout>;

document.title=t('title');
$('#app').innerHTML=`<main class="console">
 <header>${brand()}<span class="step">00 / 04</span></header>
 <h1>${t('salleTitle')}</h1>
 <section class="stats" aria-live="polite" aria-atomic="true">
  <div class="present"><span>Connectés</span><strong>–</strong></div>
  <div class="chosen"><span>Ont choisi</span><strong><b>–</b><small> / <span>–</span></small></strong></div>
 </section>
 <div class="progress" role="progressbar" aria-label="Ont choisi" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>
 <p class="decision" role="status"></p>
 <section class="options"></section>
 <footer><p class="connection" role="status"></p><button class="next" disabled>Suivant <span aria-hidden="true">→</span></button><button class="reset" disabled>↺ Recommencer</button></footer>
</main>`;
const nextButton=$<HTMLButtonElement>('.next'),resetButton=$<HTMLButtonElement>('.reset');
const options=$('.options');
function text(selector:string,value:string){const node=$(selector);if(node.textContent!==value)node.textContent=value;}
function leaders(summary:VoteSummary):string[]{
 const choices=voteQuestion(summary.question)?.choices||[];
 const maximum=Math.max(0,...choices.map(([id])=>summary.counts[id]||0));
 return maximum?choices.filter(([id])=>(summary.counts[id]||0)===maximum).map(([id])=>id):[];
}
function choice():string|undefined{
 if(!state)return;
 if(state.room.stage==='intro')return 'michel';
 const leading=leaders(state);
 return leading.length>1?(leading.includes(tieChoice)?tieChoice:undefined):leading[0]||voteQuestion(state.question)?.choices[0][0];
}
function controls(){
 const tied=state&&leaders(state).length>1;
 const finished=state?.room.stage==='done';
 const label=finished?'Terminé':tied&&!choice()?'Égalité — choisissez':'Suivant';
 if(nextButton.dataset.label!==label){
  nextButton.dataset.label=label;
  nextButton.innerHTML=`${label}${label==='Suivant'?' <span aria-hidden="true">→</span>':''}`;
 }
 nextButton.disabled=busy||!connected||!state||finished||!choice();
 resetButton.disabled=busy||!connected||!state;
 nextButton.setAttribute('aria-busy',String(busy));
 for(const button of options.querySelectorAll<HTMLButtonElement>('button')){
  const id=button.dataset.choice!;
  const leading=state?leaders(state).includes(id):false;
  button.disabled=busy||!connected||!tied||!leading;
  button.classList.toggle('leader',leading);
  button.classList.toggle('selected',tieChoice===id);
  if(tied)button.setAttribute('aria-pressed',String(tieChoice===id));else button.removeAttribute('aria-pressed');
 }
}
function connection(ok:boolean){
 // Keep the last successful snapshot visible while requests cannot reach the room.
 connected=ok;$('.console').classList.toggle('disconnected',!ok);
 text('.connection',ok?'':'reconnexion…');controls();
}
function accept(next:VoteSummary){
 const changed=state?.question!==next.question;
 if(changed||!state||leaders(state).join()!==leaders(next).join())tieChoice='';
 state=next;
 if(changed){
  const question=voteQuestion(next.question);
  $('.console').dataset.stage=next.room.stage;
  text('.step',`${String(stages.indexOf(next.room.stage)).padStart(2,'0')} / 04`);
  text('h1',question?.title||(next.room.stage==='done'?'Terminé':t('salleTitle')));
  options.innerHTML=question?question.choices.map(([id,label])=>`<button data-choice="${esc(id)}"><span>${esc(label)}</span><strong>0</strong><i aria-hidden="true">✓</i></button>`).join(''):'<div class="stage-symbol" aria-hidden="true">'+(next.room.stage==='done'?'✓':'✳')+'</div>';
 }
 const present=next.present??next.total;
 text('.present strong',String(present));text('.chosen b',String(next.total));text('.chosen small span',String(present));
 const progress=present?Math.min(next.total/present,1):0;
 $('.progress span').style.transform=`scaleX(${progress})`;
 $('.progress').setAttribute('aria-valuenow',String(Math.round(progress*100)));
 $('.progress').setAttribute('aria-valuetext',`${next.total} / ${present}`);
 const leading=leaders(next);
 text('.decision',!voteQuestion(next.question)?'':!next.total?"Personne n'a encore voté":leading.length>1?'Égalité — choisissez':'Majorité');
 for(const button of options.querySelectorAll<HTMLButtonElement>('button')){
  const count=String(next.counts[button.dataset.choice!]||0);
  const number=button.querySelector('strong')!;if(number.textContent!==count)number.textContent=count;
 }
 controls();
}
options.addEventListener('click',event=>{
 const button=(event.target as Element).closest<HTMLButtonElement>('button');
 if(!button||button.disabled)return;
 tieChoice=button.dataset.choice!;controls();
});
async function poll(){
 if(stopped)return;
 const expected=revision;
 try{
  if(busy)return;
  const next=await getSummary(session);
  if(stopped||busy||expected!==revision)return;
  accept(next);connection(true);
 }catch{if(!stopped&&expected===revision)connection(false);}
 finally{if(!stopped)pollTimer=setTimeout(poll,1200);}
}
async function act(restart=false){
 if(busy||!state||!connected)return;
 if(restart&&!window.confirm('Recommencer'))return;
 const expected=state.question;
 busy=true;revision++;controls();
 try{
  // Recheck the majority just before closing the round; never advance a new
  // question that another host opened while this screen was catching up.
  const fresh=await getSummary(session);
  if(stopped)return;
  accept(fresh);connection(true);
  if(!restart&&fresh.question!==expected)return;
  const selected=choice();
  if(!restart&&!selected)return;
  accept(restart?await reset(session):await advanceQuestion(session,expected,selected!));
  connection(true);
 }catch(error){
  if((error as Error).message==='stale_question'){
   try{accept(await getSummary(session));connection(true);}catch{connection(false);}
  }else connection(false);
 }finally{
  // A double tap must not select the default answer of the next question.
  await new Promise(resolve=>setTimeout(resolve,800));busy=false;controls();
 }
}
nextButton.addEventListener('click',()=>void act());
resetButton.addEventListener('click',()=>void act(true));
window.addEventListener('offline',()=>connection(false));
window.addEventListener('pagehide',()=>{stopped=true;revision++;clearTimeout(pollTimer);});
window.addEventListener('pageshow',event=>{if(event.persisted){stopped=false;void poll();}});
void poll();
