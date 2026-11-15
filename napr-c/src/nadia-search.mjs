// Normalization belongs only to the search index, never to displayed text.
const normalize = text => String(text ?? '').toLocaleLowerCase('fr').replaceAll('œ', 'oe')
  .normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const stop = new Set('a au aux avec ce ces de des du en et est je j ai le la les l un une pour par sur se ses son sa dans d me mon ma mes cherche recherche etude etudes'.split(' '));
const synonyms = [
  ['coeur', 'cardiaque', 'cardiaques'],
  ['crise', 'crises', 'epilepsie', 'epilepsy'],
  ['diabete', 'diabetes'],
  ['cancer', 'cancers', 'carcinome', 'lymphome'],
];

// Temporary latency: replace this wait with the model response when connected.
const SEARCH_DELAY_MS = 1600;

/** @template {Parameters<typeof searchNadia>[0][number]} T
 * @param {T[]} studies @param {string} query @returns {Promise<T[]>} */
export async function searchNadiaAsync(studies, query) {
  await new Promise(resolve => setTimeout(resolve, SEARCH_DELAY_MS));
  return searchNadia(studies, query);
}

/** @template {{ title_patient?: string, summary?: string, explain?: string, who?: string, participation?: string, conditions?: string[] }} T
 * @param {T[]} studies @param {string} query @returns {T[]} */
export function searchNadia(studies, query) {
  const words = normalize(query).split(' ').filter(word => word && !stop.has(word));
  if (!words.length) return [];
  const groups = words.map(word => synonyms.find(group => group.includes(word)) || [word]);
  return studies.map((study, index) => {
    const title = normalize(study.title_patient);
    const conditions = normalize((study.conditions || []).join(' '));
    const body = normalize([study.summary, study.explain, study.who, study.participation].join(' '));
    const matches = text => groups.some(group => group.some(word => text.includes(word)));
    const text = [title, conditions, body].join(' ');
    const eligible = groups.every(group => group.some(word => text.includes(word)));
    return { study, index, eligible, rank: matches(title) ? 3 : matches(conditions) ? 2 : 1 };
  }).filter(result => result.eligible)
    .sort((a, b) => b.rank - a.rank || a.index - b.index)
    .map(result => result.study);
}
