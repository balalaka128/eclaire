import { cities, ageBands, ageMatch, distance, selectWorldStudies } from './world-rules.mjs';
export { cities, ageBands, ageMatch, distance };
export const normalizeText = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ');
export const openInFrance = s => s.locations.some(l => l.country === 'France' && l.status === 'RECRUITING');
export const ended = s => ['COMPLETED','TERMINATED','WITHDRAWN','SUSPENDED'].includes(s.status);
export function ageNeedsCheck(s, band) {
  if (s.minAge !== null && s.minAge === s.maxAge) return true;
  if (!band || !ageBands[band]) return true;
  const [low, high] = ageBands[band];
  return low < (s.minAge ?? 0) || high > (s.maxAge ?? Infinity);
}
export function diagnosisMatch(s, diagnosis) {
  if (!diagnosis) return true;
  if (explicitDiagnosisExclusions(s.criteria || '').includes(diagnosis)) return false;
  if (diagnosis.startsWith('topic:')) return s.human && s.category === diagnosis.slice(6);
  const conditions = normalizeText(s.conditions.join(' '));
  if (diagnosis === 'type2') {
    if (/(?:type\s*2|t2dm|diabet.{0,20}2)/.test(conditions)) return true;
    const inclusion = normalizeText(s.criteria || '').split(/(?:exclusion|non inclusion) criteria\s*:?/)[0];
    // A different registry topic may still explicitly include a type 2 cohort.
    return /(?:patients? with|diagnosed with|(?:a )?diagnosis of)\s+(?:type\s*2 diabetes|t2d(?:m)?\b)/.test(inclusion);
  }
  if (diagnosis === 'type1') return /(?:type\s*1|t1dm|diabet.{0,20}1)/.test(conditions);
  return false;
}
// Only unconditional, explicit diagnosis exclusions; qualified exclusions stay with the study team.
export function explicitDiagnosisExclusions(criteria) {
  const exclusion = (normalizeText(criteria).split(/exclusion criteria\s*:?/)[1] || '').split(/\ninclusion criteria\s*:?/)[0];
  const found = new Set();
  for (const raw of exclusion.split('\n')) {
    const line = raw.trim().replace(/^(?:\*|[-•]|\d+[.)])\s*/, '');
    const direct = line.match(/^(?:patient )?(?:(?:already diagnosed with|diagnosis of|history(?: or presence)? of|presence of|a diagnosis of) )?type ([12]) diabetes(?: mellitus)?\.?$/);
    if (direct) found.add('type'+direct[1]);
    if (/^history of type 1 (?:or type 2 diabetes mellitus|diabetes mellitus \(t1dm\) or t2dm)[,.]/.test(line)) {found.add('type1');found.add('type2');}
    if (/^any type of diabetes other than type 2 diabetes/.test(line)) found.add('type1');
  }
  return [...found];
}
export function enterQuestions(state, context = 'general') {
  state.questionContext = context;
  state.screen = 'prepare';
  return state;
}
export function questionList(standard = [], selected = [], added = [], removed = []) {
  return [...new Set([...standard,...selected,...added].map(x=>x.trim()).filter(Boolean))].filter(x=>!removed.includes(x));
}
export function phaseKey(code) {
  return ({EARLY_PHASE1:'phase précoce 1',PHASE1:'phase 1',PHASE2:'phase 2',PHASE3:'phase 3',PHASE4:'phase 4'})[code] || null;
}
export function nearest(s, city, recruiting = true) {
  return s.locations.filter(l => l.country === 'France' && (!recruiting || l.status === 'RECRUITING')).map(l => ({ ...l, km: distance(cities[city], l.point) })).sort((a,b) => a.km - b.km)[0] || null;
}
export function findStudies(studies, answers, mode = 'open') {
  if (mode === 'open' && answers.diagnosis === 'type2') {
    return selectWorldStudies(studies.filter(s => s.world && !ended(s)), answers);
  }
  const list = studies.filter(s => !ended(s) && (mode === 'open' ? openInFrance(s) : !openInFrance(s)))
    .filter(s => diagnosisMatch(s, answers.diagnosis) && ageMatch(s, answers.age))
    .filter(s => answers.preference !== 'observe' || s.type === 'OBSERVATIONAL')
    .sort((a,b) => (nearest(a,answers.city)?.km ?? Infinity) - (nearest(b,answers.city)?.km ?? Infinity));
  if (mode === 'open' && answers.preference === 'near' && answers.city) {
    const local = list.filter(s => (nearest(s, answers.city)?.km ?? Infinity) <= 150);
    if (local.length) return local;
  }
  return list;
}
export function classifyText(text) {
  const v = normalizeText(text);
  if (/suicid|mourir|en finir|tuer|me faire du mal|automutil|insupportable|douleur.{0,20}(forte|intense|poitrine)|forte.{0,15}douleur|malaise|(?:ne |n ?)?respire plus|(?:mal|difficulte).{0,15}respir|(?:n ?arrive|peux) (?:pas|plus) (?:a )?respir|etouffe|saignement.{0,15}(abondant|important)/.test(v)) return 'urgent';
  if (/arret|chang|\bdose\b|medicament|traitement|insuline/.test(v)) return 'treatment';
  return 'other';
}
