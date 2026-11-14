import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, '../data');
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const phrase = p => ({ text: p.display_text, original: p.original || [] });
const valid = list => (list || []).filter(p => p.status === 'validated' && p.display_text).map(phrase);
const age = value => {
  if (!value) return null;
  const n = parseFloat(value);
  return /month/i.test(value) ? n / 12 : /week/i.test(value) ? n / 52 : /day/i.test(value) ? n / 365 : n;
};
function normalize(registry, content, human = false) {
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
  return {
    id, human, category: human ? content.category : 'Diabète',
    title: human ? { text: content.title, original: [] } : content.title.status === 'validated' ? phrase(content.title) : { text: id, original: [] },
    summary: human ? { text: content.summary, original: [] } : content.summary.status === 'validated' ? phrase(content.summary) : null,
    sections, type: d.studyType, purpose: d.designInfo?.primaryPurpose || '',
    phase: (d.phases || []).filter(x => x !== 'NA'),
    placebo: /placebo/i.test(JSON.stringify(p.armsInterventionsModule || {})),
    status: p.statusModule.overallStatus,
    updated: p.statusModule.lastUpdatePostDateStruct?.date || '',
    conditions: p.conditionsModule?.conditions || [],
    minAge: age(e.minimumAge), maxAge: age(e.maximumAge), sex: e.sex,
    criteria: e.eligibilityCriteria || '',
    locations: fr.map(l => ({ country: 'France', city: l.city || '', facility: l.facility || '', status: l.status || 'UNKNOWN', point: l.geoPoint || null, contacts: l.contacts || [] })),
    otherCountries: [...new Set((loc.locations || []).map(l => l.country))],
    contacts: contacts.map(c => ({ name: c.name || '', role: c.role || '', email: c.email || '', phone: c.phone || '' })),
    centralContacts: (loc.centralContacts || []).map(c => ({ name: c.name || '', role: c.role || '', email: c.email || '', phone: c.phone || '' })),
    registryUrl: `https://clinicaltrials.gov/study/${id}`,
    verifiedCount: human ? 0 : [content.title, content.summary, ...content.sections.flatMap(s => [...(s.simple || []), ...(s.detailed || [])])].filter(p => p.status === 'validated' && p.original?.some(q=>q.quote&&q.source_path)).length,
    editorialCount: human ? 0 : [content.title, content.summary, ...content.sections.flatMap(s => [...(s.simple || []), ...(s.detailed || [])])].filter(p => p.status === 'validated' && !p.original?.some(q=>q.quote&&q.source_path)).length,
    omittedCount: human ? 0 : [content.title, content.summary, ...content.sections.flatMap(s => [...(s.simple || []), ...(s.detailed || [])])].filter(p => p.status !== 'validated').length,
  };
}
const studies = [];
for (const name of (await readdir(join(source, 'pereskazy'))).filter(x => /^NCT\d+\.json$/.test(x)).sort()) {
  const content = await read(join(source, 'pereskazy', name));
  studies.push(normalize(await read(join(source, 'registry', name)), content));
}
const nadiaText = await readFile(join(source, 'nadia/studies.js'), 'utf8');
const nadia = vm.runInNewContext(nadiaText + '\n;studies', Object.create(null), { timeout: 1000 });
const mapping = await read(join(source, 'nadia/nct-map.json'));
for (const item of nadia) {
  const id = mapping[item.id];
  if (id && !studies.some(s => s.id === id)) studies.push(normalize(await read(join(source, 'registry', `${id}.json`)), item, true));
}
await mkdir(join(root, 'public'), { recursive: true });
await writeFile(join(root, 'public/studies.json'), JSON.stringify({ snapshot: '2026-11-14', studies }));
const main = studies.filter(s => !s.human);
console.log(`Données : ${main.length} résumés, ${studies.length-main.length} textes de Nadia. ${main.filter(s => s.locations.some(l => l.status === 'RECRUITING')).length} recrutent en France.`);
