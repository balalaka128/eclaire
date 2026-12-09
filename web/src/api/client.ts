// The only place the frontend reads its data. This portfolio build has no backend: it reads a
// snapshot of the 20 studies from /data and searches them in the browser. Types still come from
// schema.d.ts, so every screen gets the same shapes as with the live API.
import type { components, operations } from './schema'

type Schemas = components['schemas']

export type StudySummary = Schemas['StudySummary']
export type StudyListItem = Schemas['StudyListItem']
export type StudyPage = Schemas['StudyListPage']
export type StudyDetail = Schemas['StudyDetail']
export type Explanation = Schemas['Explanation']
export type StudyCard = Schemas['StudyCard']
export type ExplanationSentence = Schemas['ExplanationSentence']
export type SourceQuote = Schemas['SourceQuote']
export type StudyFilters = NonNullable<operations['list_studies']['parameters']['query']>

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, path: string) {
    super(`${status} from ${path}`)
    this.status = status
  }
}

const cache = new Map<string, Promise<unknown>>()

function load<T>(path: string): Promise<T | null> {
  if (!cache.has(path)) {
    cache.set(path, fetch(path, { headers: { Accept: 'application/json' } }).then(async (response) => {
      if (response.status === 404) return null
      if (!response.ok) throw new ApiError(response.status, path)
      return response.json()
    }).catch((error) => { cache.delete(path); throw error }))
  }
  return cache.get(path) as Promise<T | null>
}

const known = /^NCT\d{8}$/
const file = (registryId: string, name: string) => `/data/${registryId}/${name}.json`

// --- search -------------------------------------------------------------------------------

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[’']/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()
const stem = (word: string) => word.length > 4 ? word.replace(/(?:es|s|x)$/, '') : word
const stop = new Set(('a au aux avec ce ces de des du en et est je j ai le la les l un une pour par sur se ses son sa '
  + 'dans d me mon ma mes chez qui que quoi ou il elle on y the of and in with for to an etude clinique cherche '
  + 'recherche essai maladie atteint atteinte souffre ai j').split(' ').map(stem))
// Everyday French words people type, mapped to words the study texts use.
const synonyms: string[][] = [
  ['diabete', 'diabetes', 'diabetique', 'sucre', 'glycemie', 'insuline', 'insulin'],
  ['migraine', 'cephalee', 'tete'],
  ['epilepsie', 'epilepsy', 'epileptique', 'convulsion', 'crise', 'seizure'],
  ['cardiaque', 'coeur', 'heart', 'cardio', 'cardiac'],
  ['cancer', 'tumeur', 'neoplasm', 'carcinome', 'cancereux'],
  ['poumon', 'pulmonaire', 'lung', 'bronche'],
  ['sein', 'breast', 'mammaire'],
  ['prostate', 'prostatic', 'prostatique'],
  ['ovaire', 'ovarian', 'ovarien'],
  ['colorectal', 'colon', 'rectum', 'intestin', 'digestif', 'gastrointestinal'],
  ['alzheimer', 'memoire', 'demence', 'dementia'],
  ['schizophrenie', 'schizophrenia', 'psychose', 'psychiatrique'],
  ['plaie', 'blessure', 'wound', 'pansement', 'cicatrisation'],
  ['lymphome', 'lymphoma'],
  ['greffe', 'transplant', 'souche'],
  ['infection', 'infectieux', 'antibiotique', 'abdomen', 'abdominal'],
  ['rythme', 'arythmie', 'fibrillation', 'auriculaire', 'atrial'],
  ['amyotrophie', 'muscle', 'musculaire', 'spinal'],
  ['irm', 'mri', 'cerveau', 'brain', 'moelle'],
]
const alias = new Map(synonyms.flatMap((group) => group.map((word) => [stem(word), stem(group[0])] as const)))
const tokens = (text: string) => normalize(text).split(' ').map(stem)
  .filter((word) => word.length > 1 && !stop.has(word)).map((word) => alias.get(word) ?? word)

type Indexed = { item: StudyListItem; terms: Record<string, number>; length: number; countries: Map<string, boolean> }

let indexPromise: Promise<Indexed[]> | null = null

function buildIndex(): Promise<Indexed[]> {
  indexPromise ??= (async () => {
    const page = await load<StudyPage>('/data/studies.json')
    const items = page?.items ?? []
    return Promise.all(items.map(async (item) => {
      const [card, detail] = await Promise.all([
        load<StudyCard>(file(item.registry_id, 'card')), load<StudyDetail>(file(item.registry_id, 'detail')),
      ])
      const terms: Record<string, number> = {}
      const fields: [string, number][] = [
        [item.title_patient ?? '', 4], [item.conditions.join(' '), 3], [item.brief_title ?? '', 2],
        [card ? [card.summary, card.explain].filter(Boolean).join(' ') : '', 1],
      ]
      for (const [text, weight] of fields) for (const word of tokens(text)) terms[word] = (terms[word] ?? 0) + weight
      const countries = new Map<string, boolean>()
      for (const site of detail?.study.locations ?? []) {
        if (!site.country) continue
        const key = normalize(site.country)
        countries.set(key, countries.get(key) === true || site.status === 'RECRUITING')
      }
      return { item, terms, length: Object.values(terms).reduce((a, b) => a + b, 0), countries }
    }))
  })()
  return indexPromise
}

const countryKey = (country: string) => {
  const key = normalize(country)
  return ({ france: 'france', 'etats unis': 'united states', usa: 'united states', allemagne: 'germany', espagne: 'spain',
    italie: 'italy', belgique: 'belgium', suisse: 'switzerland', 'royaume uni': 'united kingdom', canada: 'canada' } as Record<string, string>)[key] ?? key
}

export async function listStudies(filters: StudyFilters = {}): Promise<StudyPage> {
  const index = await buildIndex()
  const query = [...new Set(tokens(filters.q ?? ''))]
  const country = filters.country?.trim() ? countryKey(filters.country) : ''
  const average = index.reduce((sum, s) => sum + s.length, 0) / (index.length || 1) || 1
  const idf = Object.fromEntries(query.map((term) => {
    const found = index.filter((s) => s.terms[term]).length
    return [term, Math.log(1 + (index.length - found + 0.5) / (found + 0.5))]
  }))
  const ranked = index.map((s) => ({
    s,
    score: query.reduce((sum, term) => {
      const tf = s.terms[term] ?? 0
      return sum + idf[term] * tf * 2.2 / (tf + 1.2 * (0.25 + 0.75 * s.length / average))
    }, 0),
    hits: query.filter((term) => s.terms[term]).length,
  })).filter(({ s, score, hits }) => {
    if (query.length && (score <= 0 || hits < Math.ceil(query.length / 2))) return false
    if (filters.status && s.item.overall_status !== filters.status) return false
    if (filters.phase && !s.item.phases.includes(filters.phase)) return false
    if (country && !s.countries.has(country)) return false
    if (country && filters.recruiting_in_country && !s.countries.get(country)) return false
    return true
  })
  ranked.sort((a, b) => b.hits - a.hits || b.score - a.score || a.s.item.registry_id.localeCompare(b.s.item.registry_id))
  const limit = filters.limit ?? 20
  const offset = filters.offset ?? 0
  return { items: ranked.slice(offset, offset + limit).map(({ s }) => s.item), total: ranked.length, limit, offset }
}

/** With France, the answer also carries the registry contacts there (`next_step`). */
export async function getStudy(registryId: string, country?: string): Promise<StudyDetail | null> {
  if (!known.test(registryId)) return null
  const france = country?.trim() && countryKey(country) === 'france'
  return load<StudyDetail>(file(registryId, france ? 'detail-france' : 'detail'))
}

/** This build has no sentence-by-sentence explanations: the study card carries the plain-language text. */
export const getExplanation = async (_registryId: string): Promise<Explanation | null> => null

export const getCard = (registryId: string) =>
  known.test(registryId) ? load<StudyCard>(file(registryId, 'card')) : Promise.resolve(null)

export type AssistantReply = Schemas['AssistantReply']
export type AssistantRequest = Schemas['AssistantRequest']
export type AssistantOutcome = { reply: AssistantReply; error?: never } | { reply?: never; error: true }

/** The research assistant needs the live service; this build has none. */
export async function askAssistant(_body: AssistantRequest): Promise<AssistantReply> {
  throw new ApiError(503, '/api/v1/assistant/messages')
}

export const startAssistantSearch = (question: string, country?: string): Promise<AssistantOutcome> =>
  askAssistant({ messages: [{ role: 'user', content: question }], country })
    .then((reply) => ({ reply })).catch(() => ({ error: true as const }))
