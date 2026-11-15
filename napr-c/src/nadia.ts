import './style.css';
import './poisk.css';
import './nadia.css';
import './nadia-home.css';
import { mountHomeMotion } from './nadia-home';
import { icon, mark } from './icons';
import approved from './copy.json';
import copy from './nadia-copy.json';
import { searchNadiaAsync } from './nadia-search.mjs';

interface NadiaStudy {
  nct_id: string;
  title_patient: string;
  summary: string;
  explain: string;
  who: string;
  participation: string;
  participation_steps: string[];
  where_text: string;
  why: string;
  ask_doctor: string[];
  results: { short: string; detailed: string };
  studyType: 'INTERVENTIONAL' | 'OBSERVATIONAL';
  overallStatus: 'COMPLETED' | 'TERMINATED';
  conditions: string[];
}

const app = document.querySelector<HTMLDivElement>('#app')!;
const overlay = document.querySelector<HTMLDivElement>('#overlay')!;
const esc = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
// Interface copy only. Nadia's source values always use esc/verbatim directly.
const interfaceText = (value: string) => esc(value
  .replace(/«[ \t\u00a0\u202f]*/g, '«\u00a0')
  .replace(/[ \t\u00a0\u202f]*»/g, '\u00a0»')
  .replace(/[ \t\u00a0\u202f]+(?=[:;?!])/g, '\u00a0'));
// Keep French punctuation with its preceding word using markup, not substituted spaces.
function verbatim(text: string) {
  let html = '', end = 0;
  for (const match of text.matchAll(/\S+[ \t\u00a0\u202f]+[:;?!»]/gu)) {
    html += esc(text.slice(end, match.index)) + `<span class="nadia-keep">${esc(match[0])}</span>`;
    end = match.index! + match[0].length;
  }
  return html + esc(text.slice(end));
}
const status = (s: NadiaStudy) => s.overallStatus === 'TERMINATED' ? copy.terminated : copy.completed;
const studyLabel = (id: string) => copy.study.replace('{id}', id);
const studyRoute = (id: string) => `#etude/${id}`;
// Queries are held only in this tab's memory, never in URLs or browser storage.
const searches = new Map<string, { query: string; results: NadiaStudy[] }>();
let searchNumber = 0;
let studies: NadiaStudy[] = [];
let lastResults = '#etudes';
let currentId = '';
let lastQuery = '';
let unmountHomeMotion: (() => void) | undefined;

function header() {
  const c = approved.copy, v = approved.interface;
  return `<a class="skip-link" href="#main">${interfaceText(v.skipContent)}</a><header class="header"><button class="brand" data-navigate="#" aria-label="${interfaceText(v.homeAria)}">${mark}<span>${interfaceText(v.brand)}<span class="brand-period">.</span></span></button><span class="header-note">${interfaceText(c.brandNote)}</span><a class="header-salle" href="/salle?restart=1" aria-label="${interfaceText(c.salleStart)}"><span>${interfaceText(c.salleStart)}</span>${icon('arrow')}</a><button type="button" class="header-about" data-about aria-label="${interfaceText(v.aboutAria)}">${icon('book')}</button></header>`;
}

function steps(stage: number) {
  return `<nav class="route" aria-label="${interfaceText(approved.interface.routeAria)}">${approved.copy.routeLabels.map((label, i) => {
    const href = i === 0 ? '#' : i === 1 ? lastResults : studyRoute(currentId);
    return `<button type="button" ${i === 3 || i === 2 && !currentId ? 'disabled' : `data-navigate="${esc(href)}"`} ${i === stage ? 'class="active" aria-current="step"' : ''}><span class="route-dot"><span></span></span><span>${esc(label)}</span></button>`;
  }).join('')}</nav>`;
}

function card(s: NadiaStudy, index: number) {
  return `<a class="nadia-card ${index % 2 ? 'lavender' : 'sage'}" href="${studyRoute(s.nct_id)}" data-study="${s.nct_id}" aria-labelledby="card-${s.nct_id}">
    <div class="nadia-card-layout"><div class="nadia-card-copy">
    <span class="type-label">${icon(s.studyType === 'OBSERVATIONAL' ? 'leaf' : 'study')}${esc(s.studyType === 'OBSERVATIONAL' ? copy.observation : copy.treatment)}</span>
    <h3 id="card-${s.nct_id}">${verbatim(s.title_patient)}</h3>
    <p class="nadia-summary">${esc(s.summary)}</p>
    </div><div class="nadia-card-meta">
    <dl class="nadia-card-fields"><div><dt>${interfaceText(copy.theme)}</dt><dd>${esc(s.title_patient.split(' : ')[0])}</dd></div></dl>
    <span class="nadia-status">${esc(status(s))}</span>
    <div class="nadia-card-bottom"><span>${esc(studyLabel(s.nct_id))}</span><span class="card-open" aria-hidden="true">${icon('arrow')}</span></div>
    </div></div>
  </a>`;
}

function home() {
  const previews = ['NCT00377858', 'NCT03559257'].map(id => studies.find(s => s.nct_id === id)!);
  return `<section class="nadia-search-block">
    <div class="cover ochre search-cover nadia-cover">
      <div class="nadia-search-intro">
      <span class="search-badge">${icon('spark')}${interfaceText(approved.search.searchBadge)}<sup aria-hidden="true">*</sup></span>
      <h1>${interfaceText(copy.title)}</h1><p class="nadia-subtitle">${interfaceText(copy.subtitle)}</p>
      </div><div class="nadia-search-actions">
      <form id="global-search" class="global-search" role="search">
        <label class="sr-only" for="search-query">${interfaceText(copy.title)}</label>
        <div class="nadia-search-field"><input id="search-query" name="q" type="search" value="${esc(lastQuery)}" placeholder="${interfaceText(copy.placeholder)}" aria-describedby="search-placeholder search-note search-disclaimer" maxlength="500" autocomplete="off"></div>
        <span id="search-placeholder" class="sr-only">${interfaceText(copy.placeholder)}</span>
        <button type="submit" class="primary" aria-label="${interfaceText(copy.searchAria)}" aria-busy="false"><span class="nadia-search-label">${interfaceText(copy.search)}</span><span class="nadia-search-spinner" aria-hidden="true"></span></button>
      </form>
      <div class="nadia-help"><a href="#etudes/diagnostic">${interfaceText(copy.unknown)}</a><span aria-hidden="true">·</span><a href="#etudes/proche">${interfaceText(copy.relative)}</a></div>
      </div>
    </div>
    <div class="nadia-notes"><p id="search-note">${icon('shield')}<span>${interfaceText(copy.privacy)}</span></p><p id="search-disclaimer">${interfaceText(copy.disclaimer)}</p></div>
  </section>
  <section class="nadia-examples"><div class="nadia-examples-heading"><div><span class="eyebrow">${interfaceText(copy.examples)}</span><h2>${interfaceText(copy.exampleTitle)}</h2></div><p>${interfaceText(copy.translation)}</p></div><div class="nadia-grid">${previews.map(card).join('')}</div><a class="link-button" href="#etudes">${interfaceText(copy.other)}</a></section>`;
}

function listing(hash: string) {
  const search = searches.get(hash);
  const query = search?.query;
  const list = search?.results ?? studies;
  const intro = hash === '#etudes/diagnostic' ? copy.unknownIntro : hash === '#etudes/proche' ? copy.relativeIntro : '';
  const title = query === undefined ? copy.all : copy.results.replace('{q}', query);
  return `<header class="nadia-results-header"><h1>${interfaceText(title)}</h1>${intro ? `<p class="nadia-list-intro">${esc(intro)}</p>` : ''}${query !== undefined ? `<p role="status">${esc((list.length === 1 ? copy.countOne : copy.countMany).replace('{n}', String(list.length)))}</p>` : ''}</header>
    ${list.length ? `<div class="nadia-grid nadia-list">${list.map(card).join('')}</div>` : `<div class="nadia-empty"><p>${interfaceText(copy.empty)}</p><button type="button" class="primary" data-navigate="#etudes">${interfaceText(copy.seeAll)}</button></div>`}`;
}

function study(s: NadiaStudy) {
  const prose = (field: 'summary' | 'explain' | 'why' | 'who' | 'participation' | 'where_text') => `<section class="nadia-section"><h2>${interfaceText(copy.sections[field])}</h2><p data-nadia="${field}">${esc(s[field])}</p></section>`;
  const list = (field: 'participation_steps' | 'ask_doctor', tag: 'ol' | 'ul') => `<section class="nadia-section"><h2>${interfaceText(copy.sections[field])}</h2><${tag} data-nadia="${field}">${s[field].map(item => `<li>${esc(item)}</li>`).join('')}</${tag}></section>`;
  const returnHash = typeof history.state?.returnHash === 'string' ? history.state.returnHash : lastResults;
  return `<article class="nadia-study"><header class="nadia-study-header"><h1 data-nadia="title_patient">${verbatim(s.title_patient)}</h1><div class="nadia-study-meta"><span data-nadia="nct_id">${esc(studyLabel(s.nct_id))}</span><span class="nadia-status">${esc(status(s))}</span></div></header>
    ${prose('summary')}
    <section class="nadia-section nadia-results"><h2>${interfaceText(copy.sections.short)}</h2><p data-nadia="results.short">${esc(s.results.short)}</p></section>
    <section class="nadia-section"><h2>${interfaceText(copy.sections.detailed)}</h2><button type="button" class="link-button nadia-disclosure" data-toggle-results aria-expanded="false" aria-controls="full-results">${interfaceText(copy.readResults)}</button><div id="full-results" data-nadia="results.detailed" hidden>${s.results.detailed.split('\n').map(text => `<p>${esc(text)}</p>`).join('')}</div></section>
    ${prose('explain')}${prose('why')}${prose('who')}${prose('participation')}${list('participation_steps', 'ol')}${prose('where_text')}${list('ask_doctor', 'ul')}
    <a href="${esc(returnHash)}" class="link-button nadia-return">${interfaceText(copy.back)}</a></article>`;
}

function render(focus = true) {
  unmountHomeMotion?.();
  unmountHomeMotion = undefined;
  const hash = location.hash || '#';
  let screen = 'home', stage = 0, content: string;
  const match = /^#etude\/(NCT\d+)$/.exec(hash);
  const selected = match && studies.find(s => s.nct_id === match[1]);
  if (selected) {
    currentId = selected.nct_id;
    screen = 'study'; stage = 2; content = study(selected);
  } else if (hash.startsWith('#etudes') || hash.startsWith('#recherche/')) {
    lastResults = hash;
    screen = searches.has(hash) ? 'results' : 'library'; stage = 1; content = listing(hash);
  } else content = home();
  overlay.querySelector('dialog')?.close();
  app.innerHTML = `${header()}${steps(stage)}<main id="main" tabindex="-1" class="screen ${screen}">${content}</main>`;
  if (screen === 'home') unmountHomeMotion = mountHomeMotion(app);
  const title = app.querySelector('h1')!.textContent!;
  document.title = `${title} · ${approved.interface.brand}`;
  document.querySelector('#announcer')!.textContent = title;
  if (focus) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    app.querySelector<HTMLElement>('main')!.focus({ preventScroll: true });
  }
}

function navigate(hash: string) {
  history.pushState({ returnHash: lastResults }, '', hash);
  render();
}

function about() {
  const c = approved.copy;
  overlay.innerHTML = `<dialog class="dialog" aria-labelledby="dialog-title"><div class="dialog-head"><span class="eyebrow">${interfaceText(c.dialogEyebrow)}</span><button class="icon-button dialog-close" data-close aria-label="${interfaceText(approved.controls.close)}">${icon('close')}</button></div><h2 id="dialog-title">${interfaceText(c.aboutTitle)}</h2><div class="dialog-content">${[c.aboutBody, c.memoryBody, c.preparedBody, c.dataBody].map(text => `<p>${interfaceText(text)}</p>`).join('')}</div></dialog>`;
  const modal = overlay.querySelector('dialog')!;
  modal.showModal();
  modal.querySelector('[data-close]')!.addEventListener('click', () => modal.close());
  modal.addEventListener('click', event => {
    const rect = modal.getBoundingClientRect();
    if (event.target === modal && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) modal.close();
  });
}

async function start() {
  const params = new URLSearchParams(location.search);
  if (params.has('legacy')) { await import('./main'); return; }
  const response = await fetch('/studies.json');
  if (!response.ok) throw Error('Study data unavailable');
  studies = (await response.json()).studies;
  const requestedId = params.get('study');
  // Links from the existing room/voting journey still open their original cards.
  if (requestedId && !studies.some(s => s.nct_id === requestedId)) { await import('./main'); return; }
  if (requestedId) history.replaceState(null, '', `/${studyRoute(requestedId)}`);
  app.classList.add('nadia-app');
  app.addEventListener('submit', async event => {
    const form = event.target as HTMLFormElement;
    if (form.id !== 'global-search') return;
    event.preventDefault();
    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    if (button.disabled) return;
    const query = form.querySelector('input')!.value.trim();
    lastQuery = query;
    if (!query) { navigate('#etudes'); return; }
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    document.querySelector('#announcer')!.textContent = copy.searching;
    try {
      const results = await searchNadiaAsync(studies, query);
      // A navigation replaces the form; an old response must not reopen results.
      if (!form.isConnected) return;
      const hash = `#recherche/${++searchNumber}`;
      searches.set(hash, { query, results });
      navigate(hash);
    } finally {
      button.disabled = false;
      button.setAttribute('aria-busy', 'false');
      if (form.isConnected) document.querySelector('#announcer')!.textContent = '';
    }
  });
  app.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const el = (event.target as HTMLElement).closest<HTMLElement>('a, button');
    if (!el) return;
    const href = el.getAttribute('href');
    if (href === '#main') {
      event.preventDefault(); app.querySelector<HTMLElement>('main')!.focus(); return;
    }
    const hash = el.dataset.navigate ?? (href?.startsWith('#') ? href : undefined);
    if (hash !== undefined) { event.preventDefault(); navigate(hash); return; }
    if (el.hasAttribute('data-about')) { about(); return; }
    if (el.hasAttribute('data-toggle-results')) {
      const content = document.querySelector<HTMLElement>('#full-results')!;
      content.hidden = !content.hidden;
      el.setAttribute('aria-expanded', String(!content.hidden));
      el.textContent = content.hidden ? copy.readResults : copy.hide;
    }
  });
  window.addEventListener('popstate', () => render());
  render(false);
}

app.innerHTML = `<div class="loading">${mark}<p>${interfaceText(approved.copy.loading)}</p></div>`;
start().catch(error => {
  console.error(error);
  app.innerHTML = `<main class="load-error"><h1>${interfaceText(approved.copy.loadError)}</h1><button type="button">${interfaceText(approved.controls.retry)}</button></main>`;
  app.querySelector('button')!.addEventListener('click', () => location.reload());
});
