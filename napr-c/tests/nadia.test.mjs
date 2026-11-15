import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

const source = process.env.NADIA_SOURCE || fileURLToPath(new URL('../../donnees-organisateurs', import.meta.url));
const sourceInfo = await stat(source).catch(error => {
  if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
  throw error;
});
if (!sourceInfo?.isDirectory()) throw Error(`Organizer data directory not found: ${source}. Set NADIA_SOURCE to use another directory.`);
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const { studies } = await read(new URL('../public/studies.json', import.meta.url));

test('the catalogue contains exactly Nadia’s 20 original records, byte for byte', async () => {
  const files = (await readdir(join(source, 'studies_vulgarized_from_raw_data'))).filter(f => /^NCT\d+\.json$/.test(f)).sort();
  assert.equal(files.length, 20);
  assert.equal(studies.length, 20);
  assert.deepEqual(studies.map(s => s.nct_id), files.map(f => f.slice(0, -5)));
  const compare = (actual, expected, path) => {
    if (typeof expected === 'string') assert.deepEqual(Buffer.from(actual), Buffer.from(expected), path);
    else if (Array.isArray(expected)) {
      assert.equal(actual.length, expected.length, path);
      expected.forEach((v, i) => compare(actual[i], v, `${path}.${i}`));
    } else for (const [key, value] of Object.entries(expected)) compare(actual[key], value, `${path}.${key}`);
  };
  for (const file of files) {
    const original = await read(join(source, 'studies_vulgarized_from_raw_data', file));
    const study = studies.find(s => s.nct_id === original.nct_id);
    compare(study, original, original.nct_id);
    const raw = (await read(join(source, 'raw_data_vulgarized', file))).protocolSection;
    assert.equal(study.studyType, raw.designModule.studyType);
    assert.equal(study.overallStatus, raw.statusModule.overallStatus);
    assert.deepEqual(study.conditions, raw.conditionsModule.conditions);
  }
});

test('local search handles accents, partial words, patient synonyms and every required field', async () => {
  const { searchNadia } = await import('../src/nadia-search.mjs');
  const ids = q => searchNadia(studies, q).map(s => s.nct_id);
  for (const q of ['diabète', 'diabete', 'Diabète', 'DIABÈTE', 'diab']) assert.ok(ids(q).includes('NCT00377858'), q);
  for (const q of ['migraine', 'migrain']) assert.ok(ids(q).includes('NCT03559257'), q);
  for (const q of ['épilepsie', 'epilepsie', 'crise']) assert.ok(ids(q).includes('NCT00699582'), q);
  for (const q of ['cœur', 'coeur', 'cardiaque']) assert.ok(ids(q).includes('NCT00232180'), q);
  assert.ok(ids('cancer').includes('NCT00417079'));
  assert.deepEqual(ids('diabete'), ids('DIABÈTE'));
  assert.deepEqual(ids('xyzzy qwerty'), []);
  assert.deepEqual(ids('   '), []);
  for (const field of ['title_patient', 'summary', 'explain', 'who', 'participation', 'conditions']) {
    const fixture = { nct_id: field, [field]: field === 'conditions' ? ['Éléphant'] : 'Éléphant' };
    assert.deepEqual(searchNadia([fixture], 'eleph'), [fixture], field);
  }
});

test('search ranks title above conditions above body and preserves input order on ties', async () => {
  const { searchNadia } = await import('../src/nadia-search.mjs');
  assert.deepEqual(searchNadia(studies, 'diabète').slice(0, 2).map(s => s.nct_id).sort(), ['NCT00377858', 'NCT04308291']);
  assert.equal(searchNadia(studies, 'migraine')[0].nct_id, 'NCT03559257');
  const fixtures = [
    { nct_id: 'body', summary: 'diabète diabète diabète' },
    { nct_id: 'condition', conditions: ['Diabetes'] },
    { nct_id: 'title-first', title_patient: 'Diabète', summary: 'Autre texte' },
    { nct_id: 'title-second', title_patient: 'Diabète', summary: 'diabète', conditions: ['Diabetes'] },
  ];
  assert.deepEqual(searchNadia(fixtures, 'DIABÈTE').map(s => s.nct_id), ['title-first', 'title-second', 'condition', 'body']);
  assert.deepEqual(fixtures.map(s => s.nct_id), ['body', 'condition', 'title-first', 'title-second']);
});
