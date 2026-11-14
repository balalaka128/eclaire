import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { diagnosisMatch, nearest, openInFrance, ended } from '../src/rules.mjs';
const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
// The room and its original questionnaire retain the legacy catalogue.
const { studies } = await read('../public/studies-legacy.json');
const copy = await read('../../teksty-poisk/teksty.json');

test('37 endometriosis retellings join the cards, never the diabetes world or Nadia', async () => {
  const endo = studies.filter(s => s.disease === 'endometriosis');
  assert.equal(endo.length, 37);
  assert.equal(studies.filter(s => !s.human).length, 74);
  assert.equal(studies.filter(s => s.human).length, 10);
  const world = await read('../public/world.json');
  assert.ok(endo.every(s => !s.world && !world.studies.some(w => w.id === s.id)));
});

test('tested phrases are validated, distinct from summary and preserve all originals', async () => {
  for (const s of studies.filter(s => !s.human)) {
    const folder = s.disease === 'endometriosis' ? 'endometriose/pereskazy' : s.retellingSource === 'prostoy-uroven' ? 'pereskazy-prostoy' : 'pereskazy';
    const raw = await read(`../../data/${folder}/${s.id}.json`);
    const valid = raw.sections.flatMap(section => [...(section.simple || []), ...(section.detailed || [])])
      .filter(p => p.status === 'validated' && p.display_text && p.display_text !== s.summary?.text);
    const candidates = module => valid.filter(p => p.original?.some(q => q.quote && q.source_path.includes(module)));
    const expected = candidates('armsInterventionsModule');
    if (!expected.length) { assert.equal(Object.hasOwn(s, 'tested'), false, s.id); continue; }
    if (!s.tested) { assert.equal(Object.hasOwn(s, 'tested'), false, s.id); continue; }
    assert.ok(expected.some(p => p.display_text === s.tested.text), s.id);
    assert.deepEqual(s.tested.original, expected.find(p => p.display_text === s.tested.text).original);
  }
});

for (const query of [...copy.searchExamples, "j'ai du diabète, je vis à Lyon"]) {
  test(`search: ${query}`, async () => {
    const { searchStudies } = await import('../src/search-index.mjs');
    const result = searchStudies(studies, query);
    assert.ok(result.studies.length >= 5);
    assert.ok(result.studies.every(s => !s.human));
    const endo = query.includes('Endométriose');
    assert.equal(result.disease, endo ? 'endometriosis' : 'type2');
    assert.ok(result.studies.every(s => endo ? s.disease === 'endometriosis' : diagnosisMatch(s, 'type2')));
    const open = result.studies.filter(s => openInFrance(s) && !ended(s));
    assert.deepEqual(result.studies.slice(0, open.length), open);
    if (!query.includes('médicament')) {
      assert.equal(result.city, endo ? 'Bordeaux' : 'Lyon');
      assert.ok(nearest(open[0], result.city).km < 25);
      const distances = open.map(s => nearest(s, result.city).km);
      assert.deepEqual(distances, [...distances].sort((a,b) => a-b));
    } else {
      assert.ok(result.studies.slice(0,3).every(s => s.type === 'INTERVENTIONAL' && s.search.drug));
      assert.ok(result.studies.findIndex(s => s.type === 'OBSERVATIONAL') >= 3);
    }
  });
}

test('accent, patient vocabulary, cities, empty and unsupported searches', async () => {
  const { searchStudies } = await import('../src/search-index.mjs');
  for (const query of ['regles douloureuses', 'douleurs pelviennes', 'fertilite']) {
    const result = searchStudies(studies, query);
    assert.equal(result.disease, 'endometriosis');
    assert.ok(result.studies.length);
    assert.ok(result.studies.every(s => s.disease === 'endometriosis'));
  }
  for (const city of ['Nice', 'Rennes', 'Clermont-Ferrand', 'Rouen']) assert.equal(searchStudies(studies, `sucre à ${city}`).city, city);
  for (const query of ['', '   ', 'xyzzy qwerty', 'diabète de type 1']) assert.deepEqual(searchStudies(studies, query).studies, []);
  assert.deepEqual(searchStudies(studies, 'diabete a lyon').studies.map(s => s.id), searchStudies(studies, 'DIABÈTE À LYON').studies.map(s => s.id));
  assert.equal(searchStudies(studies, 'lyonnais').city, '');
});

test('tested text describes the study activity rather than generic disease background', () => {
  assert.equal(Object.hasOwn(studies.find(s => s.id === 'NCT07243587'), 'tested'), false);
  assert.equal(Object.hasOwn(studies.find(s => s.id === 'NCT06969391'), 'tested'), false);
  assert.match(studies.find(s => s.id === 'NCT06864494').tested.text, /ablation/i);
  assert.match(studies.find(s => s.id === 'NCT06738849').tested.text, /application EkiYou V2/i);
  assert.match(studies.find(s => s.id === 'NCT07134023').tested.text, /infirmière|atelier|appel|bilan/i);
  assert.match(studies.find(s => s.id === 'NCT06047262').tested.text, /dapansutrile/i);
});

test('search excludes missing titles, NCT-only titles and missing summaries', async () => {
  const { searchableStudy, searchStudies } = await import('../src/search-index.mjs');
  assert.equal(searchableStudy(studies.find(s => s.id === 'NCT06630182')), false);
  const complete = studies.find(s => s.id === 'NCT06047262');
  assert.equal(searchableStudy(complete), true);
  for (const title of [null, { text: '' }, { text: '  ' }, { text: ` ${complete.id} ` }]) {
    const incomplete = { ...complete, title };
    assert.equal(searchableStudy(incomplete), false);
    assert.deepEqual(searchStudies([incomplete], 'diabète').studies, []);
  }
  for (const summary of [null, undefined, { text: '' }, { text: '  ' }]) {
    const incomplete = { ...complete, summary };
    assert.equal(searchableStudy(incomplete), false);
    assert.deepEqual(searchStudies([incomplete], 'diabète').studies, []);
  }
  const eligible = studies.filter(searchableStudy);
  assert.equal(eligible.length, 62);
  assert.ok(eligible.every(s => s.title.text.trim() && !/^NCT\d+$/i.test(s.title.text.trim()) && s.summary?.text.trim()));
});
