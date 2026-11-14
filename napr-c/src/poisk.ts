import approvedCopy from './copy.json';
import { sourceLabel } from './source-labels.mjs';
import { diagnosisMatch, ended, openInFrance } from './rules.mjs';
import type { Phrase, Study } from './types';
export { searchStudies, searchableStudy, searchPlace } from './search-index.mjs';
const copy = approvedCopy.search;
const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

export function searchHome(_count: number, query = '') {
  return `<div class="cover ochre search-cover"><span class="eyebrow">${esc(approvedCopy.copy.homeEyebrow)}</span><h1>${esc(copy.searchTitle)}</h1>
    <span class="search-badge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/></svg>${esc(copy.searchBadge)}<sup aria-hidden="true">*</sup></span>
    <form id="global-search" class="global-search" role="search">
      <label class="sr-only" for="search-query">${esc(copy.searchTitle)}</label>
      <input id="search-query" name="q" type="search" value="${esc(query)}" placeholder="${esc(copy.searchPlaceholder)}" aria-describedby="search-note search-disclaimer" maxlength="500" autocomplete="off" required>
      <button type="submit" class="primary" aria-label="${esc(copy.searchButtonAria)}">${esc(copy.searchButton)}</button>
    </form>
    <div class="search-examples">${copy.searchExamples.map(q => `<button type="button" data-action="search-example" data-value="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <div class="search-notes"><p id="search-note" class="search-note">${esc(copy.searchNote)}</p>
    <p id="search-disclaimer" class="search-disclaimer">${esc(copy.searchDisclaimer)}</p></div></div>`;
}

function cardPhrase(phrase: Phrase | null | undefined, id: string, kind: string) {
  if (!phrase) return '';
  const controls = `source-${id}-${kind}`;
  return `<div class="card-phrase card-${kind}"><p>${esc(phrase.text)}</p>${phrase.original.length ? `<button type="button" class="card-source" data-action="card-source" aria-expanded="false" aria-controls="${controls}">${esc(copy.sourceButton)}</button>
    <div class="card-evidence" id="${controls}" hidden><p class="source-note">${esc(copy.sourceNote)}</p>${phrase.original.map(q => `<p class="source-label">${esc(sourceLabel(q.source_path, approvedCopy.sourceLabels))}</p><blockquote lang="en">${esc(q.quote)}</blockquote>`).join('')}</div>` : ''}</div>`;
}

export function cardStatus(study: Study) {
  if (ended(study)) return copy.statusClosed;
  if (openInFrance(study)) return copy.statusRecruiting;
  if (study.locations.some(l => l.status === 'NOT_YET_RECRUITING')) return copy.statusNotYet;
  // Do not turn missing/unknown centre information into a claim that recruitment closed.
  if (!study.locations.length) return approvedCopy.copy.noCenterStatus;
  if (study.locations.some(l => !l.status || l.status === 'UNKNOWN')) return approvedCopy.copy.askTeam;
  return copy.statusClosed;
}

export function cardDetails(study: Study, index: number) {
  const disease = study.disease === 'endometriosis' ? copy.diseaseEndometriosis : diagnosisMatch(study, 'type2') ? copy.diseaseType2 : study.category;
  const id = `${study.id}-${index}`;
  return `${cardPhrase(study.summary, id, 'summary')}
    <dl class="card-fields"><div><dt>${esc(copy.fieldDisease)}</dt><dd>${esc(disease)}</dd></div>
    ${study.tested ? `<div><dt>${esc(study.type === 'OBSERVATIONAL' ? copy.fieldTestedObservation : copy.fieldTestedTreatment)}</dt><dd>${cardPhrase(study.tested, id, 'tested')}</dd></div>` : ''}
    <div><dt>${esc(copy.fieldStatus)}</dt><dd class="card-status">${esc(cardStatus(study))}</dd></div></dl>`;
}

export function toggleCardSource(button: HTMLElement) {
  const panel = document.getElementById(button.getAttribute('aria-controls') || '');
  if (!panel) return;
  const expanded = button.getAttribute('aria-expanded') === 'true';
  panel.hidden = expanded;
  button.setAttribute('aria-expanded', String(!expanded));
  button.textContent = expanded ? copy.sourceButton : copy.sourceHide;
}
