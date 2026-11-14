import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { ageMatch, diagnosisMatch, findStudies, nearest } from '../src/rules.mjs';

test('type 2 inclusion criteria keep a diabetes cohort when the topic is another disease', () => {
  assert.equal(diagnosisMatch({ conditions: ['Metabolic Dysfunction-Associated Liver Disease'], criteria: 'Inclusion Criteria:\n* Patients with T2D and meeting the other inclusion criteria.\nExclusion Criteria:\n* History of type 1 diabetes' }, 'type2'), true);
  assert.equal(diagnosisMatch({ conditions: ['Diabete Type 2'], criteria: 'Inclusion Criteria:\n* Adults\nExclusion Criteria:\n* Patient already diagnosed with type 2 diabetes' }, 'type2'), false);
  assert.equal(diagnosisMatch({ conditions: ['Type 1 Diabetes'], criteria: 'Inclusion Criteria:\n* Patients with type 1 diabetes\nExclusion Criteria:\n* Family history of type 2 diabetes' }, 'type2'), false);
  assert.equal(diagnosisMatch({ conditions: ['Obesity'], criteria: 'Inclusion Criteria:\n* Patients without type 2 diabetes' }, 'type2'), false);
});

const readPublic = async name => JSON.parse(await readFile(new URL(`../public/${name}.json`, import.meta.url), 'utf8'));

test('all French world studies have cards and every displayed AI phrase is validated', async () => {
  const { studies } = await readPublic('studies-legacy');
  assert.equal(studies.filter(s => !s.human).length, 74);
  assert.equal(studies.filter(s => s.human).length, 10);
  const { studies: world } = await readPublic('world');
  assert.equal(world.length, 886);
  assert.equal(new Set(world.map(s => s.id)).size, 886);
  assert.equal(world.filter(s => s.france).length, 32);
  for (const study of studies.filter(s => !s.human)) {
    const source = study.retellingSource === 'endometriose' ? '../../data/endometriose/pereskazy/' : study.retellingSource === 'prostoy-uroven' ? '../../data/pereskazy-prostoy/' : '../../data/pereskazy/';
    const raw = JSON.parse(await readFile(new URL(`${source}${study.id}.json`, import.meta.url), 'utf8'));
    const valid = new Set([raw.title, raw.summary, ...raw.sections.flatMap(s => [...(s.simple || []), ...(s.detailed || [])])].filter(p => p?.status === 'validated').map(p => p.display_text));
    const displayed = [study.title, study.summary, ...study.sections.flatMap(s => [...s.simple, ...s.detailed])].filter(Boolean);
    assert.ok(displayed.every(p => valid.has(p.text) || p === study.title && p.text === study.id), study.id);
    if (study.disease === 'endometriosis') assert.equal(study.world, undefined);
    else assert.ok(study.world, study.id);
  }
  assert.equal(studies.find(s => s.id === 'NCT06630182').title.text, 'NCT06630182');
  assert.equal(studies.find(s => s.id === 'NCT06630182').summary, null);
  assert.equal(studies.find(s => s.id === 'NCT07351058').registryComplete, false);
});

test('world and cards return the same identities, including nearest fallback and preferences', async () => {
  const { studies } = await readPublic('studies-legacy');
  const { studies: world } = await readPublic('world');
  const { worldSelection, selectWorldStudies, selectStudies } = await import('../src/world-rules.mjs');
  for (const city of ['Lyon', 'Paris', 'Brest', 'Montpellier', '']) {
    for (const preference of ['', 'near', 'observe']) {
      const answers = { diagnosis: 'type2', age: '55–64', city, preference };
      const selected = worldSelection(world, answers);
      assert.deepEqual(selected.studies.map(s => s.id), findStudies(studies, answers).map(s => s.id), `${city}/${preference}`);
      assert.deepEqual(selectWorldStudies(world, answers).map(s => s.id), selected.studies.map(s => s.id));
      if (city && selected.nearbyCount) assert.ok(findStudies(studies, answers).every(s => nearest(s, city).km <= 100));
      if (selected.fallback) assert.equal(selected.nearbyCount, 0);
    }
  }
  const final = selectWorldStudies(world, { diagnosis: 'type2', age: '55–64', city: 'Lyon', preference: '' });
  assert.deepEqual(final.map(s => s.id).sort(), ['NCT05516576', 'NCT05651919', 'NCT06567990', 'NCT06600555', 'NCT07064473', 'NCT07351058']);
  assert.deepEqual(selectStudies(world, { france: true, type2: true, age: [55, 64], near: true }).map(s => s.id), final.map(s => s.id));
  assert.deepEqual(Array.from({ length: 5 }, (_, stage) => selectWorldStudies(world, { diagnosis: 'type2', age: '55–64', city: 'Lyon' }, stage).length), [886, 32, 23, 23, 6]);
  assert.ok(!selectWorldStudies(world, { diagnosis: 'type2' }, 2).some(s => ['NCT05325710', 'NCT04786262', 'NCT06984185', 'NCT05153070', 'NCT06875167', 'NCT07118098'].includes(s.id)));
});

test('a city with no study inside 100 km returns nearest studies and reports fallback', async () => {
  const { worldSelection } = await import('../src/world-rules.mjs');
  const base = { type: 'OBSERVATIONAL', france: true, diagnoses: ['type2'], min: 18, max: 80 };
  const studies = [
    { ...base, id: 'far', locations: [{ country: 'France', city: 'Paris', status: 'RECRUITING', point: { lat: 48.8566, lon: 2.3522 } }] },
    { ...base, id: 'closer', locations: [{ country: 'France', city: 'Montpellier', status: 'RECRUITING', point: { lat: 43.6108, lon: 3.8767 } }] },
  ];
  const result = worldSelection(studies, { diagnosis: 'type2', age: '55–64', city: 'Lyon' });
  assert.equal(result.fallback, true);
  assert.equal(result.nearbyCount, 0);
  assert.deepEqual(result.studies.map(s => s.id), ['closer', 'far']);
  assert.equal(ageMatch({ minAge: 2, maxAge: 6 }, ''), false);
  assert.equal(ageMatch({ minAge: 18, maxAge: 18 }, '55–64'), true);
});
