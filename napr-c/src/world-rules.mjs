/** One selection path for the lights, room and full study cards. */
export const cities = {
  Paris: [48.8566, 2.3522], Lyon: [45.764, 4.8357], Marseille: [43.2965, 5.3698],
  Toulouse: [43.6047, 1.4442], Lille: [50.6292, 3.0573], Bordeaux: [44.8378, -.5792],
  Nantes: [47.2184, -1.5536], Strasbourg: [48.5734, 7.7521], Montpellier: [43.6108, 3.8767], Brest: [48.3904, -4.4861],
};
export const ageBands = { '18–39': [18, 39], '40–54': [40, 54], '55–64': [55, 64], '65–74': [65, 74], '75 et plus': [75, 130] };
export const radiusKm = 100;
const light = study => study.world || study;

export function ageMatch(study, band) {
  const min = study.minAge ?? study.min ?? null;
  const max = study.maxAge ?? study.max ?? null;
  if (max !== null && (max < 18 || (max === 18 && min !== max))) return false;
  if (min !== null && min === max) return true;
  const range = Array.isArray(band) ? band : ageBands[band];
  return !range || (range[1] >= (min ?? 0) && range[0] <= (max ?? Infinity));
}

export function distance(a, b) {
  if (!a || !b || !Number.isFinite(b.lat) || !Number.isFinite(b.lon)) return Infinity;
  const rad = n => n * Math.PI / 180;
  const dlat = rad(b.lat - a[0]), dlon = rad(b.lon - a[1]);
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b.lat)) * Math.sin(dlon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function nearestWorld(study, city = 'Lyon') {
  return light(study).locations
    .filter(l => l.country === 'France' && l.status === 'RECRUITING')
    .map(l => ({ ...l, km: distance(cities[city], l.point) }))
    .sort((a, b) => a.km - b.km)[0] || null;
}

function selection(studies, filters) {
  let candidates = studies.filter(study => {
    const s = light(study);
    return (!filters.france || s.france)
      && (!filters.diagnosis || s.diagnoses.includes(filters.diagnosis))
      && (!filters.adult || ageMatch(s, filters.age))
      && (filters.preference !== 'observe' || s.type === 'OBSERVATIONAL');
  });
  const knownCity = Boolean(cities[filters.city]);
  candidates = candidates.sort((a, b) => (knownCity ? (nearestWorld(a, filters.city)?.km ?? Infinity) - (nearestWorld(b, filters.city)?.km ?? Infinity) : 0) || a.id.localeCompare(b.id));
  const nearby = knownCity ? candidates.filter(s => (nearestWorld(s, filters.city)?.km ?? Infinity) <= radiusKm) : [];
  const useRadius = filters.near && knownCity;
  return {
    studies: useRadius && nearby.length ? nearby : candidates,
    nearbyCount: nearby.length,
    fallback: Boolean(useRadius && candidates.length && !nearby.length),
    radiusKm,
  };
}

/** Stages: 0 world, 1 France, 2 diagnosis, 3 age, 4 city. */
export function worldSelection(studies, answers = {}, stage = 4) {
  return selection(studies, {
    france: stage >= 1,
    diagnosis: stage >= 2 ? answers.diagnosis : '',
    adult: stage >= 3,
    age: answers.age,
    city: stage >= 4 ? answers.city : '',
    near: stage >= 4,
    preference: stage >= 4 ? answers.preference : '',
  });
}

export function selectWorldStudies(studies, answers = {}, stage = 4) {
  return worldSelection(studies, answers, stage).studies;
}

/** Compatibility with the room's existing filter state. */
export function selectStudies(studies, filters = {}) {
  return selection(studies, {
    france: filters.france,
    diagnosis: filters.type2 ? 'type2' : '',
    adult: filters.adult || Boolean(filters.age),
    age: filters.age,
    city: filters.near ? (filters.city || 'Lyon') : '',
    near: filters.near,
  }).studies;
}

/** The host's committed answers drive both the hall and the voting phone. */
export function roomFilters(room) {
  /** @type {import('./game-types').Filters} */
  const filters = {};
  const answers = room.answers;
  // The room has three reveals: France after diagnosis, diagnosis + age after
  // age, then nearby studies after city. Opening a question reveals nothing.
  if (answers.diagnosis) filters.france = true;
  if (answers.age && answers.diagnosis === 'type2') filters.type2 = true;
  if (answers.age && answers.age !== 'unknown') {
    filters.age = answers.age === '55' ? [55, 64] : answers.age === '18' ? [18, 39] : [75, 140];
  }
  if (answers.city === 'lyon') { filters.near = true; filters.adult = true; }
  return filters;
}
