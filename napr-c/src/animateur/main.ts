import '../room-base.css';
import './style.css';
import {t,$} from '../ui';
import {getSummary,advanceQuestion,reset,sessionName,type VoteSummary} from '../votes';
import {voteQuestion} from '../questions';

const session=sessionName();
let summary:VoteSummary|undefined,busy=false,disposed=false;
let timer:ReturnType<typeof setTimeout>;
document.title=t('title');document.body.classList.add('room-mode');
$('#app').innerHTML=`<main class="animateur"><p class="host-stage" aria-live="polite"></p><button class="host-next primary" disabled>${t('hostNext')}</button><div class="session-counts" aria-live="polite"><div><strong data-connected>0</strong><small>${t('roomConnected')}</small></div><div><strong data-chosen>0</strong><small>${t('roomChosen')}</small></div></div><p class="connection" role="status">${t('connecting')}</p><button class="host-reset">${t('hostReset')}</button></main>`;
const next=$<HTMLButtonElement>('.host-next'),restart=$<HTMLButtonElement>('.host-reset');
function render(){
 $('[data-connected]').textContent=String(summary?.connected||0);$('[data-chosen]').textContent=String(summary?.chosen||0);
 next.disabled=busy||!summary||summary.room.stage==='done';restart.disabled=busy;
 $('.host-stage').textContent=summary?(voteQuestion(summary.question)?.title||t(summary.room.stage==='intro'?'salleTitle':'voteFinalText')):'';
}
async function poll(){
 try{if(!busy){const state=await getSummary(session);if(!busy&&!disposed){summary=state;$('.connection').textContent='';render();}}}
 catch{if(!disposed)$('.connection').textContent=t('connectionError');}
 finally{if(!disposed)timer=setTimeout(poll,1000);}
}
async function control(action:()=>Promise<VoteSummary>){
 if(busy||disposed)return;
 busy=true;render();
 try{summary=await action();$('.connection').textContent='';}
 catch{try{summary=await getSummary(session);}catch{}$('.connection').textContent=t('connectionError');}
 finally{await new Promise(r=>setTimeout(r,450));busy=false;if(!disposed)render();}
}
next.onclick=()=>{
 if(!summary||next.disabled)return;
 const expected=summary.question;
 void control(async()=>{
  const current=await getSummary(session);
  if(current.question!==expected)return current;
  const winner=Object.entries(current.counts).sort((a,b)=>b[1]-a[1])[0]?.[0];
  const choice=winner||voteQuestion(current.question)?.choices[0][0]||'michel';
  return advanceQuestion(session,current.question,choice);
 });
};
restart.onclick=()=>{if(!busy&&confirm(t('hostReset')))void control(()=>reset(session));};
window.addEventListener('pagehide',event=>{if(!event.persisted){disposed=true;clearTimeout(timer);}});
void poll();
