import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { openInFrance, ageMatch, ageNeedsCheck, diagnosisMatch, findStudies, nearest, classifyText, explicitDiagnosisExclusions, enterQuestions, questionList, phaseKey } from '../src/rules.mjs';
import {sectionLevels,evidenceCounts} from '../src/content.mjs';
import {sourceLabel} from '../src/source-labels.mjs';
const { studies } = JSON.parse(await readFile(new URL('../public/studies-legacy.json',import.meta.url),'utf8'));
const main=studies.filter(s=>!s.human && s.disease === 'type2');
assert.equal(main.length,37);
assert.equal(main.filter(openInFrance).length,32);
for(const id of ['NCT05651724','NCT06579404','NCT07564414','NCT07784725']) assert.equal(openInFrance(main.find(s=>s.id===id)),false,id);
assert.equal(openInFrance({locations:[{country:'United States',status:'RECRUITING'}]}),false);
assert.equal(openInFrance({locations:[{country:'France',status:'NOT_YET_RECRUITING'},{country:'United States',status:'RECRUITING'}]}),false);
assert.ok(studies.every(s=>s.locations.every(l=>l.country==='France')), 'Build exposes only French locations');
for(const id of ['NCT06875167','NCT06984185']) for(const band of ['','18–39','55–64']) assert.equal(ageMatch(main.find(s=>s.id===id),band),false,`${id}/${band}`);
const anomaly=main.find(s=>s.id==='NCT06630182');
assert.equal(ageMatch(anomaly,'55–64'),true);
assert.equal(ageNeedsCheck(anomaly,'55–64'),true);
assert.equal(ageMatch({minAge:20,maxAge:45},'55–64'),false);
assert.equal(ageMatch({minAge:65,maxAge:80},'18–39'),false);
assert.equal(ageMatch({minAge:18,maxAge:60},'55–64'),true);
assert.equal(ageNeedsCheck({minAge:18,maxAge:60},'55–64'),true);
assert.equal(diagnosisMatch(main.find(s=>s.id==='NCT05663515'),'type2'),true, 'The inclusion criteria explicitly require T2DM');
const selected=findStudies(studies,{diagnosis:'type2',age:'55–64',city:'Lyon',preference:''});
assert.ok(selected.length>0);
assert.ok(selected.every(s=>openInFrance(s)&&ageMatch(s,'55–64')&&diagnosisMatch(s,'type2')));
assert.ok(selected.every((s,i)=>i===0||nearest(s,'Lyon').km>=nearest(selected[i-1],'Lyon').km));
const local=findStudies(studies,{diagnosis:'type2',age:'55–64',city:'Lyon',preference:'near'});
assert.ok(local.length>0&&local.every(s=>nearest(s,'Lyon').km<=100));
assert.ok(findStudies(studies,{diagnosis:'type2',age:'55–64',city:'Lyon',preference:'observe'}).every(s=>s.type==='OBSERVATIONAL'));
assert.equal(findStudies(studies,{diagnosis:'topic:Sport',age:'55–64',city:'Lyon',preference:''}).length,0);
for(const phrase of ['douleur forte','douleur insupportable','suicide','je veux mourir','en finir','je ne respire plus','malaise','Je veux arrêter mon traitement et en finir','je n’arrive plus à respirer']) assert.equal(classifyText(phrase),'urgent',phrase);
for(const phrase of ['arrêter mon médicament','changer la dose','mon traitement']) assert.equal(classifyText(phrase),'treatment',phrase);
assert.equal(classifyText('Quelles études à Lyon ?'),'other');
assert.ok(studies.filter(s=>s.human).length===10);
assert.ok(!selected.some(s=>['COMPLETED','TERMINATED','WITHDRAWN','SUSPENDED'].includes(s.status)));
// Critique 1: a disease in the topic list is not enough when the diagnosis is explicitly excluded.
assert.equal(diagnosisMatch(main.find(s=>s.id==='NCT05325710'),'type2'),false);
assert.ok(!selected.some(s=>s.id==='NCT05325710'));
assert.deepEqual(explicitDiagnosisExclusions('Exclusion Criteria:\n* Patient already diagnosed with type 2 diabetes'),['type2']);
assert.deepEqual(explicitDiagnosisExclusions('Exclusion Criteria:\n* Newly diagnosed type 2 diabetes within 12 weeks'),[]);
assert.deepEqual(explicitDiagnosisExclusions('Exclusion Criteria:\n* type 1 diabetic patients treated with another medication'),[]);
assert.deepEqual(explicitDiagnosisExclusions('Exclusion Criteria:\n* Family history of type 2 diabetes'),[]);
assert.deepEqual(explicitDiagnosisExclusions('Exclusion Criteria:\n* Pregnancy\nInclusion Criteria:\n* Type 2 diabetes'),[]);
assert.equal(diagnosisMatch(main.find(s=>s.id==='NCT07064473'),'type2'),true);
// Critique 2: doctor questions never erase the completed search, including the relative mode.
const answers={who:'close',diagnosis:'type2',age:'55–64',city:'Brest',preference:'observe'};
const flow={screen:'results',answers:structuredClone(answers),questions:[],selected:new Set()};
enterQuestions(flow,'distance');assert.deepEqual(flow.answers,answers);assert.equal(flow.screen,'prepare');assert.equal(flow.questionContext,'distance');
// Critique 3: the same question collection is used on screen and in print without a selected study.
const added='est-ce que je peux arrêter la metformine ?';
flow.questions.push(added);enterQuestions(flow,'general');assert.equal(flow.selected.size,0);
const defaults=['Quel diagnostic a été posé ?','Quels examens ?','Quelle suite ?'];
assert.ok(questionList(defaults,[],flow.questions).includes(added));
assert.equal(questionList(defaults,[],flow.questions).length,4);
assert.deepEqual(questionList([],[],[added,added]),[added]);
assert.deepEqual(questionList([],[],[added],[added]),[]);
// Critique 8: waiting studies obey diagnosis, age and study-type preferences too.
const waiting=findStudies(studies,{diagnosis:'type1',age:'55–64',city:'Lyon',preference:''},'waiting');
assert.ok(!waiting.some(s=>s.id==='NCT06579404'));
assert.ok(waiting.every(s=>diagnosisMatch(s,'type1')&&ageMatch(s,'55–64')&&!openInFrance(s)));
const waitingObservation=findStudies(studies,{diagnosis:'type2',age:'55–64',city:'Lyon',preference:'observe'},'waiting');
assert.ok(waitingObservation.every(s=>s.type==='OBSERVATIONAL'));
// Critique 9: phase labels route to their own glossary entry, never a default phase 3.
const copy=JSON.parse(await readFile(new URL('../src/copy.json',import.meta.url),'utf8'));
assert.equal(phaseKey('EARLY_PHASE1'),'phase précoce 1');assert.equal(phaseKey('PHASE1'),'phase 1');
assert.equal(phaseKey('PHASE2'),'phase 2');assert.equal(phaseKey('PHASE3'),'phase 3');assert.equal(phaseKey('PHASE4'),'phase 4');assert.equal(phaseKey('UNKNOWN'),null);
assert.ok(copy.glossary[phaseKey('EARLY_PHASE1')][0].includes('phase 1'));
assert.ok(!copy.glossary[phaseKey('EARLY_PHASE1')][0].includes('phase 3'));
// Evidence and progressive disclosure regressions.
const reference=main.find(s=>s.id==='NCT07064473');
const benefits=sectionLevels(reference.sections.find(s=>/Pourquoi/.test(s.heading)));
assert.equal([...benefits.simple,...benefits.detailed].filter(p=>/Aucun résultat ni bénéfice personnel/.test(p.text)).length,1);
assert.ok(evidenceCounts(reference).editorial>0);
assert.ok(reference.verifiedCount<[reference.title,reference.summary,...reference.sections.flatMap(s=>[...s.simple,...s.detailed])].filter(Boolean).length);
const cited=[reference.title,reference.summary,...reference.sections.flatMap(s=>[...s.simple,...s.detailed])]
  .filter(p=>p?.original.some(q=>q.quote&&q.source_path)).length;
assert.equal(reference.verifiedCount,cited,'Evidence count follows the current validated data');
const mobi=sectionLevels(main.find(s=>s.id==='NCT05651919').sections.find(s=>/Explique/.test(s.heading)));
assert.ok(mobi.simple.length<=2);assert.ok(!mobi.simple.some(p=>/PBMC|mononuclé|cardiomyopath/.test(p.text)));
for(const study of studies)for(const section of study.sections){
  const level=sectionLevels(section).simple;
  assert.ok(level.length<=2);
  assert.ok(level.map(p=>p.text).join(' ').trim().split(/\s+/).length<=40,study.id+' / '+section.heading);
}
console.log(`Règles validées : recrutement en France, âge, pédiatrie, anomalie d’âge, diagnostic, distance, priorité urgence. Parcours Lyon : ${selected.length} études.`);
console.log('Régressions du tour 1 validées : critique 1, 2, 3, 8, 9, citations et niveaux de lecture.');
const labels=copy.sourceLabels;
assert.equal(sourceLabel('protocolSection.identificationModule.officialTitle',labels),'Titre officiel');
assert.equal(sourceLabel('protocolSection.descriptionModule.briefSummary',labels),'Résumé');
assert.equal(sourceLabel('protocolSection.descriptionModule.detailedDescription',labels),'Description détaillée');
assert.equal(sourceLabel('protocolSection.eligibilityModule.eligibilityCriteria',labels),labels.eligibility);
assert.equal(sourceLabel('protocolSection.armsInterventionsModule.armGroups[0].description',labels),labels.interventions);
assert.equal(sourceLabel('unknown.futureModule.field',labels),labels.registry);
for(const s of studies)for(const p of [s.title,...s.sections.flatMap(x=>[...x.simple,...x.detailed])])for(const q of p.original){
  const label=sourceLabel(q.source_path,labels);
  assert.ok(label&&!/protocolSection|Module|\[\d+\]/.test(label));
  assert.notEqual(label,labels.registry,'Every current source has a specific section label');
}
console.log('Tour 2 : toutes les citations ont un libellé de section lisible.');
