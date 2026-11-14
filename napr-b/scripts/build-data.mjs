import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../../data');
const read = async f => JSON.parse(await readFile(f, 'utf8'));
const clean = p => ({ text: p.display_text, originals: (p.original || []).map(o => ({quote:o.quote, path:o.source_path})) });
const valid = a => (a || []).filter(p => p.status === 'validated' && p.display_text).map(clean);
function registry(r) {
 const p=r.protocolSection, e=p.eligibilityModule || {}, c=p.contactsLocationsModule || {}, a=p.armsInterventionsModule || {};
 return { id:p.identificationModule.nctId, officialTitle:p.identificationModule.officialTitle || p.identificationModule.briefTitle,
  type:p.designModule.studyType, phases:p.designModule.phases || [], status:p.statusModule.overallStatus,
  updated:p.statusModule.lastUpdatePostDateStruct?.date, minAge:e.minimumAge || '', maxAge:e.maximumAge || '', sex:e.sex,
  criteria:e.eligibilityCriteria || '', conditions:p.conditionsModule?.conditions || [],
  placebo:/placebo/i.test(JSON.stringify(a)), interventionTypes:(a.interventions || []).map(i=>i.type),
  locations:(c.locations || []).map(l=>({city:l.city,country:l.country,facility:l.facility,status:l.status,geo:l.geoPoint,contacts:l.contacts || []})),
  contacts:c.centralContacts || [], url:`https://clinicaltrials.gov/study/${p.identificationModule.nctId}` };
}
const studies=[];
for(const file of (await readdir(path.join(root,'pereskazy'))).filter(f=>/^NCT.*\.json$/.test(f)).sort()) {
 const d=await read(path.join(root,'pereskazy',file)), r=registry(await read(path.join(root,'registry',file)));
 studies.push({...r,human:false,title:d.title.status==='validated'?d.title.display_text:r.id,
  titlePhrase:d.title.status==='validated'?clean(d.title):null, summary:d.summary.status==='validated'?clean(d.summary):null,
  sections:d.sections.map(s=>({heading:s.heading,simple:valid(s.simple),detailed:valid(s.detailed)}))});
}
const map=await read(path.join(root,'nadia/nct-map.json'));
const human=vm.runInNewContext((await readFile(path.join(root,'nadia/studies.js'),'utf8'))+'; studies;', Object.create(null),{timeout:1000});
for(const d of human) {
 const r=registry(await read(path.join(root,'registry',map[d.id]+'.json')));
 studies.push({...r,human:true,category:d.category,title:d.title,summary:{text:d.summary,originals:[]},sections:d.sections.map(s=>({heading:s.heading,simple:[{text:s.body.split(/(?<=[.!?])\s+/)[0],originals:[]}],detailed:[{text:s.body.slice(s.body.split(/(?<=[.!?])\s+/)[0].length).trim(),originals:[]}].filter(p=>p.text),body:s.body}))});
}
await mkdir('public',{recursive:true});
await writeFile('public/studies.json',JSON.stringify({snapshot:'2026-11-14',studies}));
console.log(`Données : ${studies.filter(s=>!s.human).length} résumés vérifiés + ${studies.filter(s=>s.human).length} textes de Nadia.`);
