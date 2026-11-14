export const cities = {
  Paris: [48.8566, 2.3522], Lyon: [45.764, 4.8357], Marseille: [43.2965, 5.3698],
  Toulouse: [43.6047, 1.4442], Lille: [50.6292, 3.0573], Bordeaux: [44.8378, -.5792],
  Nantes: [47.2184, -1.5536], Strasbourg: [48.5734, 7.7521], Montpellier: [43.6108, 3.8767], Brest: [48.3904, -4.4861],
};
export const ageBands = { '18–39': [18, 39], '40–54': [40, 54], '55–64': [55, 64], '65–74': [65, 74], '75 et plus': [75, 130] };
export const normalizeText = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ');
export const openInFrance = s => s.locations.some(l => l.country === 'France' && l.status === 'RECRUITING');
export const ended = s => ['COMPLETED','TERMINATED','WITHDRAWN','SUSPENDED'].includes(s.status);
export function ageMatch(s, band) {
  if (s.maxAge !== null && (s.maxAge < 18 || (s.maxAge === 18 && s.minAge !== s.maxAge))) return false;
  if (s.minAge !== null && s.minAge === s.maxAge) return true;
  if (!band || !ageBands[band]) return true;
  const [low, high] = ageBands[band];
  return high >= (s.minAge ?? 0) && low <= (s.maxAge ?? Infinity);
}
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
  if (diagnosis === 'type2') return /(?:type\s*2|t2dm|diabet.{0,20}2)/.test(conditions);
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
export function distance(a, b) {
  if (!a || !b) return Infinity;
  const rad = n => n * Math.PI / 180;
  const dlat = rad(b.lat - a[0]), dlon = rad(b.lon - a[1]);
  const h = Math.sin(dlat/2)**2 + Math.cos(rad(a[0])) * Math.cos(rad(b.lat)) * Math.sin(dlon/2)**2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1-h));
}
export function nearest(s, city, recruiting = true) {
  return s.locations.filter(l => l.country === 'France' && (!recruiting || l.status === 'RECRUITING')).map(l => ({ ...l, km: distance(cities[city], l.point) })).sort((a,b) => a.km - b.km)[0] || null;
}
export function findStudies(studies, answers, mode = 'open') {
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
  if (/suicid|mourir|en finir|tuer|me faire du mal|automutil|insupportable|douleur.{0,20}(forte|intense|poitrine)|forte.{0,15}douleur|malaise|(?:ne |n ?)?respire plus|(?:mal|difficulte).{0,15}respir|(?:n ?arrive|peux) plus a respir|etouffe|saignement.{0,15}(abondant|important)/.test(v)) return 'urgent';
  if (/arret|chang|\bdose\b|medicament|traitement|insuline/.test(v)) return 'treatment';
  return 'other';
}
