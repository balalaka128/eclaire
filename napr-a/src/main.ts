import './style.css';
import {editorial} from './editorial.ts';
import type {Answers, Study, Phrase, Ranked, Section} from './types.ts';
import {AGES,CITIES,selectStudies,nearest,ageMatch,classifyMessage,recruitmentLabel} from './rules.ts';
import {GLOSSARY} from './glossary.ts';
import {esc,icon,arrow,logo,sunArt,card,kind,phrase,sectionContent,registerQuote,quotes,termText} from './ui.ts';

type Screen='home'|'talk'|'results'|'study'|'prepare'|'unknown';
type Step='person'|'diagnosis'|'topics'|'age'|'city';
const app=document.querySelector<HTMLDivElement>('#app')!;
const overlay=document.querySelector<HTMLDivElement>('#overlay-root')!;
const announce=(text:string)=>{document.querySelector('#announcer')!.textContent=text;};
let catalog:Study[]=[];
const cache=new Map<string,Study>();
let screen:Screen='home',step:Step='person',active:Study|null=null;
let previousCount=29;
let busy=false,requestVersion=0;
const answers:Answers={person:'',diagnosis:'',age:'',city:'',preference:'all'};
const chosen=new Set<string>();
const customQuestions:string[]=[];
const removedQuestions=new Set<string>();
const markedQuestions=new Set<string>();
const checklist=new Set<number>();
let speaking=false;
const labels:Record<string,string>={type2:'Diabète de type 2',type1:'Diabète de type 1',Cancer:'Cancer',VIH:'VIH et poumons',Dépistage:'Polypes du côlon',Sport:'Asthme et respiration',Métabolisme:'Triglycérides',Yeux:'Glaucome et yeux'};
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const closePerson=()=>answers.person==='close';
const subject=()=>closePerson()?'votre proche':'vous';
const defaultQuestions=()=>closePerson()?['Quel est le diagnostic précis de mon proche ?','Quelles sont les options de soins pour mon proche ?','Une étude clinique pourrait-elle lui correspondre ?']:['Quel est mon diagnostic précis ?','Quelles sont mes options de soins ?','Une étude clinique pourrait-elle me correspondre ?'];

function button(text:string,attrs:string,style='choice'){return `<button class="${style}" ${attrs}><span>${text}</span>${arrow()}</button>`;}
function head() {
 const current=screen==='results'?1:screen==='study'?2:screen==='prepare'?3:0;
 return `<header class="site-header"><button class="brand" data-nav="home" aria-label="Eclaire, accueil">${logo()}</button><span class="header-note">La recherche, à votre portée.</span><button class="about-button" data-about aria-label="À propos d’Eclaire">${icon('question')}<span>À propos</span></button></header>
 <nav class="progress" aria-label="Votre parcours">${['Parler','Mes études','Comprendre','Préparer'].map((name,i)=>`<button class="progress-step ${i===current?'current':''} ${i<current?'passed':''}" ${i===current?'aria-current="step"':''} data-progress="${i}" ${i===1&&!answers.city||i===2&&!active||i===3&&!active?'disabled':''}><span class="progress-line"></span><span>${i<current?icon('check'):''}${name}</span></button>`).join('')}</nav>`;
}
function footer(){return `<footer class="site-footer"><span class="footer-brand">${icon('sun')} Un peu plus clair, un pas à la fois.</span><p>Ce n’est pas un avis médical.</p><button class="text-link" data-privacy>Vos réponses restent dans cet onglet</button><p class="fine">Prototype · Données du 14 novembre 2026</p></footer>`;}
function crumbs(){
 const data=[['person',answers.person?closePerson()?'Pour un proche':'Pour moi':''],['diagnosis',labels[answers.diagnosis]??answers.diagnosis],['age',answers.age==='undisclosed'?'Âge non précisé':answers.age],['city',answers.city==='other'?'Ville non précisée':answers.city]];
 return `<div class="answer-summary" aria-label="Vos réponses, modifiables">${data.filter(([,v])=>v).map(([k,v])=>`<button data-edit="${k}">${esc(v)}<span class="edit-dot" aria-hidden="true">↗</span></button>`).join('')}</div>`;
}
function rollingCounter(n:number,label:string){
 const old=String(previousCount).padStart(2,'0');const now=String(n).padStart(2,'0');
 const digits=now.split('').map((d,i)=>`<span class="digit-window"><span class="digit-roll ${old[i]!==d?'changed':''}"><span>${old[i]??'0'}</span><span>${d}</span></span></span>`).join('');
 previousCount=n;
 return `<div class="count-block"><div class="counter" aria-label="${n} études" role="img">${digits}<span class="count-sun">${icon('sun')}</span></div><div class="count-copy"><strong>${n===1?'étude à explorer':'études à explorer'}</strong><span>${label}</span></div></div>`;
}
function composer(){
 const Speech=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
 return `<section class="composer-section" aria-label="Poser une question"><form id="message-form"><label for="message">Vous avez une question ?</label><div class="composer"><input id="message" name="message" type="text" autocomplete="off" maxlength="500" placeholder="Écrivez quelques mots…">${Speech?`<button type="button" class="mic-button" data-mic aria-label="Dicter en français">${icon('mic')}</button>`:''}<button class="send-button" type="submit" aria-label="Envoyer la question">${icon('arrow')}</button></div></form><div id="message-response" aria-live="polite"></div></section>`;
}
function home(){
 const previews=['NCT05651919','NCT06600555','NCT06630182'].map(id=>catalog.find(s=>s.id===id)).filter(Boolean) as Study[];
 return `<section class="home-hero"><div class="hero-copy"><p class="eyebrow">Un pas vers la recherche</p><h1 id="page-title" tabindex="-1">Les études cliniques,<br><em>enfin plus claires.</em></h1><p class="hero-intro">Des études ouvertes en France.<br>Des mots simples pour avancer.</p><div class="hero-visual">${sunArt()}<span>À votre rythme.</span></div></div>
 <div class="home-choices"><div class="home-prompt"><p class="prompt-label">Par où souhaitez-vous commencer ?</p>${((window as any).SpeechRecognition||(window as any).webkitSpeechRecognition)?`<button class="home-mic" data-home-mic aria-label="Dicter une question en français">${icon('mic')}</button>`:''}</div>${button('J’ai un diabète de type 2','data-start="me"','choice primary')}${button('Je cherche pour un proche','data-start="close"','choice soft')}${button('C’est quoi, une étude clinique ?','data-learn','choice light')}${button('Je ne connais pas mon diagnostic','data-unknown','choice light')}
 <p class="privacy-line">${icon('lock')}<span>Ne donnez ni votre nom ni vos coordonnées.<br>Nous ne gardons pas vos réponses.</span></p></div></section>
 <section class="home-studies"><div class="section-heading"><div><p class="eyebrow">Pour vous faire une idée</p><h2>La recherche, concrètement.</h2></div><span class="small-meta">3 études à découvrir</span></div><div class="preview-list">${previews.map((s,i)=>card({study:s,...nearest(s,'Lyon'),partialAge:false},i,true)).join('')}</div><button class="text-link" data-start="other">Explorer une autre maladie ${icon('arrow')}</button></section>`;
}
function talking(){
 const data=selectStudies(catalog.filter(s=>s.source==='ai'),answers);
 const n=step==='person'?catalog.filter(s=>s.source==='ai').length:data.length;
 const reason=step==='person'?'Expliquées simplement':step==='age'?'Pour ce diagnostic · ouvertes en France':step==='city'?'Pour cet âge · ouvertes en France':'Ouvertes en France · adultes';
 let title='',hint='',choices='';
 if(step==='person') {title='Pour qui cherchez-vous ?';hint='Pour vous guider avec les bons mots.';choices=button('Pour moi','data-answer="me"')+button('Pour un proche','data-answer="close"')+button('Je ne sais pas encore','data-answer="unsure"','choice light');}
 if(step==='diagnosis') {title=closePerson()?'Quel diagnostic a reçu<br><em>votre proche ?</em>':'Quel diagnostic<br><em>vous a-t-on donné ?</em>';choices=button('Diabète de type 2','data-answer="type2"')+button('Diabète de type 1','data-answer="type1"')+button('Une autre maladie','data-answer="other"')+button('Je ne sais pas','data-answer="unknown"','choice light');}
 if(step==='topics') {title='De quelle maladie<br><em>s’agit-il ?</em>';choices=Object.entries(labels).filter(([k])=>!k.startsWith('type')).map(([k,v])=>button(v,`data-answer="${k}"`)).join('')+button('Je ne sais pas','data-answer="unknown"','choice light');}
 if(step==='age') {title=closePerson()?'Quel âge a<br><em>votre proche ?</em>':'Dans quelle tranche<br><em>d’âge êtes-vous ?</em>';hint='Certaines études ont une limite d’âge.';choices=`<div class="pill-grid">${Object.keys(AGES).map(a=>`<button class="pill" data-answer="${a}">${a}${a==='75 et plus'?'':' ans'}</button>`).join('')}</div><button class="skip-answer" data-answer="undisclosed">Je préfère ne pas dire</button>`;}
 if(step==='city') {title=closePerson()?'Près de quelle ville<br><em>vit votre proche ?</em>':'Près de quelle ville<br><em>vivez-vous ?</em>';hint='Pour commencer par les centres les plus proches.';choices=`<div class="pill-grid cities">${Object.keys(CITIES).map(c=>`<button class="pill" data-answer="${c}">${c}</button>`).join('')}</div><button class="skip-answer" data-answer="other">Autre / je préfère ne pas dire</button>`;}
 return `<section class="conversation">${crumbs()}<div class="talk-layout"><aside class="talk-aside">${rollingCounter(n,reason)}<p class="aside-caption">Chaque réponse<br>éclaire la suite.</p></aside><div class="question-area"><div class="question-status"><span class="tiny-sun">${icon('sun')}</span><span>Eclaire vous accompagne</span></div><h1 id="page-title" tabindex="-1">${title}</h1>${hint?`<p class="question-hint">${hint}</p>`:''}<div class="answer-options">${choices}</div><div class="talk-bottom"><button class="text-link" data-talk-back>${icon('back')} Retour</button><span>Sans inscription. À votre rythme.</span></div></div></div>${composer()}</section>`;
}
function results(){
 const list=selectStudies(catalog,answers);
 const unrestricted=selectStudies(catalog,{...answers,preference:answers.preference==='near'?'all':answers.preference});
 const nearby=list.some(r=>r.distance!==null&&r.distance<=150);
 const pending=selectStudies(catalog,{...answers,preference:'all'},'pending');
 const human=selectStudies(catalog,{...answers,preference:'all'},'library').filter(r=>!r.study.openFrance);
 const isOther=!['type1','type2',''].includes(answers.diagnosis);
 return `<section class="results-page">${crumbs()}<div class="results-heading"><div><p class="eyebrow">Votre sélection</p><h1 id="page-title" tabindex="-1">Des pistes.<br><em>Un prochain pas.</em></h1></div>${rollingCounter(list.length,answers.city&&answers.city!=='other'?`De la plus proche à la plus éloignée de ${answers.city}`:'Ouvertes en France')}</div>
 <div class="filters" role="group" aria-label="Ce qui compte pour vous"><button class="filter ${answers.preference==='all'?'selected':''}" data-filter="all" aria-pressed="${answers.preference==='all'}">Toutes</button><button class="filter ${answers.preference==='near'?'selected':''}" data-filter="near" aria-pressed="${answers.preference==='near'}">À moins de 150 km</button><button class="filter ${answers.preference==='observe'?'selected':''}" data-filter="observe" aria-pressed="${answers.preference==='observe'}">Sans nouveau traitement</button></div>
 ${answers.city!=='other'&&!nearby&&unrestricted.length?`<div class="gentle-notice">${closePerson()?`<p>${esc(editorial.noNearbyClose)}</p>`:`<p>Aucune étude près de chez vous pour l’instant.</p><p>Voici les études les plus proches et des questions pour votre médecin.</p>`}<button class="text-link" data-general-questions>3 questions à emporter ${icon('arrow')}</button>${answers.preference==='near'?'<button class="text-link" data-filter="all">Voir les études plus éloignées</button>':''}</div>`:''}
 ${!list.length?`<div class="empty-state">${icon('sun')}<h2>${isOther?'La recherche continue.':'Pas d’étude avec ces critères.'}</h2><p>${isOther?'Aucun centre français ne recrute dans cette sélection.':closePerson()?editorial.emptyClose:'Vous pouvez élargir la recherche ou en parler à votre médecin.'}</p><button class="choice soft" data-edit="diagnosis">Modifier ma recherche ${arrow()}</button><button class="text-link" data-general-questions>Préparer 3 questions ${icon('arrow')}</button></div>`:''}
 <div class="results-list">${list.map((r,i)=>card(r,i)).join('')}</div>
 ${pending.length?`<details class="pending-block"><summary>Pas encore ouvertes en France <span>(${pending.length}) ${icon('plus')}</span></summary><p>Les centres français ne recrutent pas encore.</p><div class="results-list">${pending.map((r,i)=>card(r,i)).join('')}</div></details>`:''}
 ${human.length?`<details class="pending-block"><summary>Autres études expliquées <span>(${human.length}) ${icon('plus')}</span></summary><p>Textes relus par un humain. Le statut vient du registre.</p><div class="results-list">${human.map((r,i)=>card(r,i)).join('')}</div></details>`:''}
 <details class="selection-note"><summary>${icon('shield')} Comment cette sélection est-elle faite ? ${icon('plus')}</summary><p>Seule l’équipe de l’étude peut dire si ${closePerson()?'votre proche peut':'vous pouvez'} participer. Notre tri tient compte de l’âge, de la ville et du recrutement en France.</p><p>Une tranche d’âge reste approximative. L’âge exact est à confirmer avec l’équipe, comme les autres critères.</p><p>Distances à vol d’oiseau. Elles ne représentent pas un temps de trajet.</p></details>${composer()}</section>`;
}
function findSection(study:Study,re:RegExp):Section|undefined {return study.sections.find(s=>re.test(s.heading));}
function tile(name:string,num:string,color:string,art:string,content:string,sub='') {
 return `<details class="info-tile ${color}" data-tile="${num}"><summary><span class="tile-number">${num}</span><div class="tile-heading"><span>${name}</span>${sub?`<small>${sub}</small>`:''}</div><span class="tile-art">${icon(art)}</span><span class="tile-plus">${icon('plus')}</span></summary><div class="tile-body">${content}</div></details>`;
}
function locationContent(study:Study){
 const origin=answers.city;
 const sorted=[...study.locations].sort((a,b)=>Number(b.status==='RECRUITING')-Number(a.status==='RECRUITING'));
 if(!sorted.length)return '<p>Aucun centre en France dans ce registre. Cette fiche est proposée pour comprendre la recherche.</p>';
 return `<p class="fine">Distances à vol d’oiseau${origin&&origin!=='other'?` depuis ${esc(origin)}`:''}.</p><div class="location-list">${sorted.map(l=>{const near=nearest({...study,locations:[l]},origin,false);return `<article class="center"><div class="center-top"><h3>${esc(l.city)}</h3><span>${near.distance!==null?`${Math.round(near.distance)} km`:''}</span></div><p>${esc(l.facility)}</p><span class="center-status ${l.status==='RECRUITING'?'open':''}">${l.status==='RECRUITING'?icon('check'):icon('clock')}${recruitmentLabel(l.status)}</span>${contactHTML(l.contacts??[],false)}</article>`;}).join('')}</div><p class="fine">Confirmez la disponibilité directement auprès du centre.</p>`;
}
function contactHTML(contacts:Study['contacts'],fallback=true) {
 if(!contacts?.length)return fallback?'<p>Contact à demander à votre médecin ou à retrouver dans le registre.</p>':'';
 return contacts.map(c=>`<div class="contact">${c.name?`<span>${esc(c.name)}</span>`:''}${c.email?`<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`:''}${c.phone?`<a href="tel:${esc(c.phone.replace(/[^+\d]/g,''))}">${esc(c.phone)}</a>`:''}</div>`).join('');
}
function studyPage(){
 const s=active!;const rank=nearest(s,answers.city);const observing=s.type==='OBSERVATIONAL';
 const titleQuote=s.title.verified?`data-quote="${registerQuote(s.title)}"`:'';
 const intro=findSection(s,/Explique/),participation=findSection(s,/participation/),eligible=findSection(s,/Pour qui|Qui peut/),benefits=findSection(s,/Pourquoi/),questions=findSection(s,/demander/);
 const cost=`<p>Dans les études qui testent un traitement, le promoteur prend en général en charge les examens propres à l’étude.</p><p>Le remboursement des trajets : à demander à l’équipe.</p><details class="more"><summary>En savoir plus ${icon('plus')}</summary><p>La prise en charge dépend du cadre de la recherche et des examens concernés. Demandez à l’équipe de confirmer les frais avant de vous déplacer.</p><a class="text-link" href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000048702710" target="_blank" rel="noopener noreferrer">Code de la santé publique ${icon('external')}</a></details>`;
 return `<article class="study-page"><button class="text-link back-link" data-nav="results">${icon('back')} Retour aux études</button><div class="study-hero ${observing?'observe':'intervene'}"><div class="study-meta"><span class="kind-label">${icon(observing?'leaf':'circles')}${observing?'Observer':'Tester un traitement'}</span><span>${s.openFrance?'Ouverte en France':s.pendingFrance?'Pas encore ouverte en France':recruitmentLabel(s.status)}</span></div><h1 id="page-title" tabindex="-1" ${titleQuote}>${esc(s.title.text)}</h1><p class="study-kind">${kind(s,true)}</p>${s.placebo?'<p class="placebo-note">Vous pourriez recevoir un <button class="term" data-term="placebo">placebo</button>, un produit sans le traitement actif étudié.</p>':''}<div class="study-facts"><span>${icon('pin')}${esc(rank.location?.city??'Centres hors de France')}${rank.distance!==null?` · ${Math.round(rank.distance)} km`:''}</span>${s.phases.some(p=>p!=='NA')?`<span>${s.phases.filter(p=>p!=='NA').map(p=>{const name=p.replace('EARLY_','').replace('PHASE','phase ').toLowerCase();const text=name+(p.startsWith('EARLY_')?' (précoce)':'');return GLOSSARY[name]?`<button class="term" data-term="${name}">${esc(text)}</button>`:esc(text);}).join(' / ')}</span>`:''}</div>${ageMatch(s,answers.age).partial?'<p class="age-note">Âge à vérifier avec l’équipe</p>':''}</div>
 <div class="study-toolbar"><button class="trust-badge" data-trust>${icon('shield')}<span>${s.source==='human'?'Texte relu par un humain':`${s.verifiedCount} phrases sur ${s.verifiedCount} vérifiées`}</span></button>${'speechSynthesis' in window?`<button class="listen" data-listen aria-pressed="false">${icon('sound')}<span>Écouter</span></button>`:''}</div>
 <div class="study-content"><div class="section-heading compact"><div><p class="eyebrow">Comprendre, simplement</p><h2>Quatre questions.<br><em>Des réponses claires.</em></h2></div></div><div class="tiles">${tile('Qu’est-ce qu’on teste ?','01','sage','circles',sectionContent(intro),observing?'Ce que l’on observe':'Le projet')}${tile('Qu’attend-on de moi ?','02','peach','clock',sectionContent(participation),'Les visites, la durée')}${tile('Combien ça coûte ?','03','butter','coin',cost,'Les frais à prévoir')}${tile('Où aller ?','04','lilac','pin',locationContent(s),'Les centres en France')}</div>
 <section class="deeper-sections"><h2>Pour aller un peu plus loin.</h2>${eligible?`<details class="editorial-accordion"><summary>Pour qui est-ce fait ? ${icon('plus')}</summary><div>${sectionContent(eligible)}</div></details>`:''}${benefits?`<details class="editorial-accordion"><summary>Pourquoi participer ? ${icon('plus')}</summary><div>${sectionContent(benefits)}</div></details>`:''}${questions?`<details class="editorial-accordion"><summary>Que demander à votre médecin ? ${icon('plus')}</summary><div>${sectionContent(questions)}</div></details>`:''}<details class="editorial-accordion"><summary>Les mots de la recherche ${icon('plus')}</summary><div class="glossary-cloud">${Object.keys(GLOSSARY).map(t=>`<button class="glossary-chip" data-term="${esc(t)}">${esc(t)} ${icon('plus')}</button>`).join('')}</div></details></section>
 <section class="next-step-panel"><span class="panel-sun">${icon('sun')}</span><p class="eyebrow">La suite vous appartient</p><h2>Un premier contact.<br><em>À votre rythme.</em></h2><p>Un courrier, vos questions,<br>une fiche pour ${closePerson()?'le médecin de votre proche':'votre médecin'}.</p>${button('Préparer mon prochain pas','data-prepare','choice primary')}<button class="save-link text-link" data-save="${s.id}">${icon(chosen.has(s.id)?'check':'plus')}${chosen.has(s.id)?'Ajoutée à ma fiche médecin':'Garder pour ma fiche médecin'}</button></section>
 <section class="source-footer"><p>${s.source==='human'?'Texte relu par un humain':'Résumé généré par IA · relié au registre phrase par phrase'}</p><a href="${s.url}" target="_blank" rel="noopener noreferrer">ClinicalTrials.gov · ${s.id} ${icon('external')}</a><p>Registre mis à jour le ${formatDate(s.updated)}</p><p class="fine">${s.source==='ai'?'Touchez une phrase marquée pour lire sa source originale.':'Explication rédigée par Nadia. Le recrutement vient du registre.'}</p></section></div></article>`;
}
function formatDate(date:string){return date?new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}):'date non précisée';}
function forCloseQuestion(text:string){
 if(!closePerson())return text;
 return text
  .replace(/\bMes\b/g,'Ses').replace(/\bmes\b/g,'ses')
  .replace(/\bMon\b/g,'Son').replace(/\bmon\b(?! proche)/g,'son')
  .replace(/\bMa\b/g,'Sa').replace(/\bma\b/g,'sa')
  .replace(/\bpour moi\b/g,'pour mon proche').replace(/\bdans mon cas\b/g,'dans son cas')
  .replace(/\bdevrai-je\b/g,'mon proche devra-t-il').replace(/\bdois-je\b/g,'mon proche doit-il')
  .replace(/\brecevrais-je\b/g,'mon proche recevrait-il').replace(/\bpourrais-je\b/g,'mon proche pourrait-il')
  .replace(/\bserai-je\b/g,'mon proche sera-t-il').replace(/\bsuis-je\b/g,'mon proche est-il')
  .replace(/\bai-je\b/g,'mon proche a-t-il').replace(/\bpeux-je\b/g,'mon proche peut-il')
  .replace(/\bj[’']ai\b/gi,'mon proche a').replace(/\bje suis\b/gi,'mon proche est')
  .replace(/\bje peux\b/gi,'mon proche peut').replace(/\bje dois\b/gi,'mon proche doit')
  .replace(/\bje devrai\b/gi,'mon proche devra').replace(/\bje\b/gi,'mon proche');
}
function allQuestions(){
 const list=[...customQuestions];
 for(const id of chosen){const s=cache.get(id);if(!s)continue;const section=findSection(s,/demander/);if(!section)continue;
  for(const p of [...section.simple,...section.detailed]){
   if(s.source==='human'){const lines=p.text.split(/\n/).filter(t=>t.trim().startsWith('•'));list.push(...lines.map(t=>t.replace(/^\s*•\s*/,'')));}
   else list.push(p.text);
  }
 }
 if(!list.length)list.push(...defaultQuestions());
 return [...new Set(list.map(forCloseQuestion))].filter(q=>!removedQuestions.has(q));
}
function contactFor(s:Study){const local=nearest(s,answers.city).location;return local?.contacts?.find(c=>c.email)??s.contacts?.find(c=>c.email);}
function letter(s:Study){return `Bonjour,\n\n${closePerson()?"Je vous contacte pour mon proche au sujet de l’étude":"Je vous contacte au sujet de l’étude"} ${s.id}.\n\nVotre centre recrute-t-il actuellement ? Pourriez-vous m’indiquer les conditions de participation et la marche à suivre pour un premier échange ?\n\nMerci pour votre aide.\nCordialement`;}
function printSheet(){
 const studies=[...chosen].map(id=>cache.get(id)).filter(Boolean) as Study[];
 return `<section id="print-sheet"><header><span>ECLAIRE · POUR LE MÉDECIN</span><h1>${closePerson()?'Parler des études pour mon proche':'Parler des études avec mon médecin'}</h1><p>Préparé le ${formatDate(new Date().toISOString().slice(0,10))} · Sans votre âge ni votre ville</p></header><p>Seule l’équipe de recherche peut confirmer une participation.</p>${studies.map(s=>`<article class="print-study"><h2>${esc(s.title.text)}</h2><p><strong>${s.id}</strong> · ${kind(s)} · ${s.openFrance?'Recrutement ouvert en France':recruitmentLabel(s.status)}</p><p>${s.ageAnomaly?`${editorial.ageMismatch} ${s.minAge}–${s.maxAge}`:`Âge indiqué : ${s.minAge??'non précisé'} à ${s.maxAge??'sans limite supérieure indiquée'} ans.`}</p><h3>${s.source==='ai'?esc(editorial.eligibilityAI):'Critères en français'}</h3>${(findSection(s,/Pour qui|Qui peut/)?.simple??[]).map(p=>`<p>${esc(p.text)}</p>`).join('')}<h3>Critères originaux du registre</h3><div class="original-criteria">${esc(s.eligibility)}</div><h3>Contact</h3>${contactHTML(nearest(s,answers.city).location?.contacts?.length?nearest(s,answers.city).location!.contacts!:s.contacts)}<p>Source : ${s.url} · Mise à jour : ${formatDate(s.updated)}</p></article>`).join('')}<h2>Questions à poser</h2><ol>${allQuestions().map(q=>`<li>${esc(q)}</li>`).join('')}</ol></section>`;
}
function preparePage(){
 const s=active!;const qs=allQuestions();const c=contactFor(s);const done=checklist.size===4;
 const subjectMail=`Renseignements sur l’étude ${s.id}`;
 const checks=["J’ai lu la fiche","J’ai mes questions","J’ai imprimé la fiche pour mon médecin","J’ai écrit au centre"];
 return `<section class="prepare-page"><button class="text-link back-link" data-nav="study">${icon('back')} Revenir à l’étude</button><div class="prepare-heading"><p class="eyebrow">Votre prochain pas</p><h1 id="page-title" tabindex="-1">Pour la suite,<br><em>tout est plus clair.</em></h1><p>Préparez votre échange ${closePerson()?'pour votre proche':'avec votre médecin'}.</p></div>
 <div class="prep-layout"><section class="letter-section"><div class="section-kicker">${icon('mail')} Un premier contact</div><h2>Écrire au centre.</h2><div class="letter-paper"><div class="letter-top"><span>VOTRE MESSAGE</span><span>${s.id}</span></div><p class="letter-to">${c?.email?`À : ${esc(c.email)}`:'Le contact du centre est à vérifier dans le registre.'}</p><div class="letter-text">${esc(letter(s)).replace(/\n/g,'<br>')}</div><div class="letter-signature">À compléter avec votre signature dans votre messagerie.</div></div><div class="letter-actions"><button class="action-button primary" data-copy>${icon('copy')}<span>Copier le message</span></button>${c?.email?`<a class="action-button secondary" href="mailto:${esc(c.email)}?subject=${encodeURIComponent(subjectMail)}&body=${encodeURIComponent(letter(s))}">${icon('mail')} Ouvrir dans mon e-mail</a>`:`<a class="action-button secondary" href="${s.url}" target="_blank" rel="noopener noreferrer">Trouver le contact dans le registre ${icon('external')}</a>`}</div><p class="fine">Le message ne part que lorsque vous l’envoyez.</p></section>
 <div class="prep-right"><section class="doctor-section"><div class="section-kicker">${icon('book')} À partager avec le médecin</div><h2>${closePerson()?'La fiche de votre proche.':'Votre fiche médecin.'}</h2><div class="selected-studies">${[...chosen].map(id=>{const t=cache.get(id)!;return `<div class="selected-study"><span>${icon('check')}</span><div><p>${esc(t.title.text)}</p><small>${id}</small></div>${chosen.size>1?`<button class="icon-button" data-remove-study="${id}" aria-label="Retirer cette étude">${icon('close')}</button>`:''}</div>`;}).join('')}</div><button class="action-button secondary full" data-print>${icon('print')} Imprimer la fiche pour le médecin</button><button class="text-link" data-print-preview>Voir la fiche avant d’imprimer ${icon('arrow')}</button><button class="text-link" data-nav="results">Ajouter une autre étude ${icon('plus')}</button></section>
 <section class="questions-section"><div class="section-kicker">${icon('question')} Pour la consultation</div><h2>${closePerson()?'Les questions pour son médecin.':'Vos questions à poser.'}</h2><p class="fine">Cochez après en avoir parlé. Retirez celles qui ne vous concernent pas.</p><div id="questions-list">${questionList(qs)}</div><form id="question-form"><label for="new-question">Ajouter une question</label><div class="composer"><input id="new-question" maxlength="300" placeholder="Votre question…"><button type="submit" class="send-button" aria-label="Ajouter à mes questions">${icon('plus')}</button></div></form><div id="question-feedback" aria-live="polite"></div></section></div></div>
 <section class="visit-checklist ${done?'completed':''}"><div><p class="eyebrow">À votre rythme</p><h2>Préparer ma visite.</h2><p id="check-count">${checklist.size} sur 4 étapes préparées</p></div><div class="checklist-items">${checks.map((t,i)=>`<label class="check-item"><input type="checkbox" data-check="${i}" ${checklist.has(i)?'checked':''}><span class="custom-check">${icon('check')}</span><span>${closePerson()?t.replace('mon médecin','le médecin de mon proche'):t}</span></label>`).join('')}</div><div class="completion ${done?'visible':''}" id="completion" aria-hidden="${!done}"><span>${icon('sun')}</span><h3>Vous avez de quoi avancer.</h3><p>Un échange à la fois.</p></div></section><button class="text-link restart" data-nav="results">${icon('back')} Revenir à ma sélection</button>${printSheet()}</section>`;
}
function questionList(qs:string[]){const items=qs.map((q,i)=>`<div class="doctor-question ${markedQuestions.has(q)?'answered':''}"><label><input type="checkbox" data-question-check="${i}" ${markedQuestions.has(q)?'checked':''}><span>${esc(q)}</span></label><button class="icon-button" data-remove-question="${i}" aria-label="Retirer la question : ${esc(q)}">${icon('close')}</button></div>`);return items.slice(0,3).join('')+(items.length>3?`<details class="more more-questions"><summary>${items.length-3} autres questions ${icon('plus')}</summary>${items.slice(3).join('')}</details>`:'');}
function unknownPage(){return `<section class="unknown-page"><p class="eyebrow">Commençons par le bon échange</p><h1 id="page-title" tabindex="-1">Votre médecin peut<br><em>vous éclairer.</em></h1><p>Sans diagnostic, je ne peux pas chercher pour ${subject()}.</p><p>Voici 3 questions à lui poser.</p><div class="unknown-questions">${defaultQuestions().map((q,i)=>`<div><span>0${i+1}</span><p>${esc(q)}</p></div>`).join('')}</div><button class="action-button primary" data-copy-general>${icon('copy')} Copier ces questions</button><button class="text-link" data-edit="diagnosis">${icon('back')} Revenir au diagnostic</button>${composer()}</section>`;}
function render(focus=true){
 speaking=false;if('speechSynthesis'in window)window.speechSynthesis.cancel();
 app.innerHTML=`${head()}<main id="main" class="page-enter">${screen==='home'?home():screen==='talk'?talking():screen==='results'?results():screen==='study'?studyPage():screen==='prepare'?preparePage():unknownPage()}</main>${footer()}`;
 document.title=`${screen==='study'&&active?active.title.text:screen==='prepare'?'Préparer mon prochain pas':'Un peu plus clair, un pas à la fois'} · Eclaire`;
 if(focus)document.querySelector<HTMLElement>('#page-title')?.focus({preventScroll:true});
}
function navigate(next:Screen,push=true){
 requestVersion++;busy=false;
 screen=next;
 if(push)history.pushState({screen:next,study:active?.id},'');
 window.scrollTo({top:0,behavior:'instant'});render();
}
async function openStudy(id:string){
 const request=++requestVersion;
 try {
  let s=cache.get(id);
  if(!s){const response=await fetch(`/data/${id}.json`);if(!response.ok)throw new Error('load');s=await response.json() as Study;cache.set(id,s);}
  if(request!==requestVersion)return;
  active=s;navigate('study');
 }catch{if(request===requestVersion)showDialog('La fiche n’a pas pu s’ouvrir.',`<p>Vérifiez votre connexion, puis réessayez.</p><button class="choice primary" data-open="${esc(id)}" data-close-after>Réessayer ${arrow()}</button>`);}
}
function answer(value:string){
 if(busy)return;
 if(step==='person'){if(value==='unsure'){showDialog('Vous pouvez prendre votre temps.','<p>Choisissez pour qui vous cherchez, quand vous le souhaitez.</p>');return;}answers.person=value as Answers['person'];step='diagnosis';}
 else if(step==='diagnosis'||step==='topics'){
  if(value==='unknown'){navigate('unknown');return;}
  if(value==='other'){step='topics';}
  else {answers.diagnosis=value;step='age';}
 } else if(step==='age'){answers.age=value;step='city';}
 else if(step==='city'){answers.city=value;navigate('results');announce('Votre sélection d’études est prête.');return;}
 busy=true;
 const status=document.querySelector('.question-status');if(status)status.innerHTML=`<span class="thinking" aria-hidden="true"><i></i><i></i><i></i></span><span>Eclaire prépare la suite…</span>`;
 document.querySelector('.answer-options')?.setAttribute('inert','');
 const token=requestVersion;
 setTimeout(()=>{if(token!==requestVersion)return;busy=false;render();announce(document.querySelector('#page-title')?.textContent??'Question suivante');},reduced()?0:220);
}
function showDialog(title:string,body:string){
 const old=overlay.querySelector('dialog');if(old)old.remove();
 const before=document.activeElement as HTMLElement|null;
 overlay.innerHTML=`<dialog class="explain-dialog" aria-labelledby="dialog-title"><div class="dialog-top"><span class="dialog-brand">${icon('sun')} Un peu plus clair</span><button class="icon-button" data-close aria-label="Fermer">${icon('close')}</button></div><h2 id="dialog-title">${title}</h2><div class="dialog-body">${body}</div></dialog>`;
 const dialog=overlay.querySelector('dialog')!;
 dialog.addEventListener('close',()=>{dialog.remove();before?.focus({preventScroll:true});});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if((e as MouseEvent).clientX<b.left||(e as MouseEvent).clientX>b.right||(e as MouseEvent).clientY<b.top||(e as MouseEvent).clientY>b.bottom)dialog.close();}});
 dialog.showModal();
}
function urgentHTML(){return `<div class="urgent-message" role="alert"><strong>Votre sécurité d’abord.</strong><p>Si c’est urgent, appelez le <a href="tel:15">15</a> ou le <a href="tel:112">112</a>.</p><p>Si vous pensez au suicide, appelez le <a href="tel:3114">3114</a> (gratuit, 24 h/24).</p><div class="urgent-actions"><a href="tel:15">Appeler le 15</a><a href="tel:112">Appeler le 112</a><a href="tel:3114">Appeler le 3114</a></div></div>`;}
function showResponse(text:string){
 const response=document.querySelector<HTMLElement>('#message-response');if(!response)return;
 const cls=classifyMessage(text);
 if(cls==='urgent'){response.innerHTML=urgentHTML();response.scrollIntoView({behavior:reduced()?'instant':'smooth',block:'center'});return;}
 if(cls==='treatment'){if(!customQuestions.includes(text))customQuestions.push(text);response.innerHTML='<div class="reply"><p>'+esc(closePerson()?editorial.treatmentClose:'Je ne peux pas vous conseiller sur votre traitement. C’est une question pour votre médecin : je l’ajoute à votre liste.')+'</p><span class="added-question">Question ajoutée à votre fiche médecin</span></div>';}
 else response.innerHTML=`<div class="reply"><p>Eclaire vous aide à comprendre les études cliniques.</p><button class="text-link" data-continue>Continuer avec les réponses proposées ${icon('arrow')}</button></div>`;
}
async function copy(text:string,button:HTMLElement){
 try {if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);else{const field=document.createElement('textarea');field.value=text;document.body.append(field);field.select();if(!document.execCommand('copy'))throw Error('copy');field.remove();}const label=button.querySelector('span')??button;label.textContent='Copié';announce('Texte copié.');}
 catch{showDialog('Copiez ce texte.',`<p>La copie automatique n’est pas disponible. Vous pouvez sélectionner le texte et le copier vous-même.</p><textarea class="copy-fallback" aria-label="Texte à copier" readonly>${esc(text)}</textarea>`);overlay.querySelector('textarea')?.select();}
}
function updateQuestions(){
 const list=document.querySelector('#questions-list');if(list)list.innerHTML=questionList(allQuestions());
 const sheet=document.querySelector('#print-sheet');if(sheet)sheet.outerHTML=printSheet();
}
function startTalk(person:string){
 answers.preference='all';
 if(person==='close'){answers.person='close';step='diagnosis';}
 else if(person==='other'){step='person';}
 else {step='person';}
 navigate('talk');
}
function speak(){
 if(!active||!('speechSynthesis'in window))return;
 const btn=document.querySelector<HTMLButtonElement>('[data-listen]')!;
 if(speaking){speechSynthesis.cancel();speaking=false;btn.setAttribute('aria-pressed','false');btn.querySelector('span')!.textContent='Écouter';return;}
 const text=[active.title.text,kind(active,true),...active.sections.flatMap(s=>s.simple.map(p=>p.text))].join('. ');
 const speech=new SpeechSynthesisUtterance(text);speech.lang='fr-FR';speech.rate=.9;
 const voice=speechSynthesis.getVoices().find(v=>v.lang==='fr-FR'&&v.localService)??speechSynthesis.getVoices().find(v=>v.lang.startsWith('fr'));
 if(voice)speech.voice=voice;
 const stop=()=>{speaking=false;if(btn.isConnected){btn.setAttribute('aria-pressed','false');btn.querySelector('span')!.textContent='Écouter';}};
 speech.onend=stop;speech.onerror=stop;speaking=true;btn.setAttribute('aria-pressed','true');btn.querySelector('span')!.textContent='Arrêter';speechSynthesis.speak(speech);
}
function microphone(button:HTMLElement){
 const Speech=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;if(!Speech)return;
 const recognition=new Speech();recognition.lang='fr-FR';recognition.interimResults=false;recognition.maxAlternatives=1;
 button.classList.add('listening');button.setAttribute('aria-label','Écoute en cours');announce('Vous pouvez parler en français.');
 recognition.onresult=(e:any)=>{const text=e.results[0][0].transcript;const input=document.querySelector<HTMLInputElement>('#message');if(input)input.value=text;showResponse(text);};
 recognition.onerror=()=>{const response=document.querySelector('#message-response');if(response)response.innerHTML='<p>Le micro n’est pas disponible. Vous pouvez écrire votre question.</p>';};
 recognition.onend=()=>{button.classList.remove('listening');button.setAttribute('aria-label','Dicter en français');};
 recognition.start();
}
document.addEventListener('click',e=>{
 const target=e.target as HTMLElement;
 const el=target.closest<HTMLElement>('button, a, [data-quote]');if(!el)return;
 if(el.hasAttribute('data-close')){overlay.querySelector('dialog')?.close();return;}
 if(el.hasAttribute('data-close-after'))overlay.querySelector('dialog')?.close();
 if(el.dataset.term){const t=GLOSSARY[el.dataset.term];if(t)showDialog(esc(el.dataset.term),`<p>${esc(t.definition)}</p><div class="term-impact"><h3>Ce que ça change pour vous</h3><p>${esc(t.impact)}</p></div>`);return;}
 if(el.dataset.quote!==undefined){const p=quotes[+el.dataset.quote];if(p)showDialog('La phrase et sa source.',`<p class="quote-french">${esc(p.text)}</p><p class="eyebrow">Texte original · anglais</p>${p.original.map(o=>`<blockquote lang="en">${esc(o.quote)}</blockquote><p class="source-path">${esc(o.path)}</p>`).join('')}${active?`<a class="text-link" href="${active.url}" target="_blank" rel="noopener noreferrer">Ouvrir le registre ${icon('external')}</a>`:''}`);return;}
 if(el.dataset.open){void openStudy(el.dataset.open);return;}
 if(el.dataset.start){startTalk(el.dataset.start);return;}
 if(el.dataset.answer){answer(el.dataset.answer);return;}
 if(el.dataset.nav){const next=el.dataset.nav as Screen;if(next==='results'&&!answers.city){startTalk('me');return;}if((next==='study'||next==='prepare')&&!active)return;navigate(next);return;}
 if(el.dataset.progress!==undefined){const n=+el.dataset.progress;if(n===0)navigate(answers.person?'talk':'home');if(n===1)navigate('results');if(n===2&&active)navigate('study');if(n===3&&active){chosen.add(active.id);navigate('prepare');}return;}
 if(el.dataset.edit){step=el.dataset.edit as Step;answers.preference='all';navigate('talk');return;}
 if(el.hasAttribute('data-talk-back')){const order:Step[]=['person','diagnosis','age','city'];if(step==='person'){navigate('home');return;}step=step==='topics'?'diagnosis':order[Math.max(0,order.indexOf(step)-1)];requestVersion++;busy=false;render();return;}
 if(el.dataset.filter){answers.preference=el.dataset.filter as Answers['preference'];render();return;}
 if(el.hasAttribute('data-unknown')){navigate('unknown');return;}
 if(el.hasAttribute('data-prepare')&&active){chosen.add(active.id);checklist.add(0);navigate('prepare');return;}
 if(el.dataset.save){const id=el.dataset.save;if(chosen.has(id))chosen.delete(id);else chosen.add(id);el.innerHTML=`${icon(chosen.has(id)?'check':'plus')}${chosen.has(id)?'Ajoutée à ma fiche médecin':'Garder pour ma fiche médecin'}`;announce(chosen.has(id)?'Étude ajoutée à votre fiche médecin.':'Étude retirée.');return;}
 if(el.dataset.removeStudy){chosen.delete(el.dataset.removeStudy);render(false);return;}
 if(el.dataset.removeQuestion!==undefined){const q=allQuestions()[+el.dataset.removeQuestion];removedQuestions.add(q);updateQuestions();announce('Question retirée.');return;}
 if(el.hasAttribute('data-copy')&&active){void copy(letter(active),el);return;}
 if(el.hasAttribute('data-copy-general')){void copy(defaultQuestions().join('\n'),el);return;}
 if(el.hasAttribute('data-print')){const sheet=document.querySelector('#print-sheet');if(sheet)sheet.outerHTML=printSheet();window.print();return;}
 if(el.hasAttribute('data-print-preview')){showDialog('Votre fiche médecin.',`<div class="print-preview">${printSheet()}</div><button class="action-button primary" data-print>${icon('print')} Imprimer</button>`);return;}
 if(el.hasAttribute('data-general-questions')){showDialog(closePerson()?editorial.questionsTitleClose:'Trois questions pour votre médecin.',`<ol class="plain-questions">${defaultQuestions().map(q=>`<li>${esc(q)}</li>`).join('')}</ol><button class="action-button primary" data-copy-general>${icon('copy')} Copier ces questions</button>`);return;}
 if(el.hasAttribute('data-learn')){showDialog('Une étude clinique, c’est quoi ?',`<p>Une recherche avec des volontaires pour mieux comprendre une maladie ou évaluer un traitement.</p><div class="learn-types"><div class="sage">${icon('leaf')}<h3>Observer</h3><p>Recueillir des informations, sans attribuer un nouveau traitement.</p></div><div class="peach">${icon('circles')}<h3>Tester</h3><p>Évaluer une approche, ses effets et ses risques.</p></div></div><p>Participer est un choix. Vous pouvez poser des questions avant de décider.</p><button class="choice primary" data-start="me" data-close-after>Explorer les études ${arrow()}</button>`);return;}
 if(el.hasAttribute('data-trust')&&active){showDialog(active.source==='human'?'Un texte relu par un humain.':'Des phrases reliées au registre.',active.source==='human'?'<p>Ces explications ont été écrites et relues par Nadia, spécialiste des études cliniques.</p><p>Le recrutement et les centres affichés proviennent du registre.</p>':`<p>${active.verifiedCount} phrases affichées sont marquées comme validées dans nos données.</p><p>Le résumé a été généré par IA, puis contrôlé par un programme. Cela ne remplace pas une relecture médicale.</p><p>Touchez une phrase marquée ${icon('check')} pour comparer avec sa citation originale.</p>`);return;}
 if(el.hasAttribute('data-listen')){speak();return;}
 if(el.hasAttribute('data-mic')){microphone(el);return;}
 if(el.hasAttribute('data-home-mic')){startTalk('me');const mic=document.querySelector<HTMLElement>('[data-mic]');if(mic)microphone(mic);return;}
 if(el.hasAttribute('data-continue')){const reply=document.querySelector('#message-response');if(reply)reply.innerHTML='';document.querySelector<HTMLElement>('.answer-options button')?.focus();return;}
 if(el.hasAttribute('data-privacy')){showDialog('Votre recherche reste privée.','<p>Vos réponses restent dans la mémoire de cet onglet. Elles disparaissent lorsque vous le fermez ou le rechargez.</p><p>Pas de compte, de cookies, de mesure d’audience ni de stockage de vos réponses.</p><p>La dictée et la lecture audio utilisent votre navigateur. Pour la dictée, il peut transmettre votre voix à son propre service.</p>');return;}
 if(el.hasAttribute('data-about')){showDialog('Eclaire, un pas à la fois.','<p>Comprendre les études cliniques et préparer un échange avec son médecin.</p><p>Ce prototype utilise un instantané de ClinicalTrials.gov du 14 novembre 2026. Le recrutement peut évoluer.</p><p>Le parcours suit des règles. Il n’utilise pas de modèle de langage en direct.</p>');return;}
});
document.addEventListener('submit',e=>{
 const form=e.target as HTMLFormElement;
 if(form.id==='message-form'){e.preventDefault();const input=form.querySelector<HTMLInputElement>('#message')!;const text=input.value.trim();if(text)showResponse(text);return;}
 if(form.id==='question-form'){e.preventDefault();const input=form.querySelector<HTMLInputElement>('#new-question')!;const text=input.value.trim();if(!text)return;
  if(classifyMessage(text)==='urgent'){document.querySelector('#question-feedback')!.innerHTML=urgentHTML();return;}
  if(!customQuestions.includes(text))customQuestions.push(text);removedQuestions.delete(text);input.value='';document.querySelector('#question-feedback')!.textContent='Question ajoutée.';updateQuestions();return;
 }
});
document.addEventListener('change',e=>{
 const input=e.target as HTMLInputElement;
 if(input.dataset.check!==undefined){const i=+input.dataset.check;if(input.checked)checklist.add(i);else checklist.delete(i);document.querySelector('#check-count')!.textContent=`${checklist.size} sur 4 étapes préparées`;document.querySelector('.visit-checklist')!.classList.toggle('completed',checklist.size===4);document.querySelector('#completion')!.classList.toggle('visible',checklist.size===4);document.querySelector('#completion')!.setAttribute('aria-hidden',String(checklist.size!==4));if(checklist.size===4)announce('Vous avez de quoi avancer. Un échange à la fois.');return;}
 if(input.dataset.questionCheck!==undefined){const q=allQuestions()[+input.dataset.questionCheck];if(input.checked)markedQuestions.add(q);else markedQuestions.delete(q);input.closest('.doctor-question')!.classList.toggle('answered',input.checked);}
});
window.addEventListener('popstate',e=>{const next=e.state?.screen as Screen;screen=next??'home';if(e.state?.study)active=cache.get(e.state.study)??active;requestVersion++;busy=false;window.scrollTo({top:0,behavior:'instant'});render();});
window.addEventListener('pagehide',()=>{if('speechSynthesis'in window)speechSynthesis.cancel();});
async function init(){
 try{const response=await fetch('/data/catalog.json');if(!response.ok)throw Error('catalog');catalog=await response.json();history.replaceState({screen:'home'},'');render(false);}
 catch{app.innerHTML=`<main class="load-error"><h1>Un petit contretemps.</h1><p>Les études n’ont pas pu se charger.</p><button class="choice primary" id="retry">Réessayer ${arrow()}</button></main>`;document.querySelector('#retry')?.addEventListener('click',()=>void init());}
}
void init();
