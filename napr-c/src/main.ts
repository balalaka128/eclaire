import './style.css';
import './lantern.css';
import './poisk.css';
import { searchHome, searchStudies, searchableStudy, searchPlace, cardDetails, toggleCardSource } from './poisk';
import { LanternScene } from './igra/scene';
import { selectWorldStudies, worldSelection } from './world-rules.mjs';
import { updateCounter, fly, elementCenter, playMotion } from './ui';
import type { Study as LightStudy } from './game-types';
import approvedCopy from './copy.json';
const c = approvedCopy.copy;
const ui = approvedCopy.controls;
const searchCopy = approvedCopy.search;
const viewCopy = approvedCopy.interface;
const ageLabel = (age: string) => (viewCopy.ageLabels as Record<string,string>)[age] || age;
const cityLabel = (city: string) => (viewCopy.cityLabels as Record<string,string>)[city] || city;
const format = (template: string, values: Record<string,string|number>) => template.replace(/\{(\w+)\}/g, (match,key) => String(values[key] ?? match));
import { icon, mark, journeyArt } from './icons';
import { glossary, glossaryAliases } from './glossary';
import clinicalCloseCopy from './close-copy.json';
import { sectionLevels, evidenceCounts } from './content.mjs';
import { sourceLabel } from './source-labels.mjs';
const closeCopy: Record<string,string> = {...clinicalCloseCopy,...approvedCopy.close};
import { cities, ageBands, openInFrance, ended, ageMatch, ageNeedsCheck, findStudies, nearest, distance, classifyText, enterQuestions, questionList, phaseKey } from './rules.mjs';
import type { Study, Phrase, Section, Answers } from './types';

type Screen = 'home'|'talk'|'unknown'|'results'|'study'|'prepare'|'library';
const app = document.querySelector<HTMLDivElement>('#app')!;
const overlay = document.querySelector<HTMLDivElement>('#overlay')!;
const announce = (text: string) => { document.querySelector('#announcer')!.textContent = frenchTypography(text); };
const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
function frenchTypography(text: string) {
  // NBSP has a visible advance in Bricolage across Chromium, WebKit and Firefox.
  return text.split(/(https?:\/\/[^\s<>]+)/g).map((part,i)=>i%2?part:part.replace(/[ \t\u00a0\u202f]*([?!:;»])/g,'\u00a0$1').replace(/«[ \t\u00a0\u202f]*/g,'«\u00a0')).join('');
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
  searchQuery: '',
  screen: 'home' as Screen, questionContext: 'general', step: 0, answers: { who:'me', diagnosis:'', age:'', city:'', preference:'' } as Answers,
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
  returnToTalk=false;
  document.querySelector('#print-sheet')?.replaceChildren();
  Object.assign(state,{searchQuery:'',questionContext:'general',step:0,answers:{who:'me',diagnosis:'',age:'',city:'',preference:''},current:'',selected:new Set<string>(),questions:[],removedQuestions:new Set<string>(),checkedQuestions:new Set<string>(),stamps:[false,false,false,false],opened:new Set<string>()});
}
let studies: Study[] = [];
let world: LightStudy[] = [];
let scene: LanternScene | undefined;
const g = approvedCopy.game;
const lanternMode = () => !state.answers.diagnosis || state.answers.diagnosis === 'type2';
const lights = () => selectWorldStudies(world, state.answers, state.step) as LightStudy[];
let answerLockedUntil = 0;
let finishReveal: (()=>void) | undefined;
let citations = new Map<string, Phrase>();
let citationId = 0;
let speaking = false;
let returnToTalk = false;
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
const topicLabels: Record<string,string> = approvedCopy.topicLabels;
const results = () => (state.searchQuery ? searchStudies(studies, state.searchQuery).studies : findStudies(studies, state.answers)) as Study[];
const statusLabel = (s: Study) => ended(s) ? (s.status === 'COMPLETED' ? viewCopy.statusCompleted : viewCopy.statusStopped) : openInFrance(s) ? viewCopy.statusRecruitingFrance : s.locations.length ? c.waitingStatus : c.noCenterStatus;
const observation = (s: Study) => s.type === 'OBSERVATIONAL';
const typeText = (s: Study, full = false) => observation(s) ? (full ? viewCopy.observationFull : c.phrase_observation) : s.purpose === 'DIAGNOSTIC' || s.purpose === 'BASIC_SCIENCE' ? (full ? c.methodFull : c.methodShort) : (full ? viewCopy.interventionFull : c.phrase_traitement);
const date = (value: string) => value ? new Intl.DateTimeFormat('fr-FR',{ day:'numeric',month:'long',year:'numeric' }).format(new Date(value+'T12:00:00')) : viewCopy.dateUnknown;
const placeText = (s: Study, compact = false) => {
  const place = compact || s.human ? nearest(s, state.answers.city) : searchPlace(s, state.answers.city);
  if (!place) return statusLabel(s);
  return `${!compact && place.facility ? place.facility+' · ' : ''}${place.city}${Number.isFinite(place.km) ? ` · ${format(viewCopy.distanceKm,{n:Math.round(place.km)})}` : ''}`;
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
  return `<span class="verified-phrase ${cls}" ${p.original.length ? `data-cite="${id}" data-action="cite" data-value="${id}" role="button" tabindex="0" aria-label="${esc(viewCopy.citationAria)}" aria-haspopup="dialog" aria-expanded="false"` : ''}>${terms(readingText(p.text))}</span>`;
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
  return `<nav class="route" aria-label="${esc(viewCopy.routeAria)}">${labels.map((label,i) => action('route',`<span class="route-dot">${i < stage() && (i===0?!!state.answers.diagnosis:i===1?!!state.current:!!state.selected.size) ? icon('check') : '<span></span>'}</span><span>${label}</span>`,String(i),`${i === stage() ? 'active' : i < stage() && (i===0?!!state.answers.diagnosis:i===1?!!state.current:!!state.selected.size) ? 'done' : ''}`,`${i === stage() ? 'aria-current="step"' : ''} ${(i===1&&!state.answers.diagnosis&&!state.searchQuery || i===2&&!state.current) ? 'disabled' : ''}`)).join('')}</nav>`;
}
function shell(content: string) {
  return `<a class="skip-link" href="#main">${esc(viewCopy.skipContent)}</a><header class="header"><button class="brand" data-action="home" aria-label="${esc(viewCopy.homeAria)}">${mark}<span>${esc(viewCopy.brand)}<span class="brand-period">.</span></span></button><span class="header-note">${esc(c.brandNote)}</span><a class="header-salle" href="/salle?restart=1" aria-label="${esc(c.salleStart)}"><span>${esc(c.salleStart)}</span>${icon('arrow')}</a>${action('about', icon('book'), '', 'header-about', `aria-label="${esc(viewCopy.aboutAria)}"`)}</header>${route()}<main id="main" tabindex="-1" class="screen ${state.screen}">${content}</main><footer><span>${mark} ${esc(viewCopy.footerStep)}</span><button data-action="about">${esc(ui.aboutPrivacy)}</button>${['results','study','prepare'].includes(state.screen)?'':`<small>${esc(viewCopy.medicalNotice)}</small>`}</footer>`;
}
function home() {
  const previews = [studies.find(s=>s.id==='NCT05651919'), studies.find(s=>s.id==='NCT06600555')].filter(Boolean) as Study[];
  return `<section class="home-intro">${searchHome(studies.filter(searchableStudy).length, state.searchQuery)}<div class="start"><div class="section-label"><span class="tiny-dot"></span> ${esc(c.startLabel)}</div>${action('start',`<span>${esc(viewCopy.startDiabetes)}</span>${arrow}`,'type2','start-choice primary-choice')}${action('start',`<span>${esc(viewCopy.startClose)}</span>${arrow}`,'close','start-choice sage')}${action('intro',`<span>${esc(viewCopy.startIntro)}</span>${icon('plus')}`,'','text-choice')}${action('unknown',`<span>${esc(viewCopy.startUnknown)}</span>${icon('arrow')}`,'','text-choice')}<p class="privacy">${icon('shield')}<span>${esc(c.localPrivacy)}</span></p></div></section><section class="preview-section"><div class="section-heading"><div><span class="eyebrow">${esc(c.previewEyebrow)}</span><h2>${esc(c.previewTitle)}</h2></div><span class="round-seal">${icon('leaf')}</span></div><div class="study-list preview-list">${previews.map((s,i)=>studyCard(s,i)).join('')}</div>${action('library',esc(ui.otherDiseases)+' '+icon('arrow'),'','link-button')}</section>`;
}
function composer(compact = false) {
  const canSpeech = 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
  return `<form class="composer ${compact?'compact':''}" id="composer"><label class="sr-only" for="message">${esc(viewCopy.composerLabel)}</label><input id="message" name="message" placeholder="${esc(c.questionPlaceholder)}" maxlength="500" autocomplete="off">${canSpeech?action('mic',icon('mic'),'','icon-button',`type="button" aria-label="${esc(ui.dictation)}"`):''}<button type="submit" class="send" aria-label="${esc(viewCopy.sendQuestion)}">${icon('arrow')}</button></form><div id="reply" class="reply" role="status"></div>`;
}
function counter() {
  let template = [c.counterExplore,c.counterFrance,c.counterDiagnosis,c.counterAge,c.counterNear][state.step];
  if(state.step===4&&(!state.answers.city||!results().some(s=>(nearest(s,state.answers.city)?.km??Infinity)<=150)))template=c.counterOther;
  const label=patientText(template).replace('{n}',String(state.count));
  return `<div class="counter" aria-label="${esc(label)}"><div class="number-window" aria-hidden="true"><span class="old-number">${state.previousCount.toString().padStart(2,'0')}</span><span class="new-number">${state.count.toString().padStart(2,'0')}</span></div><p class="counter-caption">${esc(label)}</p><span class="counter-sun">${mark}</span></div>`;
}
function talk() {
  if(lanternMode()) return lanternTalk();
  const questions = [viewCopy.whoQuestion, close()?viewCopy.diagnosisClose:viewCopy.diagnosisMe,close()?viewCopy.ageClose:viewCopy.ageMe,close()?viewCopy.cityClose:viewCopy.cityMe,close()?viewCopy.preferenceClose:viewCopy.preferenceMe];
  const colors = ['ochre','lavender','sage','coral','blue'];
  let choices: [string,string][] = [];
  if(state.step===0) choices=[['me',viewCopy.whoMe],['close',viewCopy.whoClose]];
  if(state.step===1) choices=[['type2',viewCopy.type2],['type1',viewCopy.type1],['other',viewCopy.otherDisease],['unknown',viewCopy.unknown]];
  if(state.step===2) choices=[...Object.keys(ageBands).map(x=>[x,x==='75 et plus'?ageLabel(x):format(viewCopy.ageYears,{age:ageLabel(x)})] as [string,string]),['unknown',viewCopy.ageUnknown]];
  if(state.step===3) choices=[...Object.keys(cities).map(x=>[x,cityLabel(x)] as [string,string]),['other-city',c.ville_autre_liste],['unknown',c.ville_ne_pas_dire]];
  if(state.step===4) choices=[['near',close()?c.nearClose:viewCopy.nearMe],['observe',c.preference_observe],['any',c.preference_peu_importe],['unknown',c.preference_ne_sait_pas]];
  return `<div class="conversation-layout"><aside class="conversation-aside"><span class="eyebrow">${esc(c.conversationEyebrow)}</span><h2>${esc(c.conversationTitle)}</h2>${journeyArt}</aside><div class="conversation"><div class="talk-top">${action('back',icon('back')+' '+esc(ui.back),'','back-button')}<span>${esc(format(viewCopy.questionProgress,{current:state.step+1}))}</span></div>${counter()}<section class="question-card ${colors[state.step]}" aria-labelledby="question-title"><div class="question-top"><span class="little-stamp">${icon(state.step===3?'pin':state.step===2?'sun':state.step===4?'leaf':'chat')}</span><span class="typing" aria-hidden="true">${esc(ui.loadingQuestion)}</span><span class="question-tag">${esc(c.atYourPace)}</span></div><h1 id="question-title" class="question-heading">${questions[state.step]}</h1><div class="answers ${state.step===2||state.step===3?'two-columns':''}">${choices.map(([value,label])=>action('answer',`<span>${label}</span>${state.step===3?'':icon('arrow')}`,value,'answer')).join('')}</div></section>${composer()}<p class="small-note">${icon('shield')} ${esc(c.localPrivacy)}</p></div></div>`;
}
function pocketButton() {
  return action('questions',`${icon('mail')}<span>${esc(g.pocket)}</span><b class="pocket-count">${doctorQuestions().length}</b>`,'general','shared-pocket');
}
function lanternPanel() {
  const prompts = [g.who,close()?viewCopy.diagnosisClose:viewCopy.diagnosisMe,close()?viewCopy.ageClose:g.ageQuestion,close()?viewCopy.cityClose:viewCopy.cityMe];
  let choices: [string,string][] = [];
  if(state.step===0) choices=[['me',g.me],['close',g.relative],['unknown',g.unknown]];
  if(state.step===1) choices=[['type2',g.type2],['type1',viewCopy.type1],['other',viewCopy.otherDisease],['unknown',g.unknown]];
  if(state.step===2) choices=[...Object.keys(ageBands).map(x=>[x,ageLabel(x)] as [string,string]),['unknown',viewCopy.ageUnknown]];
  if(state.step===3) choices=[...Object.keys(cities).map(x=>[x,cityLabel(x)] as [string,string]),['other-city',c.ville_autre_liste],['unknown',c.ville_ne_pas_dire]];
  if(state.step===4) return `<div class="lantern-final"><h1>${esc((state.count===1?g.finalGenericSingular:g.finalGeneric).replace('{n}',String(state.count)))}</h1>${action('reveal',esc(g.finish)+' '+icon('arrow'),'','primary')}</div>`;
  return `<div class="lantern-meta">${action('back',icon('back')+' '+esc(ui.back),'','back-button')}${action('term',esc(g.clinical),'étude clinique','term')}</div><h1 class="question-heading">${esc(prompts[state.step])}</h1><div class="lantern-answers ${state.step>=2?'two-columns':''}">${choices.map(([v,label])=>action('answer',esc(label),v,'answer')).join('')}</div>`;
}
function lanternTalk() {
  return `<section class="lantern-journey"><div class="lantern-scene"><canvas aria-label="${esc(g.canvasLabel)}"></canvas></div><div class="lantern-counter" aria-live="polite"><div class="digits"></div><p class="count-label"></p></div><div class="lantern-discover">${action('explore',esc(g.explore)+' '+icon('plus'),'','link-button')}</div><section class="lantern-question">${lanternPanel()}</section><div class="lantern-pocket">${pocketButton()}</div></section><div class="lantern-composer">${composer()}<p class="small-note">${esc(c.localPrivacy)}</p></div>`;
}
function updateLantern() {
  if(!scene) {
    scene=new LanternScene(document.querySelector('.lantern-scene')!,world,.27);
    scene.onPick=showLight;
    (window as any).__lantern=scene;
  }
  const list=lights();
  scene.setStudies(list.map(s=>s.id),state.step);
  const label=state.step===0?g.world:state.step===1?g.france:state.step===2?g.diagnosisCount:state.step===3?(close()?g.france:g.age):state.answers.city&&!worldSelection(world,state.answers,state.step).fallback?g.within:g.france;
  updateCounter(document.querySelector('.lantern-counter')!,list.length,label);
}
function showLight(light:LightStudy) {
  const study=studies.find(s=>s.id===light.id);
  dialog(light.id,study?studyCard(study):`<h3>${esc(light.frenchTitle||light.title)}</h3><p>${esc(light.city)} · ${esc(light.country)}</p>`);
}
function addPocket(question:string,origin?:HTMLElement) {
  const q=patientText(question);
  if(doctorQuestions().includes(q))return;
  state.questions.push(q);state.removedQuestions.delete(q);
  const target=document.querySelector<HTMLElement>('.shared-pocket');
  if(origin&&target&&!reduced())fly(elementCenter(origin),elementCenter(target));
  document.querySelectorAll('.pocket-count').forEach(el=>el.textContent=String(doctorQuestions().length));
  announce(c.questionAdded);
}
function unknown() {
  return `<section class="unknown-card sage"><span class="eyebrow">${esc(c.unknownEyebrow)}</span>${icon('chat','large-icon')}<h1>${esc(close()?c.unknownTitleClose:c.unknownTitleMe)}</h1><p>${esc(close()?c.unknownIntroClose:c.unknownIntroMe)}</p></section><div class="unknown-questions">${unknownQuestions().map((q,i)=>`<p><span>0${i+1}</span>${q}</p>`).join('')}</div>${state.questions.length?`<div class="added-questions">${state.questions.map(q=>`<p>${esc(q)}</p>`).join('')}</div>`:''}${action('print-unknown',icon('print')+' '+esc(viewCopy.printQuestions),'','primary')}${action('questions',esc(c.viewQuestions),'unknown','link-button')}${action('restart',esc(viewCopy.restart)+' '+icon('back'),'','link-button')}`;
}
function unknownQuestions() {return close()?[c.unknownCloseQ1,c.unknownCloseQ2,c.unknownCloseQ3]:[c.unknownQ1,c.unknownQ2,c.unknownQ3];}
function studyCard(s: Study, i = 0, archive = false, compact = false) {
  if (!s.human && !compact) return `<article data-study="${s.id}" class="study-card search-study-card ${observation(s)?'sage':'lavender'}"><div class="study-meta"><span class="type-label">${icon(observation(s)?'leaf':'study')}${esc(observation(s)?c.etiquette_observation:c.etiquette_traitement)}</span>${s.placebo?`<span class="study-type">${esc(c.mention_placebo.replace(/^\s*·\s*/,''))}</span>`:''}</div><h3>${esc(patientText(s.title.text))}</h3>${cardDetails(s,i)}<div class="study-bottom"><span>${icon('pin')}${esc(placeText(s))}</span>${action('study',icon('arrow'),s.id,'card-open',`aria-label="${esc(format(viewCopy.studyOpenAria,{title:patientText(s.title.text)}))}"`)}</div><button class="card-hit-area" data-action="study" data-value="${s.id}" tabindex="-1" aria-hidden="true"></button></article>`;
  return `<article data-study="${s.id}" class="study-card ${observation(s)?'sage':'lavender'}"><div class="study-meta"><span class="type-label">${icon(observation(s)?'leaf':'study')}${observation(s)?c.etiquette_observation:c.etiquette_traitement}</span><span class="study-index">${String(i+1).padStart(2,'0')}</span></div><p class="study-type">${esc(s.placebo?typeText(s).replace(/\.$/,''):typeText(s))}${s.placebo?' '+esc(c.mention_placebo):''}</p><h3>${esc(patientText(s.title.text))}</h3><div class="study-bottom"><span>${icon('pin')}${esc(archive?statusLabel(s):placeText(s,compact))}</span>${action('study',icon('arrow'),s.id,'card-open',`aria-label="${esc(format(viewCopy.studyOpenAria,{title:patientText(s.title.text)}))}"`)}</div><button class="card-hit-area" data-action="study" data-value="${s.id}" tabindex="-1" aria-hidden="true"></button></article>`;
}
const selectedAgeLabel = () => state.answers.age ? (state.answers.age==='75 et plus'?ageLabel(state.answers.age):format(viewCopy.ageYears,{age:ageLabel(state.answers.age)})) : '';
function selectionText() {
  const text = close()?c.verifiedSelectionClose:c.verifiedSelection;
  return state.answers.age ? text.replace('{tranche}',selectedAgeLabel()) : text.replace("Une étude peut avoir sa propre limite d'âge dans la tranche {tranche}. ",'');
}
function reminderNote() {
  return `<aside class="medical-note" aria-labelledby="reminder-title"><h2 id="reminder-title">${esc(c.reminderTitle)}</h2><p>${esc(c.reminderBody)}</p></aside>`;
}
function resultScreen() {
  const list = results();
  if (state.searchQuery) return `${action('home',icon('back')+' '+esc(ui.back),'','back-button')}<div class="search-results-header"><h1>${esc(format(searchCopy.searchResultsTitle,{q:state.searchQuery}))}</h1><p role="status">${esc(format(list.length===1?searchCopy.searchCountOne:searchCopy.searchCountMany,{n:list.length}))}</p></div>${list.length?`<div class="study-list">${list.map((s,i)=>studyCard(s,i)).join('')}</div>`:`<div class="empty-note sage"><p>${esc(searchCopy.searchEmpty)}</p>${action('start',esc(searchCopy.searchEmptyButton),'type2','primary')}</div>`}${reminderNote()}`;
  const nearby = list.filter(s => (nearest(s,state.answers.city)?.km ?? Infinity)<=150);
  const waiting = findStudies(studies,state.answers,'waiting') as Study[];
  const localEmpty = state.answers.city && list.length > 0 && !nearby.length;
  return `<div class="result-header"><div><span class="eyebrow">${esc(viewCopy.resultsStep)}</span><h1>${list.length?esc(c.resultsTitle):esc(c.emptyTitle)}</h1></div><span class="result-count">${String(list.length).padStart(2,'0')}<small>${esc(viewCopy.toExplore)}</small></span></div><div class="filter-strip"><span>${close()?viewCopy.forClose:viewCopy.forMe}</span><span>${esc(cityLabel(state.answers.city)||viewCopy.france)}</span>${state.answers.age?`<span>${esc(selectedAgeLabel())}</span>`:''}${action('edit',esc(ui.edit),'','link-button')}</div>${localEmpty?`<div class="empty-note coral"><p>${esc(c.noNear)}</p>${action('questions',esc(c.emptyButton)+' '+icon('arrow'),'distance','link-button')}</div>`:''}${list.length?`<p class="list-label">${state.answers.city?viewCopy.nearestFirst:viewCopy.openFrance}</p><div class="study-list">${list.map((s,i)=>studyCard(s,i)).join('')}</div>`:`<div class="empty-note sage"><p>${esc(c.emptyBody)}</p>${action('questions',esc(c.emptyButton)+' '+icon('arrow'),'empty','primary')}${action('edit',esc(ui.edit),'','link-button')}</div>`}${waiting.length?`<details class="waiting"><summary>${esc(c.waitingLabel.replace('{n}',String(waiting.length)))}${icon('plus')}</summary><div class="waiting-content">${waiting.map(s=>`<div><h3>${esc(patientText(s.title.text))}</h3><p>${statusLabel(s)}</p>${action('study',esc(ui.seeStudy)+' '+icon('arrow'),s.id,'link-button')}</div>`).join('')}</div></details>`:''}${pocketButton()}${action('library',esc(ui.otherDiseases)+' '+icon('arrow'),'','link-button')}<details class="selection-note"><summary>${icon('shield')} ${esc(c.selectionTitle)} ${icon('plus')}</summary><p>${esc(selectionText())}</p></details>${state.selected.size?action('prepare',`${esc(format(viewCopy.openNotebook,{n:state.selected.size}))} ${arrow}`,'','primary full-width'):''}${reminderNote()}`;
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
  return `${renderLevel(first)}${rest.length?`<details class="more"><summary>${esc(viewCopy.more)} ${icon('plus')}</summary>${renderLevel(rest)}</details>`:''}`;
}
function locationContents(s: Study) {
  if(!s.locations.length) return `<p>${esc(c.noFrenchCenter)}</p><p>${esc(s.otherCountries.join(', '))}</p>`;
  const places = s.locations.map(l=>({...l,km:distance(cities[state.answers.city as keyof typeof cities],l.point)})).sort((a,b)=>Number(b.status==='RECRUITING')-Number(a.status==='RECRUITING') || a.km-b.km);
  const card = (l: typeof places[number]) => `<div class="location"><h3>${esc(l.city)}${Number.isFinite(l.km)?` <span>${esc(format(viewCopy.distanceKm,{n:Math.round(l.km)}))}</span>`:''}</h3><p>${esc(l.facility)}</p><span class="location-status ${l.status==='RECRUITING'?'is-open':''}">${l.status==='RECRUITING'?c.recruitingLabel:l.status==='NOT_YET_RECRUITING'?viewCopy.locationWaiting:l.status==='COMPLETED'?viewCopy.locationCompleted:viewCopy.locationOther}</span></div>`;
  return `<p class="small-note">${state.answers.city?esc(format(viewCopy.distanceFrom,{city:cityLabel(state.answers.city)})):viewCopy.centresFrance}</p>${places.slice(0,1).map(card).join('')}${places.length>1?`<details class="more"><summary>${esc(format(viewCopy.otherCentres,{n:places.length-1}))} ${icon('plus')}</summary>${places.slice(1).map(card).join('')}</details>`:''}`;
}
function studyScreen() {
  const s = current();
  // Move only the existing generic benefit notes into the shared, visible note.
  // Source data and study-specific benefits remain intact.
  const sections = s.sections.map(section => {
    if (observation(s) || !/^Pourquoi participer/.test(section.heading)) return section;
    const keep = (p: Phrase) => ![
      c.studyTreatmentNote,
      'Cette étude ne garantit pas que le programme fonctionnera pour vous.',
      'Discutez de toute décision avec votre médecin.',
    ].includes(p.text);
    return {...section,simple:section.simple.filter(keep),detailed:section.detailed.filter(keep)};
  }).filter(section => section.simple.length || section.detailed.length);
  const evidence=evidenceCounts({...s,sections:sections.map(adaptSection)});
  const tiles = [
    {id:'test',color:'ochre',icon:'study',title:viewCopy.tileTest,body:sectionContents(sectionBy(s,/Explique/))},
    {id:'participation',color:'lavender',icon:'clock',title:close()?viewCopy.tileParticipationClose:viewCopy.tileParticipationMe,body:sectionContents(sectionBy(s,/participation/i))},
    {id:'cost',color:'coral',icon:'wallet',title:viewCopy.tileCost,body:`<p>${terms(viewCopy.tileCostBody)}</p><details class="more"><summary>${esc(viewCopy.more)} ${icon('plus')}</summary><p>${esc(viewCopy.travelReimbursement)}</p></details>`},
    {id:'where',color:'sage',icon:'pin',title:viewCopy.tileWhere,body:locationContents(s)},
  ];
  return `<div class="study-toolbar">${action('results',icon('back')+' '+esc(viewCopy.studies),'','back-button')}<span>${s.id}</span></div><div class="study-heading"><span class="eyebrow">${esc(viewCopy.studyStep)}</span><h1>${esc(patientText(s.title.text))}</h1>${s.title.original.length?phrase({text:ui.sourceTitle,original:s.title.original},'title-source'):''}<div class="study-facts"><span>${icon('pin')}${esc(placeText(s))}</span>${s.phase.map(code=>{const key=phaseKey(code);return key?action('term',code==='EARLY_PHASE1'?esc(c.phaseEarlyLabel):esc((viewCopy.phaseLabels as Record<string,string>)[code]),key,'term'):'';}).join('')}${ageNeedsCheck(s,state.answers.age)?`<span>${esc(viewCopy.ageCheck)}</span>`:''}</div></div><section class="nature ${observation(s)?'sage':'lavender'}">${icon(observation(s)?'leaf':'study')}<div><p>${typeText(s,true)}</p>${s.placebo?`<p>${(close()?esc(c.placeboClose):viewCopy.placeboMe).replace('{placebo}',action('term',esc(g.placebo),'placebo','term'))}</p>`:''}</div></section><div class="study-actions">${'speechSynthesis' in window?action('listen',icon('sound')+' '+esc(viewCopy.listen),'','link-button'):''}${action('save',icon(state.selected.has(s.id)?'check':'plus')+(state.selected.has(s.id)?' '+esc(ui.savedStudy):' '+esc(ui.saveStudy)),s.id,'link-button')}</div><div class="bento">${tiles.map(t=>`<details class="tile ${t.color}" id="tile-${t.id}"><summary><span class="tile-icon">${icon(t.icon)}</span><h2>${t.title.replace(/ (\S+) \?$/,' <span class="keep-question">$1&amp;nbsp;?</span>').replace('&amp;nbsp;','&nbsp;')}</h2><span class="tile-plus">${icon('plus')}</span></summary><div class="tile-content">${t.body}</div></details>`).join('')}</div>${!observation(s)?`<aside class="medical-note treatment-note"><p>${esc(c.studyTreatmentNote)}</p></aside>`:''}<div class="study-rest">${sections.filter(x=>!/Explique|participation|^Où/i.test(x.heading)).map(x=>`<details class="section-accordion"><summary>${esc(patientText(x.heading))}${icon('plus')}</summary><div>${sectionContents(x)}</div></details>`).join('')}</div><section class="trust"><button data-action="trust" class="trust-head">${icon('shield')}<span>${s.human?viewCopy.humanReviewed:esc(c.evidenceCount.replace('{n}',String(evidence.cited)))}</span>${icon('arrow')}</button><p>${s.human?esc(c.humanAuthor):esc(c.aiLabel)}</p>${!s.human&&evidence.editorial?`<p>${esc(c.editorialCount.replace('{n}',String(evidence.editorial)))}</p>`:''}<a href="${s.registryUrl}" target="_blank" rel="noopener noreferrer">${esc(viewCopy.registry)} ${icon('external')}</a><span>${esc(c.updatedLabel.replace('{date}',date(s.updated)))}</span>${s.omittedCount?`<span>${esc((s.omittedCount===1?c.omittedOne:c.omittedMany).replace('{n}',String(s.omittedCount)))}</span>`:''}</section>${reminderNote()}<div class="next-stop blue"><span class="eyebrow">${esc(viewCopy.nextStep)}</span><h2>${close()?esc(c.nextTitleClose):esc(c.nextTitleMe)}</h2><p>${esc(c.nextBody)}</p>${action('prepare-study',esc(c.prepareButton)+' '+arrow,s.id,'primary light-button')}</div>${pocketButton()}${action('glossary',esc(ui.glossary)+' '+icon('book'),'','link-button')}`;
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
  return `<section class="prepare-block questions-block"><span class="eyebrow">${esc(c.questionsEyebrow)}</span>${heading?`<h2>${close()?esc(c.questionsTitleClose):esc(c.questionsTitleMe)}</h2>`:''}<div class="questions-list">${questions.length?questions.map((q,i)=>`<div class="doctor-question"><label><input type="checkbox" data-question-check="${i}" ${state.checkedQuestions.has(q)?'checked':''}><span>${esc(q)}</span></label>${action('remove-question',icon('close'),String(i),'icon-button',`aria-label="${esc(viewCopy.removeQuestionAria)}"`)}</div>`).join(''):`<p>${esc(c.addQuestionHint)}</p>`}</div><form id="question-form" class="composer"><label class="sr-only" for="new-question">${esc(ui.addQuestion)}</label><input id="new-question" maxlength="300" placeholder="${esc(ui.newQuestionPlaceholder)}"><button type="submit" class="send" aria-label="${esc(ui.addQuestion)}">${icon('plus')}</button></form></section>`;
}

function contactBlock(s: Study) {
  const contact = contactFor(s);
  if(!contact)return '';
  return `<section class="letter-contacts"><h3>${esc(c.printContact)}</h3>${contact.name?`<p>${esc(contact.name)}</p>`:''}${contact.role?`<p>${esc(contact.role)}</p>`:''}${contact.email?`<p><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></p>`:''}${contact.phone?`<p><a href="tel:${esc(contact.phone.replace(/[^+0-9]/g,''))}">${esc(contact.phone)}</a></p>`:''}</section>`;
}
function emailText(s: Study) {
  return approvedCopy.email[close()?'close':'me'].replaceAll('{id}',s.id);
}
function sheetContext() {
  if(state.questionContext==='unknown')return '';
  const {diagnosis,age,city}=state.answers;
  const diagnosisText=diagnosis==='type2'?g.type2:diagnosis==='type1'?viewCopy.type1:topicLabels[diagnosis.replace(/^topic:/,'')]||'';
  return [diagnosisText,age?(age==='75 et plus'?ageLabel(age):format(viewCopy.ageYears,{age:ageLabel(age)})):'',city?cityLabel(city):''].filter(Boolean).join(' · ');
}
function prepareScreen() {
  const context=sheetContext()?`<p class="sheet-context">${esc(state.questionContext==='unknown'?'':sheetContext())}</p>`:'';
  const resume=returnToTalk?action('resume-talk',icon('back')+' '+esc(ui.back),'','link-button'):'';
  const saved = [...state.selected].map(id=>studies.find(s=>s.id===id)!);
  const questions = doctorQuestions();
  if(!saved.length||state.questionContext!=='general')return `${resume}<section class="prepare-heading"><span class="eyebrow">${esc(viewCopy.prepareHeading)}</span><h1>${esc(close()?c.questionsTitleClose:c.questionsTitle)}</h1>${context}<p>${esc(state.questionContext==='distance'?(close()?c.distanceIntroClose:c.distanceIntroMe):close()?c.prepareIntroClose:c.questionsOnlyIntro)}</p></section>${questionsBlock(questions,false)}${reminderNote()}${action('print',icon('print')+' '+esc(viewCopy.printQuestions),'','primary')}${state.answers.diagnosis?action('results',icon('back')+' '+esc(c.backResults),'','link-button'):action('restart',icon('back')+' '+esc(ui.back),'','link-button')}`;
  const done = state.stamps.filter(Boolean).length;
  const labels = close()?viewCopy.stampsClose:viewCopy.stampsMe;
  return `${resume}<section class="prepare-heading"><span class="eyebrow">${esc(viewCopy.prepareStep)}</span><h1>${close()?esc(c.prepareTitleClose):esc(c.prepareTitleMe)}</h1>${context}<p>${esc(close()?c.prepareIntroClose:c.prepareIntro)}</p><span class="completion-seal">${icon('book')}</span></section><section class="passport"><div class="section-label">${esc(close()?viewCopy.prepareVisitClose:viewCopy.prepareVisitMe)} <span id="stamp-count">${done}/4</span></div><div class="stamps">${labels.map((label,i)=>action('stamp',`<span class="stamp-symbol">${icon(state.stamps[i]?'check':['book','chat','print','mail'][i])}</span><span>${esc(label)}</span>`,String(i),`stamp ${state.stamps[i]?'stamped':''}`,`aria-pressed="${state.stamps[i]}"`)).join('')}</div><div id="completion" class="completion ${done===4?'complete':''}" role="status">${mark}<h2>${esc(c.completeTitle)}</h2></div></section><section class="prepare-block"><div class="section-heading"><div><span class="eyebrow">${esc(viewCopy.inNotebook)}</span><h2>${esc(format(saved.length>1?viewCopy.savedStudies:viewCopy.savedStudy,{n:saved.length}))}</h2></div></div>${saved.map(s=>`<div class="saved-study"><span>${s.id}</span><h3>${esc(patientText(s.title.text))}</h3>${action('study',esc(ui.readStudy)+' '+icon('arrow'),s.id,'link-button')}${saved.length>1?action('remove-study',esc(ui.remove),s.id,'link-button'):''}</div>`).join('')}</section>${questionsBlock(questions)}<section class="salle-invitation">${action('open-salle',esc(c.salleStart)+' '+arrow,'','primary','aria-describedby="salle-start-hint"')}<p id="salle-start-hint">${esc(c.salleStartHint)}</p></section><section class="prepare-block letter-block"><div class="section-heading"><div><span class="eyebrow">${esc(c.letterEyebrow)}</span><h2>${esc(c.letterTitle)}</h2></div>${icon('mail')}</div>${saved.map((s,i)=>`<details class="letter" ${i===0?'open':''}><summary>${s.id}${icon('plus')}</summary><div class="letter-text">${esc(emailText(s)).replace(/\n/g,'<br>')}<div class="letter-copy">${action('copy',icon('copy')+' '+esc(viewCopy.copy),s.id,'secondary')}</div></div>${contactBlock(s)}<div class="letter-actions">${contactFor(s)?.email?`<a class="primary" href="mailto:${esc(contactFor(s)!.email)}?subject=${encodeURIComponent(c.emailSubject.replace('{id}',s.id))}&body=${encodeURIComponent(emailText(s))}">${esc(viewCopy.openEmail)} ${icon('arrow')}</a>`:`<p>${esc(c.readingHelp)}</p><a class="secondary" href="${s.registryUrl}" target="_blank" rel="noopener noreferrer">${esc(ui.seeContacts)} ${icon('external')}</a>`}</div></details>`).join('')}</section>${reminderNote()}<section class="print-card coral"><span class="little-stamp">${icon('print')}</span><h2>${esc(c.printTitle)}</h2><p>${esc(c.printBody)}</p>${action('print',`${esc(close()?viewCopy.printDoctorClose:viewCopy.printDoctorMe)} ${arrow}`,'','primary')}</section><div class="closing-note">${mark}<p>${esc(c.closing)}</p></div>${action('results',icon('back')+' '+esc(viewCopy.backStudies),'','link-button')}`;
}
function library() {
  const all = studies.filter(s=>s.human);
  return `<span class="eyebrow">${esc(viewCopy.nadiaTexts)}</span><h1>${esc(c.libraryTitle)}</h1><p class="library-note">${esc(c.libraryBody)}</p><div class="study-list">${all.map((s,i)=>studyCard(s,i,true)).join('')}</div>${action('restart',esc(viewCopy.searchOpen)+' '+icon('arrow'),'','primary')}`;
}
function render(scroll = true) {
  finishReveal?.();
  if(state.screen==='talk'&&lanternMode()&&scene&&document.querySelector('.lantern-journey')) {
    document.querySelector('.lantern-question')!.innerHTML=lanternPanel();
    document.querySelector('.lantern-pocket')!.innerHTML=pocketButton();
    updateLantern();
    typeset(app);
    document.querySelector<HTMLElement>('.question-heading')?.focus({preventScroll:true});
    return;
  }
  scene?.destroy();scene=undefined;
  citations = new Map(); citationId=0;
  const screens: Record<Screen,()=>string>={home,talk,unknown,results:resultScreen,study:studyScreen,prepare:prepareScreen,library};
  app.innerHTML = shell(screens[state.screen]());
  if(state.screen==='talk'&&lanternMode())updateLantern();
  typeset(app);
  if(scroll) window.scrollTo({top:0,behavior:'instant'});
  document.querySelector('main')?.focus({preventScroll:true});
}
function revealStudies() {
  const journey=document.querySelector<HTMLElement>('.lantern-journey');
  if(!scene||!journey||reduced()){go('results');return;}
  const points=new Map(lights().map(s=>[s.id,scene!.point(s.id)]));
  const box=journey.getBoundingClientRect();
  // Keep the actual canvas in the document until its lights have become cards.
  const transitioningScene=scene;scene=undefined;
  Object.assign(journey.style,{position:'fixed',left:`${box.left}px`,top:`${box.top}px`,width:`${box.width}px`,height:`${box.height}px`,minHeight:'0',maxHeight:'none',zIndex:'100',pointerEvents:'none',margin:'0'});
  journey.classList.add('reveal-scene');journey.setAttribute('aria-hidden','true');journey.inert=true;
  document.body.append(journey);
  go('results');
  const main=document.querySelector<HTMLElement>('main')!;
  main.style.animation='none';
  const clones:HTMLElement[]=[],cards:HTMLElement[]=[];
  const motions:Promise<void>[]=[];
  for(const [index,card] of [...document.querySelectorAll<HTMLElement>('.study-list .study-card')].entries()) {
    const point=points.get(card.dataset.study!);if(!point)continue;
    const rect=card.getBoundingClientRect(),clone=card.cloneNode(true) as HTMLElement;
    clone.classList.add('reveal-card');clone.setAttribute('aria-hidden','true');clone.inert=true;
    Object.assign(clone.style,{position:'fixed',left:`${rect.left}px`,top:`${rect.top}px`,width:`${rect.width}px`,height:`${rect.height}px`,minHeight:'0',margin:'0',zIndex:'101',pointerEvents:'none',transformOrigin:'50% 50%'});
    card.style.visibility='hidden';clones.push(clone);cards.push(card);document.body.append(clone);
    motions.push(playMotion(clone,[{transform:`translate(${point.x-rect.x-rect.width/2}px,${point.y-rect.y-rect.height/2}px) scale(.025)`,opacity:1},{transform:'none',opacity:1}],{duration:950,delay:index*55},rect).then(()=>{card.style.visibility='';clone.remove();}));
  }
  const cleanup=()=>{transitioningScene.destroy();journey.remove();clones.forEach(el=>el.remove());cards.forEach(el=>el.style.visibility='');finishReveal=undefined;};
  finishReveal=cleanup;
  // The background only starts clearing after cards are already growing.
  motions.push(playMotion(journey,[{opacity:1},{opacity:0}],{duration:700,delay:350},box).then(()=>{transitioningScene.destroy();journey.remove();}));
  Promise.all(motions).then(()=>{if(finishReveal===cleanup)cleanup();});
}
function go(screen: Screen) {
  if(screen==='prepare'&&state.screen==='talk')returnToTalk=true;
  else if(screen!=='prepare')returnToTalk=false;
  window.dispatchEvent(new Event('eclaire:open-product'));
  document.body.classList.remove('room-mode');
  overlay.querySelector('dialog')?.close();
  if('speechSynthesis' in window) speechSynthesis.cancel(); speaking=false;
  state.screen=screen; render();
  announce(document.querySelector('h1')?.textContent || '');
}
function updateCount() {
  if(lanternMode()){state.previousCount=state.count;state.count=lights().length;return;}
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
  dialog(viewCopy.urgentTitle,`<p>${format(esc(viewCopy.urgentBody),{call15:'<a href="tel:15">15</a>',call112:'<a href="tel:112">112</a>'})}</p><p>${format(esc(viewCopy.urgentSuicide),{call3114:'<a href="tel:3114">3114</a>'})}</p><div class="emergency-actions"><a class="primary" href="tel:15">${esc(viewCopy.callEmergency)}</a><a class="secondary" href="tel:3114">${esc(viewCopy.callSupport)}</a></div>`, 'urgent-dialog');
}
function runSearch(text: string) {
  const query = text.trim().slice(0,500);
  if (!query) return;
  resetSearch();
  state.searchQuery = query;
  const result = searchStudies(studies, query);
  state.answers.city = result.city;
  state.answers.diagnosis = result.disease === 'unsupported' ? '' : result.disease;
  go('results');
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
    if(reply) reply.innerHTML=`<p>${esc(close()?viewCopy.treatmentClose:viewCopy.treatmentMe)}</p>${action('questions',esc(c.viewQuestions),'general','link-button')}`;
  } else {if(state.screen==='home'){resetSearch();updateCount();go('talk');}const replyNow=document.querySelector('#reply');if(replyNow)replyNow.innerHTML=`<p>${esc(c.otherReply)}</p>`;}
  const activeReply=document.querySelector('#reply');if(activeReply)typeset(activeReply);
  if(reply) reply.scrollIntoView({behavior:reduced()?'instant':'smooth',block:'nearest'});
}
function printSheet(unknownOnly = false) {
  const saved=(unknownOnly||state.questionContext!=='general'?[]:[...state.selected]).map(id=>studies.find(s=>s.id===id)!);
  const questions=doctorQuestions(unknownOnly?'unknown':state.questionContext);
  document.querySelector('#print-sheet')!.innerHTML=`<header><h1>${esc(close()?viewCopy.printTitleClose:viewCopy.printTitleMe)}</h1><p>${esc(state.questionContext==='unknown'?'':sheetContext())}</p><p>${esc(format(viewCopy.printPrepared,{date:new Intl.DateTimeFormat('fr-FR').format(new Date())}))} ${esc(c.printPrivacy)}</p></header><section class="print-questions"><h2>${esc(c.printQuestions)}</h2><ul>${questions.map(q=>`<li>${esc(q)}</li>`).join('')}</ul></section>${saved.length?`<section class="print-next"><h2>${esc(viewCopy.nextStep)}</h2><p>${esc(c.nextBody)}</p>${saved.map(s=>`<h3>${esc(patientText(s.title.text))}</h3><p><strong>${s.id}</strong> · ${statusLabel(s)} · ${s.registryUrl}</p>`).join('')}</section>`:''}${unknownOnly?'':saved.map(s=>`<section><h2>${esc(patientText(s.title.text))}</h2><h3>${esc(c.printSimple)}</h3>${(sectionBy(s,/Pour qui|Qui peut/)?.simple.length ? `<p class="print-summary">${sectionBy(s,/Pour qui|Qui peut/)!.simple.map(p=>esc(readingText(patientText(p.text)))).join(' ')}</p>` : '') || `<p>${esc(c.askTeam)}</p>`}<p>${typeText(s,true)} ${s.placebo?viewCopy.printPlacebo:''}</p><h3>${esc(c.printContact)}</h3>${contactFor(s)?[contactFor(s)!].map(c=>`<p>${esc(c.name)} ${esc(c.role)} · ${esc(c.email)} ${esc(c.phone)}</p>`).join(''):`<p>${esc(ui.seeContacts)} · ${esc(viewCopy.registry)}</p>`}</section>`).join('')}<p>${esc(c.printEligibility)} ${esc(viewCopy.printSnapshot)}</p>${unknownOnly?'':saved.map(s=>`<section class="print-appendix"><h2>${esc(c.printOriginal)} · ${s.id}</h2><div class="print-criteria" lang="en">${esc(s.criteria)}</div></section>`).join('')}`;
  typeset(document.querySelector('#print-sheet')!);
  window.print();
}
document.addEventListener('click', async e=>{
  const button=(e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  const cite=(e.target as HTMLElement).closest<HTMLElement>('[data-cite]');
  if(!button && cite) { const p=citations.get(cite.dataset.cite!); if(p) showCitation(p,cite); return; }
  if(!button) return;
  const a=button.dataset.action, v=button.dataset.value || '';
  if(['start','restart','answer','topic','back'].includes(a||'')){
    if(performance.now()<answerLockedUntil || (e as MouseEvent).detail>1)return;
    answerLockedUntil=performance.now()+500;
  }
  if(a==='search-example') {runSearch(v);return;}
  if(a==='card-source') {toggleCardSource(button);typeset(button);return;}
  if(a==='resume-talk'){go('talk');return;}
  if(a==='explore') {const list=lights();if(list.length)showLight(list[Math.floor(list.length/2)]);return;}
  if(a==='reveal') {revealStudies();return;}
  if(a==='pocket-add') {const from=button.getBoundingClientRect();overlay.querySelector('dialog')?.close();addPocket(v);const target=document.querySelector('.shared-pocket');if(target)fly({x:from.x+from.width/2,y:from.y+from.height/2},elementCenter(target));button.textContent=c.questionAdded;return;}
  if(a==='close') {overlay.querySelector('dialog')?.close();return;}
  if(a==='home') {go('home');return;}
  if(a==='start') {resetSearch();state.answers.who=v==='close'?'close':'me'; state.step=v==='close'?1:0; state.answers.diagnosis='';state.answers.age='';state.answers.city='';state.answers.preference='';updateCount();go('talk');return;}
  if(a==='restart') {resetSearch();updateCount();go('home');return;}
  if(a==='back') {if(state.step>0){state.step--;if(state.step<4)state.answers.city='';if(state.step<3)state.answers.age='';if(state.step<2)state.answers.diagnosis='';updateCount();go('talk');}else go('home');return;}
  if(a==='answer') {
    if(state.busy) return;
    if(v==='unknown' && state.step===1) {state.answers.diagnosis='';questionContext('unknown');go('unknown');return;}
    if(state.step===0) {const who=v==='close'?'close':'me';if(state.answers.who!==who)resetSearch();state.answers.who=who;}
    questionContext('general');
    if(v==='unknown')addPocket((close()?[g.doctorWho,c.unknownCloseQ1,g.ageCheck,c.distanceQ2Close,c.distanceQ3Close]:[g.doctorWho,g.doctorDiagnosis,g.doctorAge,g.doctorCity,g.doctorParticipation])[state.step]);
    if(state.step===1) {
      if(v==='other') {dialog(viewCopy.diseaseQuestion, [...new Set(studies.filter(s=>s.human).map(s=>s.category))].map(x=>action('topic',esc(topicLabels[x]||x),x,'answer')).join(''));return;}
      state.answers.diagnosis=v;
    }
    if(state.step===2) state.answers.age=v==='unknown'?'':v;
    if(state.step===3) state.answers.city=v==='unknown'||v==='other-city'?'':v;
    if(state.step===4) {state.answers.preference=v;go('results');return;}
    questionContext('general');state.step++;
    if(lanternMode()&&state.step===4){addPocket(g.doctorClinical);addPocket(close()?c.unknownCloseQ3:g.doctorCriteria);}
    updateCount();go('talk');return;
  }
  if(a==='topic') {state.answers.diagnosis='topic:'+v;state.step=2;overlay.querySelector('dialog')?.close();updateCount();go('talk');return;}
  if(a==='route') {if(v==='0'){if(state.searchQuery){go('home');return;}state.step=0;updateCount();go('talk');}if(v==='1'&&(state.answers.diagnosis||state.searchQuery)) go('results');if(v==='2'&&state.current)go('study');if(v==='3')go('prepare');return;}
  if(a==='unknown') {state.answers.diagnosis='';questionContext('unknown');go('unknown');return;}
  if(a==='questions') {returnToTalk=state.screen==='talk';questionContext(v||'general');enterQuestions(state,v||'general');go('prepare');return;}
  if(a==='edit') {state.step=1;updateCount();go('talk');return;}
  if(a==='results') {go('results');return;}
  if(a==='library') {go('library');return;}
  if(a==='study') {state.current=v;go('study');return;}
  if(a==='save') {state.selected.has(v)?state.selected.delete(v):state.selected.add(v);button.innerHTML=icon(state.selected.has(v)?'check':'plus')+(state.selected.has(v)?' '+esc(ui.savedStudy):' '+esc(ui.saveStudy));announce(state.selected.has(v)?c.studySaved:c.studyRemoved);return;}
  if(a==='prepare-study') {questionContext('general');state.selected.add(v);state.stamps[0]=true;go('prepare');return;}
  if(a==='open-salle') {location.assign('/salle?restart=1');return;}
  if(a==='prepare') {questionContext('general');go('prepare');return;}
  if(a==='remove-study') {state.selected.delete(v);render(false);return;}
  if(a==='stamp') {const i=Number(v);state.stamps[i]=!state.stamps[i];button.classList.toggle('stamped',state.stamps[i]);button.setAttribute('aria-pressed',String(state.stamps[i]));button.querySelector('.stamp-symbol')!.innerHTML=icon(state.stamps[i]?'check':['book','chat','print','mail'][i]);const done=state.stamps.filter(Boolean).length;document.querySelector('#stamp-count')!.textContent=done+'/4';document.querySelector('#completion')!.classList.toggle('complete',done===4);if(done===4) announce(c.completeTitle);return;}
  if(a==='remove-question') {state.removedQuestions.add(doctorQuestions()[Number(v)]);render(false);return;}
  if(a==='copy') {const message=contactFor(studies.find(s=>s.id===v)!)?c.messageCopied:c.messageCopied.split(':')[0].trim()+'.';try {await navigator.clipboard.writeText(emailText(studies.find(s=>s.id===v)!));button.innerHTML=icon('check')+' '+esc(message);typeset(button);announce(message);}catch {dialog(viewCopy.copy,`<label for="copy-message">${esc(c.copyHelp)}</label><textarea id="copy-message" readonly>${esc(emailText(studies.find(s=>s.id===v)!))}</textarea>`);overlay.querySelector('textarea')?.select();}return;}
  if(a==='print'||a==='print-unknown') {printSheet(a==='print-unknown');return;}
  if(a==='cite') {const p=citations.get(v);if(p) showCitation(p,button);return;}
  if(a==='term') {const entry=glossary[v];const q=close()?`${v} : ${c.glossaryImpactClose}`:/placebo/i.test(v)?g.doctorPlacebo:/random/i.test(v)?g.doctorRandomised:/critères/i.test(v)?g.doctorCriteria:v===g.clinical?g.doctorClinical:`${v} : ${close()?c.glossaryImpactClose:viewCopy.glossaryImpactMe}`;if(entry)dialog(esc(v),`<p>${esc(patientText(entry[0]))}</p><h3>${close()?esc(c.glossaryImpactClose):viewCopy.glossaryImpactMe}</h3><p>${esc(patientText(entry[1]))}</p>${action('pocket-add',esc(g.pocket),q,'primary')}`);return;}
  if(a==='glossary') {dialog(esc(c.glossaryTitle),`<p>${esc(c.glossaryIntro)}</p>`+Object.keys(glossary).sort((a,b)=>a.localeCompare(b,'fr')).map(t=>action('term',esc(t),t,'glossary-item')).join(''));return;}
  if(a==='trust') {const s=current();dialog(s.human?viewCopy.humanReviewedTitle:esc(c.trustTitle),`<p>${s.human?esc(close()?c.humanAuthor:c.humanTrust):esc(c.evidenceBody)}</p><p>${esc(c.trustLimit)}</p><p>${esc(viewCopy.trustSnapshot)}</p><a class="secondary" href="${s.registryUrl}" target="_blank" rel="noopener noreferrer">${esc(ui.seeRegistry)} ${icon('external')}</a>`);return;}
  if(a==='listen') {if(speaking){speechSynthesis.cancel();speaking=false;button.innerHTML=icon('sound')+' '+esc(viewCopy.listen);return;}const s=current();const utterance=new SpeechSynthesisUtterance([patientText(s.title.text),...s.sections.flatMap(x=>sectionLevels(adaptSection(x)).simple.map((p:Phrase)=>p.text))].map(text=>{const cleaned=readingText(text);return /[.!?…]$/.test(cleaned)?cleaned:cleaned+'.';}).join(' '));utterance.lang='fr-FR';utterance.rate=.9;utterance.onend=()=>{speaking=false;button.innerHTML=icon('sound')+' '+esc(viewCopy.listen);};speaking=true;button.innerHTML=icon('sound')+' '+esc(ui.stopListening);speechSynthesis.speak(utterance);return;}
  if(a==='mic') {const w=window as unknown as {SpeechRecognition?:new()=>any;webkitSpeechRecognition?:new()=>any};const Recognition=w.SpeechRecognition||w.webkitSpeechRecognition;if(!Recognition)return;const recognition=new Recognition();recognition.lang='fr-FR';recognition.interimResults=false;recognition.onresult=(event:any)=>{const input=document.querySelector<HTMLInputElement>('#message');if(input){input.value=event.results[0][0].transcript;handleText(input.value);input.value='';}};recognition.onerror=()=>{announce(c.dictationUnavailable);};dialog(esc(ui.dictation),`<p>${esc(c.dictationNotice)}</p>${action('start-mic',esc(ui.beginDictation),'','primary')}`);const micButton=overlay.querySelector('[data-action="start-mic"]');micButton?.addEventListener('click',()=>{overlay.querySelector('dialog')?.close();recognition.start();},{once:true});return;}
  if(a==='intro') {dialog(viewCopy.introTitle,`<p>${esc(c.introBody)}</p><p>${esc(c.introChoice)}</p>`+action('restart',esc(viewCopy.search)+' '+arrow,'','primary'));return;}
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
  if(form.id==='global-search'){runSearch(form.querySelector<HTMLInputElement>('input')!.value);return;}
  if(form.id==='composer'){const input=form.querySelector('input')!;handleText(input.value);input.value='';}
  if(form.id==='question-form'){const input=form.querySelector('input')!;handleText(input.value,true);}
});
document.addEventListener('change',e=>{const el=e.target as HTMLInputElement;if(el.dataset.questionCheck!==undefined){const q=doctorQuestions()[Number(el.dataset.questionCheck)];el.checked?state.checkedQuestions.add(q):state.checkedQuestions.delete(q);}});
document.addEventListener('toggle',e=>{const el=e.target as HTMLDetailsElement;if(el.matches?.('.tile')&&el.open) {state.opened.add(el.id);}},true);
let dataPromise:Promise<void> | undefined;
function loadData() {
  return dataPromise ||= Promise.all([fetch('/studies.json'),fetch('/world.json')]).then(async responses=>{
    if(responses.some(r=>!r.ok))throw Error('data');
    const [product,globe]=await Promise.all(responses.map(r=>r.json()));
    studies=product.studies;world=globe.studies;state.count=world.length;state.previousCount=state.count;
  });
}
export async function renderProductCards(host:HTMLElement,ids:string[],options:{who?:'me'|'close';diagnosis?:string;age?:string;city?:string;questions?:string[]}={}) {
  await loadData();
  state.answers={who:options.who||'me',diagnosis:options.diagnosis||'',age:options.age||'',city:options.city||'',preference:''};
  state.questions=[...new Set(options.questions||[])];
  host.innerHTML=`<div class="study-list">${ids.map(id=>studies.find(s=>s.id===id)).filter((s):s is Study=>!!s).map((s,i)=>studyCard(s,i,false,true)).join('')}</div>${pocketButton()}`;
  typeset(host);
}
if(!/^\/(salle|vote)(?:\/|$)/.test(location.pathname)) {
  app.innerHTML='<div class="loading">'+mark+'<p>'+esc(c.loading)+'</p></div>';
  loadData().then(()=>{
    const params=new URLSearchParams(location.search),id=params.get('study');
    if(id&&studies.some(study=>study.id===id)) {
      state.current=id;state.screen='study';
      state.answers={who:'me',diagnosis:'type2',age:params.get('age')||'',city:params.get('city')||'',preference:''};
    }
    render();
  }).catch(()=>{app.innerHTML='<main class="load-error"><h1>'+esc(c.loadError)+'</h1><button onclick="location.reload()">'+esc(ui.retry)+'</button></main>';});
}
