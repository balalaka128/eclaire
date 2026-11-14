import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
const source = path.resolve('../data');
const output = path.resolve('public/data');
await fs.mkdir(output, { recursive: true });
const read = async p => JSON.parse(await fs.readFile(path.join(source,p),'utf8'));
const phrase = p => p?.status === 'validated' ? {text:p.display_text, original:(p.original??[]).map(o=>({quote:o.quote,path:o.source_path})), verified:true} : null;
const humanPhrase = text => ({text, original:[], verified:false});
const years = s => {if(!s)return null;const n=parseFloat(s);return /month/i.test(s)?n/12:/week/i.test(s)?n/52:/day/i.test(s)?n/365:n;};
const summary = [];
function normalize(id, registry, content) {
 const p=registry.protocolSection;
 const contacts=p.contactsLocationsModule??{};
 const e=p.eligibilityModule??{};
 const min=years(e.minimumAge),max=years(e.maximumAge);
 const locations=(contacts.locations??[]).filter(l=>l.country==='France').map(l=>({city:l.city,facility:l.facility,status:l.status??'UNKNOWN',geo:l.geoPoint??null,contacts:l.contacts??[]}));
 const conditionText=(p.conditionsModule?.conditions??[]).join(' ').toLowerCase();
 const eligibilityText=(e.eligibilityCriteria??'').toLowerCase();
 const inclusionText=eligibilityText.split(/(?:common )?exclusion criteria|patients are not eligible/)[0];
 const type1=/(?:type\s*(?:1|i)(?![a-z0-9])|\bt1dm\b)/i;
 const type2=/(?:type\s*(?:2|ii)(?![a-z0-9])|\bt2dm\b)/i;
 const diabetes=/diabet/.test(conditionText);
 const explicit1=type1.test(conditionText),explicit2=type2.test(conditionText);
 const topics=[];
 if((diabetes&&explicit1)||(!explicit1&&!explicit2&&diabetes&&type1.test(inclusionText)))topics.push('type1');
 if((diabetes&&explicit2)||(!explicit1&&!explicit2&&diabetes&&type2.test(inclusionText)))topics.push('type2');
 if(diabetes&&!topics.length)topics.push('type1','type2');
 if(!diabetes&&type2.test(inclusionText))topics.push('type2');
 if(!diabetes&&type1.test(inclusionText))topics.push('type1');
 // Prevention trial: the registry explicitly excludes an existing type 2 diagnosis.
 // Source: protocolSection.eligibilityModule.eligibilityCriteria, Exclusion Criteria.
 if(id==='NCT05325710'){const i=topics.indexOf('type2');if(i!==-1)topics.splice(i,1);}
 if(content.category)topics.push(content.category);
 const study={id,...content,topics,conditions:p.conditionsModule?.conditions??[],type:p.designModule?.studyType??'UNKNOWN',phases:p.designModule?.phases??[],placebo:/placebo/i.test(JSON.stringify(p.armsInterventionsModule??{})),minAge:min,maxAge:max,ageAnomaly:min!==null&&min===max,pediatric:max!==null&&max<=18&&min!==max,sex:e.sex??'ALL',eligibility:e.eligibilityCriteria??'',locations,contacts:contacts.centralContacts??[],status:p.statusModule?.overallStatus??'UNKNOWN',updated:p.statusModule?.lastUpdatePostDateStruct?.date??'',url:`https://clinicaltrials.gov/study/${id}`};
 study.openFrance=locations.some(l=>l.status==='RECRUITING');
 study.pendingFrance=!study.openFrance&&locations.some(l=>['NOT_YET_RECRUITING','ACTIVE_NOT_RECRUITING'].includes(l.status))&&!['COMPLETED','TERMINATED','WITHDRAWN','SUSPENDED'].includes(study.status);
 study.verifiedCount=[study.title,study.summary,...study.sections.flatMap(s=>[...s.simple,...s.detailed])].filter(p=>p?.verified).length;
 return study;
}
async function save(study) {
 await fs.writeFile(path.join(output,`${study.id}.json`),JSON.stringify(study));
 const {sections,eligibility,contacts,summary:longSummary,...card}=study;
 summary.push({...card,title:{text:study.title.text,verified:study.title.verified,original:[]},locations:study.locations.map(({contacts,...l})=>l)});
}
for (const name of (await fs.readdir(path.join(source,'pereskazy'))).filter(n=>/^NCT\d+\.json$/.test(n)).sort()) {
 const id=name.replace('.json','');
 const raw=await read(`pereskazy/${name}`);
 const title=phrase(raw.title);
 if(!title) {console.warn(`${id}: titre non validé, fiche écartée`); continue;}
 const sections=raw.sections.map(s=>({heading:s.heading,simple:s.simple.map(phrase).filter(Boolean),detailed:s.detailed.map(phrase).filter(Boolean)}));
 await save(normalize(id,await read(`registry/${name}`),{source:'ai',title,summary:phrase(raw.summary),sections}));
}
const nadiaSource=await fs.readFile(path.join(source,'nadia/studies.js'),'utf8');
const nadia=vm.runInNewContext(`${nadiaSource}\n;studies`,Object.create(null),{timeout:1000});
const map=await read('nadia/nct-map.json');
for (const n of nadia) {
 const id=map[n.id];if(!id||summary.some(s=>s.id===id))continue;
 const sections=n.sections.map(s=>{const parts=s.body.split(/\n\s*\n/).filter(Boolean);return {heading:s.heading,simple:parts.slice(0,1).map(humanPhrase),detailed:parts.slice(1).map(humanPhrase)};});
 await save(normalize(id,await read(`registry/${id}.json`),{source:'human',category:n.category,title:humanPhrase(n.title),summary:humanPhrase(n.summary),sections}));
}
await fs.writeFile(path.join(output,'catalog.json'),JSON.stringify(summary));
for (const [family,styles] of [['baskervville',['400-normal','400-italic']],['hanken-grotesk',['400-normal','500-normal','600-normal']]]) {
 for (const style of styles) {const file=`${family}-latin-${style}.woff2`;await fs.copyFile(`node_modules/@fontsource/${family}/files/${file}`,`public/fonts/${file}`);}
 await fs.copyFile(`node_modules/@fontsource/${family}/LICENSE`,`public/fonts/${family}-LICENSE.txt`);
}
console.log(`Données : ${summary.length} études, ${summary.filter(s=>s.source==='ai').length} résumés IA, ${summary.filter(s=>s.openFrance).length} ouvertes en France.`);
