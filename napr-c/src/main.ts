import './style.css';
import approvedCopy from './copy.json';
const c = approvedCopy.copy;
const ui = approvedCopy.controls;
import { icon, mark, journeyArt } from './icons';
import { glossary, glossaryAliases } from './glossary';
import closeCopyData from './close-copy.json';
import { sectionLevels, evidenceCounts } from './content.mjs';
import { sourceLabel } from './source-labels.mjs';
const closeCopy: Record<string,string> = closeCopyData;
import { cities, ageBands, openInFrance, ended, ageMatch, ageNeedsCheck, findStudies, nearest, distance, classifyText, enterQuestions, questionList, phaseKey } from './rules.mjs';
import type { Study, Phrase, Section, Answers } from './types';

type Screen = 'home'|'talk'|'unknown'|'results'|'study'|'prepare'|'library';
const app = document.querySelector<HTMLDivElement>('#app')!;
const overlay = document.querySelector<HTMLDivElement>('#overlay')!;
const announce = (text: string) => { document.querySelector('#announcer')!.textContent = frenchTypography(text); };
const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
function frenchTypography(text: string) {
  return text.split(/(https?:\/\/[^\s<>]+)/g).map((part,i)=>i%2?part:part.replace(/[ \t\u00a0\u202f]*([?!:;»])/g,'\u202f$1').replace(/«[ \t\u00a0\u202f]*/g,'«\u202f')).join('');
}
function typeset(root: Element) {
  const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()) {
    const node=walker.currentNode;
    if(!node.parentElement?.closest('[lang="en"],script,style,svg')) node.textContent=frenchTypography(node.textContent||'');
  }
  for(const el of root.querySelectorAll('[aria-label],[placeholder]')) {
    if(el.closest('[lang="en"]'))continue;
    for(const attr of ['aria-label','placeholder'])if(el.hasAttribute(attr))el.setAttribute(attr,frenchTypography(el.getAttribute(attr)!));
  }
}
const state = {
  screen: 'home' as Screen, questionContext: 'general', startStep: 0, step: 0, answers: { who:'me', diagnosis:'', age:'', city:'', preference:'' } as Answers,
  current: '', selected: new Set<string>(), questions: [] as string[], removedQuestions: new Set<string>(), checkedQuestions: new Set<string>(),
  stamps: [false,false,false,false], previousCount: 29, count: 29, opened: new Set<string>(), busy: false,
};
const questionSessions = new Map<string, {questions:string[];removedQuestions:Set<string>;checkedQuestions:Set<string>}>();
function questionContext(context: string) {
  questionSessions.set(state.questionContext,{questions:state.questions,removedQuestions:state.removedQuestions,checkedQuestions:state.checkedQuestions});
  const session = questionSessions.get(context) || {questions:[],removedQuestions:new Set<string>(),checkedQuestions:new Set<string>()};
  Object.assign(state,session,{questionContext:context});
}
function resetSearch() {
  questionSessions.clear();
  document.querySelector('#print-sheet')?.replaceChildren();
  Object.assign(state,{questionContext:'general',startStep:0,step:0,answers:{who:'me',diagnosis:'',age:'',city:'',preference:''},current:'',selected:new Set<string>(),questions:[],removedQuestions:new Set<string>(),checkedQuestions:new Set<string>(),stamps:[false,false,false,false],opened:new Set<string>()});
}
let studies: Study[] = [];
let citations = new Map<string, Phrase>();
let citationId = 0;
let speaking = false;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Native dialog autofocus can match :focus-visible after a tap in WebKit.
// Preserve focus, but show its ring only for a keyboard interaction.
document.documentElement.dataset.inputModality = 'pointer';
document.addEventListener('pointerdown',()=>{document.documentElement.dataset.inputModality='pointer';},true);
document.addEventListener('keydown',event=>{if(!event.metaKey&&!event.ctrlKey&&!event.altKey)document.documentElement.dataset.inputModality='keyboard';},true);
const close = () => state.answers.who === 'close';
const patientText = (text: string) => close() ? (closeCopy[text] || text) : text;
const action = (name: string, text: string, value = '', cls = '', extra = '') => `<button class="${cls}" data-action="${name}" data-value="${esc(value)}" ${extra}>${text}</button>`;
const arrow = `<span class="arrow-disc">${icon('arrow')}</span>`;
const current = () => studies.find(s => s.id === state.current)!;
const contactFor = (s: Study) => nearest(s,state.answers.city)?.contacts.find((c: {email?:string})=>c.email) || s.centralContacts.find(c=>c.email) || s.contacts.find(c=>c.email) || [...(nearest(s,state.answers.city)?.contacts||[]),...s.centralContacts,...s.contacts].find(c=>c.name||c.phone);
const topicLabels: Record<string,string> = {Cancer:'Cancer',Diabète:'Diabète',VIH:'VIH et poumons',Dépistage:'Polypes du côlon',Sport:'Asthme et respiration',Métabolisme:'Triglycérides élevés',Yeux:'Glaucome'};
const results = () => findStudies(studies, state.answers) as Study[];
const statusLabel = (s: Study) => ended(s) ? (s.status === 'COMPLETED' ? 'Terminée' : 'Arrêtée') : openInFrance(s) ? 'Recrute en France' : s.locations.length ? c.waitingStatus : c.noCenterStatus;
const observation = (s: Study) => s.type === 'OBSERVATIONAL';
const typeText = (s: Study, full = false) => observation(s) ? (full ? 'Cette étude ne teste pas de nouveau traitement : elle observe.' : c.phrase_observation) : s.purpose === 'DIAGNOSTIC' || s.purpose === 'BASIC_SCIENCE' ? (full ? c.methodFull : c.methodShort) : (full ? 'Cette étude teste un traitement.' : c.phrase_traitement);
const date = (value: string) => value ? new Intl.DateTimeFormat('fr-FR',{ day:'numeric',month:'long',year:'numeric' }).format(new Date(value+'T12:00:00')) : 'Date non précisée';
const placeText = (s: Study) => {
  const place = nearest(s, state.answers.city);
  if (!place) return statusLabel(s);
  return `${place.city}${Number.isFinite(place.km) ? ` · ${Math.round(place.km)} km` : ''}`;
};
function terms(text: string) {
  const keys = [...Object.keys(glossary),...Object.keys(glossaryAliases)].sort((a,b) => b.length-a.length);
  const normalize = (s: string) => s.replaceAll('’', "'").toLocaleLowerCase('fr');
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/['’]/g,"['’]");
  const pattern = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_'’])(${keys.map(escape).join('|')})(?![\\p{L}\\p{M}\\p{N}_'’])`, 'giu');
  let html = '', end = 0;
  for (const match of text.matchAll(pattern)) {
    const key = keys.find(k => normalize(k) === normalize(match[0]))!;
    html += esc(text.slice(end,match.index)) + action('term',esc(match[0]),glossaryAliases[key]||key,'term');
    end = match.index! + match[0].length;
  }
  return html + esc(text.slice(end));
}
// Normalize only typography; source wording and citation records stay intact.
function readingText(text: string) {
  return text.replace(/\.{3,}/g,'…').replace(/\.{2}/g,'.')
    .replace(/[ \t\r\n]+/g,' ').replace(/[ \u00a0\u202f]+([.,])/g,'$1')
    .trim();
}
function phrase(p: Phrase, cls = '') {
  const id = String(++citationId); citations.set(id,p);
  return `<span class="verified-phrase ${cls}" ${p.original.length ? `data-cite="${id}" data-action="cite" data-value="${id}" role="button" tabindex="0" aria-label="Voir la citation du registre" aria-haspopup="dialog" aria-expanded="false"` : ''}>${terms(readingText(p.text))}</span>`;
}
function phraseList(phrases: Phrase[]) {
  return phrases.length ? `<ul class="phrase-list">${phrases.map(p=>`<li>${phrase(p)}</li>`).join('')}</ul>` : '';
}
function paragraphs(phrases: Phrase[]) {
  if (!phrases.length) return '';
  // Keep explicit bullet lists as lists, including the original human-written texts.
  if (phrases.some(p=>/^•/m.test(p.text))) {
    let html = '', prose: Phrase[] = [], bullets: Phrase[] = [];
    const flushProse = () => { html += paragraphs(prose); prose = []; };
    const flushBullets = () => { html += phraseList(bullets); bullets = []; };
    for (const p of phrases) for (const text of p.text.split(/\n(?=•)/)) {
      if (/^•/.test(text)) { flushProse(); bullets.push({...p,text:text.replace(/^•\s*/, '')}); }
      else { flushBullets(); prose.push({...p,text}); }
    }
    flushProse(); flushBullets(); return html;
  }
  const middle = phrases.length > 5 ? Math.ceil(phrases.length / 2) : phrases.length;
  return [phrases.slice(0,middle),phrases.slice(middle)].filter(group=>group.length)
    .map(group=>`<p class="phrase-paragraph">${group.map(p=>phrase(p)).join(' ')}</p>`).join('');
}
function stage() { return ({ home:0,talk:0,unknown:0,results:1,library:1,study:2,prepare:3 })[state.screen]; }
function route() {
  const labels = c.routeLabels;
  return `<nav class="route" aria-label="Votre parcours">${labels.map((label,i) => action('route',`<span class="route-dot">${i < stage() && (i===0?!!state.answers.diagnosis:i===1?!!state.current:!!state.selected.size) ? icon('check') : '<span></span>'}</span><span>${label}</span>`,String(i),`${i === stage() ? 'active' : i < stage() && (i===0?!!state.answers.diagnosis:i===1?!!state.current:!!state.selected.size) ? 'done' : ''}`,`${i === stage() ? 'aria-current="step"' : ''} ${(i===1&&!state.answers.diagnosis || i===2&&!state.current) ? 'disabled' : ''}`)).join('')}</nav>`;
}
function shell(content: string) {
  return `<a class="skip-link" href="#main">Aller au contenu</a><header class="header"><button class="brand" data-action="home" aria-label="Eclaire, accueil">${mark}<span>eclaire<span class="brand-period">.</span></span></button><span class="header-note">${esc(c.brandNote)}</span>${action('about', icon('book'), '', 'header-about', 'aria-label="À propos d’Eclaire"')}</header>${route()}<main id="main" tabindex="-1" class="screen ${state.screen}">${content}</main><footer><span>${mark} Un pas à la fois.</span><button data-action="about">${esc(ui.aboutPrivacy)}</button><small>Ce n'est pas un avis médical.</small></footer>`;
}
function home() {
  const previews = [studies.find(s=>s.id==='NCT05651919'), studies.find(s=>s.id==='NCT06600555')].filter(Boolean) as Study[];
  return `<section class="home-intro"><div class="cover ochre"><span class="eyebrow">${esc(c.homeEyebrow)}</span><h1>${esc(c.homeTitle)}</h1><p>${esc(c.homeSub)}</p>${journeyArt}<span class="cover-index">VOTRE CARNET · ÉDITION 2026</span></div><div class="start"><div class="section-label"><span class="tiny-dot"></span> ${esc(c.startLabel)}</div>${action('start',`<span>J'ai un diabète de type 2</span>${arrow}`,'type2','start-choice primary-choice')}${action('start',`<span>Je cherche pour un proche</span>${arrow}`,'close','start-choice sage')}${action('intro',`<span>C'est quoi, une étude clinique ?</span>${icon('plus')}`,'','text-choice')}${action('unknown',`<span>Je ne connais pas mon diagnostic</span>${icon('arrow')}`,'','text-choice')}<p class="privacy">${icon('shield')}<span>${esc(c.localPrivacy)}</span></p>${composer(true)}</div></section><section class="preview-section"><div class="section-heading"><div><span class="eyebrow">${esc(c.previewEyebrow)}</span><h2>${esc(c.previewTitle)}</h2></div><span class="round-seal">${icon('leaf')}</span></div><div class="study-list preview-list">${previews.map((s,i)=>studyCard(s,i)).join('')}</div>${action('library',esc(ui.otherDiseases)+' '+icon('arrow'),'','link-button')}</section>`;
}
function composer(compact = false) {
  const canSpeech = 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
  return `<form class="composer ${compact?'compact':''}" id="composer"><label class="sr-only" for="message">Votre question sur les études</label><input id="message" name="message" placeholder="${esc(c.questionPlaceholder)}" maxlength="500" autocomplete="off">${canSpeech?action('mic',icon('mic'),'','icon-button',`type="button" aria-label="${esc(ui.dictation)}"`):''}<button type="submit" class="send" aria-label="Envoyer la question">${icon('arrow')}</button></form><div id="reply" class="reply" role="status"></div>`;
}
function counter() {
  let template = [c.counterExplore,c.counterFrance,c.counterDiagnosis,c.counterAge,c.counterNear][state.step];
  if(state.step===4&&(!state.answers.city||!results().some(s=>(nearest(s,state.answers.city)?.km??Infinity)<=150)))template=c.counterOther;
  const label=patientText(template).replace('{n}',String(state.count));
  return `<div class="counter" aria-label="${esc(label)}"><div class="number-window" aria-hidden="true"><span class="old-number">${state.previousCount.toString().padStart(2,'0')}</span><span class="new-number">${state.count.toString().padStart(2,'0')}</span></div><p class="counter-caption">${esc(label)}</p><span class="counter-sun">${mark}</span></div>`;
}
function talk() {
  const questions = ["Pour qui cherchez-vous ?", close()?"Quel diagnostic a reçu votre proche ?":"Quel diagnostic vous a-t-on donné ?",close()?"Quel âge a votre proche ?":"Quel âge avez-vous ?",close()?"Où habite votre proche ?":"Près de quelle ville ?",close()?"Qu'est-ce qui compte pour votre proche ?":"Qu'est-ce qui compte pour vous ?"];
  const colors = ['ochre','lavender','sage','coral','blue'];
  let choices: [string,string][] = [];
  if(state.step===0) choices=[['me','Pour moi'],['close','Pour un proche']];
  if(state.step===1) choices=[['type2','Diabète de type 2'],['type1','Diabète de type 1'],['other','Une autre maladie'],['unknown','Je ne sais pas']];
  if(state.step===2) choices=[...Object.keys(ageBands).map(x=>[x,x==='75 et plus'?x:x+' ans'] as [string,string]),['unknown','Je préfère ne pas dire']];
  if(state.step===3) choices=[...Object.keys(cities).map(x=>[x,x] as [string,string]),['other-city',c.ville_autre_liste],['unknown',c.ville_ne_pas_dire]];
  if(state.step===4) choices=[['near',close()?c.nearClose:'Près de chez moi'],['observe',c.preference_observe],['any',c.preference_peu_importe],['unknown',c.preference_ne_sait_pas]];
  return `<div class="conversation-layout"><aside class="conversation-aside"><span class="eyebrow">${esc(c.conversationEyebrow)}</span><h2>${esc(c.conversationTitle)}</h2>${journeyArt}</aside><div class="conversation"><div class="talk-top">${action('back',icon('back')+' '+esc(ui.back),'','back-button')}<span>QUESTION ${state.step+1} SUR 5</span></div>${counter()}<section class="question-card ${colors[state.step]}" aria-labelledby="question-title"><div class="question-top"><span class="little-stamp">${icon(state.step===3?'pin':state.step===2?'sun':state.step===4?'leaf':'chat')}</span><span class="typing" aria-hidden="true">${esc(ui.loadingQuestion)}</span><span class="question-tag">${esc(c.atYourPace)}</span></div><h1 id="question-title" class="question-heading">${questions[state.step]}</h1><div class="answers ${state.step===2||state.step===3?'two-columns':''}">${choices.map(([value,label])=>action('answer',`<span>${label}</span>${state.step===3?'':icon('arrow')}`,value,'answer')).join('')}</div></section>${composer()}<p class="small-note">${icon('shield')} ${esc(c.localPrivacy)}</p></div></div>`;
}
function unknown() {
  return `<section class="unknown-card sage"><span class="eyebrow">${esc(c.unknownEyebrow)}</span>${icon('chat','large-icon')}<h1>${esc(close()?c.unknownTitleClose:c.unknownTitleMe)}</h1><p>${esc(close()?c.unknownIntroClose:c.unknownIntroMe)}</p></section><div class="unknown-questions">${unknownQuestions().map((q,i)=>`<p><span>0${i+1}</span>${q}</p>`).join('')}</div>${state.questions.length?`<div class="added-questions">${state.questions.map(q=>`<p>${esc(q)}</p>`).join('')}</div>`:''}${action('print-unknown',icon('print')+' Imprimer mes questions','','primary')}${action('questions',esc(c.viewQuestions),'unknown','link-button')}${action('restart','Revenir au début '+icon('back'),'','link-button')}`;
}
function unknownQuestions() {return close()?[c.unknownCloseQ1,c.unknownCloseQ2,c.unknownCloseQ3]:[c.unknownQ1,c.unknownQ2,c.unknownQ3];}
function studyCard(s: Study, i = 0, archive = false) {
  return `<article class="study-card ${observation(s)?'sage':'lavender'}"><div class="study-meta"><span class="type-label">${icon(observation(s)?'leaf':'study')}${esc(observation(s)?c.etiquette_observation:c.etiquette_traitement)}</span><span class="study-index">${String(i+1).padStart(2,'0')}</span></div><p class="study-type">${typeText(s)}${s.placebo?' '+esc(c.mention_placebo):''}</p><h3>${esc(patientText(s.title.text))}</h3><div class="study-bottom"><span>${icon('pin')}${esc(archive?statusLabel(s):placeText(s))}</span>${action('study',icon('arrow'),s.id,'card-open',`aria-label="Comprendre : ${esc(patientText(s.title.text))}"`)}</div><button class="card-hit-area" data-action="study" data-value="${s.id}" tabindex="-1" aria-hidden="true"></button></article>`;
}
const ageLabel = () => state.answers.age ? (state.answers.age==='75 et plus'?state.answers.age:state.answers.age+' ans') : '';
function selectionText() {
  const text = close()?c.verifiedSelectionClose:c.verifiedSelection;
  return state.answers.age ? text.replace('{tranche}',ageLabel()) : text.replace("Une étude peut avoir sa propre limite d'âge dans la tranche {tranche}. ",'');
}
function resultScreen() {
  const list = results();
  const nearby = list.filter(s => (nearest(s,state.answers.city)?.km ?? Infinity)<=150);
  const waiting = findStudies(studies,state.answers,'waiting') as Study[];
  const localEmpty = state.answers.city && list.length > 0 && !nearby.length;
  return `<div class="result-header"><div><span class="eyebrow">ÉTAPE 02 · ${esc(c.routeLabels[1].toLocaleUpperCase("fr"))}</span><h1>${list.length?esc(c.resultsTitle):esc(c.emptyTitle)}</h1></div><span class="result-count">${String(list.length).padStart(2,'0')}<small>à explorer</small></span></div><div class="filter-strip"><span>${close()?'Pour votre proche':'Pour vous'}</span><span>${esc(state.answers.city||'France')}</span>${state.answers.age?`<span>${esc(ageLabel())}</span>`:''}${action('edit',esc(ui.edit),'','link-button')}</div>${localEmpty?`<div class="empty-note coral"><p>${esc(c.noNear)}</p>${action('questions',esc(c.emptyButton)+' '+icon('arrow'),'distance','link-button')}</div>`:''}${list.length?`<p class="list-label">${state.answers.city?'DE LA PLUS PROCHE À LA PLUS ÉLOIGNÉE':'OUVERTES EN FRANCE'}</p><div class="study-list">${list.map((s,i)=>studyCard(s,i)).join('')}</div>`:`<div class="empty-note sage"><p>${esc(c.emptyBody)}</p>${action('questions',esc(c.emptyButton)+' '+icon('arrow'),'empty','primary')}${action('edit',esc(ui.edit),'','link-button')}</div>`}${waiting.length?`<details class="waiting"><summary>${esc(c.waitingLabel.replace('{n}',String(waiting.length)))}${icon('plus')}</summary><div class="waiting-content">${waiting.map(s=>`<div><h3>${esc(patientText(s.title.text))}</h3><p>${statusLabel(s)}</p>${action('study',esc(ui.seeStudy)+' '+icon('arrow'),s.id,'link-button')}</div>`).join('')}</div></details>`:''}${action('library',esc(ui.otherDiseases)+' '+icon('arrow'),'','link-button')}<details class="selection-note"><summary>${icon('shield')} ${esc(c.selectionTitle)} ${icon('plus')}</summary><p>${esc(selectionText())}</p></details>${state.selected.size?action('prepare',`Ouvrir mon carnet (${state.selected.size}) ${arrow}`,'','primary full-width'):''}`;
}
function sectionBy(s: Study, pattern: RegExp) { return s.sections.find(x=>pattern.test(x.heading)); }
function adaptSection(section: Section) {
  return {...section,simple:section.simple.map(p=>({...p,text:patientText(p.text)})),detailed:section.detailed.map(p=>({...p,text:patientText(p.text)}))};
}
function sectionContents(section: Section|undefined) {
  if(!section) return `<p>${esc(c.askTeam)}</p>`;
  const adapted = adaptSection(section);
  const {simple:first,detailed:rest} = sectionLevels(adapted) as {simple:Phrase[];detailed:Phrase[]};
  const renderLevel = /^Que demander/i.test(section.heading) ? phraseList : paragraphs;
  return `${renderLevel(first)}${rest.length?`<details class="more"><summary>En savoir plus ${icon('plus')}</summary>${renderLevel(rest)}</details>`:''}`;
}
function locationContents(s: Study) {
  if(!s.locations.length) return `<p>${esc(c.noFrenchCenter)}</p><p>${esc(s.otherCountries.join(', '))}</p>`;
  const places = s.locations.map(l=>({...l,km:distance(cities[state.answers.city as keyof typeof cities],l.point)})).sort((a,b)=>Number(b.status==='RECRUITING')-Number(a.status==='RECRUITING') || a.km-b.km);
  const card = (l: typeof places[number]) => `<div class="location"><h3>${esc(l.city)}${Number.isFinite(l.km)?` <span>${Math.round(l.km)} km</span>`:''}</h3><p>${esc(l.facility)}</p><span class="location-status ${l.status==='RECRUITING'?'is-open':''}">${l.status==='RECRUITING'?esc(c.recruitingLabel):l.status==='NOT_YET_RECRUITING'?'Pas encore ouvert':l.status==='COMPLETED'?'Terminé':'Ne recrute pas actuellement'}</span></div>`;
  return `<p class="small-note">${state.answers.city?`Depuis ${esc(state.answers.city)} · distances à vol d’oiseau`:'Centres en France'}</p>${places.slice(0,1).map(card).join('')}${places.length>1?`<details class="more"><summary>Voir les ${places.length-1} autres centres ${icon('plus')}</summary>${places.slice(1).map(card).join('')}</details>`:''}`;
}
function studyScreen() {
  const s = current();
  const evidence=evidenceCounts({...s,sections:s.sections.map(adaptSection)});
  const tiles = [
    {id:'test',color:'ochre',icon:'study',title:"Qu'est-ce qu'on teste ?",body:sectionContents(sectionBy(s,/Explique/))},
    {id:'participation',color:'lavender',icon:'clock',title:close()?"Que fera votre proche ?":"Qu'attend-<wbr>on de moi ?",body:sectionContents(sectionBy(s,/participation/i))},
    {id:'cost',color:'coral',icon:'wallet',title:'Combien ça coûte ?',body:`<p>${terms("En France, les examens liés à l'étude sont pris en charge par le promoteur.")}</p><details class="more"><summary>En savoir plus ${icon('plus')}</summary><p>Le remboursement des trajets : à demander à l'équipe.</p></details>`},
    {id:'where',color:'sage',icon:'pin',title:'Où aller ?',body:locationContents(s)},
  ];
  return `<div class="study-toolbar">${action('results',icon('back')+' Mes études','','back-button')}<span>${s.id}</span></div><div class="study-heading"><span class="eyebrow">ÉTAPE 03 · ${esc(c.routeLabels[2].toLocaleUpperCase("fr"))}</span><h1>${esc(patientText(s.title.text))}</h1>${s.title.original.length?phrase({text:ui.sourceTitle,original:s.title.original},'title-source'):''}<div class="study-facts"><span>${icon('pin')}${esc(placeText(s))}</span>${s.phase.map(code=>{const key=phaseKey(code);return key?action('term',code==='EARLY_PHASE1'?esc(c.phaseEarlyLabel):esc(key.charAt(0).toUpperCase()+key.slice(1)),key,'term'):'';}).join('')}${ageNeedsCheck(s,state.answers.age)?'<span>Âge à vérifier avec l’équipe</span>':''}</div></div><section class="nature ${observation(s)?'sage':'lavender'}">${icon(observation(s)?'leaf':'study')}<div><p>${typeText(s,true)}</p>${s.placebo?`<p>${(close()?esc(c.placeboClose):"Vous pourriez recevoir un {placebo}, un produit sans effet.").replace('{placebo}',action('term','placebo','placebo','term'))}</p>`:''}</div></section><div class="study-actions">${'speechSynthesis' in window?action('listen',icon('sound')+' Écouter','','link-button'):''}${action('save',icon(state.selected.has(s.id)?'check':'plus')+(state.selected.has(s.id)?' '+esc(ui.savedStudy):' '+esc(ui.saveStudy)),s.id,'link-button')}</div><div class="bento">${tiles.map(t=>`<details class="tile ${t.color}" id="tile-${t.id}"><summary><span class="tile-icon">${icon(t.icon)}</span><h2>${t.title.replace(/ (\S+) \?$/,' <span class="keep-question">$1&amp;nbsp;?</span>').replace('&amp;nbsp;','&nbsp;')}</h2><span class="tile-plus">${icon('plus')}</span></summary><div class="tile-content">${t.body}</div></details>`).join('')}</div><div class="study-rest">${s.sections.filter(x=>!/Explique|participation|^Où/i.test(x.heading)).map(x=>`<details class="section-accordion"><summary>${esc(patientText(x.heading))}${icon('plus')}</summary><div>${sectionContents(x)}</div></details>`).join('')}</div><section class="trust"><button data-action="trust" class="trust-head">${icon('shield')}<span>${s.human?'Texte relu par un humain':esc(c.evidenceCount.replace('{n}',String(evidence.cited)))}</span>${icon('arrow')}</button><p>${s.human?esc(c.humanAuthor):esc(c.aiLabel)}</p>${!s.human&&evidence.editorial?`<p>${esc(c.editorialCount.replace('{n}',String(evidence.editorial)))}</p>`:''}<a href="${s.registryUrl}" target="_blank" rel="noopener noreferrer">ClinicalTrials.gov ${icon('external')}</a><span>${esc(c.updatedLabel.replace('{date}',date(s.updated)))}</span>${s.omittedCount?`<span>${esc((s.omittedCount===1?c.omittedOne:c.omittedMany).replace('{n}',String(s.omittedCount)))}</span>`:''}</section><div class="next-stop blue"><span class="eyebrow">LA PROCHAINE ÉTAPE</span><h2>${close()?esc(c.nextTitleClose):esc(c.nextTitleMe)}</h2><p>${esc(c.nextBody)}</p>${action('prepare-study',esc(c.prepareButton)+' '+arrow,s.id,'primary light-button')}</div>${action('glossary',esc(ui.glossary)+' '+icon('book'),'','link-button')}`;
}
function contextQuestions(context=state.questionContext) {
  if(context==='unknown')return unknownQuestions();
  if(context==='empty')return close()?c.emptyQuestionsClose:c.emptyQuestionsMe;
  if(context==='distance')return close()?[c.distanceQ1Close,c.distanceQ2Close,c.distanceQ3Close]:[c.distanceQ1Me,c.distanceQ2Me,c.distanceQ3Me];
  return [];
}
function doctorQuestions(context=state.questionContext) {
  const chosen=(context==='general'?[...state.selected]:[]).flatMap(id=>{
    const s=studies.find(x=>x.id===id)!;
    const section=sectionBy(s,/Que demander/);
    if(!section)return [];
    if(s.human)return (section.fullText||'').split(/\n\n+/).map(patientText).join('\n\n').split('\n').filter(x=>x.startsWith('•')).map(x=>x.replace(/^•\s*/,''));
    return section.simple.map(p=>patientText(p.text));
  });
  return questionList(contextQuestions(context),chosen,state.questions,[...state.removedQuestions]) as string[];
}
function questionsBlock(questions: string[], heading = true) {
  return `<section class="prepare-block questions-block"><span class="eyebrow">${esc(c.questionsEyebrow)}</span>${heading?`<h2>${close()?esc(c.questionsTitleClose):esc(c.questionsTitleMe)}</h2>`:''}<div class="questions-list">${questions.length?questions.map((q,i)=>`<div class="doctor-question"><label><input type="checkbox" data-question-check="${i}" ${state.checkedQuestions.has(q)?'checked':''}><span>${esc(q)}</span></label>${action('remove-question',icon('close'),String(i),'icon-button','aria-label="Retirer cette question"')}</div>`).join(''):`<p>${esc(c.addQuestionHint)}</p>`}</div><form id="question-form" class="composer"><label class="sr-only" for="new-question">${esc(ui.addQuestion)}</label><input id="new-question" maxlength="300" placeholder="${esc(ui.newQuestionPlaceholder)}"><button type="submit" class="send" aria-label="${esc(ui.addQuestion)}">${icon('plus')}</button></form></section>`;
}

function contactBlock(s: Study) {
  const contact = contactFor(s);
  if(!contact)return '';
  return `<section class="letter-contacts"><h3>${esc(c.printContact)}</h3>${contact.name?`<p>${esc(contact.name)}</p>`:''}${contact.role?`<p>${esc(contact.role)}</p>`:''}${contact.email?`<p><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></p>`:''}${contact.phone?`<p><a href="tel:${esc(contact.phone.replace(/[^+0-9]/g,''))}">${esc(contact.phone)}</a></p>`:''}</section>`;
}
function emailText(s: Study) {
  return approvedCopy.email[close()?'close':'me'].replaceAll('{id}',s.id);
}
function prepareScreen() {
  const saved = [...state.selected].map(id=>studies.find(s=>s.id===id)!);
  const questions = doctorQuestions();
  if(!saved.length||state.questionContext!=='general')return `<section class="prepare-heading"><span class="eyebrow">PRÉPARER</span><h1>${esc(close()?c.questionsTitleClose:c.questionsTitle)}</h1><p>${esc(state.questionContext==='distance'?(close()?c.distanceIntroClose:c.distanceIntroMe):close()?c.prepareIntroClose:c.questionsOnlyIntro)}</p></section>${questionsBlock(questions,false)}${action('print',icon('print')+' Imprimer mes questions','','primary')}${state.answers.diagnosis?action('results',icon('back')+' '+esc(c.backResults),'','link-button'):action('restart',icon('back')+' '+esc(ui.back),'','link-button')}`;
  const done = state.stamps.filter(Boolean).length;
  const labels = ["J'ai lu la fiche","J'ai mes questions","J'ai imprimé la fiche pour mon médecin","J'ai écrit au centre"];
  return `<section class="prepare-heading"><span class="eyebrow">ÉTAPE 04 · ${esc(c.routeLabels[3].toLocaleUpperCase("fr"))}</span><h1>${close()?esc(c.prepareTitleClose):esc(c.prepareTitleMe)}</h1><p>${esc(close()?c.prepareIntroClose:c.prepareIntro)}</p><span class="completion-seal">${icon('book')}</span></section><section class="passport"><div class="section-label">PRÉPARER ${close()?'SA':'MA'} VISITE <span id="stamp-count">${done}/4</span></div><div class="stamps">${labels.map((label,i)=>action('stamp',`<span class="stamp-symbol">${icon(state.stamps[i]?'check':['book','chat','print','mail'][i])}</span><span>${close()?label.replace('mon médecin','son médecin'):label}</span>`,String(i),`stamp ${state.stamps[i]?'stamped':''}`,`aria-pressed="${state.stamps[i]}"`)).join('')}</div><div id="completion" class="completion ${done===4?'complete':''}" role="status">${mark}<h2>${esc(c.completeTitle)}</h2><p>${esc(c.completeBody)}</p></div></section><section class="prepare-block"><div class="section-heading"><div><span class="eyebrow">DANS VOTRE CARNET</span><h2>${saved.length} étude${saved.length>1?'s':''} à discuter.</h2></div></div>${saved.map(s=>`<div class="saved-study"><span>${s.id}</span><h3>${esc(patientText(s.title.text))}</h3>${action('study',esc(ui.readStudy)+' '+icon('arrow'),s.id,'link-button')}${saved.length>1?action('remove-study',esc(ui.remove),s.id,'link-button'):''}</div>`).join('')}</section>${questionsBlock(questions)}<section class="prepare-block letter-block"><div class="section-heading"><div><span class="eyebrow">${esc(c.letterEyebrow)}</span><h2>${esc(c.letterTitle)}</h2></div>${icon('mail')}</div>${saved.map((s,i)=>`<details class="letter" ${i===0?'open':''}><summary>${s.id}${icon('plus')}</summary><div class="letter-text">${esc(emailText(s)).replace(/\n/g,'<br>')}<div class="letter-copy">${action('copy',icon('copy')+' Copier',s.id,'secondary')}</div></div>${contactBlock(s)}<div class="letter-actions">${contactFor(s)?.email?`<a class="primary" href="mailto:${esc(contactFor(s)!.email)}?subject=${encodeURIComponent(c.emailSubject.replace('{id}',s.id))}&body=${encodeURIComponent(emailText(s))}">Ouvrir dans mon e-mail ${icon('arrow')}</a>`:`<p>${esc(c.readingHelp)}</p><a class="secondary" href="${s.registryUrl}" target="_blank" rel="noopener noreferrer">${esc(ui.seeContacts)} ${icon('external')}</a>`}</div></details>`).join('')}</section><section class="print-card coral"><span class="little-stamp">${icon('print')}</span><h2>${esc(c.printTitle)}</h2><p>${esc(c.printBody)}</p>${action('print',`Imprimer pour ${close()?'son':'mon'} médecin ${arrow}`,'','primary')}</section><div class="closing-note">${mark}<p>${esc(c.closing)}</p></div>${action('results',icon('back')+' Revenir à mes études','','link-button')}`;
}
function library() {
  const all = studies.filter(s=>s.human);
  return `<span class="eyebrow">LES TEXTES DE NADIA</span><h1>${esc(c.libraryTitle)}</h1><p class="library-note">${esc(c.libraryBody)}</p><div class="study-list">${all.map((s,i)=>studyCard(s,i,true)).join('')}</div>${action('restart','Chercher une étude ouverte '+icon('arrow'),'','primary')}`;
}
function render(scroll = true) {
  citations = new Map(); citationId=0;
  const screens: Record<Screen,()=>string>={home,talk,unknown,results:resultScreen,study:studyScreen,prepare:prepareScreen,library};
  app.innerHTML = shell(screens[state.screen]());
  typeset(app);
  if(scroll) window.scrollTo({top:0,behavior:'instant'});
  document.querySelector('main')?.focus({preventScroll:true});
}
function go(screen: Screen) {
  overlay.querySelector('dialog')?.close();
  if('speechSynthesis' in window) speechSynthesis.cancel(); speaking=false;
  state.screen=screen; render();
  announce(document.querySelector('h1')?.textContent || '');
}
function updateCount() {
  state.previousCount=state.count;
  if(state.step===0) state.count=studies.filter(s=>!s.human).length;
  else if(state.step===1) state.count=studies.filter(s=>!s.human&&openInFrance(s)).length;
  else {
    const list=results();
    const near=list.filter(s=>(nearest(s,state.answers.city)?.km??Infinity)<=150);
    state.count=state.step===4&&near.length?near.length:list.length;
  }
}
function dialog(title: string, content: string, cls = '') {
  overlay.innerHTML=`<dialog class="dialog ${cls}" aria-labelledby="dialog-title"><div class="dialog-head"><span class="eyebrow">${esc(c.dialogEyebrow)}</span>${action('close',icon('close'),'','icon-button dialog-close',`aria-label="${esc(ui.close)}"`)}</div><h2 id="dialog-title">${title}</h2><div class="dialog-content">${content}</div></dialog>`;
  typeset(overlay);
  const el=overlay.querySelector('dialog')!;
  el.showModal();
  el.addEventListener('click',e=>{ if(e.target===el && (e.clientX<el.getBoundingClientRect().left || e.clientX>el.getBoundingClientRect().right || e.clientY<el.getBoundingClientRect().top || e.clientY>el.getBoundingClientRect().bottom)) el.close(); });
}
function urgent() {
  dialog('Une aide, maintenant.',`<p>Si c'est urgent, appelez le <a href="tel:15">15</a> ou le <a href="tel:112">112</a>.</p><p>Si vous pensez au suicide, appelez le <a href="tel:3114">3114</a> (gratuit, 24 h/24).</p><div class="emergency-actions"><a class="primary" href="tel:15">Appeler le 15</a><a class="secondary" href="tel:3114">Appeler le 3114</a></div>`, 'urgent-dialog');
}
function handleText(text: string, questionOnly=false) {
  if(!text.trim()) return;
  const kind=classifyText(text);
  if(kind==='urgent') {urgent();return;}
  if(questionOnly) {state.questions.push(text.trim());render(false);announce(c.questionAdded);return;}
  const reply=document.querySelector('#reply');
  if(kind==='treatment') {
    questionContext('general');
    state.questions.push(text.trim());
    if(reply) reply.innerHTML=`<p>Je ne peux pas vous conseiller sur ${close()?'le traitement de votre proche':'votre traitement'}. C'est une question pour ${close()?'son':'votre'} médecin : je l'ajoute à votre liste.</p>${action('questions',esc(c.viewQuestions),'general','link-button')}`;
  } else if(reply) reply.innerHTML=`<p>${esc(c.otherReply)}</p>`;
  if(reply) typeset(reply);
  if(reply) reply.scrollIntoView({behavior:reduced()?'instant':'smooth',block:'nearest'});
}
function printSheet(unknownOnly = false) {
  const saved=(unknownOnly||state.questionContext!=='general'?[]:[...state.selected]).map(id=>studies.find(s=>s.id===id)!);
  document.querySelector('#print-sheet')!.innerHTML=`<header><h1>Eclaire · Pour ${close()?'le médecin de mon proche':'mon médecin'}</h1><p>Carnet préparé le ${new Intl.DateTimeFormat('fr-FR').format(new Date())}. ${esc(c.printPrivacy)}</p></header>${unknownOnly?'':saved.map(s=>`<section><h2>${esc(patientText(s.title.text))}</h2><p><strong>${s.id}</strong> · ${statusLabel(s)} · ${s.registryUrl}</p><h3>${esc(c.printSimple)}</h3>${(sectionBy(s,/Pour qui|Qui peut/)?.simple.length ? `<p class="print-summary">${sectionBy(s,/Pour qui|Qui peut/)!.simple.map(p=>esc(readingText(patientText(p.text)))).join(' ')}</p>` : '') || `<p>${esc(c.askTeam)}</p>`}<p>${typeText(s,true)} ${s.placebo?'Placebo possible.':''}</p><h3>${esc(c.printOriginal)}</h3><div class="print-criteria" lang="en">${esc(s.criteria)}</div><h3>${esc(c.printContact)}</h3>${contactFor(s)?[contactFor(s)!].map(c=>`<p>${esc(c.name)} ${esc(c.role)} · ${esc(c.email)} ${esc(c.phone)}</p>`).join(''):`<p>${esc(ui.seeContacts)} · ClinicalTrials.gov</p>`}</section>`).join('')}<section><h2>${esc(c.printQuestions)}</h2><ul>${doctorQuestions(unknownOnly?'unknown':state.questionContext).map(q=>`<li>${esc(q)}</li>`).join('')}</ul></section><p>${esc(c.printEligibility)} Données du registre : instantané du 14 novembre 2026.</p>`;
  typeset(document.querySelector('#print-sheet')!);
  window.print();
}
document.addEventListener('click', async e=>{
  const button=(e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  const cite=(e.target as HTMLElement).closest<HTMLElement>('[data-cite]');
  if(!button && cite) { const p=citations.get(cite.dataset.cite!); if(p) showCitation(p,cite); return; }
  if(!button) return;
  const a=button.dataset.action, v=button.dataset.value || '';
  if(a==='close') {overlay.querySelector('dialog')?.close();return;}
  if(a==='home') {go('home');return;}
  if(a==='start') {resetSearch();state.answers.who=v==='close'?'close':'me';state.answers.diagnosis=v==='close'?'':'type2';state.step=state.startStep=v==='close'?1:2;updateCount();go('talk');return;}
  if(a==='restart') {resetSearch();updateCount();go('home');return;}
  if(a==='back') {if(state.step>state.startStep){state.step--;updateCount();go('talk');}else go('home');return;}
  if(a==='answer') {
    if(state.busy) return;
    if(v==='unknown' && state.step<2) {state.answers.diagnosis='';questionContext('unknown');go('unknown');return;}
    if(state.step===0) {const who=v==='close'?'close':'me';if(state.answers.who!==who)resetSearch();state.answers.who=who;}
    if(state.step===1) {
      if(v==='other') {dialog('Quelle maladie ?', [...new Set(studies.filter(s=>s.human).map(s=>s.category))].map(x=>action('topic',esc(topicLabels[x]||x),x,'answer')).join(''));return;}
      state.answers.diagnosis=v;
    }
    if(state.step===2) state.answers.age=v==='unknown'?'':v;
    if(state.step===3) state.answers.city=v==='unknown'||v==='other-city'?'':v;
    if(state.step===4) {state.answers.preference=v;go('results');return;}
    questionContext('general');state.step++;updateCount();go('talk');return;
  }
  if(a==='topic') {state.answers.diagnosis='topic:'+v;state.step=2;overlay.querySelector('dialog')?.close();updateCount();go('talk');return;}
  if(a==='route') {if(v==='0'){state.startStep=0;state.step=0;updateCount();go('talk');}if(v==='1'&&state.answers.diagnosis) go('results');if(v==='2'&&state.current)go('study');if(v==='3')go('prepare');return;}
  if(a==='unknown') {state.answers.diagnosis='';questionContext('unknown');go('unknown');return;}
  if(a==='questions') {questionContext(v||'general');enterQuestions(state,v||'general');go('prepare');return;}
  if(a==='edit') {state.startStep=0;state.step=1;updateCount();go('talk');return;}
  if(a==='results') {go('results');return;}
  if(a==='library') {go('library');return;}
  if(a==='study') {state.current=v;go('study');return;}
  if(a==='save') {state.selected.has(v)?state.selected.delete(v):state.selected.add(v);button.innerHTML=icon(state.selected.has(v)?'check':'plus')+(state.selected.has(v)?' '+esc(ui.savedStudy):' '+esc(ui.saveStudy));announce(state.selected.has(v)?c.studySaved:c.studyRemoved);return;}
  if(a==='prepare-study') {questionContext('general');state.selected.add(v);state.stamps[0]=true;go('prepare');return;}
  if(a==='prepare') {questionContext('general');go('prepare');return;}
  if(a==='remove-study') {state.selected.delete(v);render(false);return;}
  if(a==='stamp') {const i=Number(v);state.stamps[i]=!state.stamps[i];button.classList.toggle('stamped',state.stamps[i]);button.setAttribute('aria-pressed',String(state.stamps[i]));button.querySelector('.stamp-symbol')!.innerHTML=icon(state.stamps[i]?'check':['book','chat','print','mail'][i]);const done=state.stamps.filter(Boolean).length;document.querySelector('#stamp-count')!.textContent=done+'/4';document.querySelector('#completion')!.classList.toggle('complete',done===4);if(done===4) announce(c.completeTitle+' '+c.completeBody);return;}
  if(a==='remove-question') {state.removedQuestions.add(doctorQuestions()[Number(v)]);render(false);return;}
  if(a==='copy') {const message=contactFor(studies.find(s=>s.id===v)!)?c.messageCopied:c.messageCopied.split(':')[0].trim()+'.';try {await navigator.clipboard.writeText(emailText(studies.find(s=>s.id===v)!));button.innerHTML=icon('check')+' '+esc(message);typeset(button);announce(message);}catch {dialog('Copier',`<label for="copy-message">${esc(c.copyHelp)}</label><textarea id="copy-message" readonly>${esc(emailText(studies.find(s=>s.id===v)!))}</textarea>`);overlay.querySelector('textarea')?.select();}return;}
  if(a==='print'||a==='print-unknown') {printSheet(a==='print-unknown');return;}
  if(a==='cite') {const p=citations.get(v);if(p) showCitation(p,button);return;}
  if(a==='term') {const entry=glossary[v];if(entry)dialog(esc(v),`<p>${esc(patientText(entry[0]))}</p><h3>${close()?esc(c.glossaryImpactClose):"Ce que ça change pour vous"}</h3><p>${esc(patientText(entry[1]))}</p>`);return;}
  if(a==='glossary') {dialog(esc(c.glossaryTitle),`<p>${esc(c.glossaryIntro)}</p>`+Object.keys(glossary).sort((a,b)=>a.localeCompare(b,'fr')).map(t=>action('term',esc(t),t,'glossary-item')).join(''));return;}
  if(a==='trust') {const s=current();dialog(s.human?'Un texte relu par un humain.':esc(c.trustTitle),`<p>${s.human?esc(close()?c.humanAuthor:c.humanTrust):esc(c.evidenceBody)}</p><p>${esc(c.trustLimit)}</p><p>Source : ClinicalTrials.gov. Instantané du 14 novembre 2026.</p><a class="secondary" href="${s.registryUrl}" target="_blank" rel="noopener noreferrer">${esc(ui.seeRegistry)} ${icon('external')}</a>`);return;}
  if(a==='listen') {if(speaking){speechSynthesis.cancel();speaking=false;button.innerHTML=icon('sound')+' Écouter';return;}const s=current();const utterance=new SpeechSynthesisUtterance([patientText(s.title.text),...s.sections.flatMap(x=>sectionLevels(adaptSection(x)).simple.map((p:Phrase)=>p.text))].map(text=>{const cleaned=readingText(text);return /[.!?…]$/.test(cleaned)?cleaned:cleaned+'.';}).join(' '));utterance.lang='fr-FR';utterance.rate=.9;utterance.onend=()=>{speaking=false;button.innerHTML=icon('sound')+' Écouter';};speaking=true;button.innerHTML=icon('sound')+' '+esc(ui.stopListening);speechSynthesis.speak(utterance);return;}
  if(a==='mic') {const w=window as unknown as {SpeechRecognition?:new()=>any;webkitSpeechRecognition?:new()=>any};const Recognition=w.SpeechRecognition||w.webkitSpeechRecognition;if(!Recognition)return;const recognition=new Recognition();recognition.lang='fr-FR';recognition.interimResults=false;recognition.onresult=(event:any)=>{const input=document.querySelector<HTMLInputElement>('#message');if(input){input.value=event.results[0][0].transcript;handleText(input.value);input.value='';}};recognition.onerror=()=>{announce(c.dictationUnavailable);};dialog(esc(ui.dictation),`<p>${esc(c.dictationNotice)}</p>${action('start-mic',esc(ui.beginDictation),'','primary')}`);const micButton=overlay.querySelector('[data-action="start-mic"]');micButton?.addEventListener('click',()=>{overlay.querySelector('dialog')?.close();recognition.start();},{once:true});return;}
  if(a==='intro') {dialog("Une étude clinique, c'est quoi ?",`<p>${esc(c.introBody)}</p><p>${esc(c.introChoice)}</p>`+action('restart','Chercher une étude '+arrow,'','primary'));return;}
  if(a==='about') {dialog(esc(c.aboutTitle),`<p>${esc(c.aboutBody)}</p><p>${esc(c.memoryBody)}</p><p>${esc(c.preparedBody)}</p><p>${esc(c.dataBody)}</p>`);return;}
});
function showCitation(p: Phrase, trigger?: HTMLElement) {
  trigger?.setAttribute('aria-expanded','true');
  dialog(esc(c.citationTitle),`<p>${esc(c.citationIntro)}</p><div class="citation-fr">${esc(patientText(p.text))}</div><span class="eyebrow">${esc(ui.sourceOriginal)}</span>${p.original.map(q=>`<p class="source-label">${esc(sourceLabel(q.source_path,approvedCopy.sourceLabels))}</p><blockquote lang="en">${esc(q.quote)}</blockquote>`).join('')}${state.current?`<a class="secondary" href="${current().registryUrl}" target="_blank" rel="noopener noreferrer">${esc(ui.seeRegistry)} ${icon('external')}</a>`:''}`);
  const modal = overlay.querySelector('dialog')!;
  modal.addEventListener('close',()=>{
    trigger?.setAttribute('aria-expanded','false');
    if(trigger?.isConnected) trigger.focus({preventScroll:true});
  },{once:true});
}
// Inline phrase controls need native-button-equivalent Enter/Space activation.
// Nested glossary buttons keep their own keyboard and click behavior.
document.addEventListener('keydown', e=>{
  if ((e.key==='Enter'||e.key===' ') && (e.target as HTMLElement).matches('.verified-phrase[role="button"]')) {
    e.preventDefault();
    if (!e.repeat) (e.target as HTMLElement).click();
  }
});
document.addEventListener('submit',e=>{
  const form=e.target as HTMLFormElement;e.preventDefault();
  if(form.id==='composer'){const input=form.querySelector('input')!;handleText(input.value);input.value='';}
  if(form.id==='question-form'){const input=form.querySelector('input')!;handleText(input.value,true);}
});
document.addEventListener('change',e=>{const el=e.target as HTMLInputElement;if(el.dataset.questionCheck!==undefined){const q=doctorQuestions()[Number(el.dataset.questionCheck)];el.checked?state.checkedQuestions.add(q):state.checkedQuestions.delete(q);}});
document.addEventListener('toggle',e=>{const el=e.target as HTMLDetailsElement;if(el.matches?.('.tile')&&el.open) {state.opened.add(el.id);}},true);
app.innerHTML='<div class="loading">'+mark+'<p>'+esc(c.loading)+'</p></div>';
fetch('/studies.json').then(r=>{if(!r.ok)throw Error('Données indisponibles');return r.json();}).then(data=>{studies=data.studies;state.count=studies.filter(s=>!s.human).length;state.previousCount=state.count;render();}).catch(()=>{app.innerHTML='<main class="load-error"><h1>'+esc(c.loadError)+'</h1><button onclick="location.reload()">'+esc(ui.retry)+'</button></main>';});
