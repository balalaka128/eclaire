import { cities, distance } from './world-rules.mjs';
import { diagnosisMatch, ended, openInFrance } from './rules.mjs';

// Shared by the build and browser: no runtime dependency or remote service.
export const searchCities = { ...cities, Nice: [43.7102, 7.262], Rennes: [48.1173, -1.6778], 'Clermont-Ferrand': [45.7772, 3.087], Rouen: [49.4432, 1.0993] };
export const normalizeSearch = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const stem = word => word.length > 4 ? word.replace(/(?:es|s|x)$/, '') : word;
const stop = new Set('a au aux avec ce ces de des du en et est je j ai le la les l un une pour par sur se ses son sa dans d me mon ma mes pres chez habite vis vivre nouveau nouvelle nouveaux nouvelles cherche recherche etude etudes type 1 2'.split(' ').map(stem));
const synonyms = [
  ['diabete', 'diabetes', 'diabetic', 'sucre', 'glycemie', 'glycemique', 'insuline', 'insulin', 't2d', 't2dm'],
  ['endometriose', 'endometriosis', 'fertilite', 'fertility', 'infertilite', 'infertility'],
  ['medicament', 'medication', 'drug', 'comprime', 'pilule', 'piqure', 'injection', 'injectable', 'biological'],
  ['traitement', 'treatment', 'therapie', 'therapy'],
  ['operation', 'operer', 'chirurgie', 'surgery', 'surgical'],
  ['douleur', 'douloureux', 'douloureuse', 'pain'],
  ['observation', 'observer', 'observational', 'suivi'],
];
const aliases = new Map(synonyms.flatMap(group => group.map(word => [stem(word), stem(group[0])])));
const tokens = text => normalizeSearch(text).split(' ').map(stem).filter(w => w.length > 1 && !stop.has(w)).map(w => aliases.get(w) || w);

export function searchableStudy(study) {
  const title = study.title?.text?.trim();
  if (!title || /^NCT\d+$/i.test(title) || !study.summary?.text?.trim()) return false;
  return !study.human && (study.disease === 'endometriosis' || study.disease === 'type2' && diagnosisMatch(study, 'type2'));
}

export function buildSearchDocument(study, interventions = []) {
  const frequencies = Object.create(null);
  const fields = [
    [study.title.text, 4], [study.summary?.text || '', 3], [study.category, 2],
    [study.conditions.join(' '), 2], [study.tested?.text || '', 3],
    [study.sections.flatMap(s => [...s.simple, ...s.detailed]).map(p => p.text).join(' '), 1],
    [interventions.map(i => [i.type, i.name, i.description, ...(i.otherNames || [])].filter(Boolean).join(' ')).join(' '), 2],
  ];
  for (const [text, weight] of fields) for (const word of tokens(text)) frequencies[word] = (frequencies[word] || 0) + weight;
  return {
    terms: frequencies, length: Object.values(frequencies).reduce((a,b) => a+b, 0),
    drug: interventions.some(i => ['DRUG', 'BIOLOGICAL'].includes(i.type)),
    surgery: interventions.some(i => i.type === 'PROCEDURE') && /operat|chirurg|surg/.test(normalizeSearch(fields.map(f => f[0]).join(' '))),
  };
}

export function parseSearch(query) {
  const normalized = normalizeSearch(query);
  const city = Object.keys(searchCities).sort((a,b) => b.length-a.length).find(city => (` ${normalized} `).includes(` ${normalizeSearch(city)} `)) || '';
  const disease = /\b(?:type 1|t1d|t1dm)\b/.test(normalized) ? 'unsupported'
    : /\b(?:endometriose|endometriosis|regles douloureuses|douleurs pelviennes|fertilite|infertilite)\b/.test(normalized) ? 'endometriosis'
    : /\b(?:diabet\w*|sucre|glycem\w*|insulin\w*|t2d|t2dm)\b/.test(normalized) ? 'type2' : '';
  const terms = [...new Set(tokens(city ? normalized.replace(normalizeSearch(city), '') : normalized))];
  return { city, disease, terms, drug: terms.includes(stem('medicament')), surgery: terms.includes(stem('operation')), treatment: terms.includes(stem('traitement')) };
}

// Nearest recruiting centre; for closed studies use the closest known French centre.
// An unknown city/coordinate never produces a made-up distance.
export function searchPlace(study, city) {
  const french = study.locations.filter(l => l.country === 'France');
  const recruiting = french.filter(l => l.status === 'RECRUITING');
  const candidates = !ended(study) && recruiting.length ? recruiting : french;
  return candidates.map(l => ({ ...l, km: distance(searchCities[city], l.point) })).sort((a,b) => a.km-b.km)[0] || null;
}

export function searchStudies(studies, query) {
  const parsed = parseSearch(query);
  const corpus = studies.filter(searchableStudy);
  if (!query.trim() || parsed.disease === 'unsupported' || (!parsed.terms.length && !parsed.city && !parsed.disease)) return { ...parsed, studies: [] };
  const indexed = corpus.map(study => ({ study, index: study.search || buildSearchDocument(study) }));
  const average = indexed.reduce((n,s) => n+s.index.length, 0) / (indexed.length || 1) || 1;
  const idf = Object.fromEntries(parsed.terms.map(term => {
    const frequency = indexed.filter(s => s.index.terms[term]).length;
    return [term, Math.log(1+(indexed.length-frequency+0.5)/(frequency+0.5))];
  }));
  const ranked = indexed.filter(({study}) => !parsed.disease || study.disease === parsed.disease).map(({study, index}) => {
    const score = parsed.terms.reduce((sum, term) => {
      const tf = index.terms[term] || 0;
      return sum + idf[term] * tf * 2.2 / (tf + 1.2*(0.25+0.75*index.length/average));
    }, 0);
    const interventional = study.type === 'INTERVENTIONAL';
    const intent = parsed.drug ? (interventional && index.drug ? 3 : interventional ? 1 : 0)
      : parsed.surgery ? (interventional && index.surgery ? 3 : interventional ? 1 : 0)
      : parsed.treatment ? (interventional ? 1 : 0) : 0;
    return { study, score, intent, recruiting: Number(openInFrance(study) && !ended(study)), km: searchPlace(study, parsed.city)?.km ?? Infinity };
  }).filter(item => item.score > 0 || parsed.disease || parsed.city && !parsed.terms.length);
  ranked.sort((a,b) => b.recruiting-a.recruiting
    || (parsed.city ? a.km-b.km : 0)
    || b.intent-a.intent || b.score-a.score || a.study.id.localeCompare(b.study.id));
  return { ...parsed, studies: ranked.map(item => item.study) };
}
