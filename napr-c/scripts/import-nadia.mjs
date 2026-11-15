import { fileURLToPath } from 'node:url';
import { readdir, readFile, writeFile, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';

const source = process.env.NADIA_SOURCE || fileURLToPath(new URL('../../donnees-organisateurs', import.meta.url));
const sourceInfo = await stat(source).catch(error => {
  if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
  throw error;
});
if (!sourceInfo?.isDirectory()) throw Error(`Organizer data directory not found: ${source}. Set NADIA_SOURCE to use another directory.`);
const folder = join(source, 'studies_vulgarized_from_raw_data');
const files = (await readdir(folder)).filter(file => /^NCT\d+\.json$/.test(file)).sort();
if (files.length !== 20) throw Error(`Expected 20 Nadia studies, found ${files.length}`);
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const textFields = ['title_patient', 'summary', 'explain', 'who', 'participation', 'where_text', 'why'];
const studies = [];
for (const file of files) {
  const text = await read(join(folder, file));
  const { protocolSection: raw } = await read(join(source, 'raw_data_vulgarized', file));
  if (text.nct_id !== file.slice(0, -5) || raw.identificationModule.nctId !== text.nct_id) throw Error(`Mismatched ID: ${file}`);
  for (const field of textFields) if (typeof text[field] !== 'string') throw Error(`Missing ${field}: ${file}`);
  for (const field of ['participation_steps', 'ask_doctor']) {
    if (!Array.isArray(text[field]) || !text[field].every(value => typeof value === 'string')) throw Error(`Invalid ${field}: ${file}`);
  }
  if (typeof text.results?.short !== 'string' || typeof text.results?.detailed !== 'string') throw Error(`Missing results: ${file}`);
  const studyType = raw.designModule.studyType;
  const overallStatus = raw.statusModule.overallStatus;
  const conditions = raw.conditionsModule.conditions;
  if (!['COMPLETED', 'TERMINATED'].includes(overallStatus)) throw Error(`Unexpected status: ${file}`);
  if (!['INTERVENTIONAL', 'OBSERVATIONAL'].includes(studyType)) throw Error(`Unexpected type: ${file}`);
  if (!Array.isArray(conditions) || !conditions.every(value => typeof value === 'string')) throw Error(`Invalid conditions: ${file}`);
  // No trimming, typography, normalization or rewriting of any Nadia value.
  studies.push({ ...text, studyType, overallStatus, conditions });
}
const output = new URL('../public/studies.json', import.meta.url);
const temporary = new URL(`../public/.studies-${process.pid}.json`, import.meta.url);
await writeFile(temporary, JSON.stringify({ studies }, null, 2) + '\n');
await rename(temporary, output);
console.log(`Imported ${studies.length} Nadia studies.`);
