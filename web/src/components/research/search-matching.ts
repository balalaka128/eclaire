import type { StudyListItem } from '../../api/client'

const STOP_WORDS = new Set('de du des d la le les l un une et ou a au aux en chez avec pour sur mon ma mes son sa ses notre votre leur pere mere fils fille enfant enfants frere soeur mari femme ans an adulte adultes maladie ex'.split(' '))

export function stripTrailingCity(query: string): string {
  return query.trim().replace(/(?:,\s*|\s+à\s+)\p{Lu}[\p{L}\p{M}’' -]*$/u, '').trim()
}

function words(text: string): string[] {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('’', "'").split(/[^\p{L}\p{N}]+/u).filter(Boolean)
}

export function splitStudies(studies: StudyListItem[], query: string) {
  const tokens = words(stripTrailingCity(query).split(',')[0]).filter(token => !STOP_WORDS.has(token))
  const exact: StudyListItem[] = []
  const close: StudyListItem[] = []
  for (const study of studies) {
    const titleWords = words(study.title_patient ?? study.brief_title ?? '')
    const matches = tokens.every(token => titleWords.some(word => /^\d+$/.test(token) ? word === token : word.startsWith(token.slice(0, 6))))
    ;(matches ? exact : close).push(study)
  }
  return { exact, close }
}
