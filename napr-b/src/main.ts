import './style.css';
import { caregiverQuestions } from './caregiver-copy';
import { esc, icon, spark, glossary } from './ui';
import { cities, selectStudies, frenchRecruiting, nearest, classifyText, normalize, ageRule, diagnosisMatches, distance } from './rules.js';
import type { Study, Phrase, Section } from './types';

const app=document.querySelector<HTMLDivElement>('#app')!;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let studies:Study[]=[];let snapshot='2026-11-14';
const profile:{forWhom:string;diagnosis:string;age:number[]|null;city:string;preference:string}={forWhom:'self',diagnosis:'',age:null,city:'',preference:'any'};
let stage='welcome',busy=false,currentStudy:Study|null=null,chatPosition=0,returnFocus:HTMLElement|null=null;
let selected=new Set<string>(),extraQuestions:string[]=[],excludedQuestions=new Set<string>();
let checked=[false,false,false,false], lastCount=25,phraseId=0;
const phrases=new Map<number,{phrase:Phrase;human:boolean;url:string}>();
const forClose=()=>profile.forWhom==='close';
const who=()=>forClose()?'votre proche':'vous';
const allOpen=()=>studies.filter(s=>!s.human&&frenchRecruiting(s)).length;
const result=()=>selectStudies(studies,profile) as Study[];
const btn=(label:string,action:string,value='',cls='choice')=>`<button class="${cls}" data-action="${action}" data-value="${esc(value)}">${label}</button>`;
const stepNames=['Parler','Mes études','Comprendre','Préparer'];
function progress(n:number){document.querySelectorAll('.step').forEach((e,i)=>{e.classList.toggle('active',i===n);e.classList.toggle('done',i<n);e.setAttribute('aria-current',i===n?'step':'false')});}
function updateCount(n:number,label:string){
 const slot=document.querySelector('#count-number')!;
 if(n!==lastCount){slot.innerHTML=`<span class="digit-old">${lastCount}</span><span class="digit-new">${n}</span>`;lastCount=n;}
 document.querySelector('#count-label')!.textContent=label;
 document.querySelector('#study-counter')!.setAttribute('aria-label',`${n} ${label}`);
}
const shell=()=>`<aside class="desktop-intro"><a class="brand-large" href="/" aria-label="Eclaire, accueil">${spark()}<span>eclaire<span class="brand-dot">.</span></span></a><div class="intro-content"><span class="eyebrow">UN PEU PLUS DE CLARTÉ</span><h1>Une question.<br>Une conversation.<br><span>Un prochain pas.</span></h1><p>Les études cliniques,<br>expliquées simplement.</p><div class="paper-art" aria-hidden="true"><div class="petal p1"></div><div class="petal p2"></div><div class="petal p3"></div><div class="petal p4"></div><div class="paper-center">${spark()}</div><div class="art-caption">À votre rythme.</div></div></div><span class="desktop-foot">Un espace pour comprendre et préparer vos questions.</span></aside>
<section class="phone-shell"><div id="chat-screen" class="screen"><header class="chat-header"><div class="header-main"><div class="identity"><span class="avatar">${spark()}</span><div><span class="brand-name">eclaire<span>.</span></span><span class="presence">À votre écoute</span></div></div><div id="study-counter" class="study-counter" aria-live="polite"><span id="count-number">25</span><span id="count-label">études ouvertes</span></div></div><nav class="progress" aria-label="Votre parcours">${stepNames.map((s,i)=>`<span class="step ${i===0?'active':''}"><span>${s}</span><i></i></span>`).join('')}</nav></header>
<main id="messages" class="messages" aria-label="Conversation avec Eclaire"><div id="conversation" role="log" aria-live="polite" aria-relevant="additions"></div></main>
<footer class="composer-wrap"><form id="composer" class="composer"><label for="message" class="sr-only">Votre question sur les études</label><input id="message" name="message" autocomplete="off" maxlength="600" placeholder="Écrivez votre question…"><button type="button" class="icon-button" id="microphone" aria-label="Dicter votre question" hidden>${icon('mic')}</button><button type="submit" class="send-button" aria-label="Envoyer votre question">${icon('send')}</button></form><span class="composer-note">Un pas à la fois, à votre rythme.</span></footer></div><section id="detail-screen" class="screen detail-screen" hidden aria-label="Fiche de l’étude"></section></section><dialog id="info-dialog" aria-labelledby="dialog-title"></dialog><div id="toast" role="status"></div>`;
app.innerHTML=shell();
const log=document.querySelector<HTMLElement>('#conversation')!,scroller=document.querySelector<HTMLElement>('#messages')!,detail=document.querySelector<HTMLElement>('#detail-screen')!,chat=document.querySelector<HTMLElement>('#chat-screen')!,dialog=document.querySelector<HTMLDialogElement>('#info-dialog')!;
function stickBottom(smooth=true){requestAnimationFrame(()=>scroller.scrollTo({top:scroller.scrollHeight,behavior:smooth&&!reduce.matches?'smooth':'instant'}));}
function append(html:string,cls=''){const wrap=document.createElement('div');wrap.className=`chat-entry ${cls}`;wrap.innerHTML=html;log.append(wrap);return wrap;}
function bot(text:string){return `<div class="bot-message"><span class="message-avatar">${spark()}</span><div class="bubble bot-bubble">${text}</div></div>`;}
async function reply(html:string){
 busy=true;const loading=append(`<div class="bot-message typing-row"><span class="message-avatar">${spark()}</span><div class="bubble typing" aria-label="Eclaire prépare sa réponse"><i></i><i></i><i></i></div></div>`);
 stickBottom();await new Promise(r=>setTimeout(r,reduce.matches?0:440));
 loading.remove();const entry=append(html,'entry-arrive');busy=false;stickBottom();return entry;
}
function answer(label:string){if(!log.querySelector('.user-bubble')){log.querySelector('.welcome')?.remove();log.querySelector('.day-label')?.remove();log.querySelector('.privacy')?.remove();log.querySelector('.preview-intro')?.remove();log.querySelector('.examples')?.remove();}log.querySelectorAll('.answers').forEach(e=>e.remove());append(`<div class="user-bubble">${esc(label)}<span class="delivered" aria-label="Envoyé">${icon('check')}</span></div>`,'entry-arrive');}
function choices(items:[string,string][],action:string,wide=false){return `<div class="answers ${wide?'wide':''}">${items.map(([v,l])=>btn(esc(l),action,v)).join('')}</div>`;}
function firstScreen(){
 stage='welcome';log.innerHTML=`<div class="day-label">VOTRE CONVERSATION COMMENCE ICI</div><section class="welcome"><div class="hello-mark">${spark()}</div><h2>Bonjour. Choisissez par où commencer.</h2><p>Trouvez les études cliniques ouvertes<br>en France, expliquées simplement.</p></section><div class="starters answers"><button class="sticker lavender" data-action="start"><span class="sticker-symbol">${icon('flask')}</span><span>Quelles études pour moi ?</span>${icon('arrow')}</button><button class="sticker peach" data-action="close"><span class="sticker-symbol">${icon('heart')}</span><span>Je cherche pour un proche</span>${icon('arrow')}</button><button class="sticker butter" data-action="explain"><span class="sticker-symbol">${icon('book')}</span><span>C’est quoi, une étude clinique ?</span>${icon('arrow')}</button><button class="sticker plain" data-action="unknown"><span>Je ne connais pas mon diagnostic</span>${icon('arrow')}</button></div><p class="privacy">${icon('shield')}<span>Ne donnez ni nom ni coordonnées.<br>Vos réponses restent dans cet onglet, nulle part ailleurs.</span></p><div class="preview-intro"><span>Quelques études, pour découvrir</span><span>Glissez ${icon('arrow')}</span></div><div class="carousel examples" aria-label="Exemples d’études">${studies.filter(s=>!s.human&&frenchRecruiting(s)&&ageRule(s,null).allowed).slice(0,3).map(s=>card(s,true)).join('')}</div>`;
 updateCount(allOpen(),'études ouvertes');
}
async function ask(step:string){
 stage=step;let html='';
 if(step==='who')html=bot('Vous cherchez pour qui ?')+choices([['self','Pour moi'],['close','Pour un proche'],['unsure','Je ne sais pas encore']],'who');
 if(step==='diagnosis')html=bot(forClose()?'Quel diagnostic a reçu votre proche ?':'Quel diagnostic vous a-t-on donné ?')+choices([['t2','Diabète de type 2'],['t1','Diabète de type 1'],['other','Une autre maladie'],['unknown','Je ne sais pas']],'diagnosis',true);
 if(step==='age')html=bot(forClose()?'Dans quelle tranche d’âge est votre proche ?':'Dans quelle tranche d’âge êtes-vous ?')+choices([['18-39','18–39 ans'],['40-54','40–54 ans'],['55-64','55–64 ans'],['65-74','65–74 ans'],['75','75 ans et plus'],['unknown','Je préfère ne pas dire']],'age');
 if(step==='city')html=bot(forClose()?'Dans quelle ville vit votre proche ?':'Quelle ville est proche de chez vous ?')+choices([...Object.keys(cities).map(c=>[c,c] as [string,string]),['unknown','Autre / je préfère ne pas dire']],'city');
 await reply(html);
}
async function unknown(){
 stage='unknown';await reply(bot(`Sans diagnostic, je ne peux pas chercher pour ${who()}. ${forClose()?'Le médecin de votre proche':'Votre médecin'} peut vous aider.`)+`<div class="question-note"><span class="eyebrow">3 QUESTIONS POUR LE MÉDECIN</span><ol><li>Quel est le diagnostic précis ?</li><li>Quels examens peuvent le confirmer ?</li><li>Une étude pourrait-elle être adaptée ${forClose()?'à mon proche':'à ma situation'} ?</li></ol>${btn('Revenir au diagnostic','back-diagnosis','','secondary')}</div>`);
}
function studyKind(s:Study){return s.type==='OBSERVATIONAL'?'Elle observe, sans nouveau traitement':s.interventionTypes.includes('DRUG')||s.interventionTypes.includes('BIOLOGICAL')?'Elle teste un traitement':'Elle évalue une intervention';}
function card(s:Study,example=false){
 const n=s.nearest||nearest(s,profile.city), obs=s.type==='OBSERVATIONAL';
 const city=n?.city||s.locations.find(l=>l.country==='France')?.city||'Hors de France';
 return `<article class="study-card ${obs?'mint':'apricot'} ${example?'example':''}"><button class="card-main" data-action="open" data-value="${s.id}"><div class="card-top"><span class="card-type">${icon(obs?'leaf':'flask')}${obs?'Observer':'Évaluer'}</span><span class="round-arrow">${icon('arrow')}</span></div><p class="card-kind">${studyKind(s)}${s.placebo?' · placebo possible':''}</p><h3>${esc(s.title)}</h3><div class="card-location">${icon('pin')}<span>${esc(city)}${n?.km!==null&&n?.km!==undefined?` <b>· ${n.km} km</b>`:''}</span></div><div class="card-bottom"><span class="open-dot"></span>${frenchRecruiting(s)?'Recrutement ouvert':statusLabel(s.status)}<span>${icon('shield')}</span></div></button></article>`;
}
function statusLabel(s:string){return ({RECRUITING:'Ouverte',NOT_YET_RECRUITING:'Pas encore ouverte',ACTIVE_NOT_RECRUITING:'Ne recrute plus',COMPLETED:'Terminée',TERMINATED:'Arrêtée',WITHDRAWN:'Retirée',SUSPENDED:'Suspendue'} as Record<string,string>)[s]||'Statut à vérifier';}
function resultsContent(){
 const list=result();
 const future=studies.filter(s=>!s.human&&!frenchRecruiting(s)&&!['COMPLETED','TERMINATED','WITHDRAWN'].includes(s.status));
 const more=profile.diagnosis.startsWith('topic:')?studies.filter(s=>s.human&&diagnosisMatches(s,profile.diagnosis)&&!frenchRecruiting(s)):[];
 const far=list.length>0&&profile.city&&typeof list[0].nearest?.km==='number'&&list[0].nearest.km>150;
 return `<div class="results-heading"><span class="eyebrow">VOS PISTES, À EXPLORER</span><h2>${list.length?`${list.length} ${list.length===1?"étude":"études"} à découvrir`:'Aucune étude ouverte ne correspond pour l’instant'}</h2><p>${profile.city?`Autour de ${esc(profile.city)}. Les plus proches d’abord.`:'Dans les centres qui recrutent en France.'}</p></div><div class="filter-row">${btn('Toutes','filter','any',`filter ${profile.preference==='any'?'selected':''}`)}${btn(`${icon('leaf')} Sans nouveau traitement`,'filter','observe',`filter ${profile.preference==='observe'?'selected':''}`)}</div>${far?`<div class="soft-notice">Rien près de chez ${who()} pour l’instant. Voici les études les plus proches.</div>`:''}${list.length?`<div class="carousel result-carousel" aria-label="Études proposées">${list.map(s=>card(s)).join('')}</div><div class="swipe-hint"><span class="swipe-line"></span>Glissez pour explorer ${icon('arrow')}</div>`:`<div class="empty-state">${icon('book')}<p>Un médecin peut vous aider à explorer d’autres possibilités.</p>${btn('Préparer mes questions','questions-only','','secondary')}${btn('Modifier mes réponses','restart','','text-button')}</div>`}<div class="results-trust">${icon('shield')}<span>${profile.age?'Âge et recrutement filtrés d’après le registre.':'Recrutement filtré d’après le registre, âge non précisé.'}<br>Seule l’équipe de l’étude confirme la participation.</span></div><details class="future-list"><summary>Pas encore ouvertes en France (${future.length}) ${icon('plus')}</summary><div>${future.map(s=>`<button class="future-item" data-action="open" data-value="${s.id}"><span>${esc(s.title)}</span><small>${s.locations.some(l=>l.country==='France'&&l.status==='NOT_YET_RECRUITING')?'Pas encore ouverte':'Ne recrute plus en France'}</small>${icon('arrow')}</button>`).join('')}</div></details>${more.length?`<details class="future-list"><summary>Autres études sur cette maladie (${more.length}) ${icon('plus')}</summary>${more.map(s=>`<button class="future-item" data-action="open" data-value="${s.id}"><span>${esc(s.title)}</span><small>${statusLabel(s.status)} · ${s.locations.some(l=>l.country==='France')?'France':'Hors de France'}</small>${icon('arrow')}</button>`).join('')}</details>`:''}<p class="disclaimer">Distances à vol d’oiseau. Ce n’est pas un avis médical.</p>${far?btn('3 questions pour le médecin','questions-only','','text-button'):''}${btn('Modifier mes réponses','restart','','text-button')}`;
}
async function showResults(){stage='results';progress(1);updateCount(result().length,'à explorer');await reply(bot(`Voici les pistes pour ${who()}. Vous pouvez les lire à votre rythme.`)+`<section id="results">${resultsContent()}</section>`);const node=document.querySelector<HTMLElement>('#results')!;requestAnimationFrame(()=>scroller.scrollTo({top:scroller.scrollTop+node.getBoundingClientRect().top-scroller.getBoundingClientRect().top,behavior:reduce.matches?'instant':'smooth'}));}
function terms(text:string){let out=esc(text);for(const term of Object.keys(glossary).sort((a,b)=>b.length-a.length)){const pattern=term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');out=out.replace(new RegExp(`(?<![\\w>])(${pattern})(?![\\w<])`,'gi'),match=>`<button class="term" data-term="${esc(term)}">${match}</button>`);}return out;}
function phrase(p:Phrase,s:Study){const id=++phraseId;phrases.set(id,{phrase:p,human:s.human,url:s.url});return `<p class="phrase" data-phrase="${id}"><span>${terms(p.text)}</span><button class="citation" data-cite="${id}" aria-label="${s.human?'Voir la provenance du texte':'Voir la citation originale'}">${icon(s.human?'book':'shield')}</button></p>`;}
function sectionBy(s:Study,pattern:RegExp){return s.sections.find(x=>pattern.test(x.heading));}
function sectionContent(sec:Section|undefined,s:Study){
 if(!sec)return '<p>Ce détail est à demander à l’équipe.</p>';
 const short=sec.simple.slice(0,1), rest=[...sec.simple.slice(1),...sec.detailed];
 return `${short.map(p=>phrase(p,s)).join('')}${rest.length?`<details class="more-detail"><summary>En savoir plus ${icon('plus')}</summary>${rest.map(p=>phrase(p,s)).join('')}</details>`:''}`;
}
function detailHeader(title:string,back='back'){return `<header class="detail-header"><button class="back-button" data-action="${back}" aria-label="${back==='back'?'Retour à la conversation':'Retour à la fiche'}">${icon('back')}<span>${back==='back'?'Conversation':'La fiche'}</span></button><span class="detail-brand">${spark()} ${title}</span></header><nav class="progress detail-progress" aria-label="Votre parcours">${stepNames.map((s,i)=>`<span class="step ${i===(title==='Préparer'?3:2)?'active':i<(title==='Préparer'?3:2)?'done':''}"><span>${s}</span><i></i></span>`).join('')}</nav>`;}
function showScreen(html:string){
 if(detail.hidden){chatPosition=scroller.scrollTop;returnFocus=document.activeElement as HTMLElement;}
 chat.inert=true;detail.hidden=false;detail.innerHTML=html;detail.classList.remove('screen-enter');void detail.offsetWidth;detail.classList.add('screen-enter');
 detail.querySelector<HTMLElement>('.detail-scroll')?.scrollTo(0,0);detail.querySelector<HTMLElement>('h1,h2')?.focus({preventScroll:true});
}
function openStudy(id:string){
 const s=studies.find(s=>s.id===id);if(!s)return;currentStudy=s;const obs=s.type==='OBSERVATIONAL',n=nearest(s,profile.city);
 const verified=[...(s.titlePhrase?[s.titlePhrase]:[]),...(s.summary?[s.summary]:[]),...s.sections.flatMap(x=>[...x.simple,...x.detailed])].filter(p=>p.originals.length).length;
 const tileSections=new Set([sectionBy(s,/^Explique/),sectionBy(s,/participation/),sectionBy(s,/^Où/)]);
 const sectionsLeft=s.sections.filter(x=>!tileSections.has(x));
 const closed=!frenchRecruiting(s);
 const titleId=++phraseId;phrases.set(titleId,{phrase:s.titlePhrase||{text:s.title,originals:[]},human:s.human,url:s.url});
 showScreen(`${detailHeader('Comprendre')}<main class="detail-scroll"><div class="study-hero ${obs?'mint':'apricot'}"><div class="study-eyebrow"><span>${icon(obs?'leaf':'flask')} ${obs?'OBSERVER':'ÉVALUER'}</span><span>${closed?statusLabel(s.status):'OUVERTE EN FRANCE'}</span></div><h1 tabindex="-1" data-phrase="${titleId}">${esc(s.title)}</h1><div class="hero-place">${icon('pin')}${esc(n?.city||s.locations.find(l=>l.country==='France')?.city||'Hors de France')}${n?.km!=null?` · ${n.km} km`:''}</div></div><div class="detail-body"><div class="type-message">${icon(obs?'leaf':'flask')}<p>${obs?'Cette étude ne teste pas de nouveau traitement : elle observe.':studyKind(s).replace('Elle','Cette étude')+'.'}</p></div>${s.placebo?`<p class="placebo-note">Un <button class="term" data-term="placebo">placebo</button> est possible dans cette étude. Il ne contient pas le traitement étudié.</p>`:''}${closed?'<p class="soft-notice">Cette étude ne recrute pas en France actuellement.</p>':''}${ageRule(s,profile.age).verify?'<p class="age-note">Âge à vérifier avec l’équipe.</p>':''}<div class="reading-tools">${btn(`${icon('sound')} Écouter`,'listen','','text-button listen-button')}<button class="text-button" data-action="glossary">Les mots expliqués ${icon('book')}</button></div><h2 class="section-title">L’essentiel, en 4 questions.</h2><div class="question-tiles"><details class="question-tile lavender"><summary><span class="tile-icon">${icon('flask')}</span><span>${obs?"Sur quoi porte<br>l’étude ?":"Qu’est-ce<br>qu’on teste ?"}</span>${icon('plus')}</summary><div class="tile-content">${sectionContent(sectionBy(s,/^Explique/),s)}</div></details><details class="question-tile peach"><summary><span class="tile-icon">${icon('clock')}</span><span>${forClose()?"Que demande<br>l’étude ?":"Qu’attend-on<br>de moi ?"}</span>${icon('plus')}</summary><div class="tile-content">${sectionContent(sectionBy(s,/participation/),s)}</div></details><details class="question-tile butter"><summary><span class="tile-icon">${icon('coins')}</span><span>Combien<br>ça coûte ?</span>${icon('plus')}</summary><div class="tile-content"><p>Demandez à l’équipe quels frais sont pris en charge, et par qui.</p><details class="more-detail"><summary>En savoir plus ${icon('plus')}</summary><p>Le remboursement des trajets : à demander à l’équipe.</p></details></div></details><details class="question-tile mint"><summary><span class="tile-icon">${icon('pin')}</span><span>Où aller ?</span>${icon('plus')}</summary><div class="tile-content">${locationsHTML(s)}<details class="more-detail"><summary>${s.human?"Le texte de Nadia":"Le résumé et ses sources"} ${icon('plus')}</summary>${sectionContent(sectionBy(s,/^Où/),s)}</details></div></details></div><div class="nadia-sections">${sectionsLeft.map(sec=>`<details class="plain-section"><summary>${esc(sec.heading)}${icon('plus')}</summary><div>${sectionContent(sec,s)}</div></details>`).join('')}</div><div class="trust-panel"><span class="trust-icon">${icon(s.human?'book':'shield')}</span><div><strong>${s.human?'Texte relu par un humain':`Citations vérifiées automatiquement pour ${verified} phrases`}</strong><p>${s.human?'Texte de Nadia, conservé tel quel.':'Résumé IA. Touchez une phrase pour voir sa source.'}</p></div></div><p class="registry-stamp"><a href="${s.url}" target="_blank" rel="noopener noreferrer">ClinicalTrials.gov ↗</a><br>Mis à jour le ${date(s.updated)}</p><details class="source-details"><summary>Source et vérification ${icon('plus')}</summary><p>${s.human?'Texte relu par un humain':'Résumé généré par IA, avec les citations du registre'}</p><p>Vérification automatique des citations, sans validation médicale du résumé.</p><a href="${s.url}" target="_blank" rel="noopener noreferrer">ClinicalTrials.gov · ${s.id} ↗</a><p>Mise à jour du registre : ${date(s.updated)}<br>Copie consultée le ${date(snapshot)}.</p></details>${btn(selected.has(id)?`${icon('check')} Gardée dans mon dossier`:`${icon('plus')} Garder cette étude`,'save',id,'save-button')}</div></main><footer class="detail-footer">${btn(`${forClose()?'Préparer pour mon proche':'Préparer mon prochain pas'} <span class="button-icon">${icon('arrow')}</span>`,'prepare',id,'primary')}</footer>`);
 if(!('speechSynthesis'in window))detail.querySelector('.listen-button')?.remove();
}
function locationsHTML(s:Study){
 const positions=cities as Record<string,number[]>;
 const locations=s.locations.filter(l=>l.country==='France').map(l=>({...l,km:profile.city&&l.geo?Math.round(distance(positions[profile.city],[l.geo.lat,l.geo.lon])):null})).sort((a,b)=>Number(b.status==='RECRUITING')-Number(a.status==='RECRUITING')||(a.km??Infinity)-(b.km??Infinity));
 if(!locations.length)return '<p>Aucun centre en France dans le registre.</p>';
 const row=(l:typeof locations[0])=>`<div class="location-item"><strong>${esc(l.city)} ${l.km!=null?`· ${l.km} km`:''}</strong><p>${esc(l.facility)}</p><span class="location-status">${l.status==='RECRUITING'?'Recrute actuellement':statusLabel(l.status)}</span></div>`;
 return row(locations[0])+(locations.length>1?`<details class="more-detail"><summary>Les ${locations.length-1} autres centres ${icon('plus')}</summary>${locations.slice(1).map(row).join('')}</details>`:'');
}
function date(d:string){return new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));}
function contact(s:Study){const l=nearest(s,profile.city);return l?.contacts.find((c:{email?:string})=>c.email)||s.contacts.find(c=>c.email)||s.locations.filter(l=>l.country==='France'&&l.status==='RECRUITING').flatMap(l=>l.contacts).find(c=>c.email)||null;}
function emailText(s:Study){return `Bonjour,\n\nJe vous contacte ${forClose()?'pour mon proche ':' '}au sujet de l’étude ${s.id}.\n\nJe souhaite savoir si ${forClose()?'mon proche pourrait':'je pourrais'} y participer et quelles sont les prochaines étapes.\n\nPourriez-vous m’indiquer les visites prévues et les frais pris en charge ?\n\nMerci pour votre aide.\nBien cordialement.`.replace('contacte  au','contacte au');}
function adaptQuestion(q:string){
 if(caregiverQuestions[q])return caregiverQuestions[q];
 if(q.startsWith('Puis-je '))return q.replace('Puis-je ','Mon proche peut-il ').replace(/(?<!\p{L})mon(?!\p{L})/gu,'son').replace('son proche','mon proche').replace(/^./,c=>c.toLocaleUpperCase('fr-FR'));
 return q.replace(/Mes antécédents/g,'Les antécédents de mon proche').replace(/mes antécédents/g,'les antécédents de mon proche')
 .replace(/Mon âge/g,'L’âge de mon proche').replace(/mon âge/g,'l’âge de mon proche').replace(/mon IMC/g,'l’IMC de mon proche').replace(/mon traitement/g,'le traitement de mon proche')
 .replace(/mon type/g,'le type').replace(/ma situation/g,'la situation de mon proche').replace(/ma tumeur/g,'la tumeur de mon proche').replace(/ma prise de sang/g,'la prise de sang de mon proche')
 .replace(/ma charge/g,'la charge de mon proche').replace(/Puis-je/g,'Mon proche peut-il').replace(/devrai-je/gi,'mon proche devra-t-il').replace(/pourrais-je/gi,'mon proche pourrait-il')
 .replace(/(?<!\p{L})moi(?!\p{L})/gu,'mon proche').replace(/(?<!\p{L})mes(?!\p{L})/giu,'les').replace(/(?<!\p{L})mon(?!\p{L})/giu,'son').replace(/son proche/g,'mon proche').replace(/(?<!\p{L})ma(?!\p{L})/giu,'sa').replace(/(?<!\p{L})de le(?!\p{L})/gu,'du').replace(/^./,c=>c.toLocaleUpperCase('fr-FR'));
}
function questions(){const generated=[...selected].flatMap(id=>{const s=studies.find(x=>x.id===id)!;const section=sectionBy(s,/demander.*médecin/);return section?.body?section.body.split('\n').filter(line=>line.includes('?')).map(line=>line.replace(/^•\s*/,'')):section?.simple.flatMap(p=>p.text.split('\n').filter(line=>line.includes('?')).map(line=>line.replace(/^•\s*/,'')))||[];});return [...new Set([...generated,...extraQuestions,...(!generated.length?['Quels critères faut-il vérifier ?','Quels risques faut-il prendre en compte ?','Comment organiser les déplacements et les rendez-vous ?']:[])])].map(q=>forClose()?adaptQuestion(q):q);}
function prepare(id?:string){
 if(id){selected.add(id);currentStudy=studies.find(s=>s.id===id)||currentStudy;checked[0]=true;}
 const s=currentStudy||studies.find(s=>selected.has(s.id));
 const qs=questions();
 showScreen(`${detailHeader('Préparer',s?'to-study':'back')}<main class="detail-scroll prepare-scroll"><section class="prepare-hero"><span class="prepare-sun">${spark()}</span><span class="eyebrow">UN PROCHAIN PAS, TOUT SIMPLEMENT</span><h1 tabindex="-1">${forClose()?'Pour votre proche,<br>vous avez de quoi avancer.':'Vous avez de quoi<br>avancer.'}</h1><p>Un message au centre.<br>Des questions pour le médecin.</p></section><div class="prepare-body">${s?`<div class="selected-study">${icon('book')}<div><span>VOTRE ÉTUDE</span><strong>${esc(s.title)}</strong><small>${s.id}${selected.size>1?` · ${selected.size} études dans le dossier`:''}</small></div></div><section class="mail-section"><h2>${icon('mail')} Un message au centre</h2><p class="section-intro">Il est prêt à copier. Modifiez-le librement avant de l’envoyer.</p><details class="letter-preview"><summary>Lire mon message ${icon('plus')}</summary><div class="letter-paper">${esc(emailText(s)).replace(/\n/g,'<br>')}</div></details><div class="action-pair">${btn(`${icon('copy')} Copier`,'copy','','secondary')}<a class="primary small-primary" href="mailto:${encodeURIComponent(contact(s)?.email||'')}?subject=${encodeURIComponent('Demande d’information sur l’étude '+s.id)}&body=${encodeURIComponent(emailText(s))}" data-action="email">${icon('mail')} Ouvrir l’e-mail ${icon('arrow')}</a></div>${!contact(s)?'<p class="small-note">Aucune adresse e-mail publiée. Ajoutez le destinataire de votre choix.</p>':''}${!frenchRecruiting(s)?'<p class="small-note">Pas de recrutement actuel en France : demandez les possibilités futures au centre.</p>':''}</section>`:''}<section class="doctor-section"><div class="section-heading"><h2>${icon('book')} ${forClose()?'Pour le médecin de mon proche':'Pour mon médecin'}</h2><span class="question-count">${qs.length}</span></div><p class="section-intro">Gardez les questions qui comptent.</p><div class="doctor-questions">${qs.map((q,i)=>`<label class="question-check"><input type="checkbox" data-question="${i}" ${excludedQuestions.has(q)?'':'checked'}><span class="custom-check">${icon('check')}</span><span>${esc(q)}</span></label>`).join('')}</div><button class="print-button" data-action="print">${icon('print')} Imprimer le dossier médecin <span>A4</span></button><p class="small-note">Études, critères, contacts et questions.<br>Sans données personnelles.</p></section><section class="checklist-section"><span class="eyebrow">PRÉPARER MA VISITE</span><div class="visit-list">${['J’ai lu la fiche','J’ai mes questions','J’ai imprimé le dossier pour mon médecin','J’ai écrit au centre'].map((t,i)=>`<label class="visit-item"><input type="checkbox" data-check="${i}" ${checked[i]?'checked':''}><span class="custom-check">${icon('check')}</span><span>${forClose()?t.replace('mon médecin','le médecin de mon proche'):t}</span></label>`).join('')}</div><div class="completion ${checked.every(Boolean)?'is-complete':''}" aria-live="polite">${spark()}<h2>Un peu plus de clarté.</h2><p>Votre prochain rendez-vous se prépare,<br>un pas à la fois.</p></div></section><button class="text-button return-conversation" data-action="back">${icon('back')} Revenir à la conversation</button></div></main>`);
}
function printSheet(){
 const ids=[...selected];const sheet=document.querySelector<HTMLElement>('#print-sheet')!;
 sheet.innerHTML=`<header><h1>Eclaire · ${forClose()?'Pour le médecin de mon proche':'Pour mon médecin'}</h1><p>Document de préparation · ${date(snapshot)} · Sans données personnelles</p></header>${ids.map(id=>{const s=studies.find(s=>s.id===id)!;return `<article><h2>${esc(s.title)}</h2><p><strong>${s.id}</strong> · ${s.url} · Registre mis à jour : ${date(s.updated)}</p><p>${frenchRecruiting(s)?'Au moins un centre recrute en France.':'Pas de recrutement actuel en France.'} L’équipe doit confirmer la possibilité de participer.</p><h3>Critères en français</h3>${sectionBy(s,/Pour qui|Qui peut/)?.simple.map(p=>`<p>${esc(p.text)}</p>`).join('')||'<p>À vérifier avec l’équipe.</p>'}<h3>Critères originaux du registre</h3><p class="original-criteria">${esc(s.criteria)}</p><h3>Centre recruteur et contact de recherche</h3>${([nearest(s,profile.city)].filter(Boolean) as Study['locations']).map(l=>`<p>${esc(l.facility)} · ${esc(l.city)}${l.contacts.map(c=>`<br>${esc(c.name)} ${esc(c.email)} ${esc(c.phone)}`).join('')}</p>`).join('')||'<p>Aucun centre recruteur en France.</p>'}${s.contacts.map(c=>`<p>Contact central : ${esc(c.name)} ${esc(c.email)} ${esc(c.phone)}</p>`).join('')}</article>`;}).join('')}<section><h2>Questions pour le médecin</h2><ul>${questions().filter(q=>!excludedQuestions.has(q)).map(q=>`<li>${esc(q)}</li>`).join('')}</ul></section>`;
 window.print();toast('Le dossier est prêt pour l’impression.');
}
function showDialog(title:string,html:string){dialog.innerHTML=`<div class="dialog-header"><span class="dialog-symbol">${spark()}</span><button class="icon-button" data-action="dialog-close" aria-label="Fermer">${icon('close')}</button></div><h2 id="dialog-title">${title}</h2><div class="dialog-body">${html}</div>`;if(!dialog.open)dialog.showModal();}
function showCitation(id:number){const item=phrases.get(id);if(!item)return;showDialog(item.human?'Un texte relu par un humain':'La phrase, à sa source',`<p class="citation-french">${esc(item.phrase.text)}</p>${item.human?'<p>Ce texte a été rédigé et relu par Nadia. Il est conservé tel quel.</p>':item.phrase.originals.length?item.phrase.originals.map(o=>`<blockquote lang="en">${esc(o.quote)}</blockquote><small class="source-path">${esc(o.path)}</small>`).join(''):'<p>Cette phrase est une question ou une indication générale. Aucune citation directe n’est associée.</p>'}<a class="source-link" href="${item.url}" target="_blank" rel="noopener noreferrer">Voir le registre original ↗</a>`);}
function showTerm(term:string){const def=glossary[term];if(def)showDialog(esc(term),`<p>${def[0]}</p><div class="term-impact"><strong>${forClose()?"En pratique":"Ce que ça change pour vous"}</strong><p>${def[1]}</p></div>`);}
let toastTimer:ReturnType<typeof setTimeout>;
function toast(t:string){const node=document.querySelector('#toast')!;node.textContent=t;node.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('visible'),2700);}
async function submitText(text:string){
 if(!text.trim())return;
 const mode=classifyText(text);
 // Safety is checked before any response or state transition, even during typing.
 if(mode==='urgent'){
 showDialog('Votre sécurité d’abord',`<div class="urgent-message"><p>Si c’est urgent, appelez le <a href="tel:15">15</a> ou le <a href="tel:112">112</a>.</p><p>Si vous pensez au suicide, appelez le <a href="tel:3114">3114</a> (gratuit, 24 h/24).</p></div>`);return;
 }
 if(busy){toast('Eclaire termine sa réponse.');return;}
 const copy=log.querySelector('.answers')?.cloneNode(true);
 append(`<div class="user-bubble">${esc(text)}</div>`,'entry-arrive');
 if(mode==='treatment'){
 const t=normalize(text);
 const question=/arret/.test(t)?'Puis-je arrêter mon traitement ?':/dose/.test(t)?'Faut-il modifier la dose de mon traitement ?':'Puis-je changer mon traitement ?';
 // Carry the intent into the physician sheet, without copying personal details.
 if(!extraQuestions.includes(question))extraQuestions.push(question);
 await reply(bot(`Je ne peux pas vous conseiller sur ${forClose()?'le traitement de votre proche':'votre traitement'}. Posez la question à ${forClose()?'son médecin':'votre médecin'}. Je l’ajoute à votre liste, sans détails personnels.`));
 }else await reply(bot('Je vous accompagne pour comprendre les études. Pour continuer, choisissez une réponse ci-dessous.'));
 if(copy){log.querySelectorAll('.answers').forEach(e=>e.remove());log.append(copy);}else if(stage==='results')append(btn('Revoir mes études','show-results','','secondary'));
 stickBottom();
}
function back(){
 if('speechSynthesis'in window)speechSynthesis.cancel();
 detail.classList.add('screen-leave');setTimeout(()=>{detail.hidden=true;detail.classList.remove('screen-leave');chat.inert=false;scroller.scrollTop=chatPosition;returnFocus?.focus({preventScroll:true});},reduce.matches?0:300);
}
async function act(action:string,value:string,target:HTMLElement){
 if(['who','diagnosis','age','city','start','close'].includes(action)&&busy)return;
 if(action==='dialog-close'){dialog.close();return;}
 if(action==='start'){answer('Quelles études pour moi ?');await ask('who');}
 if(action==='close'){profile.forWhom='close';answer('Je cherche pour un proche');await ask('diagnosis');}
 if(action==='who'){profile.forWhom=value==='close'?'close':'self';answer(value==='close'?'Pour un proche':value==='unsure'?'Je ne sais pas encore':'Pour moi');await ask('diagnosis');}
 if(action==='diagnosis'){
 answer(target.textContent||'');
 if(value==='unknown'){await unknown();return;}
 if(value==='other'){stage='other';await reply(bot('De quelle maladie s’agit-il ?')+choices([...new Set(studies.filter(s=>s.human).map(s=>s.category!))].map(c=>['topic:'+c,c]),'diagnosis',true));return;}
 profile.diagnosis=value;updateCount(result().length,'pour ce diagnostic');await ask('age');
 }
 if(action==='age'){profile.age=value==='unknown'?null:value==='75'?[75,120]:value.split('-').map(Number);answer(target.textContent||'');updateCount(result().length,'pour cet âge');await ask('city');}
 if(action==='city'){profile.city=value==='unknown'?'':value;answer(target.textContent||'');await showResults();}
 if(action==='unknown'){answer('Je ne connais pas mon diagnostic');await unknown();}
 if(action==='explain'){showDialog('Une étude clinique, c’est quoi ?',`<p>Des personnes participent à une recherche pour mieux comprendre une maladie ou évaluer des soins.</p><div class="term-impact"><p>Certaines études observent. D’autres testent un traitement ou une intervention.</p></div><p>Participer est un choix. Vous pouvez poser vos questions avant de décider.</p>${btn('Chercher une étude','start-from-dialog','','primary')}`);}
 if(action==='start-from-dialog'){dialog.close();answer('Je cherche une étude');await ask('who');}
 if(action==='back-diagnosis')await ask('diagnosis');
 if(action==='filter'){profile.preference=value;document.querySelector('#results')!.innerHTML=resultsContent();updateCount(result().length,'à explorer');}
 if(action==='open')openStudy(value);
 if(action==='back')back();
 if(action==='to-study'&&currentStudy)openStudy(currentStudy.id);
 if(action==='save'){selected.has(value)?selected.delete(value):selected.add(value);target.innerHTML=selected.has(value)?`${icon('check')} Gardée dans mon dossier`:`${icon('plus')} Garder cette étude`;toast(selected.has(value)?'Étude ajoutée à votre dossier.':'Étude retirée du dossier.');}
 if(action==='prepare')prepare(value);
 if(action==='questions-only'){currentStudy=null;prepare();}
 if(action==='copy'&&currentStudy){try{await navigator.clipboard.writeText(emailText(currentStudy));toast('Message copié. À vous de l’envoyer.');target.innerHTML=`${icon('check')} Copié`;}catch{showDialog('Votre message',`<textarea class="copy-fallback" aria-label="Message à copier" readonly>${esc(emailText(currentStudy))}</textarea>`);dialog.querySelector('textarea')?.select();}}
 if(action==='email')toast('Votre messagerie va s’ouvrir.');
 if(action==='print')printSheet();
 if(action==='glossary')showDialog('Les mots, simplement',`<div class="glossary-list">${Object.keys(glossary).map(t=>`<button data-term="${esc(t)}">${esc(t)}${icon('arrow')}</button>`).join('')}</div>`);
 if(action==='listen'&&currentStudy&&'speechSynthesis'in window){
 if(speechSynthesis.speaking){speechSynthesis.cancel();target.innerHTML=`${icon('sound')} Écouter`;return;}
 const utterance=new SpeechSynthesisUtterance([currentStudy.title,...currentStudy.sections.flatMap(s=>s.simple.map(p=>p.text))].join('. '));utterance.lang='fr-FR';utterance.rate=.9;utterance.onend=()=>target.innerHTML=`${icon('sound')} Écouter`;utterance.onerror=()=>{target.innerHTML=`${icon('sound')} Écouter`;toast('La lecture vocale n’est pas disponible ici.');};speechSynthesis.speak(utterance);target.innerHTML=`${icon('sound')} Arrêter`;
 }
 if(action==='restart'){profile.diagnosis='';profile.age=null;profile.city='';profile.preference='any';progress(0);firstScreen();scroller.scrollTop=0;}
 if(action==='show-results'){document.querySelector('#results')?.scrollIntoView({behavior:reduce.matches?'instant':'smooth',block:'start'});}
}
document.addEventListener('click',event=>{
 const target=event.target as HTMLElement;
 const term=target.closest<HTMLElement>('[data-term]');if(term){showTerm(term.dataset.term!);return;}
 const citation=target.closest<HTMLElement>('[data-cite],[data-phrase]');if(citation){showCitation(Number(citation.dataset.cite||citation.dataset.phrase));return;}
 const button=target.closest<HTMLElement>('[data-action]');if(button)void act(button.dataset.action!,button.dataset.value||'',button);
});
document.addEventListener('change',event=>{
 const el=event.target as HTMLInputElement;
 if(el.matches('[data-question]')){const q=questions()[Number(el.dataset.question)];el.checked?excludedQuestions.delete(q):excludedQuestions.add(q);}
 if(el.matches('[data-check]')){checked[Number(el.dataset.check)]=el.checked;document.querySelector('.completion')?.classList.toggle('is-complete',checked.every(Boolean));}
});
document.querySelector('#composer')!.addEventListener('submit',event=>{event.preventDefault();const input=document.querySelector<HTMLInputElement>('#message')!;const text=input.value;input.value='';input.blur();void submitText(text);});
dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();const e=event as MouseEvent;if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
// An inner scroller keeps Safari chrome changes out of message layout. The stable
// viewport is overridden only while the software keyboard changes the visible area.
const viewport=window.visualViewport;let viewportFrame=0;
function syncViewport(){cancelAnimationFrame(viewportFrame);viewportFrame=requestAnimationFrame(()=>{const inputFocused=document.activeElement?.tagName==='INPUT';if(viewport&&inputFocused&&viewport.height<window.innerHeight-100){app.style.height=`${viewport.height}px`;app.style.transform=`translateY(${viewport.offsetTop}px)`;}else{app.style.removeProperty('height');app.style.removeProperty('transform');}});}
viewport?.addEventListener('resize',syncViewport,{passive:true});viewport?.addEventListener('scroll',syncViewport,{passive:true});document.addEventListener('focusin',syncViewport);document.addEventListener('focusout',()=>setTimeout(syncViewport,100));
const speechWindow=window as unknown as {SpeechRecognition?:new()=>any;webkitSpeechRecognition?:new()=>any};
const SpeechRecognition=speechWindow.SpeechRecognition||speechWindow.webkitSpeechRecognition;
if(SpeechRecognition){const mic=document.querySelector<HTMLButtonElement>('#microphone')!;mic.hidden=false;mic.addEventListener('click',()=>{const recognition=new SpeechRecognition();recognition.lang='fr-FR';recognition.continuous=false;recognition.interimResults=false;recognition.onresult=(e:any)=>{const input=document.querySelector<HTMLInputElement>('#message')!;input.value=e.results[0][0].transcript;mic.classList.remove('recording');if(classifyText(input.value)==='urgent')void submitText(input.value);else input.focus();};recognition.onerror=()=>{mic.classList.remove('recording');toast('Vous pouvez aussi écrire votre question.');};recognition.onend=()=>mic.classList.remove('recording');mic.classList.add('recording');recognition.start();});}
try{const response=await fetch('/studies.json');if(!response.ok)throw Error('data');const data=await response.json();studies=data.studies;snapshot=data.snapshot;firstScreen();}catch{log.innerHTML=bot('Les études n’ont pas pu se charger. Vous pouvez réessayer.')+`<a class="secondary" href="/">Réessayer</a>`;}
