import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import vm from 'node:vm';
import approvedCopy from '../src/copy.json' with { type: 'json' };
import { buildSearchDocument } from '../src/search-index.mjs';
import { diagnosisMatch, explicitDiagnosisExclusions, ended } from '../src/rules.mjs';
import { nearestWorld, selectWorldStudies } from '../src/world-rules.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, '../data');
const simpleSource = join(source, 'pereskazy-prostoy');
const worldSource = join(source, 'igra');
const snapshot = '2026-11-14';
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const optional = async path => {
  try { return await read(path); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
};
const isValid = p => p?.status === 'validated' && typeof p.display_text === 'string' && p.display_text.trim();
const phrase = p => ({ text: p.display_text, original: p.original || [] });
const valid = list => (list || []).filter(isValid).map(phrase);
const age = value => {
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return null;
  return /month/i.test(value) ? n / 12 : /week/i.test(value) ? n / 52.1775 : /day/i.test(value) ? n / 365.25 : n;
};

function normalize(registry, content, human = false, disease = 'type2') {
  const p = registry.protocolSection;
  const d = p.designModule || {};
  const e = p.eligibilityModule || {};
  const loc = p.contactsLocationsModule || {};
  const id = p.identificationModule.nctId;
  const sections = human ? content.sections.map(s => ({
    heading: s.heading,
    simple: [{ text: s.body.split('\n\n')[0], original: [] }],
    detailed: s.body.split('\n\n').slice(1).map(text => ({ text, original: [] })),
    fullText: s.body,
  })) : content.sections.map(s => ({ heading: s.heading, simple: valid(s.simple), detailed: valid(s.detailed) }));
  const fr = (loc.locations || []).filter(l => l.country === 'France');
  const contacts = [...fr.filter(l => l.status === 'RECRUITING').flatMap(l => l.contacts || []), ...(loc.centralContacts || [])];
  const allPhrases = human ? [] : [content.title, content.summary, ...content.sections.flatMap(s => [...(s.simple || []), ...(s.detailed || [])])].filter(Boolean);
  const candidates = human ? [] : content.sections.flatMap(s => [...(s.simple || []), ...(s.detailed || [])])
    .filter(p => isValid(p) && p.display_text !== content.summary?.display_text);
  const simplePhrases = new Set(human ? [] : content.sections.flatMap(s => s.simple || []));
  const activityScore = p => {
    const text = p.display_text;
    return (simplePhrases.has(p) ? 4 : 0)
      + (/compar|test|observ|mesur|prélèv|questionnaire|reçoit|reçoivent|prennent|collect|recueil/i.test(text) ? 3 : 0)
      + (!/^(?:Il |Elle |Ils |Elles |Ce |Cette maladie|Son |Ses )/.test(text) ? 2 : 0)
      + (text.length <= 220 ? 1 : 0)
      - (/tirage au sort|un seul groupe|l'autre groupe/i.test(text) ? 4 : 0)
      - (/[?]|espèr|pourrait|peut aider/i.test(text) ? 6 : 0);
  };
  const words = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // Generic registry labels (especially placebo) must not outrank the actual intervention.
  const generic = new Set('the and with without for study intervention standard usual care control placebo observational other device treatment therapy group'.split(' '));
  const interventionNames = (p.armsInterventionsModule?.interventions || []).map(i => words(i.name));
  const nameTerms = [...new Set(interventionNames.flatMap(name => {
    const notable = name.split(' ').filter(word => word.length >= 4 && !generic.has(word));
    return notable.length || /[a-z].*\d|\d.*[a-z]/.test(name) ? [name, ...notable] : [];
  }))];
  const mentionsIntervention = candidate => {
    const text = ` ${words(candidate.display_text)} `;
    return nameTerms.some(name => text.includes(` ${name} `));
  };
  const groupsOnly = candidate => {
    const text = words(candidate.display_text);
    const grouping = /\bgroupes?\b|tirage au sort|randomis|reparti|compar.*(?:femmes|personnes|patients|participantes)|soins (?:habituels|conventionnels)/.test(text);
    // A group sentence can still describe a concrete intervention or sample collection.
    const concrete = /inject|comprime|gelule|chirurg|operat|ablation|prelev|echantillon|analys|questionnaire|infirmier|atelier|bilan|\bappels?\b|application|capteur|pompe|casque|electri|courant|stimulation|respiration|gestes manuels|\bkit\b/.test(text);
    return grouping && !mentionsIntervention(candidate) && !concrete;
  };
  const tested = candidates.filter(candidate => candidate.original?.some(q => q.quote && q.source_path?.includes('armsInterventionsModule')))
    .filter(candidate => !groupsOnly(candidate))
    .sort((a,b) => Number(mentionsIntervention(b))-Number(mentionsIntervention(a)) || activityScore(b)-activityScore(a))[0];
  const study = {
    id, human, disease: human ? null : disease, ...(tested ? { tested: phrase(tested) } : {}), category: human ? content.category : disease === 'endometriosis' ? approvedCopy.search.diseaseEndometriosis : 'Diabète',
    title: human ? { text: content.title, original: [] } : isValid(content.title) ? phrase(content.title) : { text: id, original: [] },
    summary: human ? { text: content.summary, original: [] } : isValid(content.summary) ? phrase(content.summary) : null,
    sections, type: d.studyType || '', purpose: d.designInfo?.primaryPurpose || '',
    phase: (d.phases || []).filter(x => x !== 'NA'),
    placebo: /placebo/i.test(JSON.stringify(p.armsInterventionsModule || {})),
    status: p.statusModule?.overallStatus || '',
    updated: p.statusModule?.lastUpdatePostDateStruct?.date || '',
    conditions: p.conditionsModule?.conditions || [],
    minAge: age(e.minimumAge), maxAge: age(e.maximumAge), sex: e.sex || '',
    criteria: e.eligibilityCriteria || '',
    locations: fr.map(l => ({ country: 'France', city: l.city || '', facility: l.facility || '', status: l.status || 'UNKNOWN', point: l.geoPoint || null, contacts: l.contacts || [] })),
    otherCountries: [...new Set((loc.locations || []).map(l => l.country))],
    contacts: contacts.map(c => ({ name: c.name || '', role: c.role || '', email: c.email || '', phone: c.phone || '' })),
    centralContacts: (loc.centralContacts || []).map(c => ({ name: c.name || '', role: c.role || '', email: c.email || '', phone: c.phone || '' })),
    registryUrl: `https://clinicaltrials.gov/study/${id}`,
    verifiedCount: allPhrases.filter(p => isValid(p) && p.original?.some(q => q.quote && q.source_path)).length,
    editorialCount: allPhrases.filter(p => isValid(p) && !p.original?.some(q => q.quote && q.source_path)).length,
    omittedCount: allPhrases.filter(p => !isValid(p)).length,
  };
  if (!human) study.search = buildSearchDocument(study, p.armsInterventionsModule?.interventions || []);
  return study;
}

// World supplies recruitment and coordinates; the complete record adds card metadata.
function mergeRegistry(world, eligibility, full) {
  const w = world?.protocolSection || {};
  const e = eligibility?.protocolSection || {};
  const p = full?.protocolSection || {};
  const fullLocations = p.contactsLocationsModule?.locations || [];
  const locations = w.contactsLocationsModule?.locations?.map(location => ({
    ...(fullLocations.find(l => l.country === location.country && l.city === location.city && l.geoPoint?.lat === location.geoPoint?.lat && l.geoPoint?.lon === location.geoPoint?.lon) || {}),
    ...location,
  })) || fullLocations;
  return { protocolSection: {
    ...p, ...w,
    identificationModule: { ...p.identificationModule, ...e.identificationModule, ...w.identificationModule },
    eligibilityModule: { ...p.eligibilityModule, ...e.eligibilityModule, ...w.eligibilityModule },
    conditionsModule: e.conditionsModule || p.conditionsModule,
    designModule: { ...p.designModule, ...w.designModule },
    statusModule: p.statusModule || { overallStatus: world ? 'RECRUITING' : '' },
    contactsLocationsModule: { ...p.contactsLocationsModule, locations },
  } };
}

function makeLight(registry) {
  const p = registry.protocolSection;
  const criteria = p.eligibilityModule?.eligibilityCriteria || '';
  const conditions = p.conditionsModule?.conditions || [];
  const exclusions = explicitDiagnosisExclusions(criteria);
  const locations = (p.contactsLocationsModule?.locations || []).map(l => ({ country: l.country || '', city: l.city || '', status: l.status || 'UNKNOWN', point: l.geoPoint || null }));
  const study = {
    id: p.identificationModule.nctId, title: p.identificationModule.briefTitle, type: p.designModule?.studyType || '',
    min: age(p.eligibilityModule?.minimumAge), max: age(p.eligibilityModule?.maximumAge),
    france: !ended({ status: p.statusModule?.overallStatus }) && locations.some(l => l.country === 'France' && l.status === 'RECRUITING'),
    diagnoses: ['type1', 'type2'].filter(diagnosis => diagnosisMatch({ conditions, criteria }, diagnosis)),
    diagnosisExclusion: exclusions.includes('type2') ? { field: 'EligibilityCriteria', evidence: criteria.split('\n').find(line => /type\s*2\s+diabet|t2dm/i.test(line) && /diagnosed|history|diagnosis|presence/i.test(line))?.trim() || '' } : null,
    locations, city: '', country: '', km: null,
  };
  const nearest = nearestWorld(study);
  study.city = nearest?.city || locations[0]?.city || '';
  study.country = nearest ? 'France' : locations[0]?.country || '';
  study.km = Number.isFinite(nearest?.km) ? nearest.km : null;
  return study;
}

const raw = await read(join(worldSource, 'world.json'));
const eligibility = new Map((await read(join(worldSource, 'france-eligibility.json'))).studies.map(s => [s.protocolSection.identificationModule.nctId, s]));
const rawById = new Map(raw.studies.map(s => [s.protocolSection.identificationModule.nctId, s]));
const primaryIds = (await readdir(simpleSource)).filter(x => /^NCT\d+\.json$/.test(x)).map(x => x.slice(0, -5));
const fallbackIds = (await readdir(join(source, 'pereskazy'))).filter(x => /^NCT\d+\.json$/.test(x)).map(x => x.slice(0, -5));
const frenchIds = new Set(raw.studies.filter(s => s.protocolSection.contactsLocationsModule?.locations?.some(l => l.country === 'France')).map(s => s.protocolSection.identificationModule.nctId));
const studies = [];
const merged = new Map();
for (const id of [...new Set([...eligibility.keys(), ...frenchIds, ...primaryIds, ...fallbackIds])].sort()) {
  const full = await optional(join(source, 'registry', `${id}.json`));
  if (!eligibility.has(id) && !frenchIds.has(id) && !fallbackIds.includes(id)
      && !full?.protocolSection.contactsLocationsModule?.locations?.some(l => l.country === 'France')) continue;
  const primary = await optional(join(simpleSource, `${id}.json`));
  const fallback = await optional(join(source, 'pereskazy', `${id}.json`));
  const content = isValid(primary?.title) || (primary && !isValid(fallback?.title)) ? primary : fallback;
  if (!content?.sections?.length) throw Error(`Missing French retelling: ${id}`);
  if (!full && !rawById.has(id)) throw Error(`Missing registry: ${id}`);
  const registry = mergeRegistry(rawById.get(id), eligibility.get(id), full);
  merged.set(id, registry);
  studies.push({ ...normalize(registry, content), retellingSource: content === primary ? 'prostoy-uroven' : 'nasha-versiya', registryComplete: Boolean(full) });
}
const world = raw.studies.map(rawStudy => {
  const id = rawStudy.protocolSection.identificationModule.nctId;
  return makeLight(merged.get(id) || mergeRegistry(rawStudy, eligibility.get(id), null));
});
if (new Set(world.map(s => s.id)).size !== world.length) throw Error('Duplicate world study IDs');
const worldById = new Map(world.map(s => [s.id, s]));
for (const study of studies) {
  const entry = worldById.get(study.id);
  if (entry) { entry.frenchTitle = study.title.text; study.world = entry; }
}
if (world.some(s => s.france && !s.frenchTitle)) throw Error('A recruiting French study has no validated card');

// Endometriosis cards deliberately enter AFTER world construction.
for (const file of (await readdir(join(source, 'endometriose/pereskazy'))).filter(x => /^NCT\d+\.json$/.test(x)).sort()) {
  const content = await read(join(source, 'endometriose/pereskazy', file));
  const registry = await read(join(source, 'endometriose/registry', file));
  studies.push({ ...normalize(registry, content, false, 'endometriosis'), retellingSource: 'endometriose', registryComplete: true });
}

const nadiaText = await readFile(join(source, 'nadia/studies.js'), 'utf8');
const nadia = vm.runInNewContext(nadiaText + '\n;studies', Object.create(null), { timeout: 1000 });
const mapping = await read(join(source, 'nadia/nct-map.json'));
for (const item of nadia) {
  const id = mapping[item.id];
  if (id && !studies.some(s => s.id === id)) studies.push({ ...normalize(await read(join(source, 'registry', `${id}.json`)), item, true), retellingSource: 'nadia', registryComplete: true });
}
if (new Set(studies.map(s => s.id)).size !== studies.length) throw Error('Duplicate card IDs');
await mkdir(join(root, 'public'), { recursive: true });
await writeFile(join(root, 'public/studies-legacy.json'), JSON.stringify({ snapshot, studies }));
await writeFile(join(root, 'public/world.json'), JSON.stringify({ snapshot, studies: world }));
const answers = { diagnosis: 'type2', age: '55–64', city: 'Lyon', preference: '' };
const counts = Array.from({ length: 5 }, (_, stage) => selectWorldStudies(world, answers, stage).length);
console.log(JSON.stringify({ snapshot, cards: studies.length, frenchCards: studies.filter(s => !s.human).length, nadia: studies.filter(s => s.human).length, counts }));
